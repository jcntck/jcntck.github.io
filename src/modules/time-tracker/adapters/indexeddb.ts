import { emptyLocal, type LocalState, type TimeTrackerRepository } from '../application/ports'
import { validateDocument } from '../domain/document'
import { equal, uuid, StorageError, coreValidators, type PayloadValidator } from '../domain/model'
const stores = ['accounts','records','outbox','attempts','conflicts','recovery'] as const
export class IndexedDbRepository implements TimeTrackerRepository {
  private opening?: Promise<IDBDatabase>
  private listeners = new Set<() => void>()
  private channel?: BroadcastChannel
  subscribe = (listener: () => void) => {
    if(!this.channel && typeof window !== 'undefined' && typeof window.BroadcastChannel === 'function') {
      this.channel = new window.BroadcastChannel(`${this.name}:changes`)
      this.channel.onmessage = () => this.listeners.forEach(fn => fn())
    }
    this.listeners.add(listener); return () => { this.listeners.delete(listener) }
  }
  constructor(private factory: IDBFactory | undefined = globalThis.indexedDB, private name = 'my-hub-time-tracker', private validators:Readonly<Record<string,PayloadValidator>> = coreValidators) {}
  private open(): Promise<IDBDatabase> {
    return this.opening ??= new Promise<IDBDatabase>((resolve,reject)=>{
      if(!this.factory) {reject(new StorageError('local','Este navegador não disponibiliza armazenamento local.'));return}
      const request=this.factory.open(this.name,1)
      request.onupgradeneeded=()=>{ for(const store of stores) if(!request.result.objectStoreNames.contains(store)) request.result.createObjectStore(store) }
      let blocked = false
      request.onblocked=()=>{ blocked = true; reject(new StorageError('local','Outra aba impede abrir o armazenamento. Feche-a e tente novamente.')) }
      request.onerror=()=>reject(new StorageError('local','Não foi possível abrir o armazenamento local. Nenhum dado foi apagado.'))
      request.onsuccess=()=>{ const db=request.result; if(blocked) {db.close();return}  db.onversionchange=()=>{db.close();this.opening=undefined}; resolve(db) }
    }).catch(error=>{this.opening=undefined;throw error})
  }
  async read(owner: string): Promise<LocalState> {
    if(!owner) throw new StorageError('expired','Entre novamente para acessar seus dados.')
    const db=await this.open()
    return new Promise((resolve,reject)=>{
      const tx=db.transaction(stores,'readonly')
      const account=tx.objectStore('accounts').get(owner)
      const reads=Object.fromEntries(stores.filter(s=>s!=='accounts').map(s=>[s,tx.objectStore(s).get(owner)]))
      tx.onerror=tx.onabort=()=>reject(new StorageError('local','Falha na leitura local. Os dados foram preservados.'))
      tx.oncomplete=()=>{
        if(!account.result) {if(Object.values(reads).some(read => read.result !== undefined)) {reject(new StorageError('local','Armazenamento incompleto. Nenhum dado foi descartado.'));return} resolve(emptyLocal());return}
        if(!reads.records.result || !Array.isArray(reads.outbox.result) || !Array.isArray(reads.recovery.result)) {reject(new StorageError('local','Armazenamento incompleto. Nenhum dado foi descartado.'));return}
        const state={...account.result,document:account.result.document ? {...account.result.document,records:reads.records.result ?? {}} : null,outbox:reads.outbox.result ?? [],attempt:reads.attempts.result,conflict:reads.conflicts.result,recovery:reads.recovery.result ?? []} as LocalState
        try {
          if(state.document) validateDocument(state.document,this.validators,false)
          if(state.base) {if(typeof state.base.fileId !== 'string') throw new StorageError('local','Referência remota inválida.');validateDocument(state.base.document,this.validators)}
          if(state.attempt) {validateDocument(state.attempt.candidate,this.validators);if(!uuid(state.attempt.id)||!Array.isArray(state.attempt.operationIds)||!state.attempt.operationIds.every(uuid)) throw new StorageError('local','Tentativa local inválida.')}
          if(state.conflict) {validateDocument(state.conflict.local,this.validators,false);validateDocument(state.conflict.remote.document,this.validators);if(!Array.isArray(state.conflict.keys)) throw new StorageError('local','Conflito local inválido.')}
          for(const op of state.outbox) if(!uuid(op.id)||!Array.isArray(op.mutations)||op.mutations.some(m=>!m||typeof m.key!=='string'||!m.after||!uuid(m.after.revision)||!(m.before===null||uuid(m.before?.revision)))) throw new StorageError('local','Fila local inválida.')
          if(!state.document&&state.outbox.length) throw new StorageError('local','Fila sem documento local.')
        } catch(error) {reject(error);return}
        if(!Number.isSafeInteger(state.revision)||!Array.isArray(state.outbox)||!Array.isArray(state.recovery)) {reject(new StorageError('local','Armazenamento local inválido. A recuperação não apagou os dados.'));return}
        resolve(state)
      }
    })
  }
  async replace(owner: string, expectedRevision: number, next: LocalState): Promise<LocalState> {
    if(!owner) throw new StorageError('expired','Entre novamente para salvar seus dados.')
    const db=await this.open()
    return new Promise((resolve,reject)=>{
      const tx=db.transaction(stores,'readwrite')
      let failure: Error | undefined
      const previousOutbox=tx.objectStore('outbox').get(owner)
      const request=tx.objectStore('accounts').get(owner)
      let committed: LocalState
      request.onsuccess=()=>{
        try {
        if((request.result?.revision ?? 0)!==expectedRevision) {failure=new StorageError('conflict','Os dados locais mudaram em outra operação. Releia antes de salvar.');tx.abort();return}
        committed={...next,revision:expectedRevision+1}
        const {outbox,attempt,conflict,recovery,document,...account}=committed
        tx.objectStore('accounts').put({...account,document:document ? {...document,records:{}} : null},owner)
        tx.objectStore('records').put(document?.records ?? {},owner)
        tx.objectStore('outbox').put(outbox,owner)
        tx.objectStore('recovery').put(recovery,owner)
        if(attempt) tx.objectStore('attempts').put(attempt,owner);else tx.objectStore('attempts').delete(owner)
        if(conflict) tx.objectStore('conflicts').put(conflict,owner);else tx.objectStore('conflicts').delete(owner)
        } catch { failure=new StorageError('local','A transação local falhou. Nenhuma alteração foi confirmada.');tx.abort() }
      }
      tx.onerror=tx.onabort=()=>reject(failure ?? new StorageError('local','Não foi possível salvar neste dispositivo. A alteração não foi confirmada.'))
      tx.oncomplete=()=>{
        const changed = request.result?.document?.revision !== committed.document?.revision || !equal(previousOutbox.result ?? [], committed.outbox)
        if(changed) this.channel?.postMessage('changed')
        resolve(committed)
      }
    })
  }
  async close() {const db=await this.opening;db?.close();this.opening=undefined;this.channel?.close();this.channel=undefined}
}
