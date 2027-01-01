import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { setup, local, save, id, navigate } from './fixtures/calendar-support'
import { preferencesId, preferencesKey } from '../../src/modules/time-tracker/domain/quick-actions'
import type { RecordVersion } from '../../src/modules/time-tracker/domain/model'
const releaseVersion=(JSON.parse(readFileSync(new URL('../../package.json',import.meta.url),'utf8')) as {version:string}).version
test.skip(Boolean(process.env.PLAYWRIGHT_BASE_URL), 'Fixtures sintéticas locais, sem escrever dados privados em produção.')
test.use({ timezoneId: 'UTC' })
const panel = (page: Page) => page.getByRole('region', { name: 'Ações rápidas', exact: true })
const dialog = (page: Page) => page.getByRole('dialog')
const active = (page: Page) => panel(page).getByRole('region', { name: 'Execução atual' })
const liveEntries = async (page: Page) => Object.values((await local(page)).document!.records).filter(r => r.kind === 'time-entry' && !r.deleted)
async function favorite(page: Page, name: string) {
  if (await panel(page).getByRole('button', { name: 'Gerenciar favoritas', exact: true }).count()) await panel(page).getByRole('button', { name: 'Gerenciar favoritas', exact: true }).click()
  await panel(page).getByRole('button', { name: `Favoritar ${name}`, exact: true }).click()
  await expect(panel(page).getByRole('button', { name: `Remover favorita ${name}`, exact: true })).toBeVisible()
}
async function confirmSwitch(page: Page) {
  if (await dialog(page).getByRole('button', { name: 'Revisar troca', exact: true }).count()) await dialog(page).getByRole('button', { name: 'Revisar troca', exact: true }).click()
  await expect(dialog(page).getByRole('heading', { name: 'Revisar troca de atividade' })).toBeFocused()
  await dialog(page).getByRole('button', { name: 'Continuar troca', exact: true }).click()
  await expect(dialog(page).getByRole('heading', { name: 'Segunda confirmação de troca' })).toBeFocused()
  await dialog(page).getByRole('button', { name: 'Confirmar troca', exact: true }).click()
}
test('painel disponível nas seis seções, privado, com contexto e ausência nos outros módulos', async ({ page, context }) => {
  await setup(page, context)
  for (const route of ['Calendário', 'Apontamentos', 'Atividades', 'Categorias', 'Planejamentos', 'Sincronização']) {
    await page.getByRole('navigation', { name: 'Seções do Time Tracker' }).getByRole('link', { name: route, exact: true }).click()
    await expect(panel(page)).toBeVisible(); await expect(panel(page).getByRole('region', { name: 'Próxima previsão', exact: true })).toContainText('Estudar')
    await expect(panel(page).getByRole('region', { name: 'Tarefas de hoje', exact: true })).toContainText('Ler')
    if(route==='Calendário') {
      const calendar=await page.getByRole('region',{name:'Calendário de planejamento',exact:true}).boundingBox(),actions=await panel(page).boundingBox()
      expect(calendar).not.toBeNull();expect(actions).not.toBeNull();expect(actions!.y).toBeGreaterThanOrEqual(calendar!.y+calendar!.height)
    }
  }
  await navigate(page, 'Mangás'); await expect(panel(page)).toHaveCount(0)
  await navigate(page, 'Time Tracker'); await expect(panel(page)).toBeVisible()
})
test('favoritas executam direto, própria ativa é no-op e troca usa duas confirmações com timestamp comum', async ({ page, context }) => {
  await setup(page, context); await favorite(page, 'Estudar'); await favorite(page, 'Ler')
  await panel(page).getByRole('button', { name: 'Concluir gerenciamento' }).click()
  await panel(page).getByRole('button', { name: 'Executar favorita Estudar' }).click(); await expect(active(page)).toContainText('Estudar')
  await expect.poll(async () => (await local(page)).outbox.length).toBe(0)
  await page.evaluate(() => (window as unknown as { trackerTest: { disconnect(): void } }).trackerTest.disconnect())
  const before = await local(page)
  await panel(page).getByRole('button', { name: 'Executar favorita Estudar' }).click(); expect(await local(page)).toEqual(before)
  await page.clock.fastForward(61000)
  await panel(page).getByRole('button', { name: 'Executar favorita Ler' }).click(); await confirmSwitch(page)
  await expect(dialog(page)).toHaveCount(0); await expect(active(page)).toContainText('Ler')
  const entries = await liveEntries(page), previous = entries.find(r => r.payload.activityId === id(2))!, current = entries.find(r => r.payload.activityId === id(3))!
  expect(previous.payload.endedAt).toBe(current.payload.startedAt); expect((await local(page)).outbox.at(-1)!.mutations).toHaveLength(2)
  await expect(page.getByRole('heading', { name: 'Ações rápidas', exact: true })).toBeFocused()
  await page.reload(); await expect(active(page)).toContainText('Ler'); await page.clock.fastForward(60000)
  await active(page).getByRole('button', { name: 'Finalizar', exact: true }).click(); await expect(active(page)).toContainText('Nenhuma atividade em execução')
  await expect(dialog(page)).toHaveCount(0)
})
test('cancelar cada confirmação e Escape preservam estado e não escrevem no Drive', async ({ page, context }) => {
  const store = await setup(page, context); await favorite(page, 'Estudar'); await favorite(page, 'Ler'); await panel(page).getByRole('button', { name: 'Concluir gerenciamento' }).click()
  await panel(page).getByRole('button', { name: 'Executar favorita Estudar' }).click(); await expect(active(page)).toContainText('Estudar'); await expect.poll(async () => (await local(page)).outbox.length).toBe(0)
  const before = await local(page), writes = store.writes
  for (const stage of ['first', 'final']) {
    await panel(page).getByRole('button', { name: 'Executar favorita Ler' }).click()
    if (stage === 'final') await dialog(page).getByRole('button', { name: 'Continuar troca' }).click()
    const buttons=dialog(page).locator('button:visible');await buttons.last().focus();await page.keyboard.press('Tab');await expect(buttons.first()).toBeFocused();await page.keyboard.press('Shift+Tab');await expect(buttons.last()).toBeFocused()
    await page.keyboard.press('Escape'); await expect(dialog(page)).toHaveCount(0)
    expect((await local(page)).document!.records).toEqual(before.document!.records); expect((await local(page)).outbox).toEqual(before.outbox); expect(store.writes).toBe(writes)
    await expect(panel(page).getByRole('button', { name: 'Executar favorita Ler' })).toBeFocused()
  }
})
test('Daily Task atendida sai da sugestão mas favorita permite repetição; nome e categoria são atuais', async ({ page, context }) => {
  await setup(page, context); await favorite(page, 'Ler'); await panel(page).getByRole('button', { name: 'Concluir gerenciamento' }).click()
  const tasks = panel(page).getByRole('region', { name: 'Tarefas de hoje', exact: true })
  await tasks.getByRole('button', { name: /^Iniciar Ler/ }).click(); await expect(active(page)).toContainText('Ler'); await expect(tasks.getByRole('button', { name: /^Iniciar Ler/ })).toHaveCount(0)
  await page.clock.fastForward(60000); await active(page).getByRole('button', { name: 'Finalizar', exact: true }).click(); await expect(active(page)).toContainText('Nenhuma atividade')
  await panel(page).getByRole('button', { name: 'Executar favorita Ler' }).click(); await expect.poll(async () => (await liveEntries(page)).length).toBe(2)
  await page.clock.fastForward(60000); await active(page).getByRole('button', { name: 'Finalizar', exact: true }).click(); await expect(active(page)).toContainText('Nenhuma atividade')
  const state = await local(page), activity = state.document!.records[`activity:${id(3)}`]
  await save(page, [{kind:'category',id:id(8999),revision:id(8998),payloadVersion:1,payload:{name:'Nova classificação'}},{ ...activity, revision: id(9000), payload: { ...activity.payload, name: 'Leitura atualizada', categoryId:id(8999) } }]); await expect(panel(page).getByRole('button', { name: 'Executar favorita Leitura atualizada' })).toBeVisible()
  await expect(panel(page).getByRole('region',{name:'Atividades favoritas',exact:true})).toContainText('Nova classificação')
  await save(page, [{ ...activity, revision: id(9001), payload: { ...activity.payload, name: 'Leitura atualizada', status: 'Completed', completedAt: new Date('2027-01-04T12:02:00.000Z').toISOString() } }]); await expect(panel(page).getByRole('button', { name: 'Executar favorita Leitura atualizada' })).toHaveCount(0)
  await panel(page).getByRole('button', { name: 'Gerenciar favoritas' }).click(); await expect(panel(page)).toContainText('Indisponível'); await panel(page).getByRole('button', { name: 'Remover favorita Leitura atualizada' }).click(); expect((await liveEntries(page)).length).toBe(2)
})
test('cadastro mínimo escolhe modalidade antes de salvar e falha de troca mantém tudo anterior', async ({ page, context }) => {
  await setup(page, context)
  await panel(page).getByRole('button', { name: 'Nova atividade e início' }).click()
  await dialog(page).getByLabel('Nome da nova atividade').fill('Caminhar'); await dialog(page).getByRole('combobox', { name: 'Categoria', exact: true }).selectOption(id(1)); await dialog(page).getByLabel('Critério de acompanhamento').selectOption('Duration')
  await expect(dialog(page).getByLabel('Modalidade de planejamento')).toHaveValue('Daily Task')
  await dialog(page).getByLabel('Modalidade de planejamento').selectOption('Time Block'); await dialog(page).getByLabel('Flexibilidade').selectOption('Flexible')
  await dialog(page).getByRole('button', { name: 'Cadastrar e iniciar' }).click(); await expect(active(page)).toContainText('Caminhar')
  await page.clock.fastForward(60000); await panel(page).getByRole('button', { name: 'Nova atividade e início' }).click()
  await dialog(page).getByLabel('Nome da nova atividade').fill('Pausa'); await dialog(page).getByRole('combobox', { name: 'Categoria', exact: true }).selectOption(id(1)); await dialog(page).getByLabel('Critério de acompanhamento').selectOption('Frequency')
  const before = (await local(page)).document!.records
  await page.evaluate(() => (window as unknown as { trackerTest: { failNextCommit(): void } }).trackerTest.failNextCommit())
  await confirmSwitch(page); await expect(dialog(page).getByRole('alert')).toContainText('Falha local simulada')
  expect((await local(page)).document!.records).toEqual(before); await expect(active(page)).toContainText('Caminhar')
  await dialog(page).getByRole('button', { name: 'Cancelar', exact: true }).click(); await panel(page).getByRole('button', { name: 'Nova atividade e início' }).click(); await dialog(page).getByLabel('Nome da nova atividade').fill('Descartada'); await page.keyboard.press('Enter'); expect((await local(page)).document!.records).toEqual(before); await page.keyboard.press('Escape')
})
test('associação ambígua exige escolha; mudança factual exige nova revisão', async ({ page, context }) => {
  await setup(page, context, new Date('2027-01-04T09:45:00.000Z')); await favorite(page, 'Estudar'); await panel(page).getByRole('button', { name: 'Concluir gerenciamento' }).click()
  await panel(page).getByRole('button', { name: 'Executar favorita Estudar' }).click(); await expect(dialog(page)).toContainText('várias ocorrências')
  const before = await local(page); await dialog(page).getByRole('button', { name: 'Iniciar agora' }).click(); expect((await local(page)).document!.records).toEqual(before.document!.records)
  const category = before.document!.records[`category:${id(1)}`]; await save(page, [{ ...category, revision: id(9080), payload: { name: 'Categoria nova' } }]); await expect(dialog(page)).toContainText('Os dados mudaram')
  await dialog(page).getByRole('button', { name: 'Atualizar base para revisar ação' }).click(); await dialog(page).getByLabel('Vínculo da ação rápida').selectOption('spontaneous'); await dialog(page).getByRole('button', { name: 'Iniciar agora' }).click(); await expect(active(page)).toContainText('Estudar')
  expect((await liveEntries(page))[0].payload.occurrenceRef).toBeUndefined()
})
test('ordena mais de vinte favoritas por teclado, mantém legibilidade nos temas e não disputa rolagem', async ({ page, context }, testInfo) => {
  await setup(page, context)
  const state = await local(page), activity = state.document!.records[`activity:${id(3)}`]
  const activities: RecordVersion[] = Array.from({ length: 23 }, (_, n) => ({ ...activity, id: id(500 + n), revision: id(600 + n), payload: { ...activity.payload, name: `Favorita ${String(n).padStart(2, '0')} · nome longo de atividade pessoal` } }))
  await save(page, [...activities, { kind: 'quick-action-preferences', id: preferencesId, revision: id(8000), payloadVersion: 1, payload: { activityIds: activities.map(row => row.id) } }])
  await panel(page).getByRole('button', { name: 'Gerenciar favoritas' }).click(); await panel(page).getByRole('button', { name: 'Próximas favoritas' }).click()
  const up = panel(page).getByRole('button', { name: `Mover ${activities[20].payload.name} para cima` }); await up.focus(); await page.keyboard.press('Enter')
  await expect.poll(async () => ((await local(page)).document!.records[preferencesKey].payload.activityIds as string[])[19]).toBe(activities[20].id)
  await panel(page).getByRole('button', { name: 'Concluir gerenciamento' }).click()
  for (const theme of ['light', 'dark']) {
    await page.evaluate(value => { document.documentElement.dataset.theme = value }, theme)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    await panel(page).getByRole('heading', { name: 'Ações rápidas', exact: true }).scrollIntoViewIfNeeded()
    await page.screenshot({ path: `docs/releases/${releaseVersion}/quick-actions-${testInfo.project.name}-${theme}.png`, fullPage: false })
  }
  const grid = page.locator('.calendar-scroll'); await expect(grid).toBeVisible()
  await grid.evaluate(node => { node.scrollTop = 700 }); const top = await grid.evaluate(node => node.scrollTop);expect(top).toBeGreaterThan(0);await page.clock.fastForward(60000);expect(await grid.evaluate(node => node.scrollTop)).toBe(top)
})

test('logout remove confirmação e conteúdo sem apagar execução durável da mesma conta', async ({ page, context }) => {
  await setup(page, context); await favorite(page, 'Estudar'); await favorite(page, 'Ler'); await panel(page).getByRole('button', { name: 'Concluir gerenciamento' }).click()
  await panel(page).getByRole('button', { name: 'Executar favorita Estudar' }).click(); await expect(active(page)).toContainText('Estudar')
  await panel(page).getByRole('button', { name: 'Executar favorita Ler' }).click(); await expect(dialog(page)).toBeVisible()
  await page.evaluate(() => { localStorage.removeItem('test-tracker-login'); window.dispatchEvent(new StorageEvent('storage',{key:'test-tracker-login'})) })
  await expect(dialog(page)).toHaveCount(0); await expect(panel(page)).toHaveCount(0)
  await page.getByRole('button',{name:'Entrar com Google'}).click(); await expect(active(page)).toContainText('Estudar')
  expect((await liveEntries(page)).filter(row=>row.payload.endedAt===null)).toHaveLength(1)
})
