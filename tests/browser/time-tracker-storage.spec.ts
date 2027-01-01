import { test,expect,type Page } from '@playwright/test'
import type { Document,RecordVersion } from '../../src/modules/time-tracker/domain/model'
const fixture='http://127.0.0.1:5175/tests/browser/fixtures/time-tracker.html'
test.skip(Boolean(process.env.PLAYWRIGHT_BASE_URL),'Fixtures exclusivamente locais.')
const id=(n:number)=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`
const row=(kind:string,n:number,payload:RecordVersion['payload']):RecordVersion=>({kind,id:id(n),revision:id(n+100),payloadVersion:1,payload})
const category=row('category',1,{name:'Pessoal'}),activity=row('activity',2,{name:'Estudar',categoryId:category.id,criterion:'Duration',modality:'Daily Task',status:'Active'})
const open=(n:number)=>row('time-entry',n,{activityId:activity.id,startedAt:`2026-12-26T${n===3?'10':'11'}:00:00Z`,endedAt:null})
interface FixtureApi {save(records:RecordVersion[]):Promise<void>;local():Promise<{outbox:unknown[];document:Document}>;disconnect():void}
const save=(page:Page,records:RecordVersion[])=>page.evaluate(raw=>(window as unknown as {trackerTest:FixtureApi}).trackerTest.save(JSON.parse(raw)),JSON.stringify(records))
async function menu(page:Page){const button=page.getByRole('button',{name:'Alternar navegação'});if(await button.getAttribute('aria-expanded')!=='true') await button.click()}
async function authorize(page:Page){await menu(page);await page.getByRole('link',{name:'Conexão',exact:true}).click();await page.getByRole('button',{name:'Conectar Google Drive'}).click();await expect(page.getByText('Conta conectada e documento conferido.',{exact:true})).toBeVisible();await menu(page);await page.getByRole('link',{name:'Time Tracker',exact:true}).click();await page.getByRole('link',{name:'Sincronização',exact:true}).click()}
async function connect(page:Page){await page.goto(`${fixture}#/time-tracker`);await page.getByRole('button',{name:'Entrar com Google'}).click();await expect(page.getByRole('heading',{name:'Time Tracker',exact:true})).toBeVisible();await authorize(page)}
function remote(){return {document:null as Document|null,writes:0,reads:0,offline:false,creations:0}}
async function routes(page:Page,state:ReturnType<typeof remote>){
  await page.route('https://accounts.google.com/gsi/client',route=>route.fulfill({contentType:'application/javascript',body:`window.google={accounts:{oauth2:{initTokenClient:c=>({requestAccessToken:()=>c.callback({access_token:'synthetic',expires_in:3600,scope:'https://www.googleapis.com/auth/drive.file openid'})}),hasGrantedAllScopes:()=>true}}}` }))
  await page.route('https://openidconnect.googleapis.com/v1/userinfo',route=>route.fulfill({json:{sub:'test-google-A'}}))
  await page.route('https://www.googleapis.com/**',async route=>{
    const request=route.request(),url=new URL(request.url()),method=request.method()
    if(url.pathname.endsWith('/about')) return route.fulfill({json:{user:{permissionId:'test-google-A',displayName:'Conta de teste'}}})
    if(url.pathname.endsWith('/generateIds')) return route.fulfill({json:{ids:['tracker-file']}})
    const tracker=url.searchParams.get('q')?.includes('time-tracker-v1')||url.pathname.includes('tracker-file')||method==='POST'||method==='PATCH'
    if(!tracker) return route.fulfill({json:{files:[]}})
    if(state.offline) return route.abort('failed')
    if(method==='POST'||method==='PATCH') {
      const body=request.postData()!
      if(method==='POST') {state.creations++;state.document=JSON.parse(body.split('\r\n\r\n').at(-1)!.split('\r\n--')[0])}
      else state.document=JSON.parse(body)
      state.writes++;return route.fulfill({json:{id:'tracker-file'}})
    }
    state.reads++
    if(url.searchParams.get('alt')==='media') return route.fulfill({json:state.document})
    return route.fulfill({json:{files:state.document?[{id:'tracker-file'}]:[]}})
  })
}
async function initialize(page:Page){await page.getByRole('button',{name:'Ativar armazenamento do Time Tracker'}).click();await expect(page.getByRole('status')).toHaveText('Confirmado no Drive.')}
async function confirmed(page:Page){await expect.poll(()=>page.evaluate(async()=>(await (window as unknown as {trackerTest:FixtureApi}).trackerTest.local()).outbox.length)).toBe(0)}
test('inicializa documento real vazio, restaura no refresh e lê no segundo dispositivo sem duplicação',async({page,browser})=>{
  const state=remote();await routes(page,state);await connect(page);await expect(page.getByRole('button',{name:'Ativar armazenamento do Time Tracker'})).toBeVisible();expect(state.writes).toBe(0);await initialize(page)
  expect(state.document!.records).toEqual({});expect(state.creations).toBe(1)
  const reads=state.reads;await page.reload();await expect(page.getByRole('region',{name:'Armazenamento do Time Tracker'}).getByText('Drive desconectado.',{exact:false})).toBeVisible();expect(state.reads).toBe(reads)
  const context=await browser.newContext(),second=await context.newPage();await routes(second,state);await connect(second)
  await expect(second.getByRole('link',{name:'Abrir documento do Time Tracker'})).toBeVisible();expect(state.writes).toBe(1);expect(state.creations).toBe(1);await context.close()
})
test('salva offline, recupera pendências após refresh e transporta execução aberta',async({page,browser})=>{
  const state=remote();await routes(page,state);await connect(page);await initialize(page)
  state.offline=true;await save(page,[category,activity,open(3)]);await expect(page.getByText('Há alterações aguardando confirmação no Drive.',{exact:false})).toBeVisible();await page.reload()
  await expect(page.getByText('Há alterações aguardando confirmação no Drive.',{exact:false})).toBeVisible()
  state.offline=false;await authorize(page);await confirmed(page)
  const context=await browser.newContext(),second=await context.newPage();await routes(second,state);await connect(second);await expect(second.getByRole('link',{name:'Abrir documento do Time Tracker'})).toBeVisible()
  const document=JSON.parse(await second.evaluate(async()=>JSON.stringify((await (window as unknown as {trackerTest:FixtureApi}).trackerTest.local()).document))) as Document
  expect(document.records['time-entry:'+id(3)].payload.endedAt).toBeNull();expect(state.creations).toBe(1);await context.close()
})
test('duas execuções abertas são preservadas para resolução explícita em vez de união inválida',async({page,browser})=>{
  const state=remote();await routes(page,state);await connect(page);await initialize(page);await save(page,[category,activity]);await confirmed(page)
  const context=await browser.newContext(),second=await context.newPage();await routes(second,state);await connect(second);await expect(second.getByRole('link',{name:'Abrir documento do Time Tracker'})).toBeVisible()
  await second.evaluate(()=>(window as unknown as {trackerTest:FixtureApi}).trackerTest.disconnect())
  await save(second,[open(4)]);await save(page,[open(3)]);await confirmed(page);await authorize(second)
  await expect(second.getByRole('region',{name:'Resolver conflito de sincronização'})).toBeVisible()
  expect(Object.values(state.document!.records).filter(row=>row.kind==='time-entry'&&!row.deleted)).toHaveLength(1)
  await second.reload();await expect(second.getByRole('region',{name:'Resolver conflito de sincronização'})).toBeVisible()
  const selects=second.getByRole('combobox');for(let i=0;i<await selects.count();i++) await selects.nth(i).selectOption('local')
  await second.getByRole('button',{name:'Revisar seleção'}).click();await second.getByRole('button',{name:'Cancelar',exact:true}).click()
  expect(Object.values(state.document!.records).filter(row=>row.kind==='time-entry'&&!row.deleted)).toHaveLength(1)
  await second.getByRole('button',{name:'Revisar seleção'}).click();await second.getByRole('checkbox').check();await second.getByRole('button',{name:'Confirmar resolução'}).click()
  await authorize(second);await confirmed(second)
  expect(state.document!.records['time-entry:'+id(3)].deleted).toBe(true);expect(state.document!.records['time-entry:'+id(4)].deleted).not.toBe(true)
  expect(await second.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await context.close()
})
test('duas abas compartilham commit local sem duplicar envio e logout oculta dados em ambas',async({page,context})=>{
  const state=remote();await routes(page,state);await connect(page);await initialize(page)
  const second=await context.newPage();await routes(second,state);await second.goto(`${fixture}#/time-tracker`)
  await expect(second.getByRole('heading',{name:'Time Tracker',exact:true})).toBeVisible();await authorize(second)
  const baseline=state.writes;await save(page,[category,activity]);await confirmed(page);await confirmed(second)
  await expect.poll(()=>second.evaluate(async()=>Object.keys((await (window as unknown as {trackerTest:FixtureApi}).trackerTest.local()).document.records).length)).toBe(2)
  expect(state.writes-baseline).toBe(1)
  await page.getByRole('button',{name:'Menu da conta'}).click();await page.getByRole('button',{name:'Sair',exact:true}).click()
  await expect(second.getByRole('heading',{name:'Time Tracker',exact:true})).toHaveCount(0);await second.close()
})
