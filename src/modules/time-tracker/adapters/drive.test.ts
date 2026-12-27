import { describe,expect,it,vi } from 'vitest'
import { emptyDocument } from '../domain/document'
import { TimeTrackerDriveStore } from './drive'
import { DocumentCodec } from './codec'
const document=emptyDocument('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002')
const response=(data:unknown,status=200,headers?:HeadersInit)=>new Response(JSON.stringify(data),{status,headers})
describe('adapter Drive independente',()=>{
  it('descobre por marcador, percorre páginas e preserva extensões',async()=>{
    const extended={...document,extension:{keep:true}}
    const request=vi.fn().mockResolvedValueOnce(response({files:[],nextPageToken:'next'})).mockResolvedValueOnce(response({files:[{id:'file',webViewLink:'https://drive.google.com/file/d/file/view'}]})).mockResolvedValueOnce(response(extended))
    const store=new TimeTrackerDriveStore(request)
    expect((await store.load())?.document).toEqual(extended)
    expect(request.mock.calls[0][0]).toContain('time-tracker-v1');expect(request.mock.calls[1][0]).toContain('pageToken=next')
  })
  it.each([{files:[{id:'a'},{id:'b'}]},{files:[],incompleteSearch:true},{files:[],nextPageToken:2}])('bloqueia descoberta ambígua/incompleta %j',async data=>{
    const store=new TimeTrackerDriveStore(async()=>response(data));await expect(store.load()).rejects.toMatchObject({code:'ambiguous'})
  })
  it('não recria documento conhecido desaparecido',async()=>{
    const store=new TimeTrackerDriveStore(async()=>response({files:[]}))
    await expect(store.load({fileId:'file',document})).rejects.toMatchObject({code:'remote'})
  })
  it('reserva ID antes de criar e identifica o documento separado',async()=>{
    const request=vi.fn(async()=>response({ids:['reserved']})),metrics=vi.fn(),store=new TimeTrackerDriveStore(request,undefined,metrics)
    expect(await store.reserveId()).toBe('reserved');await store.save(document,'reserved',true)
    const init=request.mock.calls[1] as unknown as [string,RequestInit]
    expect(init[1].body).toContain('my-hub-time-tracker.json');expect(init[1].body).toContain('"id":"reserved"');expect(init[1].body).not.toContain('my-hub.json')
    expect(metrics.mock.calls.map(([m])=>m.endpoint)).toEqual(['reserve','create'])
    expect(Object.keys(metrics.mock.calls[1][0]).sort()).toEqual(['bytes','durationMs','endpoint','method','status'])
  })
  it.each([[401,'expired'],[404,'remote'],[409,'conflict'],[429,'quota'],[503,'network']])('classifica HTTP %s como %s',async(status,code)=>{
    const store=new TimeTrackerDriveStore(async()=>response({},Number(status),{'Retry-After':'2'}))
    await expect(store.reserveId()).rejects.toMatchObject({code,retryAfter:2000})
  })
  it('distingue 403 de permissão e quota',async()=>{
    for(const [reason,code] of [['forbidden','remote'],['rateLimitExceeded','quota']]) {
      const store=new TimeTrackerDriveStore(async()=>response({error:{errors:[{reason}]}},403))
      await expect(store.reserveId()).rejects.toMatchObject({code})
    }
  })
  it('recusa documento grande antes de publicar',async()=>{
    const request=vi.fn();const store=new TimeTrackerDriveStore(request)
    await expect(store.save({...document,extra:'x'.repeat(4*1024*1024)},'file',false)).rejects.toMatchObject({code:'unsupported'})
    expect(request).not.toHaveBeenCalled()
  })
})
describe('codec versionado',()=>{
  it.each(['{',JSON.stringify({...document,schemaVersion:2}),JSON.stringify({...document,records:{invalid:{}}})])('preserva bloqueio de conteúdo inválido/incompatível',content=>expect(()=>new DocumentCodec().parse(content)).toThrow())
  it('preserva configurações históricas com codec injetado somente no teste',()=>{
    const record={kind:'schedule-version',id:'00000000-0000-4000-8000-000000000003',revision:'00000000-0000-4000-8000-000000000004',payloadVersion:1,payload:{originalDate:'2026-12-26',exception:{cancelled:true}}}
    const fixture={...document,records:{['schedule-version:'+record.id]:record}}
    expect(()=>new DocumentCodec().encode(fixture)).toThrow(/suportado/)
    const codec=new DocumentCodec({'schedule-version':()=>{}})
    expect(codec.parse(codec.encode(fixture))).toEqual(fixture)
  })
})
