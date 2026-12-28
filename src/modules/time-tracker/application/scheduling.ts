import type { CivilTime } from '../domain/civil-time'
import { copy } from '../domain/document'
import { equal, StorageError, type Document, type RecordVersion, type Value } from '../domain/model'
import { requireActive } from '../domain/activities'
import { latest, refKey, resolveOccurrence, scheduleData, schedulingFail, slot, validateRule, type Exception, type Occurrence, type OccurrenceRef, type Rule, type Schedule, type ScheduleSnapshot, type Segment } from '../domain/scheduling'
import type { TimeTrackerController } from './controller'

export type Scope = 'single' | 'future' | 'all'
export type ScheduleCommand = { action: 'create'; activityId: string; rule: Rule } | { action: 'edit' | 'cancel'; scheduleId: string; scope: Scope; ref?: OccurrenceRef; rule?: Rule }
export function exceptionOf(o: Occurrence, status: Exception['status']): Exception {
  return { ref: copy(o.ref), date: o.date, zone: o.zone, status, ...(o.startTime ? { startTime: o.startTime, endTime: o.endTime! } : {}), ...(o.start && o.end ? { start: o.start, end: o.end } : {}) }
}
export class SchedulingService {
  constructor(private controller: TimeTrackerController, private time: CivilTime, private id: () => string, private now: () => number) {}
  async execute(command: ScheduleCommand, revision: number, expected?: Pick<Document, 'documentId' | 'records'>) {
    const state = await this.controller.readLocal()
    if (!state.document) throw new StorageError('local', 'Ative o armazenamento antes de salvar.')
    if (expected ? state.document.documentId !== expected.documentId || !equal(state.document.records, expected.records) : state.revision !== revision) throw new StorageError('conflict', 'Os dados mudaram. Revise o formulário antes de confirmar.')
    const records = state.document.records
    const after = this.prepare(command, records)
    if (!after) return
    const before = records[`schedule:${after.id}`]
    await this.controller.commit(state.revision, [{ key: `schedule:${after.id}`, before: before ?? null, after }], { documentId: state.document.documentId, records })
  }
  /** Computes a review candidate without changing repository, outbox or remote state. */
  prepare(command: ScheduleCommand, records: Record<string, RecordVersion>, stamp = new Date(this.now()).toISOString()): RecordVersion | undefined {
    const before = command.action === 'create' ? undefined : records[`schedule:${command.scheduleId}`]
    if (command.action !== 'create' && (!before || before.deleted)) return schedulingFail('Planejamento indisponível.')
    const activityId = command.action === 'create' ? command.activityId : scheduleData(before!).activityId
    const activity = records[`activity:${activityId}`]
    if (!activity || activity.deleted) return schedulingFail('Selecione uma atividade existente.')
    const rule = command.action === 'create' || command.action === 'edit' ? copy(command.rule) : undefined
    if (command.action === 'create' || command.action === 'edit') {
      if (!rule) return schedulingFail('Informe a configuração.')
      validateRule(rule, activity.payload.modality === 'Time Block', this.time)
    }
    const data: Schedule = before ? copy(scheduleData(before)) : { activityId, createdAt: stamp, snapshots: [] }
    const previous = before ? latest(data) : undefined
    const snapshot: ScheduleSnapshot = previous ? copy(previous) : { id: this.id(), recordedAt: stamp, segments: [], exceptions: [], reservedDates: [] }
    const scheduleId = before?.id ?? this.id()
    const newSegment = (configuration: Rule, from?: string): Segment => {
      const segment: Segment = { id: this.id(), rule: configuration, from: from ?? this.time.resolve(configuration.startDate, configuration.startTime ?? '00:00', configuration.zone).instant }
      if (configuration.pattern === 'once' && configuration.startTime) {
        const o = slot(scheduleId, activityId, segment, configuration.startDate, snapshot.id, this.time)
        if (o.issue) return schedulingFail(o.issue)
        Object.assign(segment, { start: o.start!, end: o.end!, adjusted: o.adjusted })
      }
      return segment
    }
    if (command.action === 'create') {
      requireActive(activity)
      const segment = newSegment(rule!)
      const first = slot(scheduleId, activityId, segment, rule!.startDate, snapshot.id, this.time)
      if (first.issue) return schedulingFail(first.issue)
      snapshot.segments = [segment]
    } else if (command.scope === 'single') {
      if (!command.ref) return schedulingFail('Selecione uma ocorrência.')
      const original = resolveOccurrence(before!, command.ref, this.time)
      let exception: Exception
      if (command.action === 'cancel') exception = exceptionOf(original, 'cancelled')
      else {
        const segment = newSegment({ ...rule!, pattern: 'once', endDate: undefined, weekdays: undefined, monthDay: undefined })
        // Keep absent fields absent in durable documents.
        for (const key of ['endDate', 'weekdays', 'monthDay'] as const) delete segment.rule[key]
        const moved = slot(scheduleId, activityId, segment, rule!.startDate, snapshot.id, this.time)
        if (moved.issue) return schedulingFail(moved.issue)
        exception = { ...exceptionOf(moved, 'rescheduled'), ref: copy(original.ref) }
      }
      const index = snapshot.exceptions.findIndex(e => refKey(e.ref) === original.key)
      if (index >= 0) snapshot.exceptions[index] = exception; else snapshot.exceptions.push(exception)
    } else {
      if (command.action === 'edit') requireActive(activity)
      if (command.scope === 'future' && !command.ref) return schedulingFail('Selecione o início do escopo.')
      const selected = command.ref ? resolveOccurrence(before!, command.ref, this.time) : undefined
      const cutoff = selected && selected.originalStart > stamp ? selected.originalStart : stamp
      if (command.action === 'edit' && snapshot.segments.length === 1 && equal(snapshot.segments[0].rule, rule)) return
      for (const entry of Object.values(records).filter(r => r.kind === 'time-entry' && !r.deleted && r.payload.occurrenceRef)) {
        const ref = entry.payload.occurrenceRef as unknown as OccurrenceRef
        if (ref.scheduleId !== scheduleId || snapshot.exceptions.some(e => refKey(e.ref) === refKey(ref))) continue
        const o = resolveOccurrence(before!, ref, this.time)
        if (o.originalStart >= cutoff) snapshot.exceptions.push(exceptionOf(o, 'preserved'))
      }
      snapshot.segments = snapshot.segments.filter(s => s.from < cutoff).map(s => ({ ...s, until: s.until && s.until < cutoff ? s.until : cutoff }))
      snapshot.reservedDates = [...new Set([...snapshot.reservedDates, ...snapshot.exceptions.filter(e => resolveOccurrence(before!, e.ref, this.time).originalStart >= cutoff).map(e => e.ref.nominalDate)])]
      if (command.action === 'edit') snapshot.segments.push(newSegment(rule!, cutoff))
    }
    if (previous && equal({ ...snapshot, id: previous.id, recordedAt: previous.recordedAt }, previous)) return
    snapshot.id = this.id(); snapshot.recordedAt = stamp
    if (previous) snapshot.previousId = previous.id
    data.snapshots.push(snapshot)
    const after: RecordVersion = { ...(before ?? { kind: 'schedule', id: scheduleId, payloadVersion: 1 }), revision: this.id(), payload: data as unknown as Record<string, Value> }
    this.controller.validateRecords({ ...records, [`schedule:${after.id}`]: after })
    return after
  }
}
