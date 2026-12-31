import { expect, it, vi } from 'vitest'
import { civilTime as time } from '../adapters/civil-time'
import { copy } from './document'
import { keyOf, validateRecords, type RecordVersion, type Value } from './model'
import { favoriteIds, preferencesId, preferencesKey, quickActionRules, quickContextSelector, taskAttended } from './quick-actions'
import { latest, type Rule, type Schedule } from './scheduling'

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const row = (kind: string, n: number, payload: Record<string, Value>): RecordVersion => ({ kind, id: id(n), revision: id(n + 1000), payloadVersion: 1, payload })
function fixture() {
  const category = row('category', 1, { name: 'Pessoal' })
  const activity = row('activity', 2, { name: 'Estudar', categoryId: category.id, criterion: 'Duration', modality: 'Time Block', flexibility: 'Flexible', status: 'Active' })
  const task = row('activity', 3, { name: 'Ler', categoryId: category.id, criterion: 'Frequency', modality: 'Daily Task', status: 'Active' })
  const records: Record<string, RecordVersion> = Object.fromEntries([category, activity, task].map(r => [keyOf(r), r]))
  const schedule = (n: number, activityId: string, rule: Rule) => {
    const r = row('schedule', n, { activityId, createdAt: '2026-12-01T00:00:00.000Z', snapshots: [{ id: id(n + 100), recordedAt: '2026-12-01T00:00:00.000Z', segments: [{ id: id(n + 200), from: '0001-01-01T00:00:00.000Z', rule }], exceptions: [], reservedDates: [] }] } as unknown as Record<string, Value>)
    records[keyOf(r)] = r; return r
  }
  return { records, activity, task, schedule }
}
const block: Rule = { pattern: 'daily', startDate: '2027-01-01', zone: 'UTC', startTime: '09:00', endTime: '10:00' }

it('valida singleton, referência e ordem sem exigir migração ou impedir tombstone conhecido', () => {
  const f = fixture(), validators = quickActionRules(time).validators
  expect(favoriteIds(f.records)).toEqual([]); validateRecords(f.records, validators)
  const p: RecordVersion = { kind: 'quick-action-preferences', id: preferencesId, revision: id(900), payloadVersion: 1, payload: { activityIds: [f.activity.id, f.task.id] } }
  f.records[preferencesKey] = p; validateRecords(f.records, validators)
  f.activity.deleted = true; f.activity.previousRevision = id(901); validateRecords(f.records, validators)
  for (const ids of [[f.task.id, f.task.id], [id(999)], ['bad']]) expect(() => validateRecords({ ...f.records, [preferencesKey]: { ...p, payload: { activityIds: ids } } }, validators)).toThrow()
  const wrong = { ...p, id: id(800) }; expect(() => validateRecords({ ...f.records, [keyOf(wrong)]: wrong }, validators)).toThrow(/configuração/)
})
it('retorna todos os blocos atuais e empates futuros, com fim exclusivo e sem escrita', () => {
  const f = fixture(); f.schedule(10, f.activity.id, block); f.schedule(11, f.activity.id, block)
  const before = copy(f.records), select = quickContextSelector(f.records, 'UTC', time)
  expect(select('2027-01-02T09:00:00.000Z').current).toHaveLength(2)
  expect(select('2027-01-02T10:00:00.000Z').current).toHaveLength(0)
  expect(select('2027-01-02T10:00:00.000Z').next).toHaveLength(2)
  expect(select('2027-01-02T10:00:00.000Z').next[0].start).toBe('2027-01-03T09:00:00.000Z')
  expect(f.records).toEqual(before)
})
it('considera overnight, exclui executadas/canceladas e preserva Completed fora das ações', () => {
  const f = fixture(), s = f.schedule(10, f.activity.id, { ...block, startTime: '23:00', endTime: '01:00' })
  const select = () => quickContextSelector(f.records, 'UTC', time)('2027-01-02T00:30:00.000Z')
  expect(select().current).toHaveLength(1)
  const o = select().current[0], entry = row('time-entry', 50, { activityId: f.activity.id, startedAt: '2027-01-01T22:00:00.000Z', endedAt: '2027-01-01T22:10:00.000Z', occurrenceRef: { ...o.ref } })
  f.records[keyOf(entry)] = entry; expect(select().current).toHaveLength(0)
  entry.deleted = true; expect(select().current).toHaveLength(1)
  latest(s.payload as unknown as Schedule).exceptions.push({ ref: o.ref, status: 'cancelled', date: o.date, zone: o.zone })
  expect(select().current).toHaveLength(0)
  f.activity.payload.status = 'Completed'; expect(select().next).toHaveLength(0)
})
it('não projeta além do horizonte anunciado de 366 dias', () => {
  const f = fixture(); f.schedule(10, f.activity.id, { ...block, pattern: 'once', startDate: '2029-01-01' })
  expect(quickContextSelector(f.records, 'UTC', time)('2027-01-01T00:00:00.000Z').next).toEqual([])
})
it('reusa projeções em ticks/metadados e invalida ao voltar no relógio ou cruzar fronteira', () => {
  const f = fixture(); f.schedule(10, f.activity.id, block)
  const resolve = vi.fn(time.resolve), supplied = { ...time, resolve }, select = quickContextSelector(f.records, 'UTC', supplied)
  const first = select('2027-01-02T08:00:00.000Z'), calls = resolve.mock.calls.length
  expect(select('2027-01-02T08:01:00.000Z')).toBe(first); expect(resolve).toHaveBeenCalledTimes(calls)
  expect(select('2027-01-02T09:00:00.000Z')).not.toBe(first)
  const count = resolve.mock.calls.length; select('2027-01-02T08:59:00.000Z'); expect(resolve.mock.calls.length).toBeGreaterThan(count)
})
it('tarefa em duas séries é atendida por execução espontânea ou aberta do mesmo dia', () => {
  const f = fixture(); f.schedule(10, f.task.id, { pattern: 'daily', startDate: '2027-01-01', zone: 'UTC' }); f.schedule(11, f.task.id, { pattern: 'daily', startDate: '2027-01-01', zone: 'UTC' })
  const select = () => quickContextSelector(f.records, 'UTC', time)('2027-01-02T12:00:00.000Z')
  expect(select().tasks).toHaveLength(2)
  const entry = row('time-entry', 50, { activityId: f.task.id, startedAt: '2027-01-02T12:00:00.000Z', endedAt: null }); f.records[keyOf(entry)] = entry
  expect(select().tasks).toHaveLength(0)
  entry.deleted = true; expect(select().tasks).toHaveLength(2)
  entry.deleted = false; entry.payload.startedAt = '2027-01-01T10:00:00.000Z'; entry.payload.endedAt = '2027-01-01T11:00:00.000Z'
  expect(select().tasks).toHaveLength(2)
})
it.each(['2027-03-14', '2027-11-07'])('atende por interseção positiva e limites civis no dia DST %s', date => {
  const f = fixture(); f.schedule(10, f.task.id, { pattern: 'daily', startDate: date, zone: 'America/New_York' })
  const start = time.resolve(date, '00:00', 'America/New_York').instant, now = time.resolve(date, '12:00', 'America/New_York').instant
  const o = quickContextSelector(f.records, 'UTC', time)(now).tasks[0]
  const entry = row('time-entry', 50, { activityId: f.task.id, startedAt: new Date(Date.parse(start) - 60000).toISOString(), endedAt: start })
  expect(taskAttended(o, [entry], now, time)).toBe(false)
  entry.payload.endedAt = null; expect(taskAttended(o, [entry], now, time)).toBe(true)
  entry.payload.startedAt = new Date(Date.parse(now) + 60000).toISOString(); expect(taskAttended(o, [entry], now, time)).toBe(false)
})
it('preserva referência completa fora do dia e considera hoje em cada fuso de tarefa', () => {
  const f = fixture(); f.schedule(10, f.task.id, { pattern: 'daily', startDate: '2027-01-01', zone: 'Pacific/Kiritimati' }); f.schedule(11, f.task.id, { pattern: 'daily', startDate: '2027-01-01', zone: 'America/Los_Angeles' })
  const rows = quickContextSelector(f.records, 'UTC', time)('2027-01-02T12:00:00.000Z').tasks
  expect(rows.map(o => o.date).sort()).toEqual(['2027-01-02', '2027-01-03'])
  const entry = row('time-entry', 50, { activityId: f.task.id, startedAt: '2027-01-01T00:00:00.000Z', endedAt: '2027-01-01T01:00:00.000Z', occurrenceRef: { ...rows[0].ref } })
  expect(taskAttended(rows[0], [entry], '2027-01-02T12:00:00.000Z', time)).toBe(true)
  expect(taskAttended(rows[1], [entry], '2027-01-02T12:00:00.000Z', time)).toBe(false)
})

it('recalcula tarefa durante primeira interseção positiva depois da meia-noite', () => {
  const f = fixture(); f.schedule(10, f.task.id, { pattern: 'daily', startDate: '2027-01-01', zone: 'UTC' })
  const entry = row('time-entry', 50, { activityId: f.task.id, startedAt: '2027-01-01T23:00:00.000Z', endedAt: null }); f.records[keyOf(entry)] = entry
  const select = quickContextSelector(f.records, 'UTC', time)
  expect(select('2027-01-02T00:00:00.000Z').tasks).toHaveLength(1)
  expect(select('2027-01-02T00:00:00.001Z').tasks).toHaveLength(0)
})

it('inclui tarefa remarcada de outro período uma vez e retira seu cancelamento', () => {
  const f = fixture(), schedule = f.schedule(10, f.task.id, { pattern: 'daily', startDate: '2026-12-01', zone: 'UTC' })
  const snapshot = latest(schedule.payload as unknown as Schedule), ref = { scheduleId: schedule.id, ruleId: id(210), nominalDate: '2026-12-10' }
  snapshot.exceptions.push({ ref, status: 'rescheduled', date: '2027-01-02', zone: 'UTC' })
  const select = () => quickContextSelector(f.records, 'UTC', time)('2027-01-02T12:00:00.000Z').tasks
  expect(select().filter(task => task.ref.nominalDate === '2026-12-10')).toHaveLength(1)
  expect(select()).toHaveLength(2)
  snapshot.exceptions[0].status = 'cancelled'; expect(select()).toHaveLength(1)
})
