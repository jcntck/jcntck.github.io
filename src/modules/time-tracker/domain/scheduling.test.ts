import { describe, expect, it } from 'vitest'
import { civilTime as time } from '../adapters/civil-time'
import { copy } from './document'
import { type RecordVersion, type Value, validateRecords } from './model'
import { latest, overlapKeys, projectSchedule, resolveOccurrence, validateRule, type Rule, type Schedule, type Segment } from './scheduling'
import { schedulingRules } from './scheduling-validation'

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
function fixture(rule: Rule, block = true) {
  const category: RecordVersion = { kind: 'category', id: id(1), revision: id(2), payloadVersion: 1, payload: { name: 'Pessoal' } }
  const activity: RecordVersion = { kind: 'activity', id: id(3), revision: id(4), payloadVersion: 1, payload: { name: 'Estudar', categoryId: category.id, status: 'Active', criterion: 'Duration', modality: block ? 'Time Block' : 'Daily Task', ...(block ? { flexibility: 'Flexible' } : {}) } }
  const data: Schedule = { activityId: activity.id, createdAt: '2026-12-01T00:00:00.000Z', snapshots: [{ id: id(6), recordedAt: '2026-12-01T00:00:00.000Z', segments: [{ id: id(7), from: '0001-01-01T00:00:00.000Z', rule }], exceptions: [], reservedDates: [] }] }
  const row: RecordVersion = { kind: 'schedule', id: id(5), revision: id(8), payloadVersion: 1, payload: data as unknown as Record<string, Value> }
  const records = { [`category:${category.id}`]: category, [`activity:${activity.id}`]: activity, [`schedule:${row.id}`]: row }
  return { row, data, activity, records, project: (from = '2027-01-01T00:00:00.000Z', until = '2027-02-01T00:00:00.000Z', history = false) => projectSchedule(row, activity, from, until, time, history) }
}
const rule: Rule = { pattern: 'daily', startDate: '2027-01-01', zone: 'UTC', startTime: '09:00', endTime: '10:00' }
describe('recorrência civil', () => {
  it('cobre diária/semanal, vigências inclusivas e consulta distante sem materializar', () => {
    const f = fixture({ ...rule, pattern: 'weekly', startDate: '2027-01-06', endDate: '2027-01-14', weekdays: [1, 4] })
    const before = copy(f.row)
    expect(f.project().map(o => o.date)).toEqual(['2027-01-07', '2027-01-11', '2027-01-14'])
    expect(f.row).toEqual(before)
    expect(fixture(rule).project('2099-01-01T00:00:00.000Z', '2099-02-01T00:00:00.000Z')).toHaveLength(31)
  })
  it('ancora quinzenal na semana inicial atravessando ano', () => {
    expect(fixture({ ...rule, pattern: 'fortnightly', startDate: '2026-12-30', weekdays: [1, 4] }).project('2026-12-28T00:00:00.000Z', '2027-01-15T00:00:00.000Z').map(o => o.date)).toEqual(['2026-12-31', '2027-01-11', '2027-01-14'])
  })
  it.each([2027, 2028])('preserva dia 31 com fevereiro de %s', year => {
    const f = fixture({ ...rule, pattern: 'monthly', startDate: `${year}-01-01`, monthDay: 31 })
    expect(f.project(`${year}-01-01T00:00:00.000Z`, `${year}-04-01T00:00:00.000Z`).map(o => o.date)).toEqual([`${year}-01-31`, `${year}-02-${year === 2028 ? 29 : 28}`, `${year}-03-31`])
  })
  it('retorna overnight uma vez, com interseção e limites exclusivos', () => {
    const f = fixture({ ...rule, startTime: '23:00', endTime: '01:00', endDate: '2027-01-01' })
    const rows = f.project('2027-01-02T00:00:00.000Z', '2027-01-02T01:00:00.000Z')
    expect(rows).toHaveLength(1); expect(rows[0]).toMatchObject({ start: '2027-01-01T23:00:00.000Z', end: '2027-01-02T01:00:00.000Z' })
    expect(f.project('2027-01-02T01:00:00.000Z', '2027-01-03T00:00:00.000Z')).toHaveLength(0)
  })
  it('mantém Daily Task sem horário ou duração', () => {
    const f = fixture({ pattern: 'daily', startDate: '2027-01-01', zone: 'America/Sao_Paulo', endDate: '2027-01-01' }, false)
    const o = f.project()[0]
    expect(o).toMatchObject({ date: '2027-01-01', zone: 'America/Sao_Paulo' }); expect(o.start).toBeUndefined(); expect(o.end).toBeUndefined()
  })
  it('limita janelas e rejeita entradas inválidas', () => {
    for (const invalid of [{ ...rule, startDate: '2027-02-30' }, { ...rule, endTime: '09:00' }, { ...rule, zone: '+03:00' }, { ...rule, pattern: 'weekly' }, { ...rule, pattern: 'monthly', monthDay: 32 }, { ...rule, endDate: '2026-01-01' }]) expect(() => validateRule(invalid as Rule, true, time)).toThrow()
    expect(() => validateRule(rule, false, time)).toThrow(/Tarefa/)
    expect(() => fixture(rule).project('2027-01-01T00:00:00.000Z', '2029-01-01T00:00:00.000Z')).toThrow(/366/)
  })
})
describe('fuso e exceções', () => {
  it('resolve salto e repetição explicitamente e detecta intervalo não positivo', () => {
    expect(time.resolve('2027-03-14', '02:30', 'America/New_York')).toEqual({ instant: '2027-03-14T07:30:00.000Z', adjusted: true })
    expect(time.resolve('2027-11-07', '01:30', 'America/New_York')).toEqual({ instant: '2027-11-07T05:30:00.000Z', adjusted: true })
    const f = fixture({ ...rule, startDate: '2027-03-14', endDate: '2027-03-14', zone: 'America/New_York', startTime: '02:30', endTime: '03:15' })
    expect(f.project('2027-03-14T00:00:00.000Z', '2027-03-15T00:00:00.000Z')[0].issue).toMatch(/positivo/)
  })
  it('preserva horário de referência independente do fuso da consulta', () => {
    const f = fixture({ ...rule, zone: 'America/Sao_Paulo' })
    expect(f.project()[0].start).toBe('2027-01-01T12:00:00.000Z')
    expect(f.project()[0].startTime).toBe('09:00')
  })
  it('inclui remarcação externa sem duplicar nem perder identidade', () => {
    const f = fixture({ ...rule, startDate: '2026-12-01' }), ref = { scheduleId: f.row.id, ruleId: id(7), nominalDate: '2026-12-10' }
    latest(f.data).exceptions.push({ ref, status: 'rescheduled', date: '2027-01-02', zone: 'UTC', startTime: '11:00', endTime: '12:00', start: '2027-01-02T11:00:00.000Z', end: '2027-01-02T12:00:00.000Z' })
    expect(f.project().filter(o => o.ref.nominalDate === '2026-12-10')).toHaveLength(1)
    expect(resolveOccurrence(f.row, ref, time).date).toBe('2027-01-02')
    latest(f.data).exceptions[0].status = 'cancelled'
    expect(f.project().some(o => o.ref.nominalDate === '2026-12-10')).toBe(false)
    expect(f.project(undefined, undefined, true).some(o => o.status === 'cancelled')).toBe(true)
    validateRecords(f.records, schedulingRules(time).validators)
  })
  it('sinaliza sobreposição mas permite adjacência e ignora canceladas', () => {
    const f = fixture({ ...rule, endDate: '2027-01-01' }), [a] = f.project()
    const b = { ...a, key: 'another', start: '2027-01-01T09:30:00.000Z' }
    expect(overlapKeys([a, b]).size).toBe(2)
    expect(overlapKeys([a, { ...b, start: a.end }]).size).toBe(0)
    expect(overlapKeys([a, { ...b, status: 'cancelled' }]).size).toBe(0)
  })
  it('suprime períodos concluídos sem reiniciar a sequência e preserva o anterior', () => {
    const f = fixture(rule)
    f.activity.payload.completionPeriods = [{ completedAt: '2027-01-03T10:00:00.000Z', reactivatedAt: '2027-01-05T10:00:00.000Z' }]
    expect(f.project().map(o => o.date).slice(0, 4)).toEqual(['2027-01-01', '2027-01-02', '2027-01-03', '2027-01-06'])
  })
  it('rejeita adulteração histórica, segmentos sobrepostos e referência de outra atividade', () => {
    const f = fixture(rule), next = copy(latest(f.data)); next.previousId = next.id; next.id = id(90); next.segments[0].rule.startTime = '08:00'; f.data.snapshots.push(next)
    expect(() => validateRecords(f.records, schedulingRules(time).validators)).toThrow(/histórica/)
    f.data.snapshots.pop(); latest(f.data).segments.push({ ...copy(latest(f.data).segments[0]), id: id(91) } as Segment)
    expect(() => validateRecords(f.records, schedulingRules(time).validators)).toThrow(/sobrepostas/)
    expect(() => validateRecords(f.records)).toThrow(/suportado/)
  })
})
