import { afterEach,expect,it,vi } from 'vitest'
import { DriveAuthorization } from './authorization'
const grant={access_token:'synthetic',expires_in:3600,scope:'drive.file openid'}
afterEach(()=>vi.useRealTimers())
it('confere identidade antes de ler arquivos e mantém token somente na instância',async()=>{
  const authorization=new DriveAuthorization(()=> 'A'),load=vi.fn(),account=vi.fn(async()=>({id:'A',name:'A'}))
  await expect(authorization.connect(async()=>grant,()=>({subject:async()=> 'B',account,load,save:vi.fn()}))).rejects.toThrow(/diferente/)
  expect(account).not.toHaveBeenCalled();expect(load).not.toHaveBeenCalled();expect(authorization.available('A')).toBe(false)
})
it('requisição capturada não usa credencial de outra geração nem aceita resposta tardia',async()=>{
  let owner='A'
  const authorization=new DriveAuthorization(()=>owner)
  const connect=()=>authorization.connect(async()=>grant,()=>({subject:async()=>owner,account:async()=>({id:owner,name:owner}),load:async()=>null,save:vi.fn()}))
  await connect()
  let release!:(response:Response)=>void
  const fetcher=vi.fn(()=>new Promise<Response>(resolve=>{release=resolve}))
  const request=authorization.request('A',fetcher),pending=request('https://example.test')
  owner='B';await connect();release(new Response('{}'))
  await expect(pending).rejects.toThrow(/alterada/);await expect(request('https://example.test')).rejects.toThrow(/alterada/)
  expect(fetcher).toHaveBeenCalledTimes(1);authorization.disconnect()
})
it('expira compartilhando indisponibilidade sem encerrar login',async()=>{
  vi.useFakeTimers();const authorization=new DriveAuthorization(()=> 'A')
  await authorization.connect(async()=>({...grant,expires_in:1}),()=>({subject:async()=> 'A',account:async()=>({id:'A',name:'A'}),load:async()=>null,save:vi.fn()}))
  expect(authorization.available('A')).toBe(true);await vi.advanceTimersByTimeAsync(1001)
  expect(authorization.available('A')).toBe(false);expect(authorization.phase).toBe('expired');authorization.disconnect()
})
it('401 revoga disponibilidade compartilhada para oferecer reconexão aos dois documentos',async()=>{
  const authorization=new DriveAuthorization(()=> 'A')
  await authorization.connect(async()=>grant,()=>({subject:async()=> 'A',account:async()=>({id:'A',name:'A'}),load:async()=>null,save:vi.fn()}))
  const request=authorization.request('A',async()=>new Response('{}',{status:401}))
  expect((await request('https://example.test')).status).toBe(401)
  expect(authorization.available('A')).toBe(false);expect(authorization.phase).toBe('expired');authorization.disconnect()
})
