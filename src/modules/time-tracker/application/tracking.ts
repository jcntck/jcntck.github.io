import type { CivilTime } from '../domain/civil-time'
import { copy } from '../domain/document'
import { equal, keyOf, StorageError, type Document, type RecordVersion } from '../domain/model'
import { activeEntry, associate, associationKey, entryTransition, type Association } from '../domain/tracking'
import type { TimeTrackerController } from './controller'

export type TrackingCommand =
  | { action: 'start' | 'createClosed'; activityId: string; startedAt?: string; endedAt?: string; association?: Association; reviewedAssociation?: string | null }
  | { action: 'stop' | 'correct'; id: string; startedAt?: string; endedAt?: string }
  | { action: 'delete'; id: string; confirmed: boolean }
export class TrackingService {
  constructor(private controller: TimeTrackerController, private time: CivilTime, private id: () => string, private now: () => number) {}
  prepare(command: TrackingCommand, records: Record<string, RecordVersion>, stamp = new Date(this.now()).toISOString()): RecordVersion {
    const creating = command.action === 'start' || command.action === 'createClosed'
    const before = 'id' in command ? records[`time-entry:${command.id}`] : undefined
    if (!creating && (!before || before.deleted)) throw new StorageError('invalid', 'O apontamento não está mais disponível. Releia os dados.')
    if (command.action === 'start') {
      const opened = activeEntry(records)
      if (opened) throw new StorageError('invalid', `Finalize a atividade em andamento: ${records[`activity:${opened.payload.activityId}`]?.payload.name}. Nenhum novo apontamento foi criado.`)
    }
    let after: RecordVersion
    if (creating) {
      const c = command as Extract<TrackingCommand, { activityId: string }>
      const startedAt = c.startedAt ?? stamp
      if (c.action === 'createClosed' && !c.endedAt) throw new StorageError('invalid', 'Informe o fim do intervalo retrospectivo.')
      if (!Number.isFinite(Date.parse(startedAt))) throw new StorageError('invalid', 'Informe um início válido.')
      const ref = associate(records, c.activityId, startedAt, c.association ?? { mode: 'auto' }, this.time)
      if (c.reviewedAssociation !== undefined && c.reviewedAssociation !== associationKey(ref)) throw new StorageError('conflict', 'O horário mudou o vínculo da ocorrência. Revise antes de confirmar.')
      after = { kind: 'time-entry', id: this.id(), revision: this.id(), payloadVersion: 1, payload: { activityId: c.activityId, startedAt, endedAt: c.action === 'start' ? null : c.endedAt!, ...(ref ? { occurrenceRef: { ...ref } } : {}) } }
    } else {
      after = copy(before!); after.revision = this.id()
      if (command.action === 'delete') {
        if (!command.confirmed) throw new StorageError('invalid', 'Confirme novamente a exclusão do apontamento.')
        after.deleted = true; after.previousRevision = before!.revision
      } else if ('id' in command) {
        if (command.action === 'stop' && before!.payload.endedAt !== null) throw new StorageError('conflict', 'O apontamento já foi finalizado. Releia os dados.')
        if (command.startedAt !== undefined) after.payload.startedAt = command.startedAt
        if (command.endedAt !== undefined || command.action === 'stop') after.payload.endedAt = command.endedAt ?? stamp
      }
    }
    const candidate = { ...records, [keyOf(after)]: after }
    entryTransition(before, after, candidate, stamp)
    this.controller.validateRecords(candidate)
    return after
  }
  async execute(command: TrackingCommand, revision: number, expected?: Pick<Document, 'documentId' | 'records'>) {
    const state = await this.controller.readLocal()
    if (!state.document) throw new StorageError('local', 'Ative o armazenamento antes de apontar.')
    if (expected ? state.document.documentId !== expected.documentId || !equal(state.document.records, expected.records) : state.revision !== revision) throw new StorageError('conflict', 'Os dados mudaram. Revise o rascunho com a base atual antes de confirmar.')
    const records = state.document.records, after = this.prepare(command, records), before = records[keyOf(after)]
    if (before && equal(before.payload, after.payload) && before.deleted === after.deleted) return before
    await this.controller.commit(state.revision, [{ key: keyOf(after), before: before ?? null, after }], { documentId: state.document.documentId, records })
    return after
  }
}
