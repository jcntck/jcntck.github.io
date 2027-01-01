import {test,expect} from '@playwright/test'
import {setup,id,local} from './fixtures/calendar-support'
import type {RecordVersion} from '../../src/modules/time-tracker/domain/model'
import {writeFile} from 'node:fs/promises'
test.skip(Boolean(process.env.PLAYWRIGHT_BASE_URL),'Carga sintética somente local.')
test.use({timezoneId:'UTC'})
test('relatório anual com 10.000 fatos e 100 séries mantém paginação e não escreve',async({page,context},info)=>{
 test.setTimeout(90000)
 const store=await setup(page,context,new Date('2029-01-04T12:00:00.000Z'))
 await page.evaluate(()=>(window as unknown as {trackerTest:{disconnect():void}}).trackerTest.disconnect())
 const rows:RecordVersion[]=[]
 for(let n=0;n<10000;n++){const start=Date.UTC(2028,0,1)+n*60000;rows.push({kind:'time-entry',id:id(10000+n),revision:id(30000+n),payloadVersion:1,payload:{activityId:id(2),startedAt:new Date(start).toISOString(),endedAt:new Date(start+30000).toISOString()}})}
 for(let n=0;n<100;n++)rows.push({kind:'schedule',id:id(60000+n),revision:id(63000+n),payloadVersion:1,payload:{activityId:id(2),createdAt:'2028-01-01T00:00:00.000Z',snapshots:[{id:id(62000+n),recordedAt:'2028-01-01T00:00:00.000Z',segments:[{id:id(61000+n),from:'2028-01-01T00:00:00.000Z',rule:{pattern:'daily',startDate:'2028-01-01',zone:'UTC',startTime:'09:00',endTime:'10:00'}}],exceptions:[],reservedDates:[]}]}})
 await page.evaluate(async serialized=>{
  const adapter='/src/modules/time-tracker/adapters/indexeddb.ts',rulesPath='/src/modules/time-tracker/domain/tracking.ts',timePath='/src/modules/time-tracker/adapters/civil-time.ts',modelPath='/src/modules/time-tracker/domain/model.ts'
  const [{IndexedDbRepository},{trackingRules},{civilTime},{validateRecords}]=await Promise.all([import(adapter),import(rulesPath),import(timePath),import(modelPath)])
  const rules=trackingRules(civilTime),repository=new IndexedDbRepository(undefined,undefined,rules.validators),stop=repository.subscribe(()=>{})
  try{const state=await repository.read('test-google-A'),incoming=JSON.parse(serialized) as RecordVersion[],records={...state.document.records,...Object.fromEntries(incoming.map(r=>[`${r.kind}:${r.id}`,r]))};validateRecords(records,rules.validators);await repository.replace('test-google-A',state.revision,{...state,document:{...state.document,records,revision:crypto.randomUUID()}})}finally{stop();await repository.close()}
 },JSON.stringify(rows))
 await page.getByRole('link',{name:'Relatórios',exact:true}).click()
 const report=page.getByRole('region',{name:'Relatórios de tempo'}),writes=store.writes,before=await local(page)
 await report.getByLabel('Data de referência').fill('2028-01-01')
 const start=await page.evaluate(()=>performance.now())
 await report.getByRole('combobox',{name:'Recorte',exact:true}).selectOption('year')
 await expect(report.getByText('83h 20min 0s',{exact:true}).first()).toBeVisible()
 const durationMs=await page.evaluate(start=>performance.now()-start,start)
 await expect(report.locator('tbody tr')).toHaveCount(2)
 expect(store.writes).toBe(writes);expect((await local(page)).outbox).toEqual(before.outbox)
 const path=info.outputPath('annual-render-profile.json');await writeFile(path,JSON.stringify({project:info.project.name,records:10000,additionalSeries:100,year:2028,durationMs,additionalWrites:store.writes-writes,scope:'Fixture IndexedDB/Chromium, não é teste físico/Drive privado.'},null,2));await info.attach('annual-render-profile',{path,contentType:'application/json'})
})
