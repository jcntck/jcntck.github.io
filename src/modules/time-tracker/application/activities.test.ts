import { expect,it } from 'vitest'
import { ActivityService } from './activities'
import { TimeTrackerController } from './controller'
import { emptyLocal,type LocalState } from './ports'
import { copy,emptyDocument } from '../domain/document'
import { guardAction,nameInput,requireActive,validatePeriods,validateTransition } from '../domain/activities'
import { type RecordVersion } from '../domain/model'
const id=(n:number)=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`
async function fixture() {
 let serial=100,owner='A';let state:LocalState={...emptyLocal(),document:emptyDocument(id(1),id(2))}
 const repository={read:async()=>copy(state),replace:async(_o:string,rev:number,next:LocalState)=>{expect(rev).toBe(state.revision);state=copy({...next,revision:rev+1});return copy(state)}}
 const runtime={id:()=>id(serial++),now:()=>Date.parse('2026-12-27T12:00:00Z'),active:()=>false,online:()=>false,schedule:()=>()=>{},exclusive:async<T>(_o:string,fn:()=>Promise<T>)=>fn()}
 const controller=new TimeTrackerController(repository,{available:()=>false,subscribe:()=>()=>{}},()=>{throw Error('no network')},runtime,()=>owner)
 await controller.activate()
 const service=new ActivityService(controller,runtime.id,runtime.now)
 const execute=async(command:Parameters<ActivityService['execute']>[0])=>service.execute(command,state.revision)
 await execute({action:'save',kind:'category',fields:{name:' Pessoal '}})
 const category=Object.values(state.document!.records)[0]
 return {controller,service,execute,category,state:()=>state,logout:()=>{owner='';controller.clear()}}
}
it('gerencia identidade, critério, conclusão, reativação e origem com outbox durável',async()=>{
 const f=await fixture();const fields={name:'Estudar',categoryId:f.category.id,criterion:'Duration' as const,modality:'Daily Task' as const}
 await f.execute({action:'save',kind:'activity',fields})
 const activity=Object.values(f.state().document!.records).find(r=>r.kind==='activity')!
 const command={action:'save' as const,kind:'activity' as const,id:activity.id,fields}
 const revision=f.state().revision
 await f.execute(command);expect(f.state().revision).toBe(revision)
 await f.execute({...command,fields:{...fields,criterion:'Frequency'}})
 expect(f.state().document!.records[`activity:${activity.id}`].payload.criterion).toBe('Frequency')
 await expect(f.execute({...command,fields:{...fields,modality:'Time Block',flexibility:'Fixed'}})).rejects.toThrow(/imutável/)
 await f.execute({action:'complete',kind:'activity',id:activity.id})
 await f.execute({action:'save',kind:'activity',fields,originId:activity.id})
 await expect(f.execute({action:'reactivate',kind:'activity',id:activity.id})).rejects.toThrow(/equivalentes/)
 const derived=Object.values(f.state().document!.records).find(r=>r.payload.originActivityId===activity.id)!
 await expect(f.execute({action:'delete',kind:'activity',id:activity.id})).rejects.toThrow(/vínculos/)
 await f.execute({action:'delete',kind:'activity',id:derived.id})
 await f.execute({action:'reactivate',kind:'activity',id:activity.id})
 expect(f.state().document!.records[`activity:${activity.id}`].payload.completionPeriods).toHaveLength(1)
 expect(f.state().outbox.length).toBeGreaterThan(0)
 await expect(f.service.execute(command,revision)).rejects.toThrow(/mudaram/)
 f.logout();await expect(f.controller.readLocal()).rejects.toThrow(/Entre/)
})
it('protege categorias, unicidade e valida nomes por ponto de código',async()=>{
 const f=await fixture();await expect(f.execute({action:'save',kind:'category',fields:{name:' PESSOAL '}})).rejects.toThrow(/equivalentes/)
 expect(nameInput(' 😀 '.repeat(60))).toBe('😀 '.repeat(60).trim())
 for(const value of ['', ' '.repeat(9),'a'.repeat(121)]) expect(()=>nameInput(value)).toThrow()
 await f.execute({action:'save',kind:'activity',fields:{name:'Ler',categoryId:f.category.id,criterion:'Duration',modality:'Daily Task'}})
 await expect(f.execute({action:'delete',kind:'category',id:f.category.id})).rejects.toThrow(/vínculos/)
})
it('aplica dependências futuras sem persistir formatos não suportados',()=>{
 const row:RecordVersion={kind:'activity',id:id(2),revision:id(3),payloadVersion:1,payload:{status:'Completed'}}
 expect(()=>requireActive(row)).toThrow(/Reative/)
 for(const [action,deps] of [['flexibility',{hasSchedules:true}],['complete',{hasUnresolvedFutureCommitments:true}],['delete',{hasOtherProtectedLinks:true}]] as const) expect(()=>guardAction(action,row,{}, {hasSchedules:false,hasOtherProtectedLinks:false,hasUnresolvedFutureCommitments:false,...deps})).toThrow()
 expect(()=>guardAction('complete',row,{})).not.toThrow()
 expect(()=>validatePeriods({completionPeriods:[{completedAt:'2026-01-02',reactivatedAt:'2026-01-01'}]})).toThrow()
})
it('muda critério e categoria preservando apontamentos e campos adicionais',async()=>{
 const f=await fixture();await f.execute({action:'save',kind:'activity',fields:{name:'Ler',categoryId:f.category.id,criterion:'Duration',modality:'Daily Task'}})
 const activity=Object.values(f.state().document!.records).find(r=>r.kind==='activity')!
 const entry:RecordVersion={kind:'time-entry',id:id(5),revision:id(6),payloadVersion:1,payload:{activityId:activity.id,startedAt:'2026-12-26T10:00:00Z',endedAt:'2026-12-26T11:00:00Z'}}
 await f.controller.commit(f.state().revision,[{key:`time-entry:${entry.id}`,before:null,after:entry}])
 await f.execute({action:'save',kind:'activity',id:activity.id,fields:{name:'Leitura',categoryId:f.category.id,criterion:'Frequency',modality:'Daily Task'}})
 expect(f.state().document!.records[`time-entry:${entry.id}`]).toEqual(entry)
 await expect(f.execute({action:'delete',kind:'activity',id:activity.id})).rejects.toThrow(/vínculos/)
 await f.execute({action:'complete',kind:'activity',id:activity.id})
 expect(f.state().document!.records[`time-entry:${entry.id}`]).toEqual(entry)
})
it('não confirma dados ou outbox quando a persistência aborta',async()=>{
 const f=await fixture();const initial=copy(f.state());const commit=f.controller.commit.bind(f.controller)
 f.controller.commit=async()=>{throw Error('transação abortada')}
 await expect(f.execute({action:'save',kind:'category',fields:{name:'Outra'}})).rejects.toThrow(/abortada/)
 expect(f.state()).toEqual(initial);f.controller.commit=commit
})
it('não devolve leitura tardia de uma conta cuja sessão foi limpa',async()=>{
 let release:(state:LocalState)=>void=()=>{}
 let delay=false
 const state={...emptyLocal(),document:emptyDocument(id(1),id(2))}
 const repository={read:async()=>delay?new Promise<LocalState>(resolve=>{release=resolve}):copy(state),replace:async()=>copy(state)}
 const controller=new TimeTrackerController(repository,{available:()=>false,subscribe:()=>()=>{}},()=>{throw Error('sem rede')},{id:()=>id(9),now:()=>0,active:()=>false,online:()=>false,schedule:()=>()=>{},exclusive:async<T>(_o:string,fn:()=>Promise<T>)=>fn()},()=> 'A')
 await controller.activate();delay=true
 const pending=controller.readLocal();controller.clear();release(copy(state))
 await expect(pending).rejects.toThrow(/encerrada|trocada/)
 expect(controller.getCatalog()).toBeUndefined()
})

it('preserva leitura de nomes legados extensos sem permitir novos nomes extensos',()=>{
 const row:RecordVersion={kind:'category',id:id(1),revision:id(2),payloadVersion:1,payload:{name:'x'.repeat(121)}}
 expect(()=>validateTransition(undefined,row)).not.toThrow()
 expect(()=>validateTransition(row,{...row,revision:id(3)})).not.toThrow()
 expect(()=>nameInput(row.payload.name)).toThrow()
})
it('aceita metadados de sincronização entre abrir formulário, ler e confirmar',async()=>{
 const f=await fixture(),catalog=f.controller.getCatalog()!
 f.state().revision++
 const original=f.controller.commit.bind(f.controller)
 f.controller.commit=async(...args)=>{f.state().revision++;return original(...args)}
 await f.service.execute({action:'save',kind:'activity',fields:{name:'Estudar',categoryId:f.category.id,criterion:'Duration',modality:'Daily Task'}},catalog.revision,catalog)
 expect(Object.values(f.state().document!.records).some(r=>r.payload.name==='Estudar')).toBe(true)
})
it('rejeita mudança cadastral ou documento diferente apesar de aceitar somente metadados',async()=>{
 const f=await fixture(),catalog=f.controller.getCatalog()!
 await f.execute({action:'save',kind:'category',fields:{name:'Nova categoria'}})
 const command={action:'save' as const,kind:'category' as const,fields:{name:'Outra'}}
 await expect(f.service.execute(command,catalog.revision,catalog)).rejects.toThrow(/mudaram/)
 const current=f.controller.getCatalog()!
 f.state().revision++
 await expect(f.service.execute(command,current.revision,{...current,documentId:id(999)})).rejects.toThrow(/mudaram/)
 const original=f.controller.commit.bind(f.controller)
 f.controller.commit=async(...args)=>{
   f.state().document!.records[`category:${f.category.id}`].payload.name='Alterada durante commit'
   f.state().revision++
   return original(...args)
 }
 await expect(f.service.execute(command,f.state().revision)).rejects.toThrow(/mudaram/)
 expect(Object.values(f.state().document!.records).some(r=>r.payload.name==='Outra')).toBe(false)
})
