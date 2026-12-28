import type { CivilTime } from './civil-time'
import { coreValidators, equal, uuid, type RecordRules, type RecordVersion } from './model'
import { guardAction } from './activities'
import { individualCommitments, latest, resolveOccurrence, scheduleData, schedulingDependencies, schedulingFail, validateSchedule, type OccurrenceRef } from './scheduling'

export function schedulingRules(time: CivilTime): RecordRules {
  return {
    validators: {
      ...coreValidators,
      schedule: (row, records) => {
        validateSchedule(row, records, time)
        const activity = records[`activity:${row.payload.activityId}`]
        if (activity.payload.status === 'Completed' && individualCommitments(row, String(activity.payload.completedAt), time).length) schedulingFail('Resolva o compromisso individual futuro antes da conclusão.')
      },
      'time-entry': (row, records) => {
        const { occurrenceRef, ...payload } = row.payload
        coreValidators['time-entry']({ ...row, payload }, records)
        if (occurrenceRef === undefined) return
        if (!occurrenceRef || typeof occurrenceRef !== 'object' || Array.isArray(occurrenceRef)) return schedulingFail('Referência de ocorrência inválida.')
        const ref = occurrenceRef as unknown as OccurrenceRef
        if (!uuid(ref.scheduleId) || !uuid(ref.ruleId) || typeof ref.nominalDate !== 'string') schedulingFail('Referência de ocorrência inválida.')
        const schedule = records[`schedule:${ref.scheduleId}`]
        if (!schedule || schedule.payload.activityId !== row.payload.activityId) schedulingFail('A ocorrência pertence a outra atividade ou está indisponível.')
        resolveOccurrence(schedule, ref, time)
      },
    },
    transition(before, after, records, now, local) {
      if (after.kind === 'schedule') {
        if (after.deleted) return schedulingFail('Planejamentos preservam histórico; use cancelamento ou encerramento.')
        const data = scheduleData(after), old = before && scheduleData(before)
        if (old) {
          const explicitResolution = !local && Array.isArray(after.resolvedRevisions) && after.resolvedRevisions.includes(before!.revision)
          if (old.activityId !== data.activityId || old.createdAt !== data.createdAt || !explicitResolution && !equal(data.snapshots.slice(0, old.snapshots.length), old.snapshots)) schedulingFail('O histórico de planejamento não pode ser reescrito.')
          if (local && !equal(before!.resolvedRevisions, after.resolvedRevisions)) schedulingFail('Uma edição não pode simular resolução de conflito.')
        }
        const activity = records[`activity:${data.activityId}`]
        const newRules = !old || latest(data).segments.some(s => !old.snapshots.some(x => x.segments.some(previous => previous.id === s.id)))
        if (local && newRules && activity?.payload.status !== 'Active') schedulingFail('Reative a atividade antes de criar uma configuração.')
      }
      if (after.kind === 'activity') {
        const deps = schedulingDependencies(records, after.id, now, time)
        if (after.deleted) guardAction('delete', before ?? after, records, deps)
        if (before && before.payload.flexibility !== after.payload.flexibility) guardAction('flexibility', before, records, deps)
        if (local && before?.payload.status === 'Active' && after.payload.status === 'Completed') guardAction('complete', before, records, deps)
      }
    },
  }
}
export const scheduleRows = (records: Readonly<Record<string, RecordVersion>>) => Object.values(records).filter(r => r.kind === 'schedule' && !r.deleted)
