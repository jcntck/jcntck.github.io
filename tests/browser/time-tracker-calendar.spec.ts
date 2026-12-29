import { test, expect, type Page } from '@playwright/test'
import { setup, local, save, connect, backend, fixture, latest, id } from './fixtures/calendar-support'
test.skip(Boolean(process.env.PLAYWRIGHT_BASE_URL), 'Fixture local com dados sintéticos.')
test.use({ timezoneId: 'UTC' })
const form = (page: Page) => page.getByRole('form', { name: 'Formulário de planejamento' })
const calendar = (page: Page) => page.getByRole('region', { name: 'Calendário de planejamento', exact: true })
async function disconnect(page: Page) { await page.evaluate(() => (window as unknown as { trackerTest: { disconnect(): void } }).trackerTest.disconnect()) }
async function confirm(page: Page) { await form(page).getByRole('button', { name: 'Revisar alteração', exact: true }).click(); await form(page).getByRole('button', { name: 'Confirmar alteração', exact: true }).click(); await expect(form(page)).toHaveCount(0) }
async function editFromBlock(page: Page) {
  const block = page.locator('.calendar-day-column[data-date="2027-01-04"] .calendar-block-main').filter({ hasText: /09:00–10:00|09:07–10:13/ }).first()
  await block.focus(); await page.keyboard.press('Enter')
  await page.getByRole('region', { name: 'Detalhes da ocorrência', exact: true }).getByRole('button', { name: 'Editar ocorrência', exact: true }).click()
}

test('consulta semanal/diária, tarefas, relógio, temas e navegação sem gravar', async ({ page, context }, testInfo) => {
  const store = await setup(page, context); await disconnect(page)
  const before = await local(page), writes = store.writes
  const desktop = testInfo.project.name === 'desktop'
  await expect(page.locator('.calendar-day-column')).toHaveCount(desktop ? 7 : 1)
  await expect(page.getByRole('region', { name: 'Tarefas diárias', exact: true })).toContainText('Ler')
  await expect(calendar(page)).toContainText('Próxima atividade prevista:')
  await expect(page.locator('.calendar-now-line')).toHaveCount(1)
  expect(await page.locator('.calendar-scroll').evaluate(e => e.scrollTop)).toBeGreaterThan(400)
  await page.getByLabel('Data selecionada').fill('2027-02-01')
  await expect(page.locator('.calendar-now-line')).toHaveCount(0)
  await page.getByRole('button', { name: 'Hoje', exact: true }).click()
  await expect(page.getByLabel('Data selecionada')).toHaveValue('2027-01-04')
  await page.locator('.calendar-scroll').evaluate(e => { e.scrollTop = 500 })
  for (const theme of ['escuro', 'claro']) {
    await page.getByRole('button', { name: `Usar tema ${theme}` }).click()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await page.screenshot({ path: testInfo.outputPath(`calendario-${theme}.png`), fullPage: true, animations: 'disabled' })
  }
  const scrollBeforeTick = await page.locator('.calendar-scroll').evaluate(e => e.scrollTop)
  if (!desktop) {
    const block = page.locator('.calendar-block-main').filter({ hasText: '09:00–10:00' }).first()
    await block.scrollIntoViewIfNeeded(); await block.tap(); await expect(form(page)).toBeVisible()
    await form(page).getByRole('button', { name: 'Cancelar', exact: true }).click()
    await page.locator('.calendar-scroll').evaluate((e, value) => { e.scrollTop = value }, scrollBeforeTick)
  }
  await page.clock.fastForward(60000)
  expect(await page.locator('.calendar-scroll').evaluate(e => e.scrollTop)).toBe(scrollBeforeTick)
  expect((await local(page)).document?.records).toEqual(before.document?.records)
  expect((await local(page)).outbox).toEqual(before.outbox); expect(store.writes).toBe(writes)
  if (desktop) {
    await page.getByLabel('Data selecionada').fill('2027-01-06')
    await page.setViewportSize({ width: 760, height: 1000 })
    await expect(page.locator('.calendar-day-column')).toHaveCount(1)
    await expect(page.getByRole('button', { name: 'Selecionar 06/01/2027', exact: true })).toHaveAttribute('aria-pressed', 'true')
  }
})

test('edita por minuto, exige escopo, cancela com histórico e restaura offline', async ({ page, context }) => {
  await setup(page, context); await disconnect(page)
  await editFromBlock(page)
  await expect(form(page).getByLabel('Escopo', { exact: true })).toHaveValue('')
  await form(page).getByLabel('Escopo', { exact: true }).selectOption('single')
  await form(page).getByLabel('Início previsto').fill('09:07'); await form(page).getByLabel('Fim previsto').fill('10:13')
  await confirm(page)
  const state = await local(page)
  expect(Object.values(state.document!.records).filter(r => r.kind === 'schedule').some(r => latest(r).exceptions.some(e => e.startTime === '09:07' && e.endTime === '10:13'))).toBe(true)
  await page.reload(); await expect(page.getByRole('heading', { name: 'Calendário', exact: true })).toBeVisible()
  await editFromBlock(page)
  const before = (await local(page)).document!.records
  await form(page).getByRole('button', { name: 'Cancelar ocorrência', exact: true }).click()
  await form(page).getByRole('button', { name: 'Cancelar', exact: true }).click()
  expect((await local(page)).document!.records).toEqual(before)
  await editFromBlock(page)
  await form(page).getByRole('button', { name: 'Cancelar ocorrência', exact: true }).click(); await confirm(page)
  expect(Object.values((await local(page)).document!.records).filter(r => r.kind === 'schedule').some(r => latest(r).exceptions.some(e => e.status === 'cancelled'))).toBe(true)
  await page.getByRole('link', { name: 'Planejamentos', exact: true }).click()
  await page.getByRole('button', { name: 'Detalhes', exact: true }).first().click()
  await expect(page.getByRole('region', { name: 'Histórico do planejamento' })).toContainText('cancelada')
})

test('formulário único, escopos de série, baseline concorrente, teclado e recuperação remota', async ({ page, context, browser }, testInfo) => {
  const store = await setup(page, context)
  await disconnect(page)
  const opener = page.getByRole('button', { name: 'Novo planejamento', exact: true })
  await opener.focus(); await page.keyboard.press('Enter'); await expect(form(page)).toBeVisible()
  await page.keyboard.press('Escape'); await expect(form(page)).toHaveCount(0); await expect(opener).toBeFocused()
  await editFromBlock(page)
  const before = await local(page)
  const category = before.document!.records[`category:${id(1)}`]
  await save(page, [{ ...category, revision: id(999), payload: { name: 'Pessoal atualizado' } }])
  await form(page).getByLabel('Escopo', { exact: true }).selectOption('future')
  await form(page).getByLabel('Data inicial', { exact: true }).fill('2027-01-04')
  await form(page).getByLabel('Início previsto').fill('11:07'); await form(page).getByLabel('Fim previsto').fill('12:07')
  await form(page).getByRole('button', { name: 'Revisar alteração', exact: true }).click()
  await form(page).getByRole('button', { name: 'Confirmar alteração', exact: true }).click()
  await expect(form(page).getByRole('alert')).toContainText('Os dados mudaram')
  await form(page).getByRole('button', { name: 'Recarregar base para revisar o rascunho' }).click()
  await confirm(page)
  await editFromBlock(page)
  await form(page).getByLabel('Escopo', { exact: true }).selectOption('all')
  await form(page).getByLabel('Início previsto').fill('11:17'); await form(page).getByLabel('Fim previsto').fill('12:17'); await confirm(page)
  await connect(page)
  await expect.poll(async () => (await local(page)).outbox.length).toBe(0)
  const confirmed = (await local(page)).document!.records
  const independent = await browser.newContext({ viewport: testInfo.project.use.viewport, timezoneId: 'UTC' })
  await backend(independent, store)
  const second = await independent.newPage(); await second.clock.install({ time: new Date('2027-01-04T12:00:00Z') })
  await second.goto(`${fixture}#/time-tracker/calendar`); await second.getByRole('button', { name: 'Entrar com Google' }).click(); await connect(second)
  await expect.poll(async () => (await local(second)).document?.records).toEqual(confirmed)
  await independent.close()
})

test('seleciona, move, resize e double click propõem sem gravar antes da confirmação', async ({ page, context }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'Gestos de ponteiro preciso exclusivos do desktop.')
  await setup(page, context); await disconnect(page)
  const before = await local(page)
  const scroll = page.locator('.calendar-scroll'); await scroll.scrollIntoViewIfNeeded(); await scroll.evaluate(e => { e.scrollTop = 400 })
  const column = page.locator('.calendar-day-column[data-date="2027-01-04"]'), rect = await column.boundingBox()
  const scrollRect = await scroll.boundingBox(); const x = rect!.x + rect!.width / 2
  // 11:00 to 12:15, within the current vertical viewport.
  const y = rect!.y + 11 * 64
  expect(y).toBeLessThan(scrollRect!.y + scrollRect!.height)
  await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x, y + 80, { steps: 8 }); await page.mouse.up()
  await expect(form(page).getByLabel('Início previsto')).toHaveValue('11:00')
  await expect(form(page).getByLabel('Fim previsto')).toHaveValue('12:15')
  expect((await local(page)).document?.records).toEqual(before.document?.records)
  await form(page).getByRole('button', { name: 'Cancelar', exact: true }).click()
  const block = column.locator('.calendar-block').filter({ has: page.locator('.calendar-block-main', { hasText: '09:00–10:00' }) }).first()
  await block.scrollIntoViewIfNeeded()
  const b = await block.boundingBox()
  await page.mouse.move(b!.x + 12, b!.y + 20); await page.mouse.down(); await page.mouse.move(b!.x + 12, b!.y + 84, { steps: 8 }); await page.mouse.up()
  await expect(form(page).getByLabel('Início previsto')).toHaveValue('10:00')
  expect((await local(page)).document?.records).toEqual(before.document?.records)
  await form(page).getByRole('button', { name: 'Cancelar', exact: true }).click()
  const resize = block.locator('.calendar-resize-end'); await resize.scrollIntoViewIfNeeded(); const edge = await resize.boundingBox()
  await page.mouse.move(edge!.x + 8, edge!.y + 4); await page.mouse.down(); await page.mouse.move(edge!.x + 8, edge!.y + 36, { steps: 6 }); await page.mouse.up()
  await expect(form(page).getByLabel('Fim previsto')).toHaveValue('10:30')
  await form(page).getByRole('button', { name: 'Cancelar', exact: true }).click()
  await block.locator('button').dblclick(); await expect(form(page)).toHaveCount(1)
  await form(page).getByRole('button', { name: 'Cancelar', exact: true }).click()
  const after = await local(page); expect(after.document?.records).toEqual(before.document?.records); expect(after.outbox).toEqual(before.outbox)
})


test('cria bloco/tarefa por formulário, trata falha local e remove rascunho após logout', async ({ page, context }) => {
  await setup(page, context); await disconnect(page)
  const before = await local(page)
  await page.getByRole('button', { name: 'Novo planejamento', exact: true }).click()
  await form(page).getByLabel('Início previsto').fill('14:07'); await form(page).getByLabel('Fim previsto').fill('15:13')
  await page.evaluate(() => (window as unknown as { trackerTest: { failNextCommit(): void } }).trackerTest.failNextCommit())
  await form(page).getByRole('button', { name: 'Revisar alteração', exact: true }).click(); await form(page).getByRole('button', { name: 'Confirmar alteração', exact: true }).click()
  await expect(form(page).getByRole('alert')).toContainText('Falha local simulada')
  expect((await local(page)).document?.records).toEqual(before.document?.records); expect((await local(page)).outbox).toEqual(before.outbox)
  await confirm(page)
  expect(Object.values((await local(page)).document!.records).filter(r => r.kind === 'schedule').some(r => latest(r).segments.some(s => s.rule.pattern === 'once' && s.rule.startTime === '14:07' && s.rule.endTime === '15:13'))).toBe(true)
  await page.getByRole('region', { name: 'Tarefas diárias', exact: true }).getByRole('button', { name: '+ Tarefa diária', exact: true }).first().click()
  await expect(form(page).getByLabel('Início previsto')).toHaveCount(0)
  await expect(form(page).getByRole('combobox', { name: 'Atividade', exact: true })).toHaveValue(id(3))
  await confirm(page)
  await page.getByRole('button', { name: 'Novo planejamento', exact: true }).click()
  await form(page).getByRole('button', { name: 'Cancelar', exact: true }).focus(); await page.keyboard.press('Tab')
  expect(await page.locator('dialog').evaluate(d => d.contains(document.activeElement))).toBe(true)
  await page.evaluate(() => { localStorage.removeItem('test-tracker-login'); window.dispatchEvent(new StorageEvent('storage', { key: 'test-tracker-login' })) })
  await expect(form(page)).toHaveCount(0); await expect(page.getByRole('heading', { name: 'Calendário', exact: true })).toHaveCount(0)
})

test('interrompe gesto por Escape, perda de captura, navegação e mudança de layout', async ({ page, context }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'Alternativas por formulário são verificadas no celular.')
  await setup(page, context); await disconnect(page)
  const baseline = await local(page)
  const scroll = page.locator('.calendar-scroll'); await scroll.scrollIntoViewIfNeeded(); await scroll.evaluate(e => { e.scrollTop = 400 })
  async function begin() {
    const rect = await page.locator('.calendar-day-column[data-date="2027-01-04"]').boundingBox()
    const x = rect!.x + rect!.width / 2, y = rect!.y + 11 * 64
    await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x, y + 32, { steps: 5 })
    await expect(page.locator('.calendar-gesture-preview')).toHaveCount(1)
  }
  await begin(); await page.keyboard.press('Escape'); await page.mouse.up()
  await expect(page.locator('.calendar-gesture-preview')).toHaveCount(0); await expect(form(page)).toHaveCount(0)
  await begin()
  await page.locator('.calendar-day-column[data-date="2027-01-04"]').dispatchEvent('lostpointercapture')
  await page.mouse.up(); await expect(form(page)).toHaveCount(0)
  await begin()
  await page.getByRole('button', { name: 'Próxima semana', exact: true }).dispatchEvent('click')
  await page.mouse.up(); await expect(form(page)).toHaveCount(0)
  await page.getByRole('button', { name: 'Hoje', exact: true }).click()
  await scroll.scrollIntoViewIfNeeded(); await scroll.evaluate(e => { e.scrollTop = 400 })
  await begin(); await page.setViewportSize({ width: 760, height: 1000 }); await page.mouse.up()
  await expect(page.locator('.calendar-day-column')).toHaveCount(1); await expect(form(page)).toHaveCount(0)
  expect((await local(page)).document?.records).toEqual(baseline.document?.records); expect((await local(page)).outbox).toEqual(baseline.outbox)
})

test.describe('fuso de exibição com horário de verão', () => {
  test.use({ timezoneId: 'America/New_York' })
  test('mostra salto/repetição, offsets e alternativa acessível em ampliação de 200%', async ({ page, context }) => {
    await setup(page, context); await disconnect(page)
    const state = await local(page), row = structuredClone(state.document!.records[`schedule:${id(10)}`])
    row.id = id(400); row.revision = id(401)
    latest(row).id = id(402); latest(row).segments[0].id = id(403)
    Object.assign(latest(row).segments[0].rule, { zone: 'America/New_York', startTime: '00:30', endTime: '02:30' })
    await save(page, [row])
    await page.getByLabel('Data selecionada').fill('2027-03-14')
    await expect(page.locator('.calendar-transition').filter({ hasText: 'Salto de fuso' })).toHaveCount(1)
    await page.getByLabel('Data selecionada').fill('2027-11-07')
    const day = page.locator('.calendar-day-column[data-date="2027-11-07"]')
    await expect(day.locator('.calendar-transition')).toContainText('Hora repetida')
    await expect(day.locator('.calendar-resize')).toHaveCount(0)
    expect(await day.locator('.calendar-block-main').filter({ hasText: 'UTC-04:00' }).count()).toBeGreaterThan(0)
    expect(await day.locator('.calendar-block-main').filter({ hasText: 'UTC-05:00' }).count()).toBeGreaterThan(0)
    const block = day.locator('.calendar-block-main').filter({ hasText: 'UTC-04:00' }).first()
    await block.press('Enter')
    const details = page.getByRole('region', { name: 'Detalhes da ocorrência', exact: true })
    await expect(details).toContainText('180 min')
    await page.evaluate(() => { document.body.style.zoom = '2' })
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await details.getByRole('button', { name: 'Editar ocorrência', exact: true }).click()
    await expect(form(page)).toBeVisible()
    await form(page).getByRole('button', { name: 'Cancelar', exact: true }).click()
  })
})

test('mede navegação e gesto com 200 blocos semanais e 1.000 regras abertas', async ({ page, context }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'Carga de grade semanal medida no desktop; formulários móveis cobertos separadamente.')
  test.setTimeout(60000)
  await setup(page, context); await disconnect(page)
  const template = structuredClone((await local(page)).document!.records[`schedule:${id(10)}`])
  const batch = Array.from({ length: 1000 }, (_, i) => {
    const row = structuredClone(template); row.id = id(10000 + i); row.revision = id(11000 + i)
    const snapshot = latest(row); snapshot.id = id(12000 + i); snapshot.segments[0].id = id(13000 + i)
    const rule = snapshot.segments[0].rule
    if (i < 200) {
      Object.assign(rule, { pattern: 'weekly', weekdays: [i % 7 + 1], startTime: `${String(1 + Math.floor(Math.floor(i / 7) / 4)).padStart(2, '0')}:${String(Math.floor(i / 7) % 4 * 15).padStart(2, '0')}`, endTime: '10:00' })
    } else rule.startDate = '2030-01-01'
    return row
  })
  const started = performance.now(); await save(page, batch)
  await expect.poll(async () => Object.values((await local(page)).document!.records).filter(r => r.kind === 'schedule').length).toBe(1004)
  const loadMs = Math.round(performance.now() - started), baseline = await local(page)
  await page.getByLabel('Data selecionada').fill('2027-01-11'); await page.getByRole('button', { name: 'Hoje', exact: true }).click()
  const scroll = page.locator('.calendar-scroll'); await scroll.scrollIntoViewIfNeeded(); await scroll.evaluate(e => { e.scrollTop = 400 })
  const rect = await page.locator('.calendar-day-column[data-date="2027-01-04"]').boundingBox()
  const x = rect!.x + rect!.width / 2, y = rect!.y + 11 * 64, interactionStarted = performance.now()
  await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x, y + 32, { steps: 4 }); await page.mouse.up()
  await expect(form(page)).toBeVisible()
  const gestureMs = Math.round(performance.now() - interactionStarted)
  await form(page).getByRole('button', { name: 'Cancelar', exact: true }).click()
  expect((await local(page)).document!.records).toEqual(baseline.document!.records)
  expect((await local(page)).outbox).toEqual(baseline.outbox)
  const measurement = { environment: 'Chromium desktop 1440x1000; synthetic local IndexedDB; controlled clock', openRules: 1000, visibleWeeklyBlocks: 200, loadAndProjectionMs: loadMs, gestureAndFormMs: gestureMs }
  console.info(JSON.stringify(measurement)); await testInfo.attach('calendar-load-measurement', { body: JSON.stringify(measurement, null, 2), contentType: 'application/json' })
})


test('orienta cadastro quando o gesto não encontra Time Block ativo', async ({ page, context }) => {
  await setup(page, context); await disconnect(page)
  const state = await local(page), activity = state.document!.records[`activity:${id(2)}`]
  await save(page, [{ ...activity, revision: id(9000), payload: { ...activity.payload, status: 'Completed', completedAt: '2027-01-04T12:00:00.000Z' } }])
  const baseline = await local(page)
  // The time selector is desktop-only; expose the same constrained editor request
  // through its real gesture on a sufficiently wide viewport in both projects.
  await page.setViewportSize({ width: 1440, height: 1000 })
  await expect(page.locator('.calendar-day-column')).toHaveCount(7)
  const scroll = page.locator('.calendar-scroll'); await scroll.scrollIntoViewIfNeeded(); await scroll.evaluate(e => { e.scrollTop = 400 })
  const column = await page.locator('.calendar-day-column[data-date="2027-01-04"]').boundingBox()
  const x = column!.x + column!.width / 2, y = column!.y + 11 * 64
  await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x, y + 32, { steps: 4 }); await page.mouse.up()
  await expect(form(page).getByRole('status')).toContainText('Nenhuma atividade ativa compatível')
  await expect(form(page).getByRole('button', { name: 'Revisar alteração', exact: true })).toBeDisabled()
  await form(page).getByRole('link', { name: 'Abrir Atividades', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Gerenciamento de atividades', exact: true })).toBeVisible()
  expect((await local(page)).document!.records).toEqual(baseline.document!.records)
  expect((await local(page)).outbox).toEqual(baseline.outbox)
})


test('revisão de layout: largura útil, resumos antes dos controles, datas locais e fuso por select', async ({ page, context }, testInfo) => {
  await setup(page, context); await disconnect(page)
  const desktop = testInfo.project.name === 'desktop'
  if (desktop) await page.setViewportSize({ width: 2560, height: 1440 })
  const geometry = await page.evaluate(() => {
    const main = document.querySelector('main')!, workspace = document.querySelector('.calendar-page')!, summary = document.querySelector('.calendar-summary')!, toolbar = document.querySelector('.calendar-toolbar')!
    const style = getComputedStyle(main)
    return { available: main.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight), used: workspace.getBoundingClientRect().width, above: summary.getBoundingClientRect().bottom <= toolbar.getBoundingClientRect().top, overflow: document.documentElement.scrollWidth > innerWidth }
  })
  expect(Math.abs(geometry.available - geometry.used)).toBeLessThan(2)
  expect(geometry.above).toBe(true); expect(geometry.overflow).toBe(false)
  await expect(page.locator('.calendar-current')).toContainText('04/01/2027')
  await expect(page.locator('.calendar-storage')).toContainText('Drive desconectado')
  await expect(page.getByText('Lista acessível de ocorrências e ações', { exact: true })).toHaveCount(0)
  const primary = page.getByRole('button', { name: 'Novo planejamento', exact: true })
  expect(await primary.evaluate(e => getComputedStyle(e).backgroundColor !== getComputedStyle(document.querySelector('.calendar-summary-card')!).backgroundColor)).toBe(true)
  await primary.click()
  const zone = form(page).getByRole('combobox', { name: 'Fuso de referência' })
  await expect(zone).toBeVisible()
  await zone.selectOption({ label: 'Horário de Brasília' })
  await form(page).getByLabel('Início previsto').fill('14:07'); await form(page).getByLabel('Fim previsto').fill('15:13')
  await form(page).getByRole('button', { name: 'Revisar alteração', exact: true }).click()
  const review = form(page).getByRole('region', { name: 'Revisar alteração' })
  await expect(review).toContainText('04/01/2027'); await expect(review).toContainText('Horário de Brasília')
  expect(await form(page).innerText()).not.toContain('America/Sao_Paulo')
  await form(page).getByRole('button', { name: 'Confirmar alteração', exact: true }).click(); await expect(form(page)).toHaveCount(0)
  const created = Object.values((await local(page)).document!.records).find(r => r.kind === 'schedule' && latest(r).segments.some(s => s.rule.pattern === 'once' && s.rule.startTime === '14:07'))!
  expect(latest(created).segments[0].rule.zone).toBe('America/Sao_Paulo')
  expect(await calendar(page).innerText()).not.toMatch(/America\/Sao_Paulo|2027-01-04/)
  await page.screenshot({ path: testInfo.outputPath('layout-1.4.1.png'), fullPage: true, animations: 'disabled' })
  await page.getByRole('link', { name: 'Planejamentos', exact: true }).click()
  const row = page.getByRole('row').filter({ hasText: '14:07–15:13' })
  await expect(row).toContainText('Horário de Brasília'); await expect(row).toContainText('04/01/2027')
  await row.getByRole('button', { name: 'Editar série', exact: true }).click()
  await expect(form(page).getByRole('combobox', { name: 'Fuso de referência' })).toHaveValue('America/Sao_Paulo')
  await form(page).getByRole('button', { name: 'Cancelar', exact: true }).click()
  for (const label of ['Atividades', 'Categorias']) {
    await page.getByRole('link', { name: label, exact: true }).click()
    expect(await page.locator('main').evaluate(e => getComputedStyle(e).maxWidth)).toBe('none')
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  }
})
