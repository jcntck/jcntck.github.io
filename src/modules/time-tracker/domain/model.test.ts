import { describe, expect, it } from 'vitest'
import { equal, keyOf, mergeRecords, validateRecords, type RecordVersion } from './model'
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12,'0')}`
const record = (kind: string, n: number, payload: RecordVersion['payload'], revision = n): RecordVersion => ({ kind, id: id(n), revision: id(revision), payloadVersion: 1, payload })
const category = record('category',1,{ name:'Pessoal' })
const activity = record('activity',2,{ name:'Ler',categoryId:category.id,criterion:'Duration',modality:'Daily Task',status:'Active' })
const rows = (...records: RecordVersion[]) => Object.fromEntries(records.map(r=>[keyOf(r),r]))
const entry = (n: number, start: string, end: string | null) => record('time-entry',n,{activityId:activity.id,startedAt:start,endedAt:end})
describe('integridade do contrato Time Tracker',()=>{
  it('preserva intervalos adjacentes e histórico de atividade concluída',()=>{
    const completed={...activity,payload:{...activity.payload,status:'Completed',completedAt:'2026-12-27T12:00:00Z'}}
    expect(()=>validateRecords(rows(category,completed,entry(3,'2026-12-26T10:00:00Z','2026-12-26T11:00:00Z'),entry(4,'2026-12-26T11:00:00Z','2026-12-26T12:00:00Z')))).not.toThrow()
  })
  it('impede intervalos sobrepostos e dois apontamentos abertos',()=>{
    for(const end of [null,'2026-12-26T12:00:00Z']) expect(()=>validateRecords(rows(category,activity,entry(3,'2026-12-26T10:00:00Z',end),entry(4,'2026-12-26T11:00:00Z',null)))).toThrow(/simultâneas/)
  })
  it('impede referência apagada e nomes equivalentes',()=>{
    expect(()=>validateRecords(rows(activity))).toThrow(/categoria/)
    expect(()=>validateRecords(rows(category,record('category',5,{name:'  PESSOAL  '})))).toThrow(/equivalentes/)
  })
  it('bloqueia tipo desconhecido sem inferir payload vazio',()=>{
    expect(()=>validateRecords(rows(record('schedule',5,{ name:'histórico' })))).toThrow(/não suportado/)
  })
  it('compara estruturas sem depender da ordem de campos',()=>expect(equal({a:1,b:[2]},{b:[2],a:1})).toBe(true))
})
describe('mescla em três vias',()=>{
  it('preserva criações independentes sem base e é idempotente',()=>{
    const local=rows(category),remote=rows(activity)
    const merged=mergeRecords({},local,remote)
    expect(merged.conflicts).toEqual([])
    expect(merged.records).toEqual({...local,...remote})
    expect(mergeRecords({},merged.records,merged.records)).toEqual(merged)
  })
  it('conserva mudanças em identidades distintas com base comum',()=>{
    const base=rows(category,activity)
    const a={...category,revision:id(10),payload:{name:'Casa'}}
    const b={...activity,revision:id(11),payload:{...activity.payload,name:'Estudar'}}
    expect(mergeRecords(base,rows(a,activity),rows(category,b)).records).toEqual(rows(a,b))
  })
  it('bloqueia alteração divergente e ausência sem tombstone',()=>{
    const local={...category,revision:id(10),payload:{name:'Casa'}}
    const remote={...category,revision:id(11),payload:{name:'Outros'}}
    expect(mergeRecords(rows(category),rows(local),rows(remote)).conflicts).toEqual([keyOf(category)])
    expect(mergeRecords(rows(category),{},rows(category)).conflicts).toEqual([keyOf(category)])
  })
  it('exclusão confirmada vence cópia antiga, edição concorrente exige decisão',()=>{
    const tombstone={...category,revision:id(10),deleted:true,previousRevision:category.revision}
    expect(mergeRecords(rows(category),rows(category),rows(tombstone)).records).toEqual(rows(tombstone))
    const edited={...category,revision:id(11),payload:{name:'Casa'}}
    expect(mergeRecords(rows(category),rows(edited),rows(tombstone)).conflicts).toEqual([keyOf(category)])
  })
  it('mesma revisão com conteúdo diferente é corrupção',()=>{
    const corrupted={...category,payload:{name:'Alterado'}}
    expect(mergeRecords(rows(category),rows(category),rows(corrupted)).conflicts).toEqual([keyOf(category)])
  })
})
