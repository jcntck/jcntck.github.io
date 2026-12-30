import { expect, test } from '@playwright/test'
import { writeFile } from 'node:fs/promises'
import { setup, local, id, save } from './fixtures/calendar-support'
test.skip(Boolean(process.env.PLAYWRIGHT_BASE_URL),'Revisão com base sintética local.')
test.use({timezoneId:'UTC'})

test('execução substitui somente sua previsão vinculada e usa a largura da coluna',async({page,context},testInfo)=>{
  await setup(page,context)
  const state=await local(page),before=Object.values(state.document!.records).filter(r=>r.kind==='schedule')
  await save(page,[{kind:'time-entry',id:id(800),revision:id(801),payloadVersion:1,payload:{activityId:id(2),startedAt:'2027-01-04T08:00:00.000Z',endedAt:'2027-01-04T08:30:00.000Z',occurrenceRef:{scheduleId:id(10),ruleId:id(310),nominalDate:'2027-01-04'}}}])
  const day=page.locator('.calendar-day-column[data-date="2027-01-04"]')
  await expect(day.locator('.calendar-block:not(.calendar-entry) .calendar-block-main').filter({hasText:'09:00–10:00'})).toHaveCount(0)
  await expect(day.locator('.calendar-block:not(.calendar-entry) .calendar-block-main').filter({hasText:'09:30–10:30'})).toHaveCount(1)
  const fact=day.locator('.calendar-entry')
  await expect(fact).toHaveCount(1)
  expect(await fact.evaluate(e=>e.getBoundingClientRect().width/e.parentElement!.getBoundingClientRect().width)).toBeGreaterThan(.9)
  await fact.scrollIntoViewIfNeeded()
  await page.screenshot({path:testInfo.outputPath('replacement-calendar.png'),fullPage:true})
  await page.getByLabel('Data selecionada').fill('2027-01-05')
  const otherDay=page.locator('.calendar-day-column[data-date="2027-01-05"]')
  await expect(otherDay.locator('.calendar-block:not(.calendar-entry) .calendar-block-main').filter({hasText:'09:00–10:00'})).toHaveCount(1)
  expect(Object.values((await local(page)).document!.records).filter(r=>r.kind==='schedule')).toEqual(before)
  await page.getByLabel('Data selecionada').fill('2027-01-04')
  const first=(await local(page)).document!.records[`time-entry:${id(800)}`]
  const second={...first,id:id(802),revision:id(803),payload:{...first.payload,startedAt:'2027-01-04T08:30:00.000Z',endedAt:'2027-01-04T08:45:00.000Z'}}
  await save(page,[second])
  await save(page,[{...first,revision:id(804),previousRevision:first.revision,deleted:true}])
  await expect(day.locator('.calendar-entry')).toHaveCount(1)
  await expect(day.locator('.calendar-block:not(.calendar-entry) .calendar-block-main').filter({hasText:'09:00–10:00'})).toHaveCount(0)
  await save(page,[{...second,revision:id(805),previousRevision:second.revision,deleted:true}])
  await expect(day.locator('.calendar-entry')).toHaveCount(0)
  await expect(day.locator('.calendar-block:not(.calendar-entry) .calendar-block-main').filter({hasText:'09:00–10:00'})).toHaveCount(1)
  expect(Object.values((await local(page)).document!.records).filter(r=>r.kind==='schedule')).toEqual(before)
})

test('vínculo de tarefa fora da janela substitui somente a tarefa de origem; espontâneo mantém previsão',async({page,context})=>{
  await setup(page,context)
  await save(page,[{kind:'time-entry',id:id(810),revision:id(811),payloadVersion:1,payload:{activityId:id(3),startedAt:'2027-01-01T08:00:00.000Z',endedAt:'2027-01-01T08:30:00.000Z',occurrenceRef:{scheduleId:id(13),ruleId:id(313),nominalDate:'2027-01-04'}}}])
  const tasks=page.getByRole('region',{name:'Tarefas diárias'})
  const date=tasks.locator('div').filter({has:page.getByRole('heading',{name:'Tarefas · 04',exact:true})})
  await expect(date.getByRole('button',{name:/^Ler ·/})).toHaveCount(0)
  await expect(page.locator('.calendar-entry')).toHaveCount(0)
  await save(page,[{kind:'time-entry',id:id(812),revision:id(813),payloadVersion:1,payload:{activityId:id(2),startedAt:'2027-01-04T09:00:00.000Z',endedAt:'2027-01-04T09:15:00.000Z'}}])
  const day=page.locator('.calendar-day-column[data-date="2027-01-04"]')
  await expect(day.locator('.calendar-entry')).toHaveCount(1)
  await expect(day.locator('.calendar-block:not(.calendar-entry) .calendar-block-main').filter({hasText:'09:00–10:00'})).toHaveCount(1)
  await page.getByLabel('Data selecionada').fill('2027-01-05')
  await expect(tasks.locator('div').filter({has:page.getByRole('heading',{name:'Tarefas · 05',exact:true})}).getByRole('button',{name:/^Ler ·/})).toHaveCount(1)
})

test('rolagem nativa não recebe escritas de retorno e mantém posição em atualização do relógio',async({page,context},testInfo)=>{
  const store=await setup(page,context),documentBefore=(await local(page)).document,remoteWrites=store.writes
  const grid=page.locator('.calendar-scroll')
  await grid.scrollIntoViewIfNeeded()
  await grid.evaluate(e=>{e.scrollTop=100})
  await expect.poll(()=>grid.evaluate(e=>e.scrollTop)).toBe(100)
  await page.evaluate(()=>{
    const descriptor=Object.getOwnPropertyDescriptor(Element.prototype,'scrollTop')!
    const writes:number[]=[],positions:number[]=[]
    Object.defineProperty(Element.prototype,'scrollTop',{...descriptor,set(value:number){if((this as Element).classList.contains('calendar-scroll'))writes.push(value);descriptor.set!.call(this,value)}})
    document.querySelector('.calendar-scroll')!.addEventListener('scroll',e=>positions.push((e.target as HTMLElement).scrollTop))
    Object.assign(window,{scrollReview:{writes,positions}})
  })
  const rect=await grid.boundingBox();await page.mouse.move(rect!.x+rect!.width/2,rect!.y+Math.min(120,rect!.height/2))
  for(let i=0;i<12;i++){await page.mouse.wheel(0,32);await page.waitForTimeout(20)}
  await expect.poll(()=>grid.evaluate(e=>e.scrollTop)).toBeGreaterThan(100)
  const before=await grid.evaluate(e=>e.scrollTop)
  await page.clock.fastForward(60000)
  const data=await page.evaluate(()=>(window as unknown as {scrollReview:{writes:number[];positions:number[]}}).scrollReview)
  expect(data.writes).toEqual([])
  expect(data.positions.every((p,i)=>i===0||p>=data.positions[i-1]-.5)).toBe(true)
  expect(await grid.evaluate(e=>e.scrollTop)).toBe(before)
  for(let i=0;i<12;i++){await page.mouse.wheel(0,-32);await page.waitForTimeout(20)}
  await expect.poll(()=>grid.evaluate(e=>e.scrollTop)).toBeLessThan(before)
  const afterUp=await page.evaluate(()=>(window as unknown as {scrollReview:{writes:number[];positions:number[]}}).scrollReview)
  expect(afterUp.writes).toEqual([])
  expect(afterUp.positions.slice(data.positions.length).every((p,i,a)=>i===0||p<=a[i-1]+.5)).toBe(true)
  if(testInfo.project.name==='mobile'){
    const client=await context.newCDPSession(page),box=(await grid.boundingBox())!
    const x=box.x+box.width/2,y=box.y+box.height*.8
    await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]})
    for(let i=1;i<=8;i++)await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y-i*20}]})
    await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
    await expect.poll(()=>grid.evaluate(e=>e.scrollTop)).toBeGreaterThan(100)
    await client.detach()
  }
  await grid.evaluate(e=>{e.scrollTop=e.scrollHeight-e.clientHeight-5})
  const edge=await grid.evaluate(e=>e.scrollTop)
  for(let i=0;i<3;i++){await page.mouse.wheel(0,32);await page.waitForTimeout(20)}
  const atEnd=await grid.evaluate(e=>e.scrollTop)
  expect(atEnd).toBeGreaterThanOrEqual(edge)
  await page.clock.fastForward(60000)
  expect(await grid.evaluate(e=>e.scrollTop)).toBe(atEnd)
  const evidence=testInfo.outputPath('native-scroll-review.json')
  await writeFile(evidence,JSON.stringify({down:data,up:afterUp,atEnd},null,2))
  await testInfo.attach('native-scroll-review',{path:evidence,contentType:'application/json'})
  expect((await local(page)).document).toEqual(documentBefore)
  expect((await local(page)).outbox).toHaveLength(0)
  expect(store.writes).toBe(remoteWrites)
  const category=(await local(page)).document!.records[`category:${id(1)}`]
  await save(page,[{...category,revision:id(820),previousRevision:category.revision,payload:{...category.payload,name:'Pessoal revisado'}}])
  await expect.poll(()=>grid.evaluate(e=>e.scrollTop)).toBe(atEnd)
  await page.getByLabel('Data selecionada').fill('2027-01-18')
  await expect.poll(()=>grid.evaluate(e=>e.scrollTop)).toBe(atEnd)
  await page.getByRole('button',{name:'Hoje',exact:true}).click()
  await expect(page.getByLabel('Data selecionada')).toHaveValue('2027-01-04')
  await expect.poll(()=>grid.evaluate(e=>Math.round(e.scrollTop))).toBe(Math.round((12*60+2-60)/1440*1536))
})
