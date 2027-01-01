import type { CivilTime } from './civil-time'
import { equal, normalizeName, StorageError, uuid, type RecordRules, type RecordVersion } from './model'
import { latest, projectSchedule, refKey, scheduleData, type Occurrence } from './scheduling'
import { activeEntry, entryData, intersection, timeEntries, trackingRules } from './tracking'

export const preferencesId = '00000000-0000-4000-8000-000000000019'
export const preferencesKey = `quick-action-preferences:${preferencesId}`
export const favoriteIds = (records: Readonly<Record<string, RecordVersion>>): string[] =>
  (records[preferencesKey]?.payload.activityIds as string[] | undefined) ?? []
export const executable = (row?: RecordVersion) => !!row && !row.deleted && row.payload.status === 'Active'

export function quickActionRules(time: CivilTime): RecordRules {
  const previous = trackingRules(time)
  return {
    validators: { ...previous.validators, 'quick-action-preferences': (row, records) => {
      const ids = row.payload.activityIds
      if (row.id !== preferencesId || !Array.isArray(ids) || ids.some(id => !uuid(id) || !records[`activity:${id}`]) || new Set(ids).size !== ids.length)
        throw new StorageError('invalid', 'A configuração de favoritas é inválida. As cópias foram preservadas.')
    } },
    transition(before, after, records, now, local) {
      previous.transition?.(before, after, records, now, local)
      if (after.kind === 'quick-action-preferences' && (after.id !== preferencesId || after.deleted))
        throw new StorageError('invalid', 'Remova favoritas pela lista, preservando sua configuração.')
    },
  }
}

export interface QuickContext { active?: RecordVersion; current: Occurrence[]; next: Occurrence[]; tasks: Occurrence[] }
const order = (records: Readonly<Record<string, RecordVersion>>) => (a: Occurrence, b: Occurrence) =>
  (a.start ?? a.date).localeCompare(b.start ?? b.date) ||
  normalizeName(String(records[`activity:${a.activityId}`]?.payload.name)).localeCompare(normalizeName(String(records[`activity:${b.activityId}`]?.payload.name))) || a.key.localeCompare(b.key)

export function taskAttended(task: Occurrence, entries: RecordVersion[], now: string, time: CivilTime): boolean {
  const from = time.resolve(task.date, '00:00', task.zone).instant
  const until = time.resolve(time.addDays(task.date, 1), '00:00', task.zone).instant
  return entries.some(row => {
    if (row.deleted || row.payload.activityId !== task.activityId) return false
    const p = entryData(row)
    if (p.occurrenceRef && refKey(p.occurrenceRef) === task.key) return true
    return p.startedAt <= now && (p.startedAt >= from && p.startedAt < until || intersection(p.startedAt, p.endedAt ?? now, from, until) > 0)
  })
}

/** Cache belongs to one document snapshot and display zone; no writes or physical ports. */
export function quickContextSelector(records: Readonly<Record<string, RecordVersion>>, zone: string, time: CivilTime) {
  const entries = timeEntries(records)
  const executed = new Set(entries.flatMap(row => { const ref = entryData(row).occurrenceRef; return ref ? [refKey(ref)] : [] }))
  const schedules = Object.values(records).filter(row => row.kind === 'schedule' && !row.deleted && executable(records[`activity:${row.payload.activityId}`]))
  let cached: QuickContext | undefined, previousNow = '', validUntil = ''
  return (now: string): QuickContext => {
    if (cached && now >= previousNow && now < validUntil) { previousNow = now; return cached }
    const current = new Map<string, Occurrence>(), tasks = new Map<string, Occurrence>(), future = new Map<string, Occurrence>()
    const today = time.dateAt(now, zone)
    validUntil = time.resolve(time.addDays(today, 1), '00:00', zone).instant
    const boundary = (instant: string) => { if (instant > now && instant < validUntil) validUntil = instant }
    const eligible = (o: Occurrence) => !o.issue && o.status !== 'cancelled' && !executed.has(o.key)
    for (const schedule of schedules) {
      const activity = records[`activity:${schedule.payload.activityId}`]
      if (activity.payload.modality === 'Daily Task') {
        const data = latest(scheduleData(schedule))
        const zones = new Set([...data.segments.map(s => s.rule.zone), ...data.exceptions.map(e => e.zone)])
        for (const referenceZone of zones) {
          const date = time.dateAt(now, referenceZone), end = time.resolve(time.addDays(date, 1), '00:00', referenceZone).instant
          boundary(end)
          for (const o of projectSchedule(schedule, activity, time.resolve(date, '00:00', referenceZone).instant, end, time)) {
            if (o.date === time.dateAt(now, o.zone) && eligible(o) && !taskAttended(o, entries, now, time)) {
              tasks.set(o.key, o)
              if (entries.some(row => row.payload.activityId === o.activityId && row.payload.endedAt === null && String(row.payload.startedAt) < now)) boundary(new Date(Date.parse(now) + 1).toISOString())
            }
          }
        }
      } else {
        for (const o of projectSchedule(schedule, activity, now, new Date(Date.parse(now) + 1).toISOString(), time)) {
          if (eligible(o) && o.start! <= now && o.end! > now) { current.set(o.key, o); boundary(o.end!) }
        }
        for (let offset = 0; offset < 366; offset += 31) {
          const from = time.resolve(time.addDays(today, offset), '00:00', zone).instant
          const until = time.resolve(time.addDays(today, Math.min(366, offset + 31)), '00:00', zone).instant
          const rows = projectSchedule(schedule, activity, from, until, time).filter(o => eligible(o) && o.start! > now).sort(order(records))
          if (rows.length) {
            for (const o of rows.filter(o => o.start === rows[0].start)) future.set(o.key, o)
            boundary(rows[0].start!); break
          }
        }
      }
    }
    const next = [...future.values()].sort(order(records))
    cached = { active: activeEntry(records), current: [...current.values()].sort(order(records)), next: next.filter(o => o.start === next[0]?.start), tasks: [...tasks.values()].sort(order(records)) }
    previousNow = now
    return cached
  }
}

export function sameCatalog(a: { documentId: string; records: Record<string, RecordVersion> }, b: { documentId: string; records: Record<string, RecordVersion> }) {
  return a.documentId === b.documentId && equal(a.records, b.records)
}
