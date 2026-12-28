import type { CivilTime } from './civil-time'
import { equal, StorageError, uuid, type RecordVersion } from './model'

export type Pattern = 'once' | 'daily' | 'weekly' | 'fortnightly' | 'monthly'
export interface Rule {
  pattern: Pattern; startDate: string; endDate?: string; zone: string
  weekdays?: number[]; monthDay?: number; startTime?: string; endTime?: string
}
export interface OccurrenceRef { scheduleId: string; ruleId: string; nominalDate: string }
export interface Segment { id: string; rule: Rule; from: string; until?: string; start?: string; end?: string; adjusted?: boolean }
export interface Exception {
  ref: OccurrenceRef; status: 'cancelled' | 'rescheduled' | 'preserved'
  date: string; zone: string; startTime?: string; endTime?: string
  start?: string; end?: string
}
export interface ScheduleSnapshot {
  id: string; previousId?: string; recordedAt: string
  segments: Segment[]; exceptions: Exception[]; reservedDates: string[]
}
export interface Schedule { activityId: string; createdAt: string; snapshots: ScheduleSnapshot[] }
export interface Occurrence {
  ref: OccurrenceRef; key: string; snapshotId: string; activityId: string
  date: string; zone: string; originalStart: string; start?: string; end?: string
  startTime?: string; endTime?: string; status: 'planned' | 'cancelled' | 'rescheduled' | 'preserved'
  adjusted: boolean; issue?: string
}
export const schedulingFail = (message: string): never => { throw new StorageError('invalid', message) }
export const refKey = (ref: OccurrenceRef) => `${ref.scheduleId}/${ref.ruleId}/${ref.nominalDate}`
export const scheduleData = (row: RecordVersion) => row.payload as unknown as Schedule
export const latest = (schedule: Schedule) => schedule.snapshots[schedule.snapshots.length - 1]
export function validInstant(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString() === value
}
export function validateRule(rule: Rule, block: boolean, time: CivilTime) {
  if (!rule || !['once', 'daily', 'weekly', 'fortnightly', 'monthly'].includes(rule.pattern)) schedulingFail('Selecione uma recorrência válida.')
  time.date(rule.startDate); time.zone(rule.zone)
  if (rule.endDate !== undefined) { time.date(rule.endDate); if (rule.endDate < rule.startDate || rule.pattern === 'once') schedulingFail('Data final inválida.') }
  const weekly = rule.pattern === 'weekly' || rule.pattern === 'fortnightly'
  if (weekly ? !Array.isArray(rule.weekdays) || !rule.weekdays.length || rule.weekdays.some(x => !Number.isInteger(x) || x < 1 || x > 7) || new Set(rule.weekdays).size !== rule.weekdays.length : rule.weekdays !== undefined) schedulingFail('Selecione dias da semana distintos.')
  if (rule.pattern === 'monthly' ? !Number.isInteger(rule.monthDay) || rule.monthDay! < 1 || rule.monthDay! > 31 : rule.monthDay !== undefined) schedulingFail('Dia mensal inválido.')
  if (block) {
    if (![rule.startTime, rule.endTime].every(t => typeof t === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(t)) || rule.startTime === rule.endTime) schedulingFail('Informe início e fim diferentes, em horas e minutos.')
  } else if (rule.startTime !== undefined || rule.endTime !== undefined) schedulingFail('Tarefa diária não reserva horário ou duração.')
}
export function matches(rule: Rule, date: string, time: CivilTime): boolean {
  if (date < rule.startDate || rule.endDate && date > rule.endDate) return false
  switch (rule.pattern) {
    case 'once': return date === rule.startDate
    case 'daily': return true
    case 'weekly': return rule.weekdays!.includes(time.weekday(date))
    case 'fortnightly': {
      const anchor = time.addDays(rule.startDate, 1 - time.weekday(rule.startDate))
      return rule.weekdays!.includes(time.weekday(date)) && Math.floor(time.daysBetween(anchor, date) / 7) % 2 === 0
    }
    case 'monthly': return date === time.addMonths(date, 0, rule.monthDay!)
  }
}
export function slot(scheduleId: string, activityId: string, segment: Segment, date: string, snapshotId: string, time: CivilTime): Occurrence {
  const rule = segment.rule, ref = { scheduleId, ruleId: segment.id, nominalDate: date }
  const marker = time.resolve(date, rule.startTime ?? '00:00', rule.zone)
  const result: Occurrence = { ref, key: refKey(ref), activityId, snapshotId, date, zone: rule.zone, originalStart: segment.start ?? marker.instant, adjusted: marker.adjusted, status: 'planned' }
  if (rule.startTime && rule.endTime) {
    const endDate = rule.endTime < rule.startTime ? time.addDays(date, 1) : date
    const end = time.resolve(endDate, rule.endTime, rule.zone)
    Object.assign(result, { startTime: rule.startTime, endTime: rule.endTime, start: segment.start ?? marker.instant, end: segment.end ?? end.instant, adjusted: segment.adjusted ?? (marker.adjusted || end.adjusted) })
    if (result.end! <= result.start!) { delete result.start; delete result.end; result.issue = 'O ajuste de fuso não produz intervalo positivo. Corrija esta ocorrência.' }
  }
  return result
}
export function resolveOccurrence(row: RecordVersion, ref: OccurrenceRef, time: CivilTime, snapshotId?: string): Occurrence {
  const data = scheduleData(row)
  if (row.deleted || row.id !== ref.scheduleId) return schedulingFail('Planejamento referenciado não está disponível.')
  const snapshot = snapshotId ? data.snapshots.find(s => s.id === snapshotId) : latest(data)
  if (!snapshot) return schedulingFail('Versão de planejamento não encontrada.')
  const history = data.snapshots.slice(0, data.snapshots.indexOf(snapshot) + 1)
  const segment = [...history].reverse().flatMap(s => s.segments).find(s => s.id === ref.ruleId)
  if (!segment || !matches(segment.rule, time.date(ref.nominalDate), time)) return schedulingFail('Ocorrência referenciada não existe.')
  const occurrence = slot(row.id, data.activityId, segment, ref.nominalDate, snapshot.id, time)
  if (!history.some(s => s.segments.some(part => part.id === ref.ruleId && occurrence.originalStart >= part.from && (!part.until || occurrence.originalStart < part.until)))) schedulingFail('Ocorrência fora da vigência histórica.')
  const exception = snapshot.exceptions.find(e => refKey(e.ref) === occurrence.key)
  return exception ? { ...occurrence, ...exception, ref, key: occurrence.key, adjusted: false } : occurrence
}
function duringCompletion(activity: RecordVersion, marker: string) {
  const p = activity.payload
  const periods = (p.completionPeriods ?? []) as { completedAt: string; reactivatedAt: string }[]
  const instant = Date.parse(marker)
  return periods.some(x => instant >= Date.parse(x.completedAt) && instant < Date.parse(x.reactivatedAt)) || p.status === 'Completed' && instant >= Date.parse(String(p.completedAt))
}
export function projectSchedule(row: RecordVersion, activity: RecordVersion, from: string, until: string, time: CivilTime, history = false): Occurrence[] {
  if (!validInstant(from) || !validInstant(until) || from >= until) return schedulingFail('Informe um período válido.')
  const data = scheduleData(row), snapshot = latest(data), found = new Map<string, Occurrence>()
  const include = (o: Occurrence) => {
    if (o.status === 'cancelled' && !history || duringCompletion(activity, o.originalStart)) return
    if (o.start && o.end) { if (o.start < until && o.end > from) found.set(o.key, o) }
    else {
      const dayStart = time.resolve(o.date, '00:00', o.zone).instant
      const dayEnd = time.resolve(time.addDays(o.date, 1), '00:00', o.zone).instant
      if (dayStart < until && dayEnd > from) found.set(o.key, o)
    }
  }
  for (const segment of snapshot.segments) {
    const rule = segment.rule
    const first = time.dateAt(from, rule.zone), last = time.dateAt(until, rule.zone)
    if (time.daysBetween(first, last) > 366) return schedulingFail('Consulte no máximo 366 dias por vez.')
    const begin = first === '0001-01-01' ? first : time.addDays(first, -1)
    const dates = Array.from({ length: time.daysBetween(begin, last) + 1 }, (_, i) => time.addDays(begin, i))
    for (const date of dates) {
      if (!matches(rule, date, time)) continue
      const o = slot(row.id, data.activityId, segment, date, snapshot.id, time)
      if (o.originalStart < segment.from || segment.until && o.originalStart >= segment.until) continue
      const exception = snapshot.exceptions.find(e => refKey(e.ref) === o.key)
      if (snapshot.reservedDates.includes(date) && !exception || exception) continue
      include(o)
    }
  }
  for (const exception of snapshot.exceptions) include(resolveOccurrence(row, exception.ref, time))
  return [...found.values()].sort((a, b) => (a.start ?? `${a.date}T00:00`).localeCompare(b.start ?? `${b.date}T00:00`) || a.key.localeCompare(b.key))
}
export function overlapKeys(rows: Occurrence[]): Set<string> {
  const overlaps = new Set<string>()
  const blocks = rows.filter(o => o.start && o.end && o.status !== 'cancelled')
  for (let i = 0; i < blocks.length; i++) for (let j = i + 1; j < blocks.length; j++) {
    const a = blocks[i], b = blocks[j]
    if (a.key !== b.key && a.start! < b.end! && a.end! > b.start!) { overlaps.add(a.key); overlaps.add(b.key) }
  }
  return overlaps
}
export function individualCommitments(row: RecordVersion, now: string, time: CivilTime): Occurrence[] {
  const data = scheduleData(row), snapshot = latest(data), found = new Map<string, Occurrence>()
  for (const segment of snapshot.segments.filter(s => s.rule.pattern === 'once')) {
    const o = slot(row.id, data.activityId, segment, segment.rule.startDate, snapshot.id, time)
    if (o.originalStart >= segment.from && (!segment.until || o.originalStart < segment.until)) found.set(o.key, o)
  }
  for (const e of snapshot.exceptions) found.set(refKey(e.ref), resolveOccurrence(row, e.ref, time))
  return [...found.values()].filter(o => o.status !== 'cancelled' && Date.parse(o.end ?? time.resolve(time.addDays(o.date, 1), '00:00', o.zone).instant) > Date.parse(now))
}
export function schedulingDependencies(records: Readonly<Record<string, RecordVersion>>, activityId: string, now: string, time: CivilTime) {
  const rows = Object.values(records).filter(r => !r.deleted && r.kind === 'schedule' && r.payload.activityId === activityId)
  return { hasSchedules: rows.length > 0, hasOtherProtectedLinks: rows.length > 0, hasUnresolvedFutureCommitments: rows.some(r => individualCommitments(r, now, time).length > 0) }
}
export function validateSchedule(row: RecordVersion, records: Readonly<Record<string, RecordVersion>>, time: CivilTime) {
  if (row.resolvedRevisions !== undefined && (!Array.isArray(row.resolvedRevisions) || !row.resolvedRevisions.every(uuid))) schedulingFail('Revisões de resolução inválidas.')
  const data = scheduleData(row), activity = records[`activity:${data.activityId}`]
  if (!uuid(data.activityId) || !activity || activity.deleted || !validInstant(data.createdAt) || !Array.isArray(data.snapshots) || !data.snapshots.length) schedulingFail('Planejamento ou atividade inválida.')
  const snapshots = new Set<string>(), definitions = new Map<string, Pick<Segment, 'rule' | 'start' | 'end' | 'adjusted'>>()
  data.snapshots.forEach((snapshot, index) => {
    if (!snapshot || !uuid(snapshot.id) || snapshots.has(snapshot.id) || !validInstant(snapshot.recordedAt) || snapshot.previousId !== data.snapshots[index - 1]?.id || !Array.isArray(snapshot.segments) || !Array.isArray(snapshot.exceptions) || !Array.isArray(snapshot.reservedDates)) schedulingFail('Histórico de planejamento inválido.')
    snapshots.add(snapshot.id)
    const ids = new Set<string>()
    for (const s of snapshot.segments) {
      if (!uuid(s.id) || ids.has(s.id) || !validInstant(s.from) || s.until !== undefined && (!validInstant(s.until) || s.until < s.from)) schedulingFail('Vigência inválida.')
      ids.add(s.id); validateRule(s.rule, activity.payload.modality === 'Time Block', time)
      if (s.rule.pattern === 'once' && activity.payload.modality === 'Time Block' && (!validInstant(s.start) || !validInstant(s.end) || s.end <= s.start)) schedulingFail('Compromisso eventual sem instantes UTC válidos.')
      const definition = { rule: s.rule, ...(s.start ? { start: s.start, end: s.end, adjusted: s.adjusted } : {}) }
      if (definitions.has(s.id) && !equal(definitions.get(s.id), definition)) schedulingFail('A definição histórica foi alterada.')
      definitions.set(s.id, definition)
    }
    const sorted = [...snapshot.segments].sort((a, b) => a.from.localeCompare(b.from))
    for (let i = 1; i < sorted.length; i++) if (!sorted[i - 1].until || sorted[i - 1].until! > sorted[i].from) schedulingFail('Configurações da mesma série têm vigências sobrepostas.')
    snapshot.reservedDates.forEach(d => { time.date(d); if (!snapshot.exceptions.some(e => e.ref?.nominalDate === d)) schedulingFail('Data reservada sem fato preservado.') })
    if (new Set(snapshot.reservedDates).size !== snapshot.reservedDates.length) schedulingFail('Datas reservadas duplicadas.')
    const keys = new Set<string>()
    for (const e of snapshot.exceptions) {
      if (!e || !e.ref || e.ref.scheduleId !== row.id || !uuid(e.ref.ruleId) || !definitions.has(e.ref.ruleId) || keys.has(refKey(e.ref)) || !['cancelled', 'rescheduled', 'preserved'].includes(e.status)) schedulingFail('Exceção inválida.')
      keys.add(refKey(e.ref)); time.date(e.ref.nominalDate); time.date(e.date); time.zone(e.zone)
      const rule = definitions.get(e.ref.ruleId)!.rule
      if (!matches(rule, e.ref.nominalDate, time)) schedulingFail('Exceção sem ocorrência de origem.')
      validateRule({ pattern: 'once', startDate: e.date, zone: e.zone, ...(e.startTime ? { startTime: e.startTime, endTime: e.endTime } : {}) }, activity.payload.modality === 'Time Block', time)
      if (activity.payload.modality === 'Time Block' && e.status !== 'cancelled' && (!validInstant(e.start) || !validInstant(e.end) || e.end <= e.start)) schedulingFail('Intervalo da exceção inválido.')
      if (activity.payload.modality === 'Daily Task' && (e.start !== undefined || e.end !== undefined)) schedulingFail('Tarefa diária sem duração prevista.')
    }
  })
}
