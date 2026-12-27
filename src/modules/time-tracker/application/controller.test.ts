import { afterEach, describe, expect, it, vi } from 'vitest'
import { TimeTrackerController } from './controller'
import { copy } from '../domain/document'
import { keyOf, StorageError, type Document, type RecordVersion } from '../domain/model'
import { emptyLocal, type LocalState, type RemoteSnapshot, type SyncRuntime, type TimeTrackerRemoteStore, type TimeTrackerRepository } from './ports'
const id=(n:number)=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`
class MemoryRepository implements TimeTrackerRepository {
  states=new Map<string,LocalState>()
  async read(owner:string){return copy(this.states.get(owner)??emptyLocal())}
  async replace(owner:string,expected:number,next:LocalState){if((this.states.get(owner)?.revision??0)!==expected) throw new StorageError('conflict','stale');const saved=copy({...next,revision:expected+1});this.states.set(owner,saved);return copy(saved)}
}
const row=(kind:string,n:number,payload:RecordVersion['payload']):RecordVersion=>({kind,id:id(n),revision:id(n+100),payloadVersion:1,payload})
const category=row('category',1,{name:'Pessoal'})
const activity=row('activity',2,{name:'Estudar',categoryId:category.id,criterion:'Duration',modality:'Daily Task',status:'Active'})
const entry=(n:number,start:string,end:string|null)=>row('time-entry',n,{activityId:activity.id,startedAt:start,endedAt:end})
function setup(repository:TimeTrackerRepository=new MemoryRepository(),shared:{snapshot:RemoteSnapshot|null}={snapshot:null}) {
  let serial=1000,owner='A',connected=true,fail=false,lost=false
  const writes=vi.fn(async(document:Document,fileId:string)=>{shared.snapshot={fileId,document:copy(document)};if(lost){lost=false;throw new StorageError('network','resposta perdida')}})
  const load=vi.fn(async()=>{if(fail) throw new StorageError('network','offline');return copy(shared.snapshot)})
  const store:TimeTrackerRemoteStore={load,reserveId:vi.fn(async()=>'reserved-id'),save:writes}
  const runtime:SyncRuntime={id:()=>id(serial++),now:()=>Date.now(),active:()=>true,online:()=>true,schedule(fn,delay){const timer=setTimeout(fn,delay);return()=>clearTimeout(timer)},exclusive:async(_owner,fn)=>fn()}
  const access={available:(expected:string)=>connected&&expected===owner,subscribe:()=>()=>{}}
  const controller=new TimeTrackerController(repository,access,()=>store,runtime,()=>owner||undefined)
  return {controller,repository,shared,writes,load,store,runtime,setOwner:(v:string)=>{owner=v},disconnect:()=>{connected=false},fail:(v:boolean)=>{fail=v},lose:()=>{lost=true}}
}
async function boot(f:ReturnType<typeof setup>) {await f.controller.activate();await f.controller.sync();await f.controller.initialize();expect(f.controller.getSnapshot().phase).toBe('synced')}
async function add(f:ReturnType<typeof setup>,...records:RecordVersion[]) {const s=await f.controller.readLocal();return f.controller.commit(s.revision,records.map(after=>({key:keyOf(after),before:s.document!.records[keyOf(after)]??null,after})))}
afterEach(()=>vi.useRealTimers())
describe('coordenador durável Time Tracker',()=>{
  it('lê sem criar, inicializa somente por ação e não escreve novamente sem alteração',async()=>{
    vi.useFakeTimers();const f=setup();await f.controller.activate();await f.controller.sync()
    expect(f.writes).not.toHaveBeenCalled();expect(f.controller.getSnapshot().canInitialize).toBe(true)
    await f.controller.initialize();expect(f.writes).toHaveBeenCalledTimes(1)
    expect(f.shared.snapshot!.document.records).toEqual({});await f.controller.sync();expect(f.writes).toHaveBeenCalledTimes(1)
    f.controller.deactivate()
  })
  it('preserva operação após falha, refresh e resposta perdida sem segundo envio',async()=>{
    vi.useFakeTimers();const f=setup();await boot(f);await add(f,category,activity);f.lose();await f.controller.sync()
    const pending=await f.controller.readLocal();expect(pending.outbox).toHaveLength(1);expect(pending.attempt?.sent).toBe(true)
    f.controller.deactivate();const restored=setup(f.repository,f.shared);await restored.controller.activate();await restored.controller.sync()
    expect(restored.writes).not.toHaveBeenCalled();expect((await restored.controller.readLocal()).outbox).toEqual([])
    expect(restored.shared.snapshot!.document.records).toHaveProperty(keyOf(activity));restored.controller.deactivate()
  })
  it('restaura dados e pendências sem autorização Drive',async()=>{
    vi.useFakeTimers();const f=setup();await boot(f);await add(f,category);f.controller.deactivate()
    const restored=setup(f.repository,f.shared);restored.disconnect();await restored.controller.activate();await restored.controller.sync()
    expect(restored.load).not.toHaveBeenCalled();expect(restored.controller.getSnapshot()).toMatchObject({local:'ready',pending:1,connected:false})
    restored.controller.deactivate()
  })
  it('mescla alterações independentes em dispositivos sequenciais e recupera aberto',async()=>{
    vi.useFakeTimers();const shared={snapshot:null as RemoteSnapshot|null};const a=setup(undefined,shared);await boot(a);await add(a,category,activity);await a.controller.sync()
    const b=setup(undefined,shared);await b.controller.activate();await b.controller.sync()
    await add(a,row('category',8,{name:'Trabalho'}));await add(b,entry(3,'2026-12-26T10:00:00Z',null));await a.controller.sync();await b.controller.sync()
    expect(shared.snapshot!.document.records[keyOf(entry(3,'',null))].payload.endedAt).toBe(null)
    expect(shared.snapshot!.document.records).toHaveProperty(keyOf(row('category',8,{})))
    expect(b.controller.getSnapshot().phase).toBe('synced');a.controller.deactivate();b.controller.deactivate()
  })
  it('detecta dois abertos entre registros distintos e não publica estado inválido',async()=>{
    vi.useFakeTimers();const shared={snapshot:null as RemoteSnapshot|null};const a=setup(undefined,shared);await boot(a);await add(a,category,activity);await a.controller.sync()
    const b=setup(undefined,shared);await b.controller.activate();await b.controller.sync()
    await add(a,entry(3,'2026-12-26T10:00:00Z',null));await add(b,entry(4,'2026-12-26T11:00:00Z',null));await a.controller.sync();await b.controller.sync()
    expect(b.writes).not.toHaveBeenCalled();expect(b.controller.getSnapshot().phase).toBe('conflict')
    expect((await b.controller.readLocal()).conflict).toBeDefined();a.controller.deactivate();b.controller.deactivate()
  })
  it('preserva divergências após refresh e aplica seleção manual sem perder mudanças independentes',async()=>{
    vi.useFakeTimers();const shared={snapshot:null as RemoteSnapshot|null};const a=setup(undefined,shared);await boot(a);await add(a,category);await a.controller.sync()
    const b=setup(undefined,shared);await b.controller.activate();await b.controller.sync()
    await add(a,{...category,revision:id(40),payload:{name:'Casa'}})
    await add(b,{...category,revision:id(41),payload:{name:'Pessoal B'}},row('category',8,{name:'Trabalho'}))
    await a.controller.sync();await b.controller.sync();expect(b.controller.getSnapshot().phase).toBe('conflict');b.controller.deactivate()
    const restored=setup(b.repository,shared);await restored.controller.activate();expect(restored.controller.getSnapshot().phase).toBe('conflict')
    await restored.controller.resolve({[keyOf(category)]:'local'});await restored.controller.sync()
    expect(shared.snapshot!.document.records[keyOf(category)].payload.name).toBe('Pessoal B')
    expect(shared.snapshot!.document.records).toHaveProperty('category:'+id(8));a.controller.deactivate();restored.controller.deactivate()
  })
  it('não usa dados de A após troca para B durante leitura',async()=>{
    vi.useFakeTimers();const f=setup();await boot(f)
    let release!:(value:RemoteSnapshot)=>void
    f.load.mockImplementationOnce(()=>new Promise(resolve=>{release=resolve}))
    const sending=f.controller.sync();await vi.waitFor(()=>expect(release).toBeDefined())
    f.setOwner('B');f.controller.clear();release(f.shared.snapshot!);await sending
    expect(f.controller.getSnapshot().snapshot).toBeUndefined();expect(f.controller.getSnapshot().pending).toBe(0);f.controller.deactivate()
  })
  it('mantém novas edições feitas durante o envio',async()=>{
    vi.useFakeTimers();const f=setup();await boot(f);await add(f,category)
    let finish!:()=>void
    f.writes.mockImplementationOnce(async(document,fileId)=>{f.shared.snapshot={fileId,document:copy(document)};await new Promise<void>(resolve=>{finish=resolve})})
    const sending=f.controller.sync();await vi.waitFor(()=>expect(finish).toBeDefined());await add(f,activity);finish();await sending
    expect((await f.controller.readLocal()).outbox).toHaveLength(1)
    await f.controller.sync();expect((await f.controller.readLocal()).outbox).toHaveLength(0);f.controller.deactivate()
  })
  it('falha da confirmação local conserva lote para reconhecer no próximo ciclo',async()=>{
    vi.useFakeTimers();const repository=new MemoryRepository();const f=setup(repository);await boot(f);await add(f,category)
    const original=repository.replace.bind(repository),replace=vi.spyOn(repository,'replace')
    replace.mockImplementation(async(owner,expected,next)=>{if(next.lastConfirmedAt&&next.outbox.length===0&&next.document?.records[keyOf(category)]) throw new StorageError('local','quota');return original(owner,expected,next)})
    await f.controller.sync();expect((await f.controller.readLocal()).outbox).toHaveLength(1)
    replace.mockRestore();const writes=f.writes.mock.calls.length;await f.controller.sync();expect(f.writes).toHaveBeenCalledTimes(writes);expect((await f.controller.readLocal()).outbox).toHaveLength(0);f.controller.deactivate()
  })
  it('backoff persiste e encerra retentativas após cinco falhas',async()=>{
    vi.useFakeTimers();const f=setup();await boot(f);await add(f,category);f.fail(true)
    for(let i=0;i<5;i++) await f.controller.sync()
    expect((await f.controller.readLocal()).retries).toBe(5);const calls=f.load.mock.calls.length
    await vi.advanceTimersByTimeAsync(120000);expect(f.load).toHaveBeenCalledTimes(calls);f.controller.deactivate()
  })
  it('um commit composto inválido não grava parcialmente',async()=>{
    vi.useFakeTimers();const f=setup();await boot(f);const before=await f.controller.readLocal()
    await expect(add(f,activity,entry(3,'2026-12-26T10:00:00Z',null))).rejects.toThrow(/categoria/)
    expect(await f.controller.readLocal()).toEqual(before);f.controller.deactivate()
  })
  it('recibos não reconhecem payload adulterado com a mesma revisão',async()=>{
    vi.useFakeTimers();const f=setup();await boot(f);await add(f,category);f.lose();await f.controller.sync()
    f.shared.snapshot!.document.records[keyOf(category)].payload.name='adulterado'
    await f.controller.sync();expect((await f.controller.readLocal()).outbox).toHaveLength(1);expect(f.controller.getSnapshot().phase).toBe('conflict');f.controller.deactivate()
  })
})
it('reconhece resposta perdida mesmo depois de revisão posterior do mesmo registro',async()=>{
  vi.useFakeTimers();const shared={snapshot:null as RemoteSnapshot|null};const a=setup(undefined,shared);await boot(a);await add(a,category);a.lose();await a.controller.sync()
  const b=setup(undefined,shared);await b.controller.activate();await b.controller.sync()
  await add(b,{...category,revision:id(60),payload:{name:'Categoria revisada'}});await b.controller.sync()
  const writes=a.writes.mock.calls.length;await a.controller.sync()
  expect(a.writes).toHaveBeenCalledTimes(writes);expect((await a.controller.readLocal()).outbox).toHaveLength(0)
  expect((await a.controller.readLocal()).document!.records[keyOf(category)].payload.name).toBe('Categoria revisada');a.controller.deactivate();b.controller.deactivate()
})
it('exclusão explícita não ressuscita em dispositivo com base antiga',async()=>{
  vi.useFakeTimers();const shared={snapshot:null as RemoteSnapshot|null};const a=setup(undefined,shared);await boot(a);await add(a,category);await a.controller.sync()
  const b=setup(undefined,shared);await b.controller.activate();await b.controller.sync()
  await add(a,{...category,deleted:true,previousRevision:category.revision,revision:id(61)});await a.controller.sync();await b.controller.sync()
  expect((await b.controller.readLocal()).document!.records[keyOf(category)].deleted).toBe(true);expect(b.writes).not.toHaveBeenCalled();a.controller.deactivate();b.controller.deactivate()
})
