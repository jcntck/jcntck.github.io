import { expect, it } from 'vitest'
import { intervalLanes } from './layout'
const interval=(key:string,start:string,end:string)=>({key,start:`2027-01-04T${start}:00.000Z`,end:`2027-01-04T${end}:00.000Z`})
it('usa coluna inteira para intervalos independentes e divide apenas interseções positivas',()=>{
  const lanes=intervalLanes([interval('entry:one','08:00','08:30'),interval('planned:one','09:00','10:00'),interval('planned:two','09:30','10:30'),interval('entry:adjacent','10:30','11:00')])
  expect(lanes.get('entry:one')).toEqual({lane:0,lanes:1})
  expect(lanes.get('planned:one')).toEqual({lane:0,lanes:2})
  expect(lanes.get('planned:two')).toEqual({lane:1,lanes:2})
  expect(lanes.get('entry:adjacent')).toEqual({lane:0,lanes:1})
})
it('preserva acesso a previsão independente sobreposta ao fato e reúne fragmentos da mesma identidade',()=>{
  const lanes=intervalLanes([interval('entry:one','09:00','09:30'),interval('entry:one','09:30','10:00'),interval('planned:other','09:15','09:45')])
  expect(lanes.size).toBe(2);expect(lanes.get('entry:one')!.lane).not.toBe(lanes.get('planned:other')!.lane)
  expect(lanes.get('entry:one')!.lanes).toBe(2)
})
