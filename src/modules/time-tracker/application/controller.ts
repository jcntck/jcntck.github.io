import { nameInput, validateTransition } from '../domain/activities'
import { copy, emptyDocument, validateDocument } from '../domain/document'
import { equal, keyOf, mergeRecords, StorageError, validateRecords, type Document, type Receipt, type RecordRules, type RecordVersion, coreValidators } from '../domain/model'
import { type Conflict, type DriveAccessPort, type LocalState, type Mutation, type Operation, type RemoteSnapshot, type SyncRuntime, type TimeTrackerRemoteStore, type TimeTrackerRepository } from './ports'
export interface TrackerState {
  local: 'uninitialized'|'ready'|'error'
  phase: 'idle'|'pending'|'syncing'|'synced'|'error'|'conflict'
  errorCode?: string
  message: string
  connected: boolean
  pending: number
  canInitialize: boolean
  snapshot?: RemoteSnapshot
  conflict?: Conflict
  lastRemoteReadAt?: string
  lastConfirmedAt?: string
}
const initial = (): TrackerState => ({ local:'uninitialized',phase:'idle',message:'Conecte o Drive para conferir o armazenamento do Time Tracker.',connected:false,pending:0,canInitialize:false })
const transitions = (operation:Operation) => operation.mutations.map(m=>({key:m.key,before:m.before?.revision??null,after:m.after.revision,deleted:!!m.after.deleted}))
/** A receipt is evidence only if its transitions match and reach the current head. */
export function acknowledged(operation:Operation, document:Document): boolean {
  const receipt=document.receipts[operation.id]
  if(!receipt || !equal(receipt.transitions,transitions(operation))) return false
  return operation.mutations.every(m=>{
    let revision=m.after.revision
    const seen=new Set<string>()
    while(revision!==document.records[m.key]?.revision) {
      if(seen.has(revision)) return false
      seen.add(revision)
      const next=Object.values(document.receipts).flatMap(r=>r.transitions).filter(t=>t.key===m.key&&t.before===revision)
      const heads=new Set(next.map(t=>t.after))
      if(heads.size!==1) return false
      revision=next[0].after
    }
    return revision!==m.after.revision || equal(document.records[m.key],m.after)
  })
}
export class TimeTrackerController {
  private state=initial()
  getCatalog=()=>this.local?.document ? {revision:this.local.revision,records:copy(this.local.document.records),documentId:this.local.document.documentId} : undefined
  private listeners=new Set<()=>void>()
  private owner?:string
  private generation=0
  private enabled=false
  private busy=false
  private cancel?:()=>void
  private local?:LocalState
  private absent=false
  constructor(private repository:TimeTrackerRepository, private access:DriveAccessPort, private remote:(owner:string)=>TimeTrackerRemoteStore, private runtime:SyncRuntime, private identity:()=>string|undefined, private rules:RecordRules={validators:coreValidators}) {
    access.subscribe(()=>{ this.publish(); this.resume() })
    repository.subscribe?.(()=>{ if(this.enabled&&!this.busy) void this.activate() })
  }
  subscribe=(listener:()=>void)=>{this.listeners.add(listener);return()=>{this.listeners.delete(listener)}}
  getSnapshot=()=>this.state
  private valid(owner:string,generation=this.generation) {return this.owner===owner&&this.identity()===owner&&this.generation===generation}
  private assert(owner:string,generation:number) {if(!this.valid(owner,generation)) throw new StorageError('expired','A sessão foi encerrada ou trocada.')}
  private publish(extra:Partial<TrackerState>={}) {
    const local=this.local, connected=!!this.owner&&this.access.available(this.owner)
    this.state={...this.state,local:local?.document?'ready':this.state.local,connected,pending:local?.outbox.length??0,canInitialize:this.absent&&connected&&!local?.document&&!this.busy,snapshot:local?.base??undefined,conflict:local?.conflict,lastRemoteReadAt:local?.lastRemoteReadAt,lastConfirmedAt:local?.lastConfirmedAt,...extra}
    this.listeners.forEach(listener=>listener())
  }
  clear() {this.generation++;this.owner=undefined;this.local=undefined;this.absent=false;this.busy=false;this.cancel?.();this.state=initial();this.publish()}
  activate=async()=>{
    this.enabled=true
    const owner=this.identity()
    if(!owner) {this.clear();return}
    if(owner!==this.owner) {this.clear();this.owner=owner}
    const generation=this.generation
    try {
      const local=await this.repository.read(owner);this.assert(owner,generation)
      if(local.document) validateDocument(local.document,this.rules.validators,false)
      this.local=local
      this.publish({phase:local.conflict?'conflict':local.outbox.length?'pending':'idle',message:local.conflict?'Há versões em conflito. Revise antes de sincronizar.':local.document?'Salvo neste dispositivo. Conecte o Drive para conferir.':'Conecte o Drive para conferir o armazenamento do Time Tracker.'})
      this.resume()
    } catch(error) {if(this.valid(owner,generation)) this.failure(error)}
  }
  deactivate=()=>{this.enabled=false;this.cancel?.()}
  resume=()=>{
    this.cancel?.()
    if(!this.enabled||!this.owner||!this.runtime.active()||!this.access.available(this.owner)) return
    if(!this.runtime.online()) {this.publish({message:'Sem rede. Os dados locais e pendências estão preservados.'});return}
    if(this.local?.conflict) return
    if((this.local?.retries??0)>=5) return
    const delay=Math.max(750,(this.local?.nextAttemptAt??0)-this.runtime.now())
    this.cancel=this.runtime.schedule(()=>{void this.sync()},delay)
  }
  private async change(owner:string,generation:number,update:(state:LocalState)=>LocalState) {
    for(let i=0;i<5;i++) {
      this.assert(owner,generation)
      const state=await this.repository.read(owner);this.assert(owner,generation)
      const next=update(copy(state));this.assert(owner,generation)
      try {const saved=await this.repository.replace(owner,state.revision,next);this.assert(owner,generation);this.local=saved;this.publish();return saved}
      catch(error) {this.assert(owner,generation);if(!(error instanceof StorageError)||error.code!=='conflict'||i===4) throw error}
    }
    throw new StorageError('conflict','Os dados locais continuam mudando. Tente novamente.')
  }
  async initialize() {
    if(!this.state.canInitialize||!this.owner) return
    const owner=this.owner,generation=this.generation
    try {
      await this.change(owner,generation,s=>{
        if(s.document) throw new StorageError('conflict','O armazenamento já foi ativado em outra operação.')
        s.document=emptyDocument(this.runtime.id(),this.runtime.id());s.outbox.push({id:this.runtime.id(),mutations:[]});return s
      })
      this.absent=false;this.publish({phase:'pending',message:'Salvo neste dispositivo. Aguardando envio ao Drive.'});await this.sync()
    } catch(error) {if(this.valid(owner,generation)) this.failure(error)}
  }
  /** Infrastructure entry for future use cases; no production UI creates business data in 1.1.0. */
  async commit(expectedRevision:number, mutations:Mutation[], expectedCatalog?:Pick<Document,'documentId'|'records'>) {
    const baseline=expectedCatalog?copy(expectedCatalog):undefined
    const owner=this.owner,generation=this.generation
    if(!owner||!this.local?.document) throw new StorageError('local','Ative o armazenamento antes de salvar.')
    const operation:Operation={id:this.runtime.id(),mutations:copy(mutations)}
    const saved=await this.change(owner,generation,s=>{
      if(!s.document||(baseline ? s.document.documentId!==baseline.documentId||!equal(s.document.records,baseline.records) : s.revision!==expectedRevision)) throw new StorageError('conflict','Os dados locais mudaram. Releia antes de salvar.')
      if(s.conflict) throw new StorageError('conflict','Resolva o conflito antes de editar.')
      const records={...s.document.records}
      for(const m of mutations) {
        if(m.key!==keyOf(m.after)||!equal(records[m.key]??null,m.before)) throw new StorageError('conflict','O registro mudou desde a leitura.')
        if(m.after.revision===m.before?.revision) throw new StorageError('invalid','Uma edição precisa de uma nova revisão.')
        if(m.before?.deleted&&!m.after.deleted) throw new StorageError('conflict','Um registro excluído não pode ser restaurado silenciosamente.')
        if(!m.before&&!m.after.deleted&&['category','activity'].includes(m.after.kind)) nameInput(m.after.payload.name)
        this.checkTransition(m.before??undefined,m.after,{...records,[m.key]:m.after},true)
        records[m.key]=copy(m.after)
      }
      this.validateRecords(records)
      s.document={...s.document,records};s.outbox.push(operation);return s
    })
    this.publish({phase:'pending',message:'Salvo neste dispositivo. Aguardando envio ao Drive.'});this.resume();return saved
  }
  async retry() {
    if(!this.owner) return
    try {await this.change(this.owner,this.generation,s=>({...s,retries:0,nextAttemptAt:undefined}));await this.sync()} catch(error) {this.failure(error)}
  }
  private failure(error:unknown) {
    const code=error instanceof StorageError?error.code:undefined
    this.publish({errorCode:code,phase:code==='conflict'?'conflict':'error',local:code==='local'?'error':this.state.local,message:error instanceof Error?error.message:'A sincronização não foi concluída. Os dados locais foram preservados.'})
  }
  private async preserveConflict(owner:string,generation:number,state:LocalState,remote:RemoteSnapshot,keys:string[],message:string) {
    if(!state.document) throw new StorageError('invalid',message)
    await this.change(owner,generation,s=>{
      const conflict:Conflict={keys,message,base:state.base,local:s.document??state.document!,remote}
      return {...s,conflict,recovery:[...s.recovery,copy(conflict)]}
    })
    this.publish({phase:'conflict',message})
  }
  private async accept(owner:string,generation:number,remote:RemoteSnapshot,confirmedIds:string[]) {
    await this.change(owner,generation,s=>{
      const remaining=s.outbox.filter(op=>!confirmedIds.includes(op.id))
      const records=copy(remote.document.records)
      for(const op of remaining) for(const m of op.mutations) {
        if(!equal(records[m.key]??null,m.before)&&!equal(records[m.key],m.after)) throw new StorageError('conflict','Uma edição posterior precisa ser conferida antes da confirmação.')
        records[m.key]=m.after
      }
      for(const [key,row] of Object.entries(records)) this.checkTransition(s.base?.document.records[key],row,records)
      this.validateRecords(records)
      return {...s,document:{...copy(remote.document),records},base:copy(remote),outbox:remaining,attempt:undefined,conflict:undefined,retries:0,nextAttemptAt:undefined,lastRemoteReadAt:new Date(this.runtime.now()).toISOString(),lastConfirmedAt:confirmedIds.length?new Date(this.runtime.now()).toISOString():s.lastConfirmedAt}
    })
    this.publish({phase:this.local?.outbox.length?'pending':'synced',message:this.local?.outbox.length?'Envio confirmado. Há uma alteração posterior pendente.':confirmedIds.length?'Confirmado no Drive.':'Leitura do Drive conferida. Nenhuma alteração pendente.'})
  }
  async sync() {
    const owner=this.owner,generation=this.generation
    if(!owner||this.busy||!this.enabled||!this.runtime.active()||!this.runtime.online()||!this.access.available(owner)) return
    this.busy=true;this.cancel?.();this.publish({phase:'syncing',message:'Conferindo e sincronizando com o Drive…'})
    try {
      await this.runtime.exclusive(owner,async()=>{
        this.assert(owner,generation)
        let state=await this.repository.read(owner);this.assert(owner,generation);this.local=state
        if(state.conflict) {this.publish({phase:'conflict',message:state.conflict.message});return}
        const store=this.remote(owner)
        const remote=await store.load(state.base);this.assert(owner,generation)
        if(!remote) {
          if(state.base) throw new StorageError('remote','O documento conhecido desapareceu. Nenhum substituto foi criado.')
          if(!state.document) {this.absent=true;this.publish({phase:'idle',message:'Armazenamento ainda não ativado. Você pode criar seu documento vazio no Drive.'});return}
        } else if(state.document&&remote.document.documentId!==state.document.documentId) {await this.preserveConflict(owner,generation,state,remote,['document'],'A biblioteca remota é diferente da cópia local. Confira a identidade do documento no Drive; nenhuma substituição foi feita.');return}
        if(!state.document&&remote) {await this.accept(owner,generation,remote,[]);return}
        if(!state.document) return
        const confirmed=remote?state.outbox.filter(op=>acknowledged(op,remote.document)).map(op=>op.id):[]
        if(remote&&confirmed.length) {await this.accept(owner,generation,remote,confirmed);state=await this.repository.read(owner);this.assert(owner,generation)}
        if(!state.outbox.length) {
          if(remote) {
            const merged=mergeRecords(state.base?.document.records??{},state.document!.records,remote.document.records)
            if(merged.conflicts.length) {await this.preserveConflict(owner,generation,state,remote,merged.conflicts,'As cópias divergem. Revise os registros antes de sincronizar.');return}
            await this.accept(owner,generation,remote,[])
          }
          return
        }
        const current=state.document!
        const merged=mergeRecords(state.base?.document.records??{},current.records,remote?.document.records??{})
        let candidate:Document={...(remote?.document??current),records:merged.records,receipts:{...(remote?.document.receipts??{})}}
        let conflictKeys=merged.conflicts
        // Fields outside the record/receipt maps must also be reconciled, never dropped.
        const extras=(doc:Document)=>Object.fromEntries(Object.entries(doc).filter(([key])=>!['records','receipts','revision'].includes(key)))
        if(remote&&equal(extras(remote.document),extras(state.base?.document??current))) candidate={...current,records:candidate.records,receipts:candidate.receipts}
        if(remote&&!equal(extras(current),extras(state.base?.document??current))&&!equal(extras(remote.document),extras(state.base?.document??current))&&!equal(extras(current),extras(remote.document))) conflictKeys=['document',...conflictKeys]
        for(const [id,receipt] of Object.entries(current.receipts)) {
          if(candidate.receipts[id]&&!equal(candidate.receipts[id],receipt)) conflictKeys.push('receipts')
          else candidate.receipts[id]=receipt
        }
        if(!remote) {candidate=copy(current);conflictKeys=[]}
        try {for(const [key,row] of Object.entries(candidate.records)) this.checkTransition(state.base?.document.records[key],row,candidate.records);this.validateRecords(candidate.records)} catch(error) {conflictKeys=[...new Set([...Object.keys(current.records),...Object.keys(remote?.document.records??{})])];if(remote) {await this.preserveConflict(owner,generation,state,remote,conflictKeys,error instanceof Error?error.message:'Conflito de integridade.');return}throw error}
        if(conflictKeys.length&&remote) {await this.preserveConflict(owner,generation,state,remote,conflictKeys,'Há versões incompatíveis. Nenhuma foi descartada.');return}
        const operations=copy(state.outbox), ids=operations.map(op=>op.id)
        let batchId=this.runtime.id()
        for(const op of operations) candidate.receipts[op.id]={batchId,transitions:transitions(op)} satisfies Receipt
        candidate.revision=batchId
        if(state.attempt&&equal({...candidate,revision:state.attempt.candidate.revision,receipts:state.attempt.candidate.receipts},state.attempt.candidate)&&equal(ids,state.attempt.operationIds)&&equal(remote,state.attempt.base)) {candidate=state.attempt.candidate;batchId=state.attempt.id}
        validateDocument(candidate,this.rules.validators)
        if(!remote&&!state.reservedFileId) {const reserved=await store.reserveId();this.assert(owner,generation);await this.change(owner,generation,s=>({...s,reservedFileId:reserved}));state=this.local!}
        const fileId=remote?.fileId??state.reservedFileId
        if(!fileId) throw new StorageError('invalid','A identidade do arquivo não foi reservada.')
        await this.change(owner,generation,s=>({...s,attempt:{id:batchId,operationIds:ids,candidate:copy(candidate),base:remote,sent:true},recovery:[...s.recovery,{remote:copy(remote),candidate:copy(candidate)}]}))
        // Recheck immediately before publication; a detected change is never overwritten.
        const check=await store.load(remote);this.assert(owner,generation)
        if(!equal(check,remote)) {
          if(check) {await this.preserveConflict(owner,generation,this.local!,check,[...new Set([...Object.keys(current.records),...Object.keys(check.document.records)])],'O Drive mudou antes do envio. Revise novamente; as cópias foram preservadas.');return}
          throw new StorageError('conflict','O Drive mudou antes do envio. Confira novamente; a tentativa foi preservada.')
        }
        await store.save(candidate,fileId,!remote);this.assert(owner,generation)
        const saved=await store.load({fileId,document:candidate});this.assert(owner,generation)
        if(!saved||!operations.every(op=>acknowledged(op,saved.document))) {
          if(saved) {await this.preserveConflict(owner,generation,this.local!,saved,[...new Set([...Object.keys(current.records),...Object.keys(saved.document.records)])],'O envio divergiu na releitura. Revise as versões preservadas antes de continuar.');return}
          throw new StorageError('conflict','O envio não pôde ser confirmado por releitura. A tentativa está preservada.')
        }
        await this.accept(owner,generation,saved,ids)
      })
    } catch(error) {
      if(this.valid(owner,generation)) {
        if(error instanceof StorageError&&error.recovery!==undefined) {
          try {await this.change(owner,generation,s=>({...s,recovery:[...s.recovery,copy(error.recovery)]}))} catch(localError) {this.failure(localError);return}
        }
        this.failure(error)
        if(error instanceof StorageError&&['network','quota'].includes(error.code)) {
          try {
            await this.change(owner,generation,s=>{
              const retries=s.retries+1
              return {...s,retries,nextAttemptAt:this.runtime.now()+Math.max(error.retryAfter??0,Math.min(60000,1000*2**s.retries)*(1+Math.random()))}
            })
          } catch(localError) {this.failure(localError)}
        }
      }
    } finally {
      if(this.valid(owner,generation)) {this.busy=false;this.publish();if(this.state.phase==='pending'||(this.state.phase==='error'&&this.local?.nextAttemptAt)) this.resume()}
    }
  }
  async resolve(choices:Record<string,'local'|'remote'|'remove'>,deleteConfirmed=false) {
    const owner=this.owner,generation=this.generation,conflict=this.local?.conflict
    if(!owner||!conflict) return
    const merged=mergeRecords(conflict.base?.document.records??{},conflict.local.records,conflict.remote.document.records)
    const records={...merged.records}
    for(const key of conflict.keys) {
      if(!Object.hasOwn(choices,key)) throw new StorageError('conflict','Escolha uma versão para cada registro afetado.')
      const chosen=choices[key]==='local'?conflict.local.records[key]:choices[key]==='remote'?conflict.remote.document.records[key]:undefined
      const previous=conflict.remote.document.records[key]??conflict.local.records[key]
      if(!previous) throw new StorageError('conflict','Esse conflito precisa ser conferido fora da seleção de registros.')
      if(previous.kind==='quick-action-preferences'&&(!chosen||chosen.deleted)) {
        records[key]={...previous,revision:this.runtime.id(),payload:{...previous.payload,activityIds:[]}}
        delete records[key].deleted;delete records[key].previousRevision
      } else if(!chosen||chosen.deleted) {
        if(previous.kind==='time-entry'&&!deleteConfirmed) throw new StorageError('conflict','Confirme novamente a exclusão do apontamento.')
        records[key]={...previous,deleted:true,previousRevision:previous.revision,revision:this.runtime.id()}
      } else records[key]={...chosen,revision:this.runtime.id(),...(chosen.kind==='schedule'?{resolvedRevisions:[...new Set([...(Array.isArray(chosen.resolvedRevisions)?chosen.resolvedRevisions as string[]:[]),...([conflict.local.records[key]?.revision,conflict.remote.document.records[key]?.revision].filter(Boolean) as string[])])]}:{})}
    }
    for(const [key,row] of Object.entries(records)) this.checkTransition(conflict.base?.document.records[key],row,records)
    this.validateRecords(records)
    await this.change(owner,generation,s=>{
      if(!equal(s.conflict,conflict)) throw new StorageError('conflict','O conflito mudou. Revise novamente.')
      const mutations=Object.keys(records).filter(key=>!equal(records[key],conflict.remote.document.records[key])).map(key=>({key,before:conflict.remote.document.records[key]??null,after:records[key]}))
      return {...s,document:{...copy(conflict.remote.document),records,receipts:{...conflict.local.receipts,...conflict.remote.document.receipts}},base:copy(conflict.remote),outbox:[{id:this.runtime.id(),mutations}],attempt:undefined,conflict:undefined,retries:0,nextAttemptAt:undefined,recovery:[...s.recovery,{resolved:copy(conflict),choices:copy(choices)}]}
    })
    this.publish({phase:'pending',message:'Decisão salva neste dispositivo. Aguardando nova conferência do Drive.'});this.resume()
  }
  validateRecords(records:Record<string,RecordVersion>) { validateRecords(records,this.rules.validators) }
  private checkTransition(before:RecordVersion|undefined,after:RecordVersion,records:Record<string,RecordVersion>,local=false) {
    validateTransition(before,after)
    this.rules.transition?.(before,after,records,new Date(this.runtime.now()).toISOString(),local)
  }
  async readLocal() {
    const owner=this.owner,generation=this.generation
    if(!owner) throw new StorageError('expired','Entre para acessar seus dados.')
    this.assert(owner,generation)
    const state=await this.repository.read(owner)
    this.assert(owner,generation)
    return state
  }
}
