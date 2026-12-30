import { expect, it } from 'vitest'
import { civilTime as time } from '../adapters/civil-time'
import { entryFragments, executedOccurrenceKeys } from './entries'
import type { RecordVersion } from '../domain/model'
const id=(n:number)=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`
const entry=(n:number,start:string,end:string|null):RecordVersion=>({kind:'time-entry',id:id(n),revision:id(n+10000),payloadVersion:1,payload:{activityId:id(1),startedAt:start,endedAt:end}})
it('considera a referência completa de todas as execuções, inclusive fora da janela e sem duração, ignorando exclusões e espontâneos',()=>{
  const ref={scheduleId:id(10),ruleId:id(20),nominalDate:'2027-01-04'}
  const first={...entry(2,'2027-02-01T08:00:00.000Z',null),payload:{...entry(2,'2027-02-01T08:00:00.000Z',null).payload,occurrenceRef:ref}}
  const second={...first,id:id(3),payload:{...first.payload,endedAt:'2027-02-01T09:00:00.000Z'}}
  expect([...executedOccurrenceKeys([first,second,entry(4,'2027-01-04T09:00:00.000Z',null)])]).toEqual([`${id(10)}/${id(20)}/2027-01-04`])
  expect(executedOccurrenceKeys([{...first,deleted:true},{...second,deleted:true}]).size).toBe(0)
  expect(executedOccurrenceKeys([first]).has(`${id(10)}/${id(20)}/2027-01-05`)).toBe(false)
})
it('fragmenta fato overnight e corte semanal sem alterar identidade',()=>{
  const e=entry(2,'2027-01-03T23:00:00.000Z','2027-01-04T01:00:00.000Z')
  const parts=entryFragments([e],'2027-01-03',2,'UTC','2027-01-05T12:00:00.000Z',time)
  expect(parts).toHaveLength(2);expect(parts.map(p=>p.entry.id)).toEqual([e.id,e.id]);expect(parts.map(p=>p.height)).toEqual([60,60])
  expect(parts[0].continuesAfter).toBe(true);expect(parts[1].continuesBefore).toBe(true)
})
it('separa offsets da hora repetida e recorta aberto até agora sem término fictício',()=>{
  const e=entry(2,'2027-11-07T05:00:00.000Z','2027-11-07T07:00:00.000Z')
  const parts=entryFragments([e],'2027-11-07',1,'America/New_York',e.payload.endedAt as string,time)
  expect(parts.reduce((n,p)=>n+p.height,0)).toBe(120);expect(new Set(parts.map(p=>p.offset)).size).toBe(2)
  expect(parts.some(p=>p.repeatLane===1)).toBe(true)
  const open=entry(3,'2027-01-03T23:00:00.000Z',null)
  expect(entryFragments([open],'2027-01-04',7,'UTC','2027-01-04T12:00:00.000Z',time).map(p=>p.height)).toEqual([720])
  expect(open.payload.endedAt).toBeNull()
  expect(entryFragments([open],'2027-01-05',1,'UTC','2027-01-04T12:00:00.000Z',time)).toEqual([])
})
it('mede janela finita com 10.000 fatos e 200 itens visuais, sem expandir aberto antigo',()=>{
  const initial=Date.parse('2025-01-01T00:00:00.000Z')
  const entries=Array.from({length:9800},(_,n)=>entry(n+2,new Date(initial+n*1800000).toISOString(),new Date(initial+n*1800000+600000).toISOString()))
  const current=Date.parse('2027-01-04T00:00:00.000Z')
  entries.push(...Array.from({length:200},(_,n)=>entry(n+9802,new Date(current+n*1800000).toISOString(),new Date(current+n*1800000+600000).toISOString())))
  const start=performance.now(),parts=entryFragments(entries,'2027-01-04',7,'UTC','2027-01-11T00:00:00.000Z',time)
  const elapsed=performance.now()-start
  expect(entries).toHaveLength(10000);expect(parts).toHaveLength(200)
  expect(entryFragments([entry(30000,'2000-01-01T00:00:00.000Z',null)],'2027-01-04',7,'UTC','2027-01-11T00:00:00.000Z',time)).toHaveLength(7)
  console.info(`Time Tracking: 10.000 entradas, 200 fragmentos, consulta semanal ${elapsed.toFixed(2)}ms; aberto antigo limitado a 7 dias.`)
})
