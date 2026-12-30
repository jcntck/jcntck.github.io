import type { CivilTime } from '../domain/civil-time'
import type { RecordVersion } from '../domain/model'
import { entryData } from '../domain/tracking'
import { refKey } from '../domain/scheduling'
export function executedOccurrenceKeys(entries: RecordVersion[]): ReadonlySet<string> {
  return new Set(entries.filter(row=>!row.deleted).flatMap(row=>{const ref=entryData(row).occurrenceRef;return ref?[refKey(ref)]:[]}))
}
export interface EntryFragment { entry:RecordVersion;key:string;date:string;start:string;end:string;top:number;height:number;repeatLane:number;repeatLanes:number;continuesBefore:boolean;continuesAfter:boolean;offset:string }
export function entryFragments(entries:RecordVersion[],from:string,days:number,zone:string,now:string,time:CivilTime):EntryFragment[] {
  const result:EntryFragment[]=[]
  for(let day=0;day<days;day++) {
    const date=time.addDays(from,day),begin=time.resolve(date,'00:00',zone).instant,end=time.resolve(time.addDays(date,1),'00:00',zone).instant,transitions=time.transitions(date,zone)
    for(const row of entries) {
      const p=entryData(row),finish=p.endedAt??now
      const low=Math.max(Date.parse(begin),Date.parse(p.startedAt)),high=Math.min(Date.parse(end),Date.parse(finish))
      if(high<=low)continue
      const cuts=new Set([low,high])
      for(const t of transitions){const stamp=Date.parse(t.instant),size=Math.abs(t.deltaMinutes)*60000;for(const point of t.deltaMinutes<0?[stamp-size,stamp,stamp+size]:[stamp])if(point>low&&point<high)cuts.add(point)}
      const ordered=[...cuts].sort((a,b)=>a-b)
      for(let i=0;i<ordered.length-1;i++) {
        const start=new Date(ordered[i]).toISOString(),finishPart=new Date(ordered[i+1]).toISOString(),civil=time.at(start,zone)
        const repeated=transitions.find(t=>t.deltaMinutes<0&&ordered[i]>=Date.parse(t.instant)+t.deltaMinutes*60000&&ordered[i]<Date.parse(t.instant)-t.deltaMinutes*60000)
        result.push({entry:row,key:`${row.id}/${date}/${i}`,date,start,end:finishPart,top:civil.minute,height:(ordered[i+1]-ordered[i])/60000,repeatLane:repeated&&ordered[i]>=Date.parse(repeated.instant)?1:0,repeatLanes:repeated?2:1,continuesBefore:ordered[i]>Date.parse(p.startedAt),continuesAfter:ordered[i+1]<Date.parse(finish)||p.endedAt===null,offset:civil.offset})
      }
    }
  }
  return result
}
