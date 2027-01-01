import {test,expect} from '@playwright/test'
import {setup,local,save,id} from './fixtures/calendar-support'
import type {RecordVersion} from '../../src/modules/time-tracker/domain/model'
test.skip(Boolean(process.env.PLAYWRIGHT_BASE_URL),'Fixtures somente locais.')
test.use({timezoneId:'UTC'})
test('paginação preserva totais, continuidade, teclado e consulta offline a 320px',async({page,context})=>{
 await setup(page,context)
 const rows:RecordVersion[]=[]
 for(let i=0;i<21;i++){
  rows.push({kind:'activity',id:id(1000+i),revision:id(2000+i),payloadVersion:1,payload:{name:`Atividade ${i}`,categoryId:id(1),criterion:'Frequency',modality:'Daily Task',status:'Active',originActivityId:id(3)}})
  const start=Date.UTC(2027,0,4,0,i)
  rows.push({kind:'time-entry',id:id(3000+i),revision:id(4000+i),payloadVersion:1,payload:{activityId:id(1000+i),startedAt:new Date(start).toISOString(),endedAt:new Date(start+30000).toISOString()}})
 }
 await save(page,rows);await expect.poll(async()=>(await local(page)).outbox.length).toBe(0)
 await page.evaluate(()=>(window as unknown as {trackerTest:{disconnect():void}}).trackerTest.disconnect())
 await page.getByRole('link',{name:'Relatórios',exact:true}).click()
 const report=page.getByRole('region',{name:'Relatórios de tempo'})
 await expect(report).toContainText('Drive desconectado.')
 await expect(report.getByText('0h 10min 30s',{exact:true}).first()).toBeVisible()
 await report.getByRole('button',{name:'Ver continuidade de Atividade 0',exact:true}).click()
 await expect(report.getByRole('region',{name:'Continuidade histórica'})).toContainText('Ler')
 await report.getByRole('button',{name:'Fechar continuidade'}).click()
 await expect(report.getByRole('button',{name:'Ver continuidade de Atividade 0',exact:true})).toBeFocused()
 const pagination=report.getByRole('navigation',{name:'Paginação de atividades'})
 await expect(pagination).toContainText('23 atividades')
 await pagination.getByRole('button',{name:'Próxima',exact:true}).click();await expect(report.locator('tbody tr')).toHaveCount(3)
 await page.setViewportSize({width:320,height:900});expect(await report.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true)
 const before=await local(page);await page.reload();await expect(report.getByRole('heading',{name:'Resumo do período'})).toBeVisible();expect((await local(page)).document!.records).toEqual(before.document!.records)
})
