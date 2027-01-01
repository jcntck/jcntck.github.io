import type { ActivityFields } from '../domain/activities'
import { equal, keyOf, StorageError, type Document, type RecordVersion } from '../domain/model'
import { executable, favoriteIds, preferencesId, preferencesKey, sameCatalog } from '../domain/quick-actions'
import { activeEntry, type Association } from '../domain/tracking'
import type { ActivityService } from './activities'
import type { TimeTrackerController } from './controller'
import type { Mutation } from './ports'
import type { TrackingService } from './tracking'

export type QuickBase = Pick<Document, 'documentId' | 'records'>
export type QuickCommand =
  | { action: 'stop'; entryId: string }
  | { action: 'select'; activityId: string; association: Association; reviewedAssociation: string | null; switchConfirmed?: boolean }
  | { action: 'create'; fields: ActivityFields; switchConfirmed?: boolean }

export class QuickActionsService {
  private busy = false
  constructor(private controller: TimeTrackerController, private tracking: TrackingService, private activities: ActivityService, private id: () => string, private now: () => number) {}

  async favorites(ids: string[], expected: QuickBase) {
    const state = await this.controller.readLocal()
    if (!state.document || !sameCatalog(state.document, expected)) throw new StorageError('conflict', 'Os dados mudaram. Revise as favoritas antes de salvar.')
    const records = state.document.records, previousIds = favoriteIds(records)
    if (equal(ids, previousIds)) return
    if (ids.some(id => !previousIds.includes(id) && !executable(records[`activity:${id}`]))) throw new StorageError('invalid', 'Adicione somente atividades ativas disponíveis.')
    const before = records[preferencesKey]
    const after: RecordVersion = { ...(before ?? { kind: 'quick-action-preferences', id: preferencesId, payloadVersion: 1 }), revision: this.id(), payload: { ...before?.payload, activityIds: [...ids] } }
    this.controller.validateRecords({ ...records, [preferencesKey]: after })
    await this.controller.commit(state.revision, [{ key: preferencesKey, before: before ?? null, after }], expected)
  }

  async execute(command: QuickCommand, expected: QuickBase) {
    if (this.busy) return
    this.busy = true
    const stamp = new Date(this.now()).toISOString()
    try {
      const state = await this.controller.readLocal()
      if (!state.document) throw new StorageError('local', 'Ative o armazenamento antes de registrar execução.')
      if (!sameCatalog(state.document, expected)) throw new StorageError('conflict', 'Os dados mudaram. Revise novamente a ação antes de confirmar.')
      let records = { ...state.document.records }
      const active = activeEntry(records)
      if (command.action === 'select' && active?.payload.activityId === command.activityId) return
      if (command.action !== 'stop' && active && !command.switchConfirmed) throw new StorageError('invalid', 'Confirme a troca nas duas etapas antes de salvar.')
      const mutations: Mutation[] = []
      const add = (after: RecordVersion) => {
        mutations.push({ key: keyOf(after), before: records[keyOf(after)] ?? null, after })
        records = { ...records, [keyOf(after)]: after }
      }
      if (command.action === 'stop') {
        if (!active || active.id !== command.entryId) throw new StorageError('conflict', 'A execução mudou. Releia antes de finalizar.')
        add(this.tracking.prepare({ action: 'stop', id: active.id, endedAt: stamp }, records, stamp))
      } else {
        if (active) add(this.tracking.prepare({ action: 'stop', id: active.id, endedAt: stamp }, records, stamp))
        let activityId: string
        if (command.action === 'create') {
          const activity = this.activities.prepare({ action: 'save', kind: 'activity', fields: command.fields }, records)
          add(activity); activityId = activity.id
        } else activityId = command.activityId
        add(this.tracking.prepare({ action: 'start', activityId, startedAt: stamp, association: command.action === 'create' ? { mode: 'spontaneous' } : command.association, reviewedAssociation: command.action === 'create' ? null : command.reviewedAssociation }, records, stamp))
      }
      this.controller.validateRecords(records)
      await this.controller.commit(state.revision, mutations, expected)
    } finally { this.busy = false }
  }
}
