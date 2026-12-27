import { test,expect } from '@playwright/test'
test.skip(Boolean(process.env.PLAYWRIGHT_BASE_URL),'Fixture local.')
test('gerencia catálogo, histórico e pendências locais pelo formulário',async({page},testInfo)=>{
 await page.route('https://accounts.google.com/gsi/client',route=>route.fulfill({contentType:'application/javascript',body:`window.google={accounts:{oauth2:{initTokenClient:c=>({requestAccessToken:()=>c.callback({access_token:'synthetic',expires_in:3600,scope:'https://www.googleapis.com/auth/drive.file openid'})}),hasGrantedAllScopes:()=>true}}}`}))
 await page.route('https://openidconnect.googleapis.com/v1/userinfo',route=>route.fulfill({json:{sub:'test-google-A'}}))
 let remoteDocument:unknown=null
 let releaseUpdate:()=>void=()=>{}
 let updateStarted:()=>void=()=>{}
 const firstUpdate=new Promise<void>(resolve=>{updateStarted=resolve})
 let holdFirstUpdate=true
 await page.route('https://www.googleapis.com/**',async route=>{
  const request=route.request(),url=new URL(request.url())
  if(url.pathname.endsWith('/about')) return route.fulfill({json:{user:{permissionId:'test-google-A',displayName:'Teste'}}})
  if(url.pathname.endsWith('/generateIds')) return route.fulfill({json:{ids:['tracker-file']}})
  if(request.method()==='PATCH'&&holdFirstUpdate) {holdFirstUpdate=false;updateStarted();await new Promise<void>(resolve=>{releaseUpdate=resolve})}
  if(request.method()==='POST'||request.method()==='PATCH') {const body=request.postData()!;remoteDocument=JSON.parse(request.method()==='POST'?body.split('\r\n\r\n').at(-1)!.split('\r\n--')[0]:body);return route.fulfill({json:{id:'tracker-file'}})}
  if(url.searchParams.get('alt')==='media') return route.fulfill({json:remoteDocument})
  return route.fulfill({json:{files:remoteDocument&&(url.searchParams.get('q')?.includes('time-tracker-v1'))?[{id:'tracker-file'}]:[]}})
 })
 await page.goto('http://127.0.0.1:5175/tests/browser/fixtures/time-tracker.html#/time-tracker')
 await page.getByRole('button',{name:'Entrar com Google'}).click()
 const navigate=async(name:string)=>{const menu=page.getByRole('button',{name:'Alternar navegação'});if(await menu.getAttribute('aria-expanded')!=='true')await menu.click();await page.getByRole('link',{name,exact:true}).click()}
 await navigate('Conexão');await page.getByRole('button',{name:'Conectar Google Drive'}).click()
 await expect(page.getByText('Conta conectada e documento conferido.',{exact:true})).toBeVisible()
 await navigate('Time Tracker');await page.getByRole('link',{name:'Sincronização',exact:true}).click();await page.getByRole('button',{name:'Ativar armazenamento do Time Tracker'}).click()
 await expect(page.getByRole('status')).toHaveText('Confirmado no Drive.')
 await page.getByRole('link',{name:'Categorias',exact:true}).click();await page.getByRole('button',{name:'Nova categoria',exact:true}).click()
 await page.getByLabel('Nome',{exact:true}).fill('Pessoal');await page.getByRole('button',{name:'Salvar',exact:true}).click()
 await page.getByRole('link',{name:'Atividades',exact:true}).click();await page.getByRole('button',{name:'Nova atividade',exact:true}).click()
 await page.getByLabel('Nome',{exact:true}).fill('Estudar')
 // Complete the category upload after opening the activity form: only sync metadata changes.
 await firstUpdate;releaseUpdate()
 await expect.poll(()=>page.evaluate(async()=>((await (window as unknown as {trackerTest:{local():Promise<{outbox:unknown[]}>}}).trackerTest.local()).outbox.length))).toBe(0)
 await page.getByRole('button',{name:'Salvar',exact:true}).click()
 await expect(page.locator('tbody strong').filter({hasText:/^Estudar$/})).toBeVisible()
 await page.getByRole('button',{name:'Concluir Estudar',exact:true}).click();await page.getByRole('button',{name:'Confirmar',exact:true}).click()
 await page.getByRole('combobox',{name:'Estado',exact:true}).selectOption('Completed')
 await page.getByRole('button',{name:'Criar a partir de Estudar',exact:true}).click();await page.getByLabel('Nome',{exact:true}).fill('Praticar');await page.getByRole('button',{name:'Salvar',exact:true}).click()
 await page.getByRole('button',{name:'Reativar Estudar',exact:true}).click();await page.getByRole('button',{name:'Confirmar',exact:true}).click()
 await page.getByRole('combobox',{name:'Estado',exact:true}).selectOption('Active')
 await expect(page.locator('tbody strong').filter({hasText:/^Praticar$/})).toBeVisible()
 await page.reload();await expect(page.locator('tbody strong').filter({hasText:/^Estudar$/})).toBeVisible()
 await page.getByRole('button',{name:'Editar Estudar',exact:true}).click();await page.getByLabel('Nome',{exact:true}).fill('Estudo offline');await page.getByRole('button',{name:'Salvar',exact:true}).click()
 await expect(page.locator('tbody strong').filter({hasText:/^Estudo offline$/})).toBeVisible()
 await page.reload();await expect(page.locator('tbody strong').filter({hasText:/^Estudo offline$/})).toBeVisible()
 await page.getByRole('link',{name:'Categorias',exact:true}).click()
 await page.evaluate(async()=>{
   const records=Array.from({length:21},(_,i)=>({kind:'category',id:`00000000-0000-4000-8000-${String(i+600).padStart(12,'0')}`,revision:`00000000-0000-4000-8000-${String(i+700).padStart(12,'0')}`,payloadVersion:1,payload:{name:`Categoria ${String(i).padStart(2,'0')}`}}))
   await (window as unknown as {trackerTest:{save(records:unknown[]):Promise<void>}}).trackerTest.save(records)
 })
 await expect(page.locator('tbody tr')).toHaveCount(20)
 await page.getByRole('button',{name:'Próxima',exact:true}).click()
 await expect(page.locator('tbody tr')).toHaveCount(2)
 await page.getByLabel('Buscar por nome').fill('Categoria 20')
 await expect(page.locator('tbody tr')).toHaveCount(1)
 await expect(page.getByRole('button',{name:'Anterior',exact:true})).toBeDisabled()
 await page.getByLabel('Buscar por nome').fill('')
 await page.evaluate(()=>{(document.activeElement as HTMLElement)?.blur();window.scrollTo(0,0)})
 await page.screenshot({path:testInfo.outputPath('categorias.png'),fullPage:true})
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
})
