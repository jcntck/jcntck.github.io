import { describe, expect, it } from 'vitest'
import { civilTime as time } from '../adapters/civil-time'
import { type RecordVersion, type Value } from '../domain/model'
import { latest, type Rule, type Schedule } from '../domain/scheduling'
import { calendarOccurrences, changeProposal, dayFragments, nextOccurrence, nextProjection, occurrenceLabel, selectionProposal } from './model'

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
function fixture(rule: Partial<Rule> = {}, dailyTask = false) {
  const activity: RecordVersion = { kind: 'activity', id: id(1), revision: id(2), payloadVersion: 1, payload: { name: 'Estudar', status: 'Active', modality: dailyTask ? 'Daily Task' : 'Time Block' } }
  const data: Schedule = { activityId: activity.id, createdAt: '2026-01-01T00:00:00.000Z', snapshots: [{ id: id(3), recordedAt: '2026-01-01T00:00:00.000Z', segments: [{ id: id(4), from: '2026-01-01T00:00:00.000Z', rule: { pattern: 'daily', startDate: '2027-01-01', zone: 'UTC', ...(!dailyTask ? { startTime: '09:00', endTime: '10:00' } : {}), ...rule } }], exceptions: [], reservedDates: [] }] }
  const row: RecordVersion = { kind: 'schedule', id: id(5), revision: id(6), payloadVersion: 1, payload: data as unknown as Record<string, Value> }
  const records = { [`activity:${activity.id}`]: activity, [`schedule:${row.id}`]: row }
  return { records, row, activity, data, query: (from = '2027-01-01', days = 7, zone = 'UTC') => calendarOccurrences(records, from, days, zone, time) }
}
describe('projeção de calendário sem persistência', () => {
  it('ignora próxima previsão executada antecipadamente sem apagar sua projeção histórica',()=>{
    const f=fixture(),before=JSON.stringify(f.records),[first,second]=f.query()
    const hidden=new Set([first.key])
    expect(nextOccurrence(f.records,'2027-01-01T08:00:00.000Z','UTC',time,hidden)?.key).toBe(second.key)
    expect(nextProjection(f.records,'UTC',time,hidden)('2027-01-01T08:00:00.000Z')?.key).toBe(second.key)
    expect(f.query()[0].key).toBe(first.key);expect(JSON.stringify(f.records)).toBe(before)
  })
  it('mantém tarefas no dia civil original mesmo com deslocamento de 26 horas', () => {
    const f = fixture({ zone: 'Pacific/Kiritimati' }, true), baseline = JSON.stringify(f.records)
    expect(f.query('2027-01-01', 1, 'Etc/GMT+12').map(o => o.date)).toEqual(['2027-01-01'])
    expect(f.query('2027-01-01', 1, 'Etc/GMT+12')[0].start).toBeUndefined()
    expect(JSON.stringify(f.records)).toBe(baseline)
  })
  it('mantém remarcação externa uma vez e exclui cancelamentos sem materializar', () => {
    const f = fixture({ startDate: '2026-12-01' }), ref = { scheduleId: f.row.id, ruleId: id(4), nominalDate: '2026-12-20' }
    latest(f.data).exceptions.push({ ref, status: 'rescheduled', date: '2027-01-03', zone: 'UTC', startTime: '11:00', endTime: '12:00', start: '2027-01-03T11:00:00.000Z', end: '2027-01-03T12:00:00.000Z' })
    const before = JSON.stringify(f.records)
    expect(f.query().filter(o => o.ref.nominalDate === ref.nominalDate)).toHaveLength(1)
    expect(f.query()).toEqual(f.query()); expect(JSON.stringify(f.records)).toBe(before)
    latest(f.data).exceptions[0].status = 'cancelled'
    expect(f.query().some(o => o.ref.nominalDate === ref.nominalDate)).toBe(false)
  })
  it.each(['daily', 'weekly', 'fortnightly', 'monthly', 'once'] as const)('reutiliza padrão %s e respeita conclusão', pattern => {
    const f = fixture({ pattern, ...(pattern === 'weekly' || pattern === 'fortnightly' ? { weekdays: [5] } : {}), ...(pattern === 'monthly' ? { monthDay: 1 } : {}) })
    expect(f.query().length).toBeGreaterThan(0)
    f.activity.payload.status = 'Completed'; f.activity.payload.completedAt = '2027-01-01T00:00:00.000Z'
    expect(f.query()).toHaveLength(0)
  })
  it('busca próxima além da janela visual sem tomar uma tarefa por horário', () => {
    const f = fixture({ startDate: '2027-04-01' })
    expect(nextOccurrence(f.records, '2027-01-01T10:00:00.000Z', 'UTC', time)?.date).toBe('2027-04-01')
    expect(nextOccurrence(fixture({}, true).records, '2027-01-01T00:00:00.000Z', 'UTC', time)).toBeUndefined()
    expect(nextOccurrence(fixture({ startDate: '2030-01-01' }).records, '2027-01-01T00:00:00.000Z', 'UTC', time)).toBeUndefined()
  })
})
describe('geometria de intervalos e fuso', () => {
  it('divide overnight na segunda sem perder referência nem ativar resize no corte', () => {
    const rows = fixture({ startTime: '23:00', endTime: '01:00' }).query('2027-01-03', 2)
    const a = dayFragments(rows, '2027-01-03', 'UTC', time).find(f => f.top === 1380)!
    const b = dayFragments(rows, '2027-01-04', 'UTC', time).find(f => f.top === 0)!
    expect(a.occurrence.key).toBe(b.occurrence.key)
    expect(a).toMatchObject({ height: 60, continuesAfter: true, continuesBefore: false })
    expect(b).toMatchObject({ height: 60, continuesAfter: false, continuesBefore: true })
  })
  it('mantém faixas acessíveis e compartilha faixa em adjacência', () => {
    const [a] = fixture().query()
    const rows = [a, { ...a, key: 'b', start: a.start!.replace('09:00', '09:15') }, { ...a, key: 'c', start: a.start!.replace('09:00', '09:30') }, { ...a, key: 'd', start: a.end, end: a.end!.replace('10:00', '11:00') }]
    const fragments = dayFragments(rows, '2027-01-01', 'UTC', time)
    expect(fragments.slice(0, 3).map(f => f.lane)).toEqual([0, 1, 2]); expect(fragments[0].lanes).toBe(3)
    expect(fragments[3]).toMatchObject({ lane: 0, lanes: 1 })
  })
  it('identifica salto, repetição e fragmentos monotônicos com offsets explícitos', () => {
    expect(time.transitions('2018-11-04', 'America/Sao_Paulo')[0]).toMatchObject({ beforeMinute: 0, afterMinute: 60, deltaMinutes: 60 })
    expect(time.transitions('2027-03-14', 'America/New_York')[0]).toMatchObject({ beforeMinute: 120, afterMinute: 180, deltaMinutes: 60 })
    expect(time.transitions('2027-11-07', 'America/New_York')[0]).toMatchObject({ beforeMinute: 120, afterMinute: 60, deltaMinutes: -60 })
    const [o] = fixture().query()
    const repeated = { ...o, start: '2027-11-07T05:45:00.000Z', end: '2027-11-07T06:15:00.000Z' }
    const fragments = dayFragments([repeated], '2027-11-07', 'America/New_York', time)
    expect(fragments.map(f => [f.top, f.height, f.repeatLane, f.offset])).toEqual([[105, 15, 0, '-04:00'], [60, 15, 1, '-05:00']])
    expect(occurrenceLabel(repeated, time, 'America/New_York')).toContain('30 min')
  })
})
describe('propostas de interação', () => {
  it('normaliza seleção inversa e fim no dia seguinte', () => {
    expect(selectionProposal('2027-01-01', 615, 540, 'UTC')).toMatchObject({ startTime: '09:00', endTime: '10:15' })
    expect(selectionProposal('2027-01-01', 1440, 1438, 'UTC')).toMatchObject({ startTime: '23:45', endTime: '00:00' })
  })
  it('preserva duração e minutos da borda não manipulada e o fuso original', () => {
    const [o] = fixture({ startTime: '09:07', endTime: '10:13', zone: 'America/Sao_Paulo' }).query()
    expect(changeProposal(o, 'move', 1, 53, 'UTC', time)).toEqual({ date: '2027-01-02', startTime: '10:00', endTime: '11:06', zone: 'America/Sao_Paulo' })
    expect(changeProposal(o, 'end', 0, 17, 'UTC', time)).toMatchObject({ startTime: '09:07', endTime: '10:30' })
    expect(() => changeProposal(o, 'start', 0, 120, 'UTC', time)).toThrow(/Intervalo/)
  })
  it('recusa gesto ambíguo em DST sem alterar a ocorrência', () => {
    const [o] = fixture({ zone: 'America/New_York', startDate: '2027-03-13' }).query('2027-03-13', 1)
    const before = JSON.stringify(o)
    expect(() => changeProposal(o, 'move', 1, 0, o.zone, time)).toThrow(/transição/)
    expect(JSON.stringify(o)).toBe(before)
  })
})

it('mede carga finita e cache de próximo horário sem reexpandir a cada minuto', () => {
  const f = fixture(), template = f.row
  for (let n = 0; n < 1000; n++) {
    const row = { ...structuredClone(template), id: id(n + 1000) }
    f.records[`schedule:${row.id}`] = row
  }
  const started = performance.now()
  const query = f.query('2027-01-04', 1)
  const thousandMs = performance.now() - started
  expect(query).toHaveLength(1001)
  let resolves = 0
  const measured = { ...time, resolve: (...args: Parameters<typeof time.resolve>) => { resolves++; return time.resolve(...args) } }
  const project = nextProjection(f.records, 'UTC', measured)
  const first = project('2027-01-04T08:00:00.000Z'), calls = resolves
  expect(project('2027-01-04T08:01:00.000Z')).toBe(first); expect(resolves).toBe(calls)
  const smaller = Object.fromEntries(Object.entries(f.records).filter(([,row], i) => row.kind !== 'schedule' || i < 201))
  const weekStart = performance.now(), week = calendarOccurrences(smaller, '2027-01-04', 7, 'UTC', time)
  expect(week.length).toBeGreaterThanOrEqual(1400)
  const layoutStart = performance.now(), geometry = dayFragments(week, '2027-01-04', 'UTC', time)
  expect(geometry).toHaveLength(200)
  console.info(JSON.stringify({ benchmark: 'calendar', thousandRulesDayMs: Math.round(thousandMs), twoHundredRulesWeekMs: Math.round(layoutStart - weekStart), twoHundredBlocksLayoutMs: Math.round(performance.now() - layoutStart), firstNextResolveCalls: calls, clockTickExtraResolveCalls: resolves - calls }))
})
