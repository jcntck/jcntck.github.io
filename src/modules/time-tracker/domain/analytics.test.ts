import { describe,it,expect } from 'vitest'
import { civilTime as time } from '../adapters/civil-time'
import { analytics,continuity,duration,period } from './analytics'
import type { RecordVersion } from './model'
const row=(kind:string,id:string,payload:RecordVersion['payload']):RecordVersion=>({kind,id,payload,revision:id,payloadVersion:1})
const activity=(id:string,categoryId='c',extra:RecordVersion['payload']={})=>row('activity',id,{name:id,categoryId,criterion:'Duration',modality:'Time Block',status:'Active',...extra})
const entry=(id:string,a:string,start:string,end:string|null)=>row('time-entry',id,{activityId:a,startedAt:start,endedAt:end})
const schedule=(id:string,a:string,date:string,start='10:00',end='11:00')=>row('schedule',id,{activityId:a,createdAt:'2026-01-01T00:00:00.000Z',snapshots:[{id:'s',recordedAt:'2026-01-01T00:00:00.000Z',segments:[{id:'rule',from:'2026-01-01T00:00:00.000Z',rule:{pattern:'once',startDate:date,zone:'UTC',startTime:start,endTime:end}}],exceptions:[],reservedDates:[]}]})
const records=(...rows:RecordVersion[])=>Object.fromEntries(rows.map(r=>[`${r.kind}:${r.id}`,r]))
const run=(r:Record<string,RecordVersion>,date='2027-01-11',now='2027-02-01T00:00:00.000Z')=>analytics(r,date,'day','UTC',now,time)
describe('analytics factual',()=>{
 it('mantém uma identidade, média intersectante e contagem por início',()=>{const r=records(activity('a'),entry('e','a','2027-01-10T23:00:00.000Z','2027-01-11T01:00:00.000Z'));const d=run(r);expect(d.total).toMatchObject({real:3600000,count:0,sample:1,mean:3600000,days:['2027-01-11']});expect(run(r,'2027-01-10').total.count).toBe(1)})
 it('exclui abertos/tombstones e deduplica dias no grupo',()=>{const deleted={...entry('x','a','2027-01-11T01:00:00.000Z','2027-01-11T02:00:00.000Z'),deleted:true};const d=run(records(activity('a'),activity('b'),entry('e','a','2027-01-11T03:00:00.000Z','2027-01-11T04:00:00.000Z'),entry('f','b','2027-01-11T05:00:00.000Z','2027-01-11T06:00:00.000Z'),entry('o','a','2027-01-11T07:00:00.000Z',null),deleted));expect(d.total).toMatchObject({real:7200000,count:2,sample:2,days:['2027-01-11']});expect(d.open).toBe(true)})
 it('compara somente base aplicável e preserva espontâneos',()=>{const d=run(records(activity('a'),activity('b'),schedule('p','a','2027-01-11','10:00','14:00'),entry('e','a','2027-01-11T00:00:00.000Z','2027-01-11T05:00:00.000Z'),entry('f','b','2027-01-11T06:00:00.000Z','2027-01-11T08:00:00.000Z')));expect(d.total).toMatchObject({real:7*3600000,planned:4*3600000,comparableReal:5*3600000,withoutForecast:2*3600000,difference:3600000});expect(d.rows.find(r=>r.id==='b')!.metrics.difference).toBe(null)})
 it('usa previsão transcorrida e não futura',()=>{const r=records(activity('a'),schedule('p','a','2027-01-11'),schedule('q','a','2027-01-11','14:00','15:00'),entry('e','a','2027-01-11T09:00:00.000Z','2027-01-11T09:20:00.000Z'));expect(run(r,'2027-01-11','2027-01-11T10:30:00.000Z').total).toMatchObject({planned:7200000,elapsed:1800000,difference:-600000});expect(run(r,'2027-01-11','2027-01-10T00:00:00.000Z').total.difference).toBe(null)})
 it('consolida família ramificada por origem e categoria atual',()=>{const r=records(activity('a'),activity('b','d',{originActivityId:'a'}),activity('c','c',{originActivityId:'a'}),activity('homônimo','c',{name:'a'}));expect(continuity(r,'b').sort()).toEqual(['a','b','c']);expect(run(r).rows.find(x=>x.id==='b')!.categoryId).toBe('d')})
 it('resolve 23/25h, semana e ano bissexto',()=>{for(const [date,h] of [['2027-03-14',23],['2027-11-07',25]] as const){const w=period(date,'day','America/New_York',time);expect(Date.parse(w.end)-Date.parse(w.start)).toBe(h*3600000)}expect(period('2027-01-01','week','UTC',time).from).toBe('2026-12-28');const w=period('2028-02-29','year','UTC',time);expect(Date.parse(w.end)-Date.parse(w.start)).toBe(366*86400000)})
 it('trata vazio, precisão e participação global sem mutação',()=>{const r=records(activity('a'),activity('b'),entry('e','a','2027-01-11T00:00:00.000Z','2027-01-11T01:00:00.000Z'),entry('f','b','2027-01-11T02:00:00.000Z','2027-01-11T05:00:00.000Z')),before=structuredClone(r),d=run(r);expect(d.rows.find(x=>x.id==='a')!.metrics.share).toBe(25);expect(r).toEqual(before);expect(run({}).total.mean).toBe(null);expect(duration(61200)).toBe('0h 1min 1s');expect(duration(200)).toBe('<1s');expect(duration(-1,true)).toBe('0h 0min 0s')})
})
it('ano bissexto com 10.000 fatos e 100 séries, sem mutar dados',()=>{
 const all:RecordVersion[]=[activity('a')]
 for(let i=0;i<10000;i++){const start=Date.UTC(2028,0,1)+i*60000;all.push(entry(`e${i}`,'a',new Date(start).toISOString(),new Date(start+30000).toISOString()))}
 for(let i=0;i<100;i++){const s=schedule(`s${i}`,'a','2028-01-01');const payload=s.payload.snapshots as unknown as {segments:{rule:{pattern:string}}[]}[];payload[0].segments[0].rule.pattern='daily';all.push(s)}
 const r=records(...all),before=structuredClone(r),start=performance.now(),d=analytics(r,'2028-01-01','year','UTC','2029-01-01T00:00:00.000Z',time)
 console.info(`analytics carga: ${Math.round(performance.now()-start)}ms, 10000 fatos, 100 séries`)
 expect(d.total.real).toBe(300000000);expect(d.total.count).toBe(10000);expect(d.total.planned).toBe(366*100*3600000);expect(r).toEqual(before)
},30000)
it('cancelamento preserva real, remarcação entra uma vez e Frequency não ganha duração',()=>{
 const s=schedule('s','a','2027-01-11'),snapshot=(s.payload.snapshots as unknown as {exceptions:unknown[]}[])[0]
 snapshot.exceptions=[{ref:{scheduleId:'s',ruleId:'rule',nominalDate:'2027-01-11'},status:'cancelled',date:'2027-01-11',zone:'UTC',startTime:'10:00',endTime:'11:00'}]
 const r=records(activity('a'),s,entry('e','a','2027-01-11T10:00:00.000Z','2027-01-11T11:00:00.000Z'))
 expect(run(r).total).toMatchObject({real:3600000,planned:0,difference:null})
 snapshot.exceptions=[{ref:{scheduleId:'s',ruleId:'rule',nominalDate:'2027-01-11'},status:'rescheduled',date:'2027-01-12',zone:'UTC',startTime:'12:00',endTime:'13:00',start:'2027-01-12T12:00:00.000Z',end:'2027-01-12T13:00:00.000Z'}]
 expect(run(r).total.planned).toBe(0);expect(run(r,'2027-01-12').total.planned).toBe(3600000)
})
it('Daily Tasks preservam data/fuso e deduplicam dias sem duração artificial',()=>{
 const a=activity('a','c',{criterion:'Frequency',modality:'Daily Task'}),s=schedule('s','a','2027-01-11')
 const snapshot=(s.payload.snapshots as unknown as {segments:{rule:Record<string,unknown>}[]}[])[0];delete snapshot.segments[0].rule.startTime;delete snapshot.segments[0].rule.endTime;snapshot.segments[0].rule.zone='Pacific/Auckland'
 const d=run(records(a,s));expect(d.total.plannedDays).toEqual(['2027-01-11']);expect(d.total.planned).toBe(0);expect(d.total.difference).toBe(null)
})
