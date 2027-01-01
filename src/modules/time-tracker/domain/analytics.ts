import type { CivilTime } from './civil-time'
import { type RecordVersion, normalizeName } from './model'
import { closedPeriodFacts, intersection, timeEntries, entryData } from './tracking'
import { projectSchedule, latest, scheduleData, type Occurrence } from './scheduling'
export type PeriodKind = 'day'|'week'|'month'|'year'
export function period(anchor:string,kind:PeriodKind,zone:string,time:CivilTime) {
  time.date(anchor);time.zone(zone)
  if(anchor<'0002-01-01'||anchor>'9998-12-31')throw Error('Escolha uma data entre os anos 2 e 9998.')
  const from=kind==='day'?anchor:kind==='week'?time.addDays(anchor,1-time.weekday(anchor)):kind==='month'?`${anchor.slice(0,7)}-01`:`${anchor.slice(0,4)}-01-01`
  const until=kind==='day'?time.addDays(from,1):kind==='week'?time.addDays(from,7):time.addMonths(from,kind==='month'?1:12,1)
  return {from,until,start:time.resolve(from,'00:00',zone).instant,end:time.resolve(until,'00:00',zone).instant}
}
export function movePeriod(anchor:string,kind:PeriodKind,direction:number,time:CivilTime) {
  return kind==='day'||kind==='week'?time.addDays(anchor,direction*(kind==='day'?1:7)):time.addMonths(anchor,direction*(kind==='year'?12:1),Number(anchor.slice(8)))
}
export interface Metrics {real:number;count:number;days:string[];sample:number;mean:number|null;share:number|null;planned:number;elapsed:number;plannedDays:string[];incomplete:boolean;comparableReal:number;withoutForecast:number;unknownReal:number;comparables:number;used:number;difference:number|null}
export interface AnalyticsRow {id:string;name:string;categoryId:string;criterion:string;metrics:Metrics}
export function continuity(records:Record<string,RecordVersion>,id:string) {
  const activities=Object.values(records).filter(r=>r.kind==='activity'&&!r.deleted),found=new Set([id])
  for(const activity of activities){const seen=new Set<string>();let member:RecordVersion|undefined=activity;while(member){if(seen.has(member.id))throw Error('Origem cíclica indisponível.');seen.add(member.id);const origin:unknown=member.payload.originActivityId;if(typeof origin!=='string')break;member=records[`activity:${origin}`];if(!member||member.deleted)throw Error('Origem indisponível.')}}
  let changed=true
  while(changed){changed=false;for(const a of activities){const origin=a.payload.originActivityId;if(typeof origin==='string'&&(found.has(a.id)||found.has(origin))){if(!found.has(a.id)||!found.has(origin))changed=true;found.add(a.id);found.add(origin)}}}
  return [...found]
}
export function analytics(records:Record<string,RecordVersion>,anchor:string,kind:PeriodKind,zone:string,now:string,clock:CivilTime) {
  const resolved=new Map<string,ReturnType<CivilTime["resolve"]>>(),added=new Map<string,string>()
  const time:CivilTime={...clock,resolve(date,hour,zone){const key=`${date}/${hour}/${zone}`;let value=resolved.get(key);if(!value){value=clock.resolve(date,hour,zone);resolved.set(key,value)}return value},addDays(date,days){const key=`${date}/${days}`;let value=added.get(key);if(!value){value=clock.addDays(date,days);added.set(key,value)}return value}}
  const bounds=period(anchor,kind,zone,time),cut=new Date(Math.max(Date.parse(bounds.start),Math.min(Date.parse(now),Date.parse(bounds.end)))).toISOString(),future=Date.parse(now)<Date.parse(bounds.start)
  const entries=timeEntries(records).map(entryData).filter(e=>e.endedAt!==null)
  const activities=Object.values(records).filter(r=>r.kind==='activity'&&!r.deleted)
  const byActivity=new Map<string,typeof entries>()
  for(const e of entries){const list=byActivity.get(e.activityId)??[];list.push(e);byActivity.set(e.activityId,list)}
  const occurrences=new Map<string,Occurrence>()
  for(const row of Object.values(records).filter(r=>r.kind==='schedule'&&!r.deleted)) {
    const activity=records[`activity:${row.payload.activityId}`];if(!activity)throw Error('Atividade de planejamento indisponível.')
    const snapshot=latest(scheduleData(row)),daily=activity.payload.modality==='Daily Task'
    const zones=daily?[...new Set([...snapshot.segments.map(s=>s.rule.zone),...snapshot.exceptions.map(e=>e.zone)])]:[zone]
    for(const z of zones) for(let date=bounds.from;date<bounds.until;) {
      const next=[time.addDays(date,28),bounds.until].sort()[0]
      for(const o of projectSchedule(row,activity,time.resolve(date,'00:00',z).instant,time.resolve(next,'00:00',z).instant,time))if(!daily||o.date>=bounds.from&&o.date<bounds.until)occurrences.set(o.key,o)
      date=next
    }
  }
  const total=entries.reduce((sum,e)=>sum+intersection(e.startedAt,e.endedAt!,bounds.start,cut),0)
  const rows:AnalyticsRow[]=activities.map(a=>{
    const source=byActivity.get(a.id)??[],facts=closedPeriodFacts(source,bounds.start,cut,zone,time),sample=source.filter(e=>intersection(e.startedAt,e.endedAt!,bounds.start,cut)>0).length
    let planned=0,elapsed=0,incomplete=false;const plannedDays=new Set<string>()
    for(const o of occurrences.values())if(o.activityId===a.id&&o.status!=='cancelled') {
      if(o.issue){incomplete=true;continue}
      if(o.start&&o.end){planned+=intersection(o.start,o.end,bounds.start,bounds.end);elapsed+=intersection(o.start,o.end,bounds.start,cut);for(const d of closedPeriodFacts([{activityId:a.id,startedAt:o.start,endedAt:o.end}],bounds.start,bounds.end,zone,time).days)plannedDays.add(d)}else plannedDays.add(o.date)
    }
    const comparable=planned>0&&!incomplete
    return {id:a.id,name:String(a.payload.name),categoryId:String(a.payload.categoryId),criterion:String(a.payload.criterion),metrics:{real:facts.duration,count:facts.count,days:facts.days,sample,mean:sample?facts.duration/sample:null,share:total?100*facts.duration/total:null,planned,elapsed,plannedDays:[...plannedDays].sort(),incomplete,comparableReal:comparable?facts.duration:0,withoutForecast:!comparable&&!incomplete?facts.duration:0,unknownReal:incomplete?facts.duration:0,comparables:comparable?1:0,used:comparable?elapsed:0,difference:comparable&&!future?facts.duration-elapsed:null}}
  }).sort((a,b)=>b.metrics.real-a.metrics.real||normalizeName(a.name).localeCompare(normalizeName(b.name))||a.id.localeCompare(b.id))
  function aggregate(selected:AnalyticsRow[]):Metrics {
    const sum=(field:'real'|'count'|'sample'|'planned'|'elapsed'|'comparableReal'|'withoutForecast'|'unknownReal'|'comparables'|'used')=>selected.reduce((n,r)=>n+r.metrics[field],0)
    const real=sum('real'),sample=sum('sample'),incomplete=selected.some(r=>r.metrics.incomplete),comparables=sum('comparables')
    return {real,count:sum('count'),sample,mean:sample?real/sample:null,share:total?100*real/total:null,days:[...new Set(selected.flatMap(r=>r.metrics.days))].sort(),planned:sum('planned'),elapsed:sum('elapsed'),plannedDays:[...new Set(selected.flatMap(r=>r.metrics.plannedDays))].sort(),incomplete,comparables,used:sum('used'),comparableReal:sum('comparableReal'),withoutForecast:sum('withoutForecast'),unknownReal:sum('unknownReal'),difference:incomplete||!comparables||future?null:selected.reduce((n,r)=>n+(r.metrics.difference??0),0)}
  }
  return {periodBounds:bounds,cut,future,rows,total:aggregate(rows),aggregate,open:timeEntries(records).some(r=>r.payload.endedAt===null),clockIssue:entries.some(e=>Date.parse(e.endedAt!)>Date.parse(now)),overlapping:[...occurrences.values()].some((a,i,list)=>!!a.start&&list.slice(i+1).some(b=>!!b.start&&a.status!=='cancelled'&&b.status!=='cancelled'&&a.start!<b.end!&&a.end!>b.start!))}
}
export function duration(value:number|null,signed=false):string {
  if(value===null)return 'Não aplicável'
  const seconds=Math.round(Math.abs(value)/1000),prefix=signed&&seconds?(value<0?'−':'+'):''
  if(!signed&&Math.abs(value)>0&&Math.abs(value)<1000)return '<1s'
  return `${prefix}${Math.floor(seconds/3600)}h ${Math.floor(seconds%3600/60)}min ${seconds%60}s`
}
