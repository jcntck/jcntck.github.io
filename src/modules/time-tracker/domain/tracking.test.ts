import { expect, it } from 'vitest'
import { civilTime as time } from '../adapters/civil-time'
import { copy } from './document'
import { validateRecords, type RecordVersion, type Value } from './model'
import { associate, closedPeriodFacts, entryDuration, entryTransition, occurrenceCandidates, trackingRules } from './tracking'
import { latest, type Rule, type Schedule } from './scheduling'

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12,'0')}`
const stamp = '2027-01-02T12:00:00.000Z'
function fixture(rule: Rule = { pattern:'daily', startDate:'2027-01-01', zone:'UTC', startTime:'09:00', endTime:'10:00' }) {
  const category: RecordVersion = { kind:'category', id:id(1), revision:id(2), payloadVersion:1, payload:{name:'Pessoal'} }
  const activity: RecordVersion = { kind:'activity', id:id(3), revision:id(4), payloadVersion:1, payload:{name:'Estudar', categoryId:id(1), status:'Active', criterion:'Duration', modality:rule.startTime?'Time Block':'Daily Task', ...(rule.startTime?{flexibility:'Flexible'}:{})} }
  const data: Schedule = { activityId:id(3), createdAt:'2026-12-01T00:00:00.000Z', snapshots:[{id:id(6),recordedAt:'2026-12-01T00:00:00.000Z',segments:[{id:id(7),from:'2026-12-01T00:00:00.000Z',rule}],exceptions:[],reservedDates:[]}] }
  const schedule: RecordVersion = { kind:'schedule',id:id(5),revision:id(8),payloadVersion:1,payload:data as unknown as Record<string,Value> }
  const records: Record<string,RecordVersion> = { [`category:${id(1)}`]:category,[`activity:${id(3)}`]:activity,[`schedule:${id(5)}`]:schedule }
  return {records,activity,schedule,data}
}
it('resolve horários factuais sem alterar política de previsão e distingue offsets',()=>{
  expect(time.factual('2027-03-14','02:30','America/New_York')).toEqual([])
  expect(time.resolve('2027-03-14','02:30','America/New_York').instant).toBe('2027-03-14T07:30:00.000Z')
  expect(time.factual('2027-11-07','01:30','America/New_York')).toEqual([{instant:'2027-11-07T05:30:00.000Z',offset:'-04:00'},{instant:'2027-11-07T06:30:00.000Z',offset:'-05:00'}])
  expect(time.factual('2027-01-02','09:07','America/Sao_Paulo')).toEqual([{instant:'2027-01-02T12:07:00.000Z',offset:'-03:00'}])
  expect(()=>time.factual('2027-02-30','09:00','UTC')).toThrow()
})
it('associa 0/1/N sem gravar, com bordas inclusiva/exclusiva e escolha espontânea',()=>{
  const f=fixture(), before=copy(f.records)
  expect(occurrenceCandidates(f.records,id(3),'2027-01-02T09:00:00.000Z',time)).toHaveLength(1)
  expect(associate(f.records,id(3),'2027-01-02T10:00:00.000Z',{mode:'auto'},time)).toBeUndefined()
  const ref=associate(f.records,id(3),'2027-01-02T09:30:00.000Z',{mode:'auto'},time)!
  expect(ref.nominalDate).toBe('2027-01-02');expect(f.records).toEqual(before)
  const other=copy(f.schedule);other.id=id(10);f.records[`schedule:${other.id}`]=other
  expect(()=>associate(f.records,id(3),'2027-01-02T09:30:00.000Z',{mode:'auto'},time)).toThrow(/várias/)
  expect(associate(f.records,id(3),'2027-01-02T09:30:00.000Z',{mode:'spontaneous'},time)).toBeUndefined()
  expect(associate(f.records,id(3),'2027-01-02T12:00:00.000Z',{mode:'explicit',ref},time)).toEqual(ref)
  expect(()=>associate(f.records,id(99),stamp,{mode:'explicit',ref},time)).toThrow(/outra atividade/)
})
it('associa overnight e Daily Task pelo fuso de origem, sem limitar à janela visual',()=>{
  const f=fixture({pattern:'daily',startDate:'2027-01-01',zone:'UTC',startTime:'23:00',endTime:'01:00'})
  expect(associate(f.records,id(3),'2027-01-02T00:30:00.000Z',{mode:'auto'},time)?.nominalDate).toBe('2027-01-01')
  const daily=fixture({pattern:'daily',startDate:'2027-01-01',zone:'America/Sao_Paulo'})
  expect(associate(daily.records,id(3),'2027-01-02T01:00:00.000Z',{mode:'auto'},time)?.nominalDate).toBe('2027-01-01')
})
it('inclui remarcação de fora da janela e exclui cancelamento',()=>{
  const f=fixture(), ref={scheduleId:id(5),ruleId:id(7),nominalDate:'2027-01-01'}
  latest(f.data).exceptions.push({ref,status:'rescheduled',date:'2027-01-02',zone:'UTC',startTime:'11:00',endTime:'12:00',start:'2027-01-02T11:00:00.000Z',end:'2027-01-02T12:00:00.000Z'})
  expect(associate(f.records,id(3),'2027-01-02T11:30:00.000Z',{mode:'auto'},time)).toEqual(ref)
  latest(f.data).exceptions[0].status='cancelled'
  expect(occurrenceCandidates(f.records,id(3),'2027-01-02T11:30:00.000Z',time)).toEqual([])
  expect(()=>associate(f.records,id(3),stamp,{mode:'explicit',ref},time)).toThrow(/cancelada/)
})
it('valida futuro apenas no comando, história Completed e vínculo imutável',()=>{
  const f=fixture(), entry:RecordVersion={kind:'time-entry',id:id(20),revision:id(21),payloadVersion:1,payload:{activityId:id(3),startedAt:'2027-01-02T10:00:00.123Z',endedAt:'2027-01-02T11:00:00.456Z'}}
  expect(()=>entryTransition(undefined,entry,f.records,'2027-01-02T09:00:00.000Z')).toThrow(/futuro/)
  f.activity.payload.status='Completed';f.activity.payload.completedAt=stamp
  f.records[`time-entry:${entry.id}`]=entry
  expect(()=>validateRecords(f.records,trackingRules(time).validators)).not.toThrow()
  expect(()=>entryTransition(undefined,entry,f.records,stamp)).toThrow(/Reative/)
  expect(()=>entryTransition(entry,{...entry,payload:{...entry.payload,endedAt:'2027-01-02T11:05:00.000Z'}},f.records,stamp)).not.toThrow()
  expect(()=>entryTransition(entry,{...entry,payload:{...entry.payload,endedAt:null}},f.records,stamp)).toThrow(/reaberto/)
  expect(()=>entryTransition(entry,{...entry,payload:{...entry.payload,activityId:id(100)}},f.records,stamp)).toThrow(/preserva/)
})
it('contratos de interseção contam check-in uma vez e dias por duração positiva',()=>{
  const e={activityId:id(3),startedAt:'2027-12-31T23:00:00.000Z',endedAt:'2028-01-01T01:00:00.000Z'}
  expect(closedPeriodFacts([e], '2028-01-01T00:00:00.000Z','2028-01-02T00:00:00.000Z','UTC',time)).toEqual({duration:3600000,count:0,days:['2028-01-01']})
  expect(closedPeriodFacts([e], '2027-12-31T00:00:00.000Z','2028-01-02T00:00:00.000Z','UTC',time)).toEqual({duration:7200000,count:1,days:['2027-12-31','2028-01-01']})
  const midnight={...e,endedAt:'2028-01-01T00:00:00.000Z'}
  expect(closedPeriodFacts([midnight], '2027-12-31T00:00:00.000Z','2028-01-02T00:00:00.000Z','UTC',time).days).toEqual(['2027-12-31'])
  const open={...e,endedAt:null}
  expect(entryDuration(open,'2028-01-01T00:00:00.000Z')).toBe(3600000)
  expect(closedPeriodFacts([open],e.startedAt,e.endedAt,'UTC',time)).toEqual({duration:0,count:0,days:[]})
})
it.each([['2027-03-14',23],['2027-11-07',25]] as const)('mede dia civil %s com %s horas absolutas',(day,hours)=>{
  const from=time.resolve(day,'00:00','America/New_York').instant,until=time.resolve(time.addDays(day,1),'00:00','America/New_York').instant
  expect(closedPeriodFacts([{activityId:id(3),startedAt:from,endedAt:until}],from,until,'America/New_York',time)).toEqual({duration:hours*3600000,count:1,days:[day]})
})
it('deduplica dias e cobre fronteira bissexta sem persistir projeções',()=>{
  const entries=[{activityId:id(3),startedAt:'2028-02-29T08:00:00.000Z',endedAt:'2028-02-29T09:00:00.000Z'},{activityId:id(3),startedAt:'2028-02-29T10:00:00.000Z',endedAt:'2028-02-29T11:00:00.000Z'}]
  expect(closedPeriodFacts(entries,'2028-02-29T00:00:00.000Z','2028-03-01T00:00:00.000Z','UTC',time)).toEqual({duration:7200000,count:2,days:['2028-02-29']})
})
