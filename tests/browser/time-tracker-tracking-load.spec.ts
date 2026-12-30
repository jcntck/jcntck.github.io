import { expect, test } from '@playwright/test'
import { setup, id, local } from './fixtures/calendar-support'
import type { RecordVersion } from '../../src/modules/time-tracker/domain/model'
import { writeFile } from 'node:fs/promises'
test.skip(Boolean(process.env.PLAYWRIGHT_BASE_URL),'Carga sintética apenas na fixture local.')
test.use({timezoneId:'UTC'})
test('consulta e renderiza base de 10.000 entradas sem escrita causada por navegação',async({page,context},testInfo)=>{
  const store=await setup(page,context)
  await page.evaluate(()=>(window as unknown as {trackerTest:{disconnect():void}}).trackerTest.disconnect())
  const row=(n:number,start:number):RecordVersion=>({kind:'time-entry',id:id(n+10000),revision:id(n+30000),payloadVersion:1,payload:{activityId:id(2),startedAt:new Date(start).toISOString(),endedAt:new Date(start+60000).toISOString()}})
  const past=Date.parse('2025-01-01T00:00:00.000Z'),current=Date.parse('2027-01-04T00:00:00.000Z')
  const history=[...Array.from({length:9800},(_,n)=>row(n,past+n*1800000)),...Array.from({length:200},(_,n)=>row(n+9800,current+n*120000))]
  const writes=store.writes,start=await page.evaluate(()=>performance.now())
  await page.evaluate(async serialized=>{
    const incoming=JSON.parse(serialized) as RecordVersion[]
    // Test-only hydration of an existing local history, not 10,000 business commands.
    const adapter='/src/modules/time-tracker/adapters/indexeddb.ts',rulesPath='/src/modules/time-tracker/domain/tracking.ts',timePath='/src/modules/time-tracker/adapters/civil-time.ts',modelPath='/src/modules/time-tracker/domain/model.ts'
    const [{IndexedDbRepository},{trackingRules},{civilTime},{validateRecords}]=await Promise.all([import(adapter),import(rulesPath),import(timePath),import(modelPath)])
    const rules=trackingRules(civilTime),repository=new IndexedDbRepository(undefined,undefined,rules.validators)
    const stop=repository.subscribe(()=>{})
    try {
      const state=await repository.read('test-google-A')
      const records={...state.document.records,...Object.fromEntries(incoming.map(r=>[`time-entry:${r.id}`,r]))}
      validateRecords(records,rules.validators)
      await repository.replace('test-google-A',state.revision,{...state,document:{...state.document,records,revision:crypto.randomUUID()}})
    } finally {stop();await repository.close()}
  },JSON.stringify(history))
  await expect(page.locator('.calendar-entry')).toHaveCount(200)
  await page.locator('.calendar-scroll').evaluate(e=>{e.scrollTop=0})
  await page.locator('.calendar-entry').first().boundingBox()
  const renderedMs=await page.evaluate(start=>+(performance.now()-start).toFixed(2),start)
  const before=await local(page)
  const navigating=await page.evaluate(()=>performance.now());await page.getByLabel('Data selecionada').fill('2027-02-01');await expect(page.locator('.calendar-entry')).toHaveCount(0)
  const nextPeriodMs=await page.evaluate(start=>+(performance.now()-start).toFixed(2),navigating)
  expect(store.writes).toBe(writes);expect((await local(page)).outbox).toEqual(before.outbox)
  expect(Object.values((await local(page)).document!.records).filter(r=>r.kind==='time-entry')).toHaveLength(10000)
  await page.getByRole('link',{name:'Apontamentos',exact:true}).click();await expect(page.getByRole('region',{name:'Apontamentos reais'}).locator('tbody tr')).toHaveCount(20)
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
  const profile={project:testInfo.project.name,browser:'Chromium',records:10000,fragments:200,hydrationAndRenderMs:renderedMs,nextPeriodMs,networkWritesFromNavigation:store.writes-writes,scope:'Base sintética em IndexedDB real; inclui validação/hidratação/layout; não é Drive físico.'}
  const path=testInfo.outputPath('history-render-profile.json')
  await writeFile(path,JSON.stringify(profile,null,2)+'\n')
  await testInfo.attach('history-render-profile',{path,contentType:'application/json'})
})
