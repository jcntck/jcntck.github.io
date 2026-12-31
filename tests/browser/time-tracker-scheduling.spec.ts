import { test, expect, type BrowserContext, type Page } from '@playwright/test'
test.skip(Boolean(process.env.PLAYWRIGHT_BASE_URL), 'Fixture local.')

async function backend(context: BrowserContext, store: { document: unknown } = { document: null }) {
  await context.route('https://accounts.google.com/gsi/client', route => route.fulfill({ contentType: 'application/javascript', body: `window.google={accounts:{oauth2:{initTokenClient:c=>({requestAccessToken:()=>c.callback({access_token:'synthetic',expires_in:3600,scope:'https://www.googleapis.com/auth/drive.file openid'})}),hasGrantedAllScopes:()=>true}}}` }))
  await context.route('https://openidconnect.googleapis.com/v1/userinfo', route => route.fulfill({ json: { sub: 'test-google-A' } }))
  await context.route('https://www.googleapis.com/**', async route => {
    const request = route.request(), url = new URL(request.url())
    if (url.pathname.endsWith('/about')) return route.fulfill({ json: { user: { permissionId: 'test-google-A', displayName: 'Teste' } } })
    if (url.pathname.endsWith('/generateIds')) return route.fulfill({ json: { ids: ['tracker-file'] } })
    if (request.method() === 'POST' || request.method() === 'PATCH') {
      const body = request.postData()!
      store.document = JSON.parse(request.method() === 'POST' ? body.split('\r\n\r\n').at(-1)!.split('\r\n--')[0] : body)
      return route.fulfill({ json: { id: 'tracker-file' } })
    }
    if (url.searchParams.get('alt') === 'media') return route.fulfill({ json: store.document })
    return route.fulfill({ json: { files: store.document && url.searchParams.get('q')?.includes('time-tracker-v1') ? [{ id: 'tracker-file' }] : [] } })
  })
  return { remote: () => store.document }
}
async function navigate(page: Page, name: string) {
  const menu = page.getByRole('button', { name: 'Alternar navegação' })
  if (await menu.getAttribute('aria-expanded') !== 'true') await menu.click()
  await page.getByRole('link', { name, exact: true }).click()
}
async function loginAndConnect(page: Page) {
  await page.goto('http://127.0.0.1:5175/tests/browser/fixtures/time-tracker.html#/time-tracker/schedules')
  await page.getByRole('button', { name: 'Entrar com Google' }).click()
  await navigate(page, 'Conexão'); await page.getByRole('button', { name: 'Conectar Google Drive' }).click()
  await expect(page.getByText('Conta conectada e documento conferido.', { exact: true })).toBeVisible()
  await navigate(page, 'Time Tracker'); await page.getByRole('link', { name: 'Sincronização', exact: true }).click()
}
async function setup(page: Page) {
  await loginAndConnect(page)
  await page.getByRole('button', { name: 'Ativar armazenamento do Time Tracker' }).click()
  await expect(page.getByRole('status')).toHaveText('Confirmado no Drive.')
  await page.getByRole('link', { name: 'Categorias', exact: true }).click(); await page.getByRole('button', { name: 'Nova categoria' }).click()
  await page.getByLabel('Nome', { exact: true }).fill('Pessoal'); await page.getByRole('button', { name: 'Salvar', exact: true }).click()
  await page.getByRole('link', { name: 'Atividades', exact: true }).click(); await page.getByRole('button', { name: 'Nova atividade', exact: true }).click()
  await page.getByLabel('Nome', { exact: true }).fill('Estudar')
  await page.getByRole('combobox', { name: 'Modalidade', exact: true }).selectOption('Time Block')
  await page.getByRole('button', { name: 'Salvar', exact: true }).click()
  await expect(page.locator('tbody strong').filter({ hasText: /^Estudar$/ })).toBeVisible()
  await page.getByRole('link', { name: 'Planejamentos', exact: true }).click()
}
async function createPlan(page: Page, pattern = 'daily', start = '09:00', end = '10:00') {
  await page.getByRole('button', { name: 'Novo planejamento', exact: true }).click()
  const form = page.getByRole('form', { name: 'Formulário de planejamento' })
  await form.getByRole('combobox', { name: 'Recorrência', exact: true }).selectOption(pattern)
  await form.getByLabel(pattern === 'once' ? 'Data' : 'Data inicial', { exact: true }).fill('2027-01-01')
  await form.getByLabel('Fuso de referência').selectOption('UTC')
  await form.getByLabel('Início previsto').fill(start); await form.getByLabel('Fim previsto').fill(end)
  await form.getByRole('button', { name: 'Revisar alteração', exact: true }).click()
  return form
}
async function local(page: Page) {
  return page.evaluate(async () => (window as unknown as { trackerTest: { local(): Promise<{ revision: number; outbox: unknown[]; document: { records: Record<string, unknown> } }> } }).trackerTest.local())
}

test('planeja, revisa, remarca e cancela com histórico e refresh offline', async ({ page, context, browser }, testInfo) => {
  const store = { document: null as unknown }
  await backend(context, store); await setup(page)
  let form = await createPlan(page, 'daily', '23:00', '01:00')
  await expect(form.getByText('O término será no dia seguinte.')).toBeVisible()
  await form.getByRole('button', { name: 'Confirmar alteração', exact: true }).click()
  await expect(page.locator('tbody tr')).toHaveCount(1)
  form = await createPlan(page, 'daily', '23:30', '02:00')
  await expect(form.getByText(/sobreposição planejada \(salvamento permitido\)/).first()).toBeVisible()
  const baseline = (await local(page)).document.records
  await form.getByRole('button', { name: 'Cancelar', exact: true }).click()
  expect((await local(page)).document.records).toEqual(baseline)
  await page.getByRole('combobox', { name: 'Consulta', exact: true }).selectOption('occurrences')
  await page.getByLabel('De', { exact: true }).fill('2027-01-01'); await page.getByLabel('Até', { exact: true }).fill('2027-01-07')
  await page.getByRole('button', { name: 'Editar ocorrência', exact: true }).first().click()
  form = page.getByRole('form', { name: 'Formulário de planejamento' })
  await form.getByLabel('Escopo', { exact: true }).selectOption('single')
  await form.getByLabel('Data', { exact: true }).fill('2027-01-03')
  await form.getByLabel('Início previsto').fill('12:00'); await form.getByLabel('Fim previsto').fill('13:00')
  await form.getByRole('button', { name: 'Revisar alteração', exact: true }).click(); await form.getByRole('button', { name: 'Confirmar alteração', exact: true }).click()
  await expect(page.getByText('Remarcada', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Cancelar ocorrência', exact: true }).first().click()
  form = page.getByRole('form', { name: 'Formulário de planejamento' })
  await form.getByRole('button', { name: 'Revisar alteração', exact: true }).click(); await form.getByRole('button', { name: 'Confirmar alteração', exact: true }).click()
  await page.getByRole('combobox', { name: 'Exibir', exact: true }).selectOption('history')
  await expect(page.getByText('Cancelada', { exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('region',{name:'Gerenciamento de planejamentos'}).getByText(/Drive desconectado/)).toBeVisible()
  await page.getByRole('button', { name: 'Detalhes', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Histórico do planejamento' })).toContainText('cancelada')
  await page.getByRole('button', { name: 'Fechar histórico' }).click()
  await page.evaluate(() => { (document.activeElement as HTMLElement)?.blur(); window.scrollTo(0, 0) })
  await page.screenshot({ path: testInfo.outputPath('planejamentos.png'), fullPage: true })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  // A second tab uses the same real IndexedDB and restores the same pending identities.
  const second = await context.newPage()
  await second.goto('http://127.0.0.1:5175/tests/browser/fixtures/time-tracker.html#/time-tracker/schedules')
  await expect(second.locator('tbody strong').filter({ hasText: /^Estudar$/ })).toBeVisible()
  expect((await local(second)).document.records).toEqual((await local(page)).document.records)
  await second.close()
  await navigate(page, 'Conexão'); await page.getByRole('button', { name: 'Conectar Google Drive' }).click()
  await expect(page.getByText('Conta conectada e documento conferido.', { exact: true })).toBeVisible()
  await navigate(page, 'Time Tracker'); await page.getByRole('link', { name: 'Sincronização', exact: true }).click()
  await expect(page.getByRole('status')).toHaveText('Confirmado no Drive.')
  await expect.poll(async () => (await local(page)).outbox.length).toBe(0)
  const independent = await browser.newContext()
  await backend(independent, store)
  const remotePage = await independent.newPage()
  await loginAndConnect(remotePage)
  await expect(page.getByRole('status')).toHaveText('Confirmado no Drive.')
  await remotePage.getByRole('link', { name: 'Planejamentos', exact: true }).click()
  await expect(remotePage.locator('tbody strong').filter({ hasText: /^Estudar$/ })).toBeVisible()
  expect((await local(remotePage)).document.records).toEqual((await local(page)).document.records)
  await independent.close()
})

test('pagina séries e mantém revisão de formulário acessível nos dois temas', async ({ page, context }) => {
  await backend(context); await setup(page)
  const form = await createPlan(page)
  await form.getByRole('button', { name: 'Confirmar alteração', exact: true }).click()
  await expect.poll(async () => (await local(page)).outbox.length).toBe(0)
  await page.evaluate(() => (window as unknown as { trackerTest: { disconnect(): void } }).trackerTest.disconnect())
  await page.evaluate(async () => {
    const api = (window as unknown as { trackerTest: { local(): Promise<{ document: { records: Record<string, { kind: string }> } }>; save(records: unknown[]): Promise<void> } }).trackerTest
    const template = Object.values((await api.local()).document.records).find(r => r.kind === 'schedule')!
    const records = Array.from({ length: 20 }, (_, i) => ({ ...template, id: `00000000-0000-4000-8000-${String(i + 600).padStart(12, '0')}`, revision: `00000000-0000-4000-8000-${String(i + 700).padStart(12, '0')}` }))
    await api.save(records)
  })
  await expect(page.locator('tbody tr')).toHaveCount(20)
  await page.getByRole('navigation',{name:'Paginação de planejamentos'}).getByRole('button', { name: 'Próxima', exact: true }).click(); await expect(page.locator('tbody tr')).toHaveCount(1)
  await page.getByLabel('Buscar atividade', { exact: true }).fill('Estud')
  await expect(page.getByRole('navigation',{name:'Paginação de planejamentos'}).getByRole('button', { name: 'Anterior', exact: true })).toBeDisabled()
  await page.getByRole('button', { name: 'Editar série', exact: true }).first().click()
  await expect(page.getByRole('heading', { name: 'Editar planejamento', exact: true })).toBeFocused()
  await page.getByRole('form', { name: 'Formulário de planejamento' }).getByRole('button', { name: 'Cancelar', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Editar série', exact: true }).first()).toBeFocused()
  const theme = page.getByRole('button', { name: /tema/i })
  if (await theme.count()) await theme.click()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})
