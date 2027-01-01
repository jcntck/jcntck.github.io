import {test,expect} from '@playwright/test'
import {setup,local} from './fixtures/calendar-support'
test.skip(Boolean(process.env.PLAYWRIGHT_BASE_URL),'Fixtures locales somente.')
test.use({timezoneId:'UTC'})
for(const theme of ['light','dark'])test(`relatórios privados ${theme}: períodos, indicadores e leitura sem escrita`,async({page,context})=>{
 const store=await setup(page,context)
 await page.evaluate(t=>document.documentElement.dataset.theme=t,theme)
 await expect.poll(async()=>(await local(page)).outbox.length).toBe(0)
 const before=(await local(page)).document!.records,writes=store.writes
 await page.getByRole('link',{name:'Relatórios',exact:true}).click()
 const report=page.getByRole('region',{name:'Relatórios de tempo'})
 await expect(report.getByRole('heading',{name:'Resumo do período'})).toBeVisible()
 for(const kind of ['day','month','year','week']){await report.getByRole('combobox',{name:'Recorte',exact:true}).selectOption(kind);await expect(report.getByText('Base comparável',{exact:true}).first()).toBeVisible()}
 await report.getByRole('button',{name:'Período anterior'}).click();await report.getByRole('button',{name:'Atual',exact:true}).click()
 expect((await local(page)).document!.records).toEqual(before);expect(store.writes).toBe(writes)
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
 await page.screenshot({path:`/tmp/analytics-${test.info().project.name}-${theme}.png`,fullPage:true})
})
