import { expect, test, type Page } from '@playwright/test'
import { setup, local, save, id, backend, connect, fixture } from './fixtures/calendar-support'
test.skip(Boolean(process.env.PLAYWRIGHT_BASE_URL), 'Fixture local com dados sintéticos.')
test.use({ timezoneId: 'UTC' })
const form=(page:Page)=>page.getByRole('dialog',{name:/Iniciar atividade|Finalizar apontamento|Registrar intervalo retroativo|Corrigir apontamento|Excluir apontamento/})
const entries=(page:Page)=>page.getByRole('region',{name:'Apontamentos reais'})
async function goEntries(page:Page){await page.getByRole('link',{name:'Apontamentos',exact:true}).click();await expect(entries(page)).toBeVisible()}
async function confirm(page:Page){await form(page).getByRole('button',{name:'Revisar apontamento',exact:true}).click();await form(page).getByRole('button',{name:'Confirmar apontamento',exact:true}).click();await expect(form(page)).toHaveCount(0)}
async function retro(page:Page,start:string,end:string,day='2027-01-04') {
  await entries(page).getByRole('button',{name:'Registrar intervalo retroativo',exact:true}).click()
  await form(page).getByLabel('Fuso dos horários').selectOption('UTC')
  await form(page).getByLabel('Data de início').fill(day);await form(page).getByLabel('Hora de início').fill(start)
  await form(page).getByLabel('Data de fim').fill(day);await form(page).getByLabel('Hora de fim').fill(end)
}
test('check-in/out, bloqueio de segundo ativo e recuperação após refresh sem Drive',async({page,context})=>{
  await setup(page,context);await goEntries(page)
  await entries(page).getByRole('button',{name:'Iniciar atividade',exact:true}).click();await confirm(page)
  const opened=Object.values((await local(page)).document!.records).find(r=>r.kind==='time-entry')!
  await expect(entries(page).getByRole('region',{name:'Execução atual'})).toContainText('Estudar')
  await entries(page).getByRole('button',{name:'Iniciar atividade',exact:true}).click();await form(page).getByRole('button',{name:'Revisar apontamento',exact:true}).click()
  await expect(form(page).getByRole('alert')).toContainText('Finalize a atividade em andamento');await form(page).getByRole('button',{name:'Cancelar',exact:true}).click()
  await page.reload();await expect(entries(page)).toBeVisible();await expect(entries(page).getByRole('region',{name:'Execução atual'})).toContainText('Em andamento')
  await page.clock.fastForward('01:00:00');await entries(page).getByRole('button',{name:'Finalizar',exact:true}).click();await confirm(page)
  const state=await local(page);expect(state.document!.records[`time-entry:${opened.id}`].payload.endedAt).not.toBeNull();expect(state.outbox.length).toBeGreaterThan(0)
})
test('retroativo valida futuro, sobreposição, adjacência e dupla confirmação de exclusão',async({page,context})=>{
  await setup(page,context);await goEntries(page)
  await retro(page,'13:00','14:00');await form(page).getByRole('button',{name:'Revisar apontamento',exact:true}).click();await expect(form(page).getByRole('alert')).toContainText('futuro')
  await form(page).getByLabel('Hora de início').fill('08:00');await form(page).getByLabel('Hora de fim').fill('09:00');await confirm(page)
  await retro(page,'08:30','09:30');await form(page).getByRole('button',{name:'Revisar apontamento',exact:true}).click();await expect(form(page).getByRole('alert')).toContainText('sobrepostos')
  await form(page).getByLabel('Hora de início').fill('09:00');await form(page).getByLabel('Hora de fim').fill('09:30');await confirm(page)
  const before=await local(page)
  await entries(page).getByRole('button',{name:'Excluir Estudar',exact:true}).first().click();await form(page).getByRole('button',{name:'Cancelar',exact:true}).click()
  expect((await local(page)).document!.records).toEqual(before.document!.records)
  await entries(page).getByRole('button',{name:'Excluir Estudar',exact:true}).first().click();await form(page).getByRole('checkbox',{name:'Confirmo que desejo excluir este apontamento.'}).check();await form(page).getByRole('button',{name:'Continuar exclusão'}).click()
  await expect(form(page).getByRole('heading',{name:'Segunda confirmação de exclusão'})).toBeVisible()
  await form(page).getByRole('button',{name:'Cancelar',exact:true}).click();expect((await local(page)).document!.records).toEqual(before.document!.records)
  await entries(page).getByRole('button',{name:'Excluir Estudar',exact:true}).first().click();await form(page).getByRole('checkbox',{name:'Confirmo que desejo excluir este apontamento.'}).check();await form(page).getByRole('button',{name:'Continuar exclusão'}).click()
  await form(page).getByRole('button',{name:'Confirmar exclusão',exact:true}).click();await expect(form(page)).toHaveCount(0)
  const state=await local(page);expect(Object.values(state.document!.records).filter(r=>r.kind==='time-entry'&&r.deleted)).toHaveLength(1)
})
test('inicia bloco e Daily Task pelo calendário sem salvar previsão',async({page,context},testInfo)=>{
  await setup(page,context)
  const before=Object.values((await local(page)).document!.records).filter(r=>r.kind==='schedule')
  const block=page.locator('.calendar-day-column[data-date="2027-01-04"] .calendar-block-main').filter({hasText:'09:00–10:00'}).first()
  if(testInfo.project.name==='mobile'){await block.scrollIntoViewIfNeeded();await block.tap();await page.getByRole('form',{name:'Formulário de planejamento'}).getByRole('button',{name:'Iniciar esta ocorrência'}).click()}
  else{await block.focus();await page.keyboard.press('Enter');await page.getByRole('button',{name:'Iniciar ocorrência selecionada'}).click()}
  await confirm(page);await page.clock.fastForward(60000)
  await page.getByRole('region',{name:'Execução atual'}).getByRole('button',{name:'Finalizar',exact:true}).click();await confirm(page)
  await page.getByRole('region',{name:'Tarefas diárias',exact:true}).getByRole('button',{name:/^Ler/}).first().click()
  await page.getByRole('form',{name:'Formulário de planejamento'}).getByRole('button',{name:'Iniciar esta ocorrência'}).click();await confirm(page)
  const rows=Object.values((await local(page)).document!.records),facts=rows.filter(r=>r.kind==='time-entry')
  expect(facts).toHaveLength(2);expect(facts[0].payload.activityId).toBe(id(2));expect(facts[1].payload.activityId).toBe(id(3));expect(facts.every(r=>!!r.payload.occurrenceRef)).toBe(true)
  expect(rows.filter(r=>r.kind==='schedule')).toEqual(before)
})
test('pagina 21 entradas, mantém ativo fora do filtro e revalida rascunho após mudança/falha local',async({page,context})=>{
  await setup(page,context);await goEntries(page)
  const from=Date.parse('2027-01-04T00:00:00.000Z')
  await save(page,Array.from({length:21},(_,n)=>({kind:'time-entry',id:id(1000+n),revision:id(2000+n),payloadVersion:1,payload:{activityId:id(2),startedAt:new Date(from+n*1200000).toISOString(),endedAt:new Date(from+n*1200000+600000).toISOString()}})))
  await expect(entries(page).locator('tbody tr')).toHaveCount(20)
  await entries(page).getByRole('button',{name:'Próxima',exact:true}).click();await expect(entries(page).locator('tbody tr')).toHaveCount(1)
  await entries(page).getByRole('button',{name:'Iniciar atividade',exact:true}).click();await confirm(page)
  await entries(page).getByLabel('Filtrar atividade').selectOption(id(3));await expect(entries(page).getByRole('region',{name:'Execução atual'})).toContainText('Estudar')
  await entries(page).getByLabel('Filtrar atividade').selectOption('');await expect(entries(page).getByRole('button',{name:'Anterior',exact:true})).toBeDisabled()
  await retro(page,'08:00','09:00')
  const state=await local(page),category=state.document!.records[`category:${id(1)}`]
  await save(page,[{...category,revision:id(9999),payload:{name:'Pessoal revisado'}}])
  await form(page).getByRole('button',{name:'Revisar apontamento'}).click();await form(page).getByRole('button',{name:'Recarregar base para revisar o rascunho'}).click()
  await page.evaluate(()=>{(window as unknown as {trackerTest:{failNextCommit():void}}).trackerTest.failNextCommit()})
  const before=(await local(page)).document!.records
  await form(page).getByRole('button',{name:'Revisar apontamento'}).click();await form(page).getByRole('button',{name:'Confirmar apontamento'}).click();await expect(form(page).getByRole('alert')).toContainText('Falha local simulada')
  expect((await local(page)).document!.records).toEqual(before)
  await confirm(page)
})
test('associação ambígua oferece escolha ou espontâneo; retomada mantém ocorrência e calendário factual',async({page,context},testInfo)=>{
  await setup(page,context);await goEntries(page)
  await retro(page,'09:35','09:45');await form(page).getByRole('button',{name:'Revisar apontamento'}).click();await expect(form(page).getByRole('alert')).toContainText('várias ocorrências')
  const select=form(page).getByLabel('Vínculo com planejamento'),value=await select.locator('option').nth(2).getAttribute('value')
  await select.selectOption(value!);await confirm(page)
  const first=Object.values((await local(page)).document!.records).find(r=>r.kind==='time-entry')!
  await entries(page).getByRole('button',{name:'Retomar Estudar',exact:true}).click();await confirm(page)
  const factual=Object.values((await local(page)).document!.records).filter(r=>r.kind==='time-entry')
  expect(factual).toHaveLength(2);expect(factual[1].payload.occurrenceRef).toEqual(first.payload.occurrenceRef)
  await page.getByRole('link',{name:'Calendário',exact:true}).click();await expect(page.getByRole('region',{name:'Execução atual'})).toContainText('Em andamento')
  await expect(page.locator('.calendar-entry')).not.toHaveCount(0);await expect(page.locator('.calendar-block:not(.calendar-entry)')).not.toHaveCount(0)
  await page.clock.fastForward('00:30:00');await page.locator('.calendar-scroll').evaluate(e=>{e.scrollTop=500})
  for(const theme of ['escuro','claro']){await page.getByRole('button',{name:`Usar tema ${theme}`}).click();await page.screenshot({path:testInfo.outputPath(`tracking-${theme}.png`),fullPage:true,animations:'disabled'});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)}
  const before=(await local(page)).document!.records;await page.clock.fastForward('12:30:00');expect((await local(page)).document!.records).toEqual(before)
  await page.getByLabel('Data selecionada').fill('2027-02-01');await expect(page.getByRole('region',{name:'Execução atual'})).toContainText('Estudar')
})
test('histórico Completed permite corrigir/excluir, conserva precisão e protege identidade',async({page,context})=>{
  await setup(page,context);await goEntries(page)
  const state=await local(page),activity=state.document!.records[`activity:${id(2)}`]
  await save(page,[{kind:'time-entry',id:id(800),revision:id(801),payloadVersion:1,payload:{activityId:activity.id,startedAt:'2027-01-04T07:00:00.123Z',endedAt:'2027-01-04T08:00:00.456Z'}}])
  await save(page,[{...activity,revision:id(802),payload:{...activity.payload,status:'Completed',completedAt:'2027-01-04T12:00:00.000Z'}}])
  await entries(page).getByRole('button',{name:'Corrigir Estudar',exact:true}).click();await form(page).getByLabel('Fuso dos horários').selectOption('UTC');await confirm(page)
  expect((await local(page)).document!.records[`time-entry:${id(800)}`].payload.endedAt).toBe('2027-01-04T08:00:00.456Z')
  await expect(entries(page).getByRole('button',{name:'Retomar Estudar',exact:true})).toBeDisabled()
  await entries(page).getByRole('button',{name:'Corrigir Estudar',exact:true}).click();await page.keyboard.press('Escape');await expect(form(page)).toHaveCount(0)
  await entries(page).getByRole('button',{name:'Corrigir Estudar',exact:true}).click();await expect(form(page)).toBeVisible()
  await page.keyboard.press('Escape');await page.getByRole('button',{name:'Menu da conta'}).click();await page.getByRole('button',{name:'Sair',exact:true}).click();await expect(entries(page)).toHaveCount(0)
})
test('DST factual rejeita lacuna e exige offset repetido, com teclado/zoom e temas',async({page,context})=>{
  await setup(page,context,new Date('2027-11-08T12:00:00.000Z'));await goEntries(page)
  await retro(page,'02:30','03:30','2027-03-14');await form(page).getByLabel('Fuso dos horários').selectOption('America/New_York')
  // Zone changes preserve UTC; edit after choosing the zone to state the civil facts.
  await form(page).getByLabel('Data de início').fill('2027-03-14');await form(page).getByLabel('Data de fim').fill('2027-03-14');await form(page).getByLabel('Hora de fim').fill('03:30');await form(page).getByLabel('Hora de início').fill('02:30');await form(page).getByRole('button',{name:'Revisar apontamento'}).click();await expect(form(page).getByRole('alert')).toContainText('inexistente')
  await form(page).getByLabel('Data de início').fill('2027-11-07');await form(page).getByLabel('Hora de início').fill('01:30');await form(page).getByLabel('Data de fim').fill('2027-11-07');await form(page).getByLabel('Hora de fim').fill('02:30')
  await form(page).getByLabel('Offset de início').selectOption('-04:00');await page.keyboard.press('Tab')
  await page.evaluate(()=>{document.documentElement.style.zoom='2'});await confirm(page)
  const e=Object.values((await local(page)).document!.records).find(r=>r.kind==='time-entry')!
  expect(e.payload.startedAt).toBe('2027-11-07T05:30:00.000Z');expect(e.payload.endedAt).toBe('2027-11-07T07:30:00.000Z')
})
test('alternância sequencial entre contextos recupera aberto confirmado e encerramento',async({page,context,browser})=>{
  const store=await setup(page,context);await goEntries(page);await entries(page).getByRole('button',{name:'Iniciar atividade',exact:true}).click();await confirm(page)
  await expect.poll(async()=>(await local(page)).outbox.length).toBe(0)
  const second=await browser.newContext();await backend(second,store);const b=await second.newPage();await b.clock.install({time:new Date('2027-01-04T13:00:00.000Z')});await b.goto(`${fixture}#/time-tracker/entries`)
  await b.getByRole('button',{name:'Entrar com Google'}).click();await connect(b);await goEntries(b)
  await expect(b.getByRole('region',{name:'Execução atual'})).toContainText('Estudar');await entries(b).getByRole('button',{name:'Finalizar',exact:true}).click();await confirm(b)
  await expect.poll(async()=>(await local(b)).outbox.length).toBe(0)
  await page.getByRole('link',{name:'Sincronização',exact:true}).click();await page.getByRole('button',{name:'Conferir sincronização'}).click();await goEntries(page)
  await expect(entries(page).getByRole('region',{name:'Execução atual'})).toContainText('Nenhuma atividade em execução')
  await second.close()
})
