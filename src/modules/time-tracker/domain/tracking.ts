import type { CivilTime } from './civil-time'
import { requireActive } from './activities'
import { equal, StorageError, type RecordRules, type RecordVersion } from './model'
import { projectSchedule, refKey, resolveOccurrence, type Occurrence, type OccurrenceRef } from './scheduling'
import { schedulingRules } from './scheduling-validation'

export interface TimeEntry { activityId: string; startedAt: string; endedAt: string | null; occurrenceRef?: OccurrenceRef }
export type Association = { mode: 'auto' | 'spontaneous' } | { mode: 'explicit'; ref: OccurrenceRef }
export const entryData = (row: RecordVersion) => row.payload as unknown as TimeEntry
export const timeEntries = (records: Readonly<Record<string, RecordVersion>>) => Object.values(records).filter(row => row.kind === 'time-entry' && !row.deleted)
export const activeEntry = (records: Readonly<Record<string, RecordVersion>>) => timeEntries(records).find(row => row.payload.endedAt === null)
export function entryTransition(before: RecordVersion | undefined, after: RecordVersion, records: Readonly<Record<string, RecordVersion>>, now: string) {
  if (after.kind !== 'time-entry') return
  if (after.deleted) {
    if (!before || after.previousRevision !== before.revision) throw new StorageError('invalid', 'Revise o apontamento antes de excluir.')
    return
  }
  const p = entryData(after)
  if (!before) {
    const activity = records[`activity:${p.activityId}`]
    if (!activity) throw new StorageError('invalid', 'Selecione uma atividade existente.')
    requireActive(activity)
  } else {
    if (before.payload.activityId !== p.activityId || !equal(before.payload.occurrenceRef, after.payload.occurrenceRef)) throw new StorageError('invalid', 'A correção preserva atividade e vínculo original.')
    if (before.payload.endedAt !== null && p.endedAt === null) throw new StorageError('invalid', 'Apontamento finalizado não pode ser reaberto. Use Retomar.')
  }
  if (Date.parse(p.startedAt) > Date.parse(now) || p.endedAt !== null && Date.parse(p.endedAt) > Date.parse(now)) throw new StorageError('invalid', 'Início e fim reais não podem estar no futuro. Confira os horários e o relógio do dispositivo.')
}
export function trackingRules(time: CivilTime): RecordRules {
  const previous = schedulingRules(time)
  return { validators: previous.validators, transition(before, after, records, now, local) {
    previous.transition?.(before, after, records, now, local)
    if (local) entryTransition(before, after, records, now)
  } }
}
export function occurrenceCandidates(records: Readonly<Record<string, RecordVersion>>, activityId: string, start: string, time: CivilTime): Occurrence[] {
  const activity = records[`activity:${activityId}`]
  if (!activity) return []
  const end = new Date(Date.parse(start) + 1).toISOString(), found = new Map<string, Occurrence>()
  for (const schedule of Object.values(records).filter(row => row.kind === 'schedule' && !row.deleted && row.payload.activityId === activityId)) {
    for (const o of projectSchedule(schedule, activity, start, end, time)) {
      if (!o.issue && o.status !== 'cancelled' && (o.start ? Date.parse(o.start) <= Date.parse(start) && Date.parse(o.end!) > Date.parse(start) : o.date === time.dateAt(start, o.zone))) found.set(o.key, o)
    }
  }
  return [...found.values()].sort((a,b) => a.key.localeCompare(b.key))
}
export class AssociationRequired extends StorageError {
  constructor(readonly candidates: Occurrence[]) { super('invalid', 'Há várias ocorrências candidatas. Escolha uma ou registre como espontâneo.') }
}
export function associate(records: Readonly<Record<string, RecordVersion>>, activityId: string, start: string, association: Association, time: CivilTime): OccurrenceRef | undefined {
  if (association.mode === 'spontaneous') return
  if (association.mode === 'explicit') {
    const schedule = records[`schedule:${association.ref.scheduleId}`]
    if (!schedule || schedule.payload.activityId !== activityId) throw new StorageError('invalid', 'A ocorrência pertence a outra atividade ou não está disponível.')
    const o = resolveOccurrence(schedule, association.ref, time)
    if (o.issue || o.status === 'cancelled') throw new StorageError('invalid', 'A ocorrência está cancelada ou inválida. Escolha outra ou registre espontaneamente.')
    return o.ref
  }
  const candidates = occurrenceCandidates(records, activityId, start, time)
  if (candidates.length > 1) throw new AssociationRequired(candidates)
  return candidates[0]?.ref
}
export const associationKey = (ref?: OccurrenceRef) => ref ? refKey(ref) : null
export function intersection(start: string, end: string, from: string, until: string) { return Math.max(0, Math.min(Date.parse(end), Date.parse(until)) - Math.max(Date.parse(start), Date.parse(from))) }
export function entryDuration(entry: TimeEntry, now?: string) { return entry.endedAt || now ? Math.max(0, Date.parse(entry.endedAt ?? now!) - Date.parse(entry.startedAt)) : 0 }
export function closedPeriodFacts(entries: TimeEntry[], from: string, until: string, zone: string, time: CivilTime) {
  const days = new Set<string>()
  let duration = 0, count = 0
  for (const entry of entries) {
    if (entry.endedAt === null) continue
    if (Date.parse(entry.startedAt) >= Date.parse(from) && Date.parse(entry.startedAt) < Date.parse(until)) count++
    const amount = intersection(entry.startedAt, entry.endedAt, from, until)
    duration += amount
    if (!amount) continue
    let day = time.dateAt(new Date(Math.max(Date.parse(entry.startedAt), Date.parse(from))).toISOString(), zone)
    const end = Math.min(Date.parse(entry.endedAt), Date.parse(until))
    while (Date.parse(time.resolve(day, '00:00', zone).instant) < end) {
      const next = time.addDays(day, 1)
      if (intersection(entry.startedAt, entry.endedAt, time.resolve(day, '00:00', zone).instant, time.resolve(next, '00:00', zone).instant) > 0) days.add(day)
      day = next
    }
  }
  return { duration, count, days: [...days].sort() }
}
