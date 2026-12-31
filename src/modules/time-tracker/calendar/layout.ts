/** Share space only between independent intervals with a positive intersection. */
export function intervalLanes(intervals: {key:string;start:string;end:string}[]): Map<string,{lane:number;lanes:number}> {
  const byKey=new Map<string,{key:string;start:number;end:number}>()
  for(const interval of intervals){const previous=byKey.get(interval.key),start=Date.parse(interval.start),end=Date.parse(interval.end);if(end<=start)continue;byKey.set(interval.key,{key:interval.key,start:previous?Math.min(start,previous.start):start,end:previous?Math.max(end,previous.end):end})}
  const result=new Map<string,{lane:number;lanes:number}>()
  let group:{key:string;lane:number}[]=[],ends:number[]=[],groupEnd=-Infinity
  const flush=()=>{for(const row of group)result.set(row.key,{lane:row.lane,lanes:ends.length});group=[];ends=[];groupEnd=-Infinity}
  for(const row of [...byKey.values()].sort((a,b)=>a.start-b.start||a.end-b.end||a.key.localeCompare(b.key))){
    if(group.length&&row.start>=groupEnd)flush()
    let lane=ends.findIndex(end=>end<=row.start)
    if(lane<0)lane=ends.length
    ends[lane]=row.end;group.push({key:row.key,lane});groupEnd=Math.max(groupEnd,row.end)
  }
  flush();return result
}
