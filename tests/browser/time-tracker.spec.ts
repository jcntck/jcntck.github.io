import { test, expect, type Page } from '@playwright/test'
const fixture = 'http://127.0.0.1:5175/tests/browser/fixtures/auth.html'
test.skip(Boolean(process.env.PLAYWRIGHT_BASE_URL), 'Fixture de autenticação exclusivamente local.')
const openMenu = async (page: Page) => {
  const menu = page.getByRole('button', { name: 'Alternar navegação' })
  if (await menu.getAttribute('aria-expanded') !== 'true') await menu.click()
}

test('protege endereço direto, restaura login e remove conteúdo após logout', async ({ page }) => {
  await page.goto(`${fixture}#/time-tracker`)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Seu espaço, aos poucos.')
  await expect(page.getByRole('link', { name: /Time Tracker/ })).toHaveCount(0)
  await page.getByRole('button', { name: 'Entrar com Google' }).click()
  await expect(page.getByRole('heading', { name: 'Time Tracker', exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Time Tracker', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Menu da conta' }).click()
  await page.getByRole('button', { name: 'Sair', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Seu espaço, aos poucos.')
  await expect(page.getByRole('link', { name: /Time Tracker/ })).toHaveCount(0)
})

test('abre por Home e Sidebar, acompanha temas e mantém navegação acessível', async ({ page }, testInfo) => {
  await page.goto(`${fixture}#/`)
  await page.getByRole('button', { name: 'Entrar com Google' }).click()
  const cards = page.getByRole('region', { name: 'Seus módulos' })
  await expect(cards.getByRole('link')).toHaveCount(2)
  await cards.getByRole('link', { name: /Time Tracker/ }).click()
  await expect(page.getByRole('heading', { name: 'Time Tracker', exact: true })).toBeVisible()
  for (const theme of ['escuro', 'claro']) {
    const button = page.getByRole('button', { name: `Usar tema ${theme}` })
    if (await button.isVisible()) await button.click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme === 'escuro' ? 'dark' : 'light')
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await page.screenshot({ path: testInfo.outputPath(`time-tracker-${theme}.png`), fullPage: true })
  }
  await openMenu(page)
  await page.getByRole('link', { name: 'Início', exact: true }).click()
  await openMenu(page)
  await page.getByRole('link', { name: 'Time Tracker', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Time Tracker', exact: true })).toBeVisible()
  await openMenu(page)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: 'Alternar navegação' })).toBeFocused()
  await page.getByRole('link', { name: 'Pular para o conteúdo' }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('main')).toBeFocused()
})

test('abrir Time Tracker consulta documento próprio somente com Drive autorizado', async ({ page }) => {
  let operations = 0
  let consents = 0
  await page.route('https://accounts.google.com/gsi/client', route => route.fulfill({ contentType: 'application/javascript', body: `window.google={accounts:{oauth2:{initTokenClient:config=>({requestAccessToken:()=>{window.dispatchEvent(new Event('fixture-consent'));config.callback({access_token:'synthetic',expires_in:3600,scope:'https://www.googleapis.com/auth/drive.file openid'})}}),hasGrantedAllScopes:()=>true}}};` }))
  await page.exposeFunction('recordConsent', () => { consents++ })
  await page.addInitScript(() => window.addEventListener('fixture-consent', () => { void (window as unknown as { recordConsent(): Promise<void> }).recordConsent() }))
  await page.route('https://openidconnect.googleapis.com/v1/userinfo', route => { operations++; return route.fulfill({ json: { sub: 'test-google-A' } }) })
  await page.route('https://www.googleapis.com/**', route => {
    operations++
    return route.fulfill({ json: route.request().url().includes('/about') ? { user: { permissionId: 'fixture', displayName: 'Conta simulada' } } : { files: [] } })
  })
  await page.goto(`${fixture}#/`)
  await page.getByRole('button', { name: 'Entrar com Google' }).click()
  await page.getByRole('region', { name: 'Seus módulos' }).getByRole('link', { name: /Time Tracker/ }).click()
  await expect(page.getByRole('heading', { name: 'Time Tracker', exact: true })).toBeVisible()
  expect(operations).toBe(0); expect(consents).toBe(0)
  await openMenu(page)
  await page.getByRole('link', { name: 'Conexão', exact: true }).click()
  await page.getByRole('button', { name: 'Conectar Google Drive' }).click()
  await expect(page.getByText('Conta conectada e documento conferido.', { exact: true })).toBeVisible()
  const baseline = operations
  expect(consents).toBe(1)
  await openMenu(page)
  await page.getByRole('link', { name: 'Time Tracker', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Time Tracker', exact: true })).toBeVisible()
  await page.getByRole('link', {name:'Sincronização',exact:true}).click()
  await expect(page.getByRole('button', { name: 'Ativar armazenamento do Time Tracker' })).toBeVisible()
  expect(operations).toBeGreaterThan(baseline); expect(consents).toBe(1)
})
