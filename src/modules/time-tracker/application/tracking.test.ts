import { analytics } from '../domain/analytics'
import { IDBFactory, IDBObjectStore } from 'fake-indexeddb'
import { expect, it, vi } from 'vitest'
import { IndexedDbRepository } from '../adapters/indexeddb'
import { DocumentCodec } from '../adapters/codec'
import { civilTime as time } from '../adapters/civil-time'
import { copy, emptyDocument } from '../domain/document'
import { keyOf, type RecordVersion } from '../domain/model'
import { entryData, timeEntries, trackingRules } from '../domain/tracking'
import { ActivityService } from './activities'
import { TimeTrackerController } from './controller'
import { emptyLocal, type RemoteSnapshot } from './ports'
import { TrackingService, type TrackingCommand } from './tracking'

const id=(n:number)=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`
let nextSerial=100
async function fixture(shared={snapshot:null as RemoteSnapshot|null}, empty=false) {
  const rules=trackingRules(time), factory=new IDBFactory(), repository=new IndexedDbRepository(factory,undefined,rules.validators)
  const category:RecordVersion={kind:'category',id:id(1),revision:id(2),payloadVersion:1,payload:{name:'Pessoal'}}
  const activity:RecordVersion={kind:'activity',id:id(3),revision:id(4),payloadVersion:1,payload:{name:'Estudar',categoryId:id(1),criterion:'Duration',modality:'Daily Task',status:'Active'}}
  const doc=emptyDocument(id(5),id(6));doc.records={[keyOf(category)]:category,[keyOf(activity)]:activity}
  if(!empty) await repository.replace('A',0,{...emptyLocal(),document:doc})
  let now=Date.parse('2027-01-02T12:00:00.123Z'),connected=false,owner='A',lost=false
  const runtime={id:()=>id(nextSerial++),now:()=>now,active:()=>true,online:()=>true,schedule:()=>()=>{},exclusive:async<T,>(_o:string,fn:()=>Promise<T>)=>fn()}
  const writes=vi.fn(async(document:typeof doc)=>{shared.snapshot={fileId:'file',document:copy(document)};if(lost){lost=false;throw Error('resposta perdida')}})
  const controller=new TimeTrackerController(repository,{available:()=>connected,subscribe:()=>()=>{}},()=>({load:async()=>copy(shared.snapshot),reserveId:async()=>'file',save:writes}),runtime,()=>owner,rules)
  await controller.activate()
  const service=new TrackingService(controller,time,runtime.id,runtime.now),activities=new ActivityService(controller,runtime.id,runtime.now)
  const execute=async(c:TrackingCommand)=>{const s=await controller.readLocal();return service.execute(c,s.revision)}
  const state=()=>controller.readLocal()
  return {factory,repository,controller,service,activities,execute,state,shared,writes,rules,now:(value:string)=>{now=Date.parse(value)},sync:async(lose=false)=>{connected=true;lost=lose;await controller.sync()},logout:()=>{owner='';controller.clear()}}
}
it('faz check-in/out, retoma e conserva precisão, campos compatíveis e no-op',async()=>{
  const f=await fixture(),start=await f.execute({action:'start',activityId:id(3)})
  expect(entryData(start!).startedAt).toBe('2027-01-02T12:00:00.123Z')
  await expect(f.execute({action:'start',activityId:id(3)})).rejects.toThrow(/Estudar/)
  f.now('2027-01-02T13:00:00.456Z');await f.execute({action:'stop',id:start!.id})
  const before=await f.state();await f.execute({action:'correct',id:start!.id})
  expect(await f.state()).toEqual(before)
  const corrected=await f.execute({action:'correct',id:start!.id,endedAt:'2027-01-02T13:00:00.000Z'})
  expect(corrected!.payload.startedAt).toBe(start!.payload.startedAt)
  const withExtension={...corrected!,revision:id(900),payload:{...corrected!.payload,annotation:{retained:true}}}
  const current=await f.state();await f.controller.commit(current.revision,[{key:keyOf(withExtension),before:corrected!,after:withExtension}])
  await f.execute({action:'correct',id:start!.id,endedAt:'2027-01-02T13:00:00.100Z'})
  expect((await f.state()).document!.records[keyOf(start!)].payload.annotation).toEqual({retained:true})
  await f.execute({action:'start',activityId:id(3)})
  expect(timeEntries((await f.state()).document!.records)).toHaveLength(2)
  const codec=new DocumentCodec(f.rules.validators),doc=(await f.state()).document!
  expect(codec.parse(codec.encode(doc))).toEqual(doc)
  const reopened=new IndexedDbRepository(f.factory,undefined,f.rules.validators)
  expect((await reopened.read('A')).document).toEqual(doc);expect((await reopened.read('B')).document).toBeNull()
  await reopened.close();await f.repository.close()
})
it.each([
  {startedAt:'2027-01-03T00:00:00.000Z',endedAt:'2027-01-03T01:00:00.000Z'},
  {startedAt:'2027-01-02T09:00:00.000Z',endedAt:'2027-01-02T13:00:00.000Z'},
  {startedAt:'2027-01-02T09:00:00.000Z',endedAt:'2027-01-02T09:00:00.000Z'},
  {startedAt:'2027-01-02T09:00:00.000Z',endedAt:'2027-01-02T08:00:00.000Z'},
])('rejeita intervalo inválido sem efeitos: %j',async(fields)=>{
  const f=await fixture(),before=await f.state()
  await expect(f.execute({action:'createClosed',activityId:id(3),...fields})).rejects.toThrow()
  expect(await f.state()).toEqual(before);await f.repository.close()
})
it('detecta conflito fora da tela, aceita adjacência e impede correção concorrente',async()=>{
  const f=await fixture(),one=await f.execute({action:'createClosed',activityId:id(3),startedAt:'2027-01-01T09:00:00.000Z',endedAt:'2027-01-01T10:00:00.000Z'})
  await expect(f.execute({action:'createClosed',activityId:id(3),startedAt:'2027-01-01T09:30:00.000Z',endedAt:'2027-01-01T10:30:00.000Z'})).rejects.toThrow(/Estudar/)
  await f.execute({action:'createClosed',activityId:id(3),startedAt:'2027-01-01T10:00:00.000Z',endedAt:'2027-01-01T11:00:00.000Z'})
  const baseline=f.controller.getCatalog()!
  await expect(f.execute({action:'correct',id:one!.id,endedAt:'2027-01-01T10:01:00.000Z'})).rejects.toThrow(/sobrepostos/)
  await f.execute({action:'correct',id:one!.id,startedAt:'2027-01-01T08:59:00.000Z'})
  await expect(f.service.execute({action:'correct',id:one!.id},baseline.revision,baseline)).rejects.toThrow(/mudaram/)
  await f.repository.close()
})
it('aceita baseline com mudança só de metadados e protege duas abas iniciando',async()=>{
  const f=await fixture(),base=f.controller.getCatalog()!,s=await f.state()
  await f.repository.replace('A',s.revision,{...s,retries:2})
  await f.service.execute({action:'start',activityId:id(3)},base.revision,base)
  await expect(f.service.execute({action:'start',activityId:id(3)},base.revision,base)).rejects.toThrow(/mudaram/)
  expect(timeEntries((await f.state()).document!.records)).toHaveLength(1);await f.repository.close()
})
it('preserva tudo quando a transação local aborta, inclusive em exclusão de aberto',async()=>{
  const f=await fixture(),entry=await f.execute({action:'start',activityId:id(3)}),before=await f.state(),original=IDBObjectStore.prototype.put
  const spy=vi.spyOn(IDBObjectStore.prototype,'put').mockImplementation(function(this:IDBObjectStore,...args:Parameters<typeof original>){if(this.name==='outbox')throw Error('quota');return original.apply(this,args)})
  await expect(f.execute({action:'delete',id:entry!.id,confirmed:true})).rejects.toThrow(/transação/)
  spy.mockRestore();expect(await f.state()).toEqual(before);await f.repository.close()
})
it('corrige/exclui Completed sem reativar e bloqueia entradas novas até por commit',async()=>{
  const f=await fixture(),entry=await f.execute({action:'createClosed',activityId:id(3),startedAt:'2027-01-01T09:00:00.123Z',endedAt:'2027-01-01T10:00:00.456Z'})
  let state=await f.state();await f.activities.execute({action:'complete',kind:'activity',id:id(3)},state.revision)
  await expect(f.execute({action:'start',activityId:id(3)})).rejects.toThrow(/Reative/)
  await expect(f.execute({action:'createClosed',activityId:id(3),startedAt:'2027-01-01T07:00:00.000Z',endedAt:'2027-01-01T08:00:00.000Z'})).rejects.toThrow(/Reative/)
  const revised=await f.execute({action:'correct',id:entry!.id,endedAt:'2027-01-01T10:01:00.000Z'})
  await expect(f.execute({action:'delete',id:entry!.id,confirmed:false})).rejects.toThrow(/novamente/)
  const tombstone=await f.execute({action:'delete',id:entry!.id,confirmed:true})
  expect(tombstone!.previousRevision).toBe(revised!.revision);expect(tombstone!.payload).toEqual(revised!.payload)
  state=await f.state();expect(state.document!.records[`activity:${id(3)}`].payload.status).toBe('Completed')
  const bypass={...entry!,id:id(999),revision:id(998)}
  await expect(f.controller.commit(state.revision,[{key:keyOf(bypass),before:null,after:bypass}])).rejects.toThrow(/Reative/)
  await f.repository.close()
})
it('recupera check-in em B e checkout em A, incluindo relógio receptor atrasado',async()=>{
  const a=await fixture(),opened=await a.execute({action:'start',activityId:id(3)});await a.sync()
  const b=await fixture(a.shared,true);b.now('2027-01-02T11:59:00.000Z');await b.sync()
  expect((await b.state()).document!.records[keyOf(opened!)]).toEqual(opened)
  b.now('2027-01-03T13:00:00.000Z');await b.execute({action:'stop',id:opened!.id});await b.sync();await a.sync()
  expect((await a.state()).document!.records[keyOf(opened!)].payload.endedAt).toBe('2027-01-03T13:00:00.000Z')
  expect(timeEntries((await a.state()).document!.records)).toHaveLength(1)
  await a.repository.close();await b.repository.close()
})
it('reconhece resposta perdida e tombstone confirmado contra cópia antiga',async()=>{
  const a=await fixture(),e=await a.execute({action:'createClosed',activityId:id(3),startedAt:'2027-01-01T09:00:00.000Z',endedAt:'2027-01-01T10:00:00.000Z'})
  await a.sync(true);expect((await a.state()).outbox).toHaveLength(1)
  await a.sync();expect(a.writes).toHaveBeenCalledTimes(1)
  const b=await fixture(a.shared,true);await b.sync()
  await a.execute({action:'delete',id:e!.id,confirmed:true});await a.sync();await b.sync()
  expect((await b.state()).document!.records[keyOf(e!)].deleted).toBe(true)
  expect(timeEntries((await b.state()).document!.records)).toEqual([])
  await a.repository.close();await b.repository.close()
})
it.each(['two-open','overlap','edit-delete','complete-start'] as const)('preserva conflito %s, rejeita seleção inválida e resolve manualmente',async(kind)=>{
  const a=await fixture()
  let entry:RecordVersion|undefined
  if(kind==='edit-delete')entry=await a.execute({action:'createClosed',activityId:id(3),startedAt:'2027-01-01T09:00:00.000Z',endedAt:'2027-01-01T10:00:00.000Z'})
  else await a.execute({action:'createClosed',activityId:id(3),startedAt:'2026-12-01T09:00:00.000Z',endedAt:'2026-12-01T10:00:00.000Z'})
  await a.sync();const b=await fixture(a.shared,true);await b.sync()
  if(kind==='two-open'){await a.execute({action:'start',activityId:id(3)});await b.execute({action:'start',activityId:id(3)})}
  if(kind==='overlap'){await a.execute({action:'createClosed',activityId:id(3),startedAt:'2027-01-01T09:00:00.000Z',endedAt:'2027-01-01T10:00:00.000Z'});await b.execute({action:'createClosed',activityId:id(3),startedAt:'2027-01-01T09:30:00.000Z',endedAt:'2027-01-01T10:30:00.000Z'})}
  if(kind==='edit-delete'){await a.execute({action:'delete',id:entry!.id,confirmed:true});await b.execute({action:'correct',id:entry!.id,endedAt:'2027-01-01T10:01:00.000Z'})}
  if(kind==='complete-start'){const s=await a.state();await a.activities.execute({action:'complete',kind:'activity',id:id(3)},s.revision);await b.execute({action:'start',activityId:id(3)})}
  await a.sync();const writes=b.writes.mock.calls.length;await b.sync()
  expect(b.writes).toHaveBeenCalledTimes(writes);expect((await b.state()).conflict).toBeDefined()
  await b.controller.activate();const conflict=(await b.state()).conflict!
  const choices=Object.fromEntries(conflict.keys.map(key=>[key,'remote' as const]))
  if(kind==='two-open'||kind==='overlap') {
    const invalid=Object.fromEntries(conflict.keys.map(key=>[key,conflict.local.records[key]?'local' as const:'remote' as const]))
    await expect(b.controller.resolve(invalid,true)).rejects.toThrow(/simultâneas|sobrepostos/)
    expect((await b.state()).conflict).toEqual(conflict)
  }
  if(kind==='edit-delete')await expect(b.controller.resolve(choices)).rejects.toThrow(/novamente/)
  await b.controller.resolve(choices,true);await b.sync()
  expect((await b.state()).conflict).toBeUndefined();expect((await b.state()).recovery.length).toBeGreaterThan(0)
  await a.repository.close();await b.repository.close()
})
it('sem base confiável preserva tombstone e cópia antiga como conflito, sem ressurreição',async()=>{
  const a=await fixture(),e=await a.execute({action:'createClosed',activityId:id(3),startedAt:'2027-01-01T09:00:00.000Z',endedAt:'2027-01-01T10:00:00.000Z'});await a.sync()
  const b=await fixture(a.shared,true);await b.sync();const old=await b.state()
  await b.repository.replace('A',old.revision,{...old,base:null})
  await a.execute({action:'delete',id:e!.id,confirmed:true});await a.sync();await b.sync()
  expect((await b.state()).conflict).toBeDefined();expect(a.shared.snapshot!.document.records[keyOf(e!)].deleted).toBe(true)
  await a.repository.close();await b.repository.close()
})
it('uma edição durante resposta remota permanece pendente após confirmação anterior',async()=>{
  const f=await fixture(),e=await f.execute({action:'start',activityId:id(3)})
  let finish!:()=>void
  f.writes.mockImplementationOnce(async document=>{f.shared.snapshot={fileId:'file',document:copy(document)};await new Promise<void>(resolve=>{finish=resolve})})
  const sending=f.sync();await vi.waitFor(()=>expect(finish).toBeDefined())
  f.now('2027-01-02T13:00:00.000Z');await f.execute({action:'stop',id:e!.id});finish();await sending
  expect((await f.state()).outbox).toHaveLength(1);await f.sync();expect((await f.state()).outbox).toHaveLength(0)
  expect(f.shared.snapshot!.document.records[keyOf(e!)].payload.endedAt).toBe('2027-01-02T13:00:00.000Z');await f.repository.close()
})
it('isola logout e não expõe catálogo ou comando à nova identidade',async()=>{
  const f=await fixture();await f.execute({action:'start',activityId:id(3)});f.logout()
  expect(f.controller.getCatalog()).toBeUndefined();await expect(f.state()).rejects.toThrow(/Entre/);await f.repository.close()
})

it('analytics recalcula após comandos reais sem enfileirar escrita de consulta',async()=>{
 const f=await fixture()
 const e=await f.execute({action:'createClosed',activityId:id(3),startedAt:'2027-01-02T09:00:00.000Z',endedAt:'2027-01-02T10:00:00.000Z'})
 const report=async()=>{const before=await f.state();const result=analytics(before.document!.records,'2027-01-02','day','UTC','2027-01-02T12:00:00.123Z',time);expect(await f.state()).toEqual(before);expect(f.writes).not.toHaveBeenCalled();return result}
 expect((await report()).total.real).toBe(3600000)
 await f.execute({action:'correct',id:e!.id,endedAt:'2027-01-02T10:30:00.000Z'})
 expect((await report()).total.real).toBe(5400000)
 let revision=(await f.state()).revision
 await f.activities.execute({action:'save',kind:'category',fields:{name:'Outra'}},revision)
 const category=Object.values((await f.state()).document!.records).find(r=>r.kind==='category'&&r.payload.name==='Outra')!
 revision=(await f.state()).revision
 await f.activities.execute({action:'save',kind:'activity',id:id(3),fields:{name:'Estudar',categoryId:category.id,criterion:'Frequency',modality:'Daily Task'}},revision)
 expect((await report()).rows[0]).toMatchObject({categoryId:category.id,criterion:'Frequency',metrics:{real:5400000}})
 const state=await f.state();await f.activities.execute({action:'complete',kind:'activity',id:id(3)},state.revision)
 expect((await report()).total.real).toBe(5400000)
 await f.execute({action:'delete',id:e!.id,confirmed:true})
 expect((await report()).total.real).toBe(0)
 await f.repository.close()
})
