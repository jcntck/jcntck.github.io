import { IDBFactory } from 'fake-indexeddb'
import { describe,expect,it } from 'vitest'
import { IndexedDbRepository } from './indexeddb'
import { emptyLocal } from '../application/ports'
describe('Repository IndexedDB',()=>{
  it('confirma integralmente, restaura após reabrir e isola contas',async()=>{
    const factory=new IDBFactory(), first=new IndexedDbRepository(factory)
    const initial=await first.read('A')
    const next=await first.replace('A',initial.revision,{...initial,retries:2,reservedFileId:'reserved',recovery:[{test:'preserved'}]})
    expect(next.revision).toBe(1)
    await first.close()
    const second=new IndexedDbRepository(factory)
    expect(await second.read('A')).toMatchObject({revision:1,retries:2,reservedFileId:'reserved',recovery:[{test:'preserved'}]})
    expect(await second.read('B')).toEqual(emptyLocal())
    await second.close()
  })
  it('rejeita revisão obsoleta sem modificar o estado',async()=>{
    const repository=new IndexedDbRepository(new IDBFactory())
    await repository.replace('A',0,{...emptyLocal(),retries:1})
    await expect(repository.replace('A',0,{...emptyLocal(),retries:9})).rejects.toMatchObject({code:'conflict'})
    expect((await repository.read('A')).retries).toBe(1)
    await repository.close()
  })
  it('não abre dados sem proprietário',async()=>{
    const repository=new IndexedDbRepository(new IDBFactory())
    await expect(repository.read('')).rejects.toMatchObject({code:'expired'})
    await expect(repository.replace('',0,emptyLocal())).rejects.toMatchObject({code:'expired'})
  })
})

it('um erro após enfileirar parte dos puts aborta todos os stores',async()=>{
  const { IDBObjectStore }=await import('fake-indexeddb')
  const { vi }=await import('vitest')
  const repository=new IndexedDbRepository(new IDBFactory())
  const original=IDBObjectStore.prototype.put
  const spy=vi.spyOn(IDBObjectStore.prototype,'put').mockImplementation(function(this:IDBObjectStore,...args:Parameters<typeof original>){
    if(this.name==='outbox') throw new DOMException('quota','QuotaExceededError')
    return original.apply(this,args)
  })
  await expect(repository.replace('A',0,{...emptyLocal(),retries:4})).rejects.toMatchObject({code:'local'})
  spy.mockRestore()
  expect(await repository.read('A')).toEqual(emptyLocal());await repository.close()
})
it('versão física futura não é apagada nem rebaixada',async()=>{
  const factory=new IDBFactory()
  await new Promise<void>((resolve,reject)=>{const request=factory.open('future',2);request.onsuccess=()=>{request.result.close();resolve()};request.onerror=()=>reject(request.error)})
  const repository=new IndexedDbRepository(factory,'future')
  await expect(repository.read('A')).rejects.toMatchObject({code:'local'})
  const version=await new Promise<number>(resolve=>{const request=factory.open('future');request.onsuccess=()=>{const version=request.result.version;request.result.close();resolve(version)}})
  expect(version).toBe(2)
})
it('cache incompleto não é transformado em estado vazio',async()=>{
  const factory=new IDBFactory(),repository=new IndexedDbRepository(factory)
  await repository.replace('A',0,emptyLocal());await repository.close()
  await new Promise<void>((resolve,reject)=>{const request=factory.open('my-hub-time-tracker');request.onsuccess=()=>{const db=request.result,tx=db.transaction('outbox','readwrite');tx.objectStore('outbox').delete('A');tx.oncomplete=()=>{db.close();resolve()};tx.onerror=()=>reject(tx.error)}})
  await expect(repository.read('A')).rejects.toThrow(/incompleto/);await repository.close()
})

describe.each(['memory','indexeddb'])('mesmo contrato transacional: %s',kind=>{
  it('preserva lote, reserva, outbox e recuperação após releitura',async()=>{
    const { copy,emptyDocument }=await import('../domain/document')
    const { StorageError }=await import('../domain/model')
    const states=new Map<string,ReturnType<typeof emptyLocal>>()
    const memory={async read(owner:string){return copy(states.get(owner)??emptyLocal())},async replace(owner:string,expected:number,next:ReturnType<typeof emptyLocal>){if((states.get(owner)?.revision??0)!==expected) throw new StorageError('conflict','stale');const saved=copy({...next,revision:expected+1});states.set(owner,saved);return saved}}
    const repository=kind==='memory'?memory:new IndexedDbRepository(new IDBFactory())
    const id='00000000-0000-4000-8000-000000000001',document=emptyDocument(id,id)
    const operation={id,mutations:[]},attempt={id,operationIds:[id],candidate:document,base:null,sent:true}
    await repository.replace('A',0,{...emptyLocal(),document,outbox:[operation],attempt,reservedFileId:'reserved',retries:3,nextAttemptAt:1234,recovery:[{keep:true}]})
    expect(await repository.read('A')).toMatchObject({revision:1,outbox:[operation],attempt,reservedFileId:'reserved',retries:3,nextAttemptAt:1234,recovery:[{keep:true}]})
    expect(await repository.read('B')).toEqual(emptyLocal())
    await expect(repository.replace('A',0,emptyLocal())).rejects.toMatchObject({code:'conflict'})
    if(repository instanceof IndexedDbRepository) await repository.close()
  })
})
