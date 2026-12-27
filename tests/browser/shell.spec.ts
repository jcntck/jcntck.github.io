import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { test, expect } from '@playwright/test'

const expectedVersion = process.env.EXPECTED_VERSION || (JSON.parse(readFileSync('package.json', 'utf8')) as { version: string }).version
const expectedCommit = process.env.EXPECTED_COMMIT || execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()

test.beforeEach(async ({ request }) => {
  await expect.poll(async () => {
    const response = await request.get(`version.json?verification=${Date.now()}`)
    if (!response.ok() || !response.headers()['content-type']?.includes('application/json')) return null
    const data = await response.json() as { version: string; commit: string }
    return data
  }, { timeout: process.env.PLAYWRIGHT_BASE_URL ? 90_000 : 10_000, message: 'A versão e o commit publicados devem corresponder à entrega.' }).toEqual({ version: expectedVersion, commit: expectedCommit })
})

test('abre, atualiza e identifica a aplicação sem erros', async ({ page }, testInfo) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('requestfailed', (request) => errors.push(request.url()))
  await page.goto(`./?verification=${expectedCommit}#/`)
  await expect(page.getByRole('heading', { level: 1, name: 'Seu espaço, aos poucos.' })).toBeVisible()
  await expect(page.getByLabel('Versão da aplicação')).toContainText(`v${expectedVersion}`)
  await expect(page.getByLabel('Versão da aplicação')).toContainText(expectedCommit.slice(0, 7))
  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Seu espaço, aos poucos.')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({ path: testInfo.outputPath('shell.png'), fullPage: true, animations: 'disabled' })
  expect(errors).toEqual([])
})

test('recupera rota inexistente e navega pelo teclado', async ({ page }) => {
  await page.goto('./#/inexistente')
  await expect(page.getByRole('heading', { name: 'Vamos voltar ao início?' })).toBeVisible()
  await page.getByRole('link', { name: /Voltar ao início/ }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Seu espaço, aos poucos.')
  await page.reload()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('link', { name: 'Pular para o conteúdo' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('main')).toBeFocused()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Seu espaço, aos poucos.')
})

test('mantém rotas pessoais ocultas e pede login no endereço direto', async ({ page }) => {
  await page.goto('./#/mangas')
  await expect(page.getByRole('link', { name: 'Mangás', exact: true })).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Mangás', exact: true })).toHaveCount(0)
  await page.goto('./#/time-tracker')
  await expect(page.getByRole('heading', { name: 'Time Tracker', exact: true })).toHaveCount(0)
  await expect(page.getByRole('link', { name: /Time Tracker/ })).toHaveCount(0)
  await page.goto('./#/connection')
  await expect(page.getByRole('button', { name: 'Entrar com Google' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Conexão', exact: true })).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Conexão', exact: true })).toHaveCount(0)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Seu espaço, aos poucos.')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
})

test('tema persiste, navegação recolhe e favicon ICO identifica a guia', async ({ page, request }, testInfo) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('./#/')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await page.getByRole('button', { name: 'Usar tema claro' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  const menu = page.locator('.menu-toggle')
  const expanded = await menu.getAttribute('aria-expanded')
  await menu.click()
  await expect(menu).toHaveAttribute('aria-expanded', expanded === 'true' ? 'false' : 'true')
  if (await page.getByRole('button', { name: 'Fechar menu' }).isVisible()) await page.getByRole('button', { name: 'Fechar menu' }).click()
  else await menu.click()
  await expect(menu).toHaveAttribute('aria-expanded', expanded!)
  await page.keyboard.press('Escape')
  await expect(menu).toBeFocused()
  const response = await request.get('/favicon.ico')
  expect(response.ok()).toBe(true)
  expect((await response.body()).subarray(0, 4).toString('hex')).toBe('00000100')
  await page.getByRole('button', { name: 'Usar tema escuro' }).click()
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({ path: testInfo.outputPath('shell-dark.png'), fullPage: true, animations: 'disabled' })
})
