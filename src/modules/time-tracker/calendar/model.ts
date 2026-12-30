import { formatDate, timeZoneLabel } from '../../../shared/presentation/date-time'
import type { CivilTime } from '../domain/civil-time'
import type { RecordVersion } from '../domain/model'
import { latest, overlapKeys, projectSchedule, scheduleData, type Occurrence } from '../domain/scheduling'
import { scheduleRows } from '../domain/scheduling-validation'

export const clockTime = (minute: number) => `${String(Math.floor(minute / 60) % 24).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`
export const mondayOf = (date: string, time: CivilTime) => time.addDays(date, 1 - time.weekday(date))
export function calendarOccurrences(records: Record<string, RecordVersion>, from: string, days: number, zone: string, time: CivilTime): Occurrence[] {
  const until = time.addDays(from, days), found = new Map<string, Occurrence>()
  for (const row of scheduleRows(records)) {
    const activity = records[`activity:${row.payload.activityId}`]
    const daily = activity.payload.modality === 'Daily Task'
    const data = latest(scheduleData(row))
    const zones = daily ? [...new Set([...data.segments.map(s => s.rule.zone), ...data.exceptions.map(e => e.zone)])] : [zone]
    for (const referenceZone of zones) {
      const start = time.resolve(from, '00:00', referenceZone).instant, end = time.resolve(until, '00:00', referenceZone).instant
      for (const o of projectSchedule(row, activity, start, end, time)) {
        if (!daily || o.date >= from && o.date < until) found.set(o.key, o)
      }
    }
  }
  return [...found.values()].sort((a, b) => (a.start ?? a.date).localeCompare(b.start ?? b.date) || a.key.localeCompare(b.key))
}
export function nextOccurrence(records: Record<string, RecordVersion>, now: string, zone: string, time: CivilTime, executed: ReadonlySet<string> = new Set()): Occurrence | undefined {
  const today = time.dateAt(now, zone)
  const blocks = Object.fromEntries(Object.entries(records).filter(([, row]) => row.kind !== 'schedule' || records[`activity:${row.payload.activityId}`]?.payload.modality === 'Time Block'))
  if (!scheduleRows(blocks).length) return
  for (let day = 0; day < 366; day += day === 0 ? 1 : 31) {
    const rows = calendarOccurrences(blocks, time.addDays(today, day), Math.min(day === 0 ? 1 : 31, 366 - day), zone, time)
    const next = rows.filter(o => !executed.has(o.key) && !o.issue && o.start && o.start > now).sort((a, b) => a.start!.localeCompare(b.start!) || a.key.localeCompare(b.key))[0]
    if (next) return next
  }
}
/** Cache is private to one document/zone; clock ticks do not expand unchanged rules. */
export function nextProjection(records: Record<string, RecordVersion>, zone: string, time: CivilTime, executed: ReadonlySet<string> = new Set()) {
  let cached: Occurrence | undefined, day = '', previous = ''
  return (now: string) => {
    const today = time.dateAt(now, zone)
    if (today !== day || now < previous || cached && cached.start! <= now) {
      cached = nextOccurrence(records, now, zone, time, executed); day = today
    }
    previous = now
    return cached
  }
}
export interface Fragment {
  occurrence: Occurrence; date: string; key: string; start: string; end: string
  top: number; height: number; lane: number; lanes: number; repeatLane: number; repeatLanes: number
  continuesBefore: boolean; continuesAfter: boolean; offset: string
}
export function dayFragments(rows: Occurrence[], date: string, zone: string, time: CivilTime): Fragment[] {
  const begin = time.resolve(date, '00:00', zone).instant, end = time.resolve(time.addDays(date, 1), '00:00', zone).instant
  const blocks = rows.filter(o => o.start && o.end && !o.issue && o.start < end && o.end > begin).sort((a, b) => a.start!.localeCompare(b.start!) || a.end!.localeCompare(b.end!) || a.key.localeCompare(b.key))
  const transitions = time.transitions(date, zone)
  const fragments: Fragment[] = []
  let group: { row: Occurrence; lane: number }[] = [], ends: string[] = [], groupEnd = ''
  const flush = () => {
    const lanes = ends.length
    for (const { row, lane } of group) {
      const clippedStart = row.start! < begin ? begin : row.start!, clippedEnd = row.end! > end ? end : row.end!
      const cuts = new Set([clippedStart, clippedEnd])
      for (const t of transitions) {
        const stamp = Date.parse(t.instant), size = Math.abs(t.deltaMinutes) * 60000
        for (const point of t.deltaMinutes < 0 ? [stamp - size, stamp, stamp + size] : [stamp]) {
          const cut = new Date(point).toISOString()
          if (cut > clippedStart && cut < clippedEnd) cuts.add(cut)
        }
      }
      const ordered = [...cuts].sort()
      for (let i = 0; i < ordered.length - 1; i++) {
        const start = ordered[i], finish = ordered[i + 1], civil = time.at(start, zone)
        const repeated = transitions.find(t => t.deltaMinutes < 0 && Date.parse(start) >= Date.parse(t.instant) + t.deltaMinutes * 60000 && Date.parse(start) < Date.parse(t.instant) - t.deltaMinutes * 60000)
        fragments.push({ occurrence: row, date, key: `${row.key}/${date}/${i}`, start, end: finish, top: civil.minute, height: (Date.parse(finish) - Date.parse(start)) / 60000, lane, lanes, repeatLane: repeated && start >= repeated.instant ? 1 : 0, repeatLanes: repeated ? 2 : 1, continuesBefore: start > row.start!, continuesAfter: finish < row.end!, offset: civil.offset })
      }
    }
    group = []; ends = []; groupEnd = ''
  }
  for (const row of blocks) {
    if (group.length && row.start! >= groupEnd) flush()
    let lane = ends.findIndex(end => end <= row.start!)
    if (lane < 0) lane = ends.length
    ends[lane] = row.end!; group.push({ row, lane }); if (row.end! > groupEnd) groupEnd = row.end!
  }
  flush()
  return fragments
}
export function calendarDay(rows: Occurrence[], date: string, zone: string, time: CivilTime) {
  return { date, tasks: rows.filter(o => !o.startTime && o.date === date), issues: rows.filter(o => o.issue && o.date === date), fragments: dayFragments(rows, date, zone, time), transitions: time.transitions(date, zone), conflicts: overlapKeys(rows) }
}
export interface IntervalProposal { date: string; startTime: string; endTime: string; zone: string }
export function selectionProposal(date: string, first: number, last: number, zone: string): IntervalProposal {
  const low = Math.max(0, Math.min(1425, Math.floor(Math.min(first, last) / 15) * 15))
  const high = Math.min(1440, Math.max(low + 15, Math.ceil(Math.max(first, last) / 15) * 15))
  return { date, startTime: clockTime(low), endTime: clockTime(high), zone }
}
/** A gesture changes only the manipulated edge; the other edge keeps minute precision. */
export function changeProposal(o: Occurrence, mode: 'move' | 'start' | 'end', days: number, minuteDelta: number, displayZone: string, time: CivilTime): IntervalProposal {
  if (!o.start || !o.end) throw Error('Use o formulário para esta ocorrência.')
  const anchor = mode === 'end' ? o.end : o.start, civil = time.at(anchor, displayZone)
  let minutes = Math.round((civil.minute + minuteDelta) / 15) * 15
  const date = time.addDays(civil.date, days + Math.floor(minutes / 1440)); minutes = (minutes % 1440 + 1440) % 1440
  if (time.transitions(date, displayZone).length) throw Error('Dia com transição de fuso: ajuste pelo formulário.')
  const proposed = time.resolve(date, clockTime(minutes), displayZone).instant
  const start = mode === 'end' ? o.start : proposed
  const end = mode === 'start' ? o.end : mode === 'end' ? proposed : new Date(Date.parse(proposed) + Date.parse(o.end) - Date.parse(o.start)).toISOString()
  const a = time.at(start, o.zone), b = time.at(end, o.zone), difference = time.daysBetween(a.date, b.date)
  if (start >= end || difference < 0 || difference > 1 || (difference === 1 ? b.time >= a.time : b.time <= a.time) || time.resolve(a.date, a.time, o.zone).instant !== start || time.resolve(b.date, b.time, o.zone).instant !== end) throw Error('Intervalo não representável pelo gesto. Ajuste pelo formulário.')
  return { date: a.date, startTime: a.time, endTime: b.time, zone: o.zone }
}
export function occurrenceLabel(o: Occurrence, time: CivilTime, displayZone?: string) {
  const original = `${formatDate(o.date)} · ${o.startTime ? `${o.startTime}–${o.endTime}${o.endTime! < o.startTime ? ' (dia seguinte)' : ''}` : 'Tarefa diária, sem duração prevista'} · ${timeZoneLabel(o.zone)}`
  if (!o.start || !o.end) return original
  const a = time.at(o.start, displayZone ?? o.zone), b = time.at(o.end, displayZone ?? o.zone)
  return `${original} · Exibição: ${formatDate(a.date)} ${a.time} UTC${a.offset} até ${formatDate(b.date)} ${b.time} UTC${b.offset} · ${(Date.parse(o.end) - Date.parse(o.start)) / 60000} min${o.adjusted ? ' · ajuste de fuso aplicado' : ''}`
}
