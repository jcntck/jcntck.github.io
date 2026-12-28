import { IDBFactory, IDBObjectStore } from 'fake-indexeddb'
import { expect, it, vi } from 'vitest'
import { IndexedDbRepository } from '../adapters/indexeddb'
import { DocumentCodec } from '../adapters/codec'
import { TimeTrackerDriveStore } from '../adapters/drive'
import { civilTime as time } from '../adapters/civil-time'
import { copy, emptyDocument } from '../domain/document'
import { keyOf, validateRecords, type RecordVersion } from '../domain/model'
import { latest, projectSchedule, resolveOccurrence, scheduleData, type OccurrenceRef, type Rule } from '../domain/scheduling'
import { schedulingRules } from '../domain/scheduling-validation'
import { ActivityService } from './activities'
import { SchedulingService, type ScheduleCommand } from './scheduling'
import { TimeTrackerController } from './controller'
import { emptyLocal, type RemoteSnapshot } from './ports'

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const rule: Rule = { pattern: 'daily', startDate: '2027-01-01', zone: 'UTC', startTime: '09:00', endTime: '10:00' }
async function fixture(block = true) {
  const factory = new IDBFactory(), rules = schedulingRules(time), repository = new IndexedDbRepository(factory, undefined, rules.validators)
  const category: RecordVersion = { kind: 'category', id: id(1), revision: id(2), payloadVersion: 1, payload: { name: 'Pessoal' } }
  const activity: RecordVersion = { kind: 'activity', id: id(3), revision: id(4), payloadVersion: 1, payload: { name: 'Estudar', categoryId: id(1), criterion: 'Duration', modality: block ? 'Time Block' : 'Daily Task', ...(block ? { flexibility: 'Flexible' } : {}), status: 'Active' } }
  const document = emptyDocument(id(5), id(6)); document.records = { [keyOf(category)]: category, [keyOf(activity)]: activity }
  await repository.replace('A', 0, { ...emptyLocal(), document })
  let serial = 100, now = Date.parse('2026-12-28T12:00:00.000Z'), owner = 'A', connected = false, active = false
  let remote: RemoteSnapshot | null = null, failResponse = false
  const runtime = { id: () => id(serial++), now: () => now, active: () => active, online: () => true, schedule: () => () => {}, exclusive: async <T,>(_o: string, action: () => Promise<T>) => action() }
  const controller = new TimeTrackerController(repository, { available: () => connected, subscribe: () => () => {} }, () => ({
    load: async () => copy(remote), reserveId: async () => 'file', save: async candidate => { remote = { fileId: 'file', document: copy(candidate) }; if (failResponse) { failResponse = false; throw Error('response lost') } },
  }), runtime, () => owner, rules)
  await controller.activate()
  const service = new SchedulingService(controller, time, runtime.id, runtime.now), activities = new ActivityService(controller, runtime.id, runtime.now)
  const execute = async (command: ScheduleCommand) => { const state = await controller.readLocal(); return service.execute(command, state.revision) }
  const get = async () => (await controller.readLocal()).document!
  const rows = async () => Object.values((await get()).records).filter(r => r.kind === 'schedule' && !r.deleted)
  const project = async (row?: RecordVersion, history = false) => projectSchedule(row ?? (await rows())[0], (await get()).records[keyOf(activity)], '2027-01-01T00:00:00.000Z', '2027-02-01T00:00:00.000Z', time, history)
  return { factory, repository, rules, controller, activities, service, execute, activity, get, rows, project, now: (value: string) => { now = Date.parse(value) }, sync: async (lost = false) => { connected = active = true; failResponse = lost; await controller.sync() }, remote: () => remote, logout: () => { owner = ''; controller.clear() } }
}
it('cria eventuais UTC e séries independentes, recuperando por IndexedDB e codec', async () => {
  const f = await fixture()
  await f.execute({ action: 'create', activityId: f.activity.id, rule: { ...rule, pattern: 'once' } })
  await f.execute({ action: 'create', activityId: f.activity.id, rule })
  expect(await f.rows()).toHaveLength(2)
  const first = (await f.rows())[0], segment = latest(scheduleData(first)).segments[0]
  expect(segment.start).toBe('2027-01-01T09:00:00.000Z')
  const codec = new DocumentCodec(f.rules.validators), document = await f.get()
  expect(codec.parse(codec.encode(document))).toEqual(document)
  expect(() => new DocumentCodec().parse(codec.encode(document))).toThrow(/suportado/)
  const reopened = new IndexedDbRepository(f.factory, undefined, f.rules.validators)
  expect((await reopened.read('A')).document).toEqual(document)
  expect((await reopened.read('B')).document).toBeNull()
  await reopened.close(); await f.repository.close()
})
it('edita em três escopos preservando passado, exceções e referências reais', async () => {
  const f = await fixture()
  await f.execute({ action: 'create', activityId: f.activity.id, rule })
  const row = (await f.rows())[0], original = copy(scheduleData(row)), occurrence = (await f.project())[2]
  await f.execute({ action: 'edit', scheduleId: row.id, scope: 'single', ref: occurrence.ref, rule: { ...rule, startDate: '2027-01-04', startTime: '11:00', endTime: '12:00' } })
  const state = await f.controller.readLocal(), entry: RecordVersion = { kind: 'time-entry', id: id(800), revision: id(801), payloadVersion: 1, payload: { activityId: f.activity.id, startedAt: '2026-12-27T09:00:00.000Z', endedAt: '2026-12-27T10:00:00.000Z', occurrenceRef: { ...occurrence.ref } } }
  await f.controller.commit(state.revision, [{ key: keyOf(entry), before: null, after: entry }])
  const ref = (await f.project()).find(o => o.date === '2027-01-10')!.ref
  await f.execute({ action: 'edit', scheduleId: row.id, scope: 'future', ref, rule: { ...rule, startTime: '13:00', endTime: '14:00' } })
  let current = (await f.rows())[0]
  expect(scheduleData(current).snapshots[0]).toEqual(original.snapshots[0])
  expect((await f.project()).find(o => o.date === '2027-01-09')!.startTime).toBe('09:00')
  expect((await f.project()).find(o => o.date === '2027-01-10')!.startTime).toBe('13:00')
  f.now('2027-01-05T12:00:00.000Z')
  await f.execute({ action: 'edit', scheduleId: row.id, scope: 'all', rule: { ...rule, startTime: '15:00', endTime: '16:00' } })
  current = (await f.rows())[0]
  expect((await f.project()).find(o => o.date === '2027-01-02')!.startTime).toBe('09:00')
  expect((await f.project()).find(o => o.date === '2027-01-10')!.startTime).toBe('15:00')
  expect(resolveOccurrence(current, occurrence.ref, time).date).toBe('2027-01-04')
  expect((await f.get()).records[keyOf(entry)]).toEqual(entry)
  expect((await f.project()).filter(o => o.ref.nominalDate === '2027-01-03')).toHaveLength(1)
  await f.repository.close()
})
it('cancela e encerra sem ressuscitar histórico, com no-op e baseline de metadados', async () => {
  const f = await fixture()
  await f.execute({ action: 'create', activityId: f.activity.id, rule })
  const row = (await f.rows())[0], ref = (await f.project())[0].ref
  const initial = await f.controller.readLocal()
  await f.execute({ action: 'edit', scheduleId: row.id, scope: 'all', rule })
  expect((await f.controller.readLocal()).revision).toBe(initial.revision)
  const baseline = f.controller.getCatalog()!
  await f.repository.replace('A', initial.revision, { ...initial, retries: 1 })
  await f.service.execute({ action: 'cancel', scheduleId: row.id, scope: 'single', ref }, baseline.revision, baseline)
  expect((await f.project()).some(o => o.key === `${ref.scheduleId}/${ref.ruleId}/${ref.nominalDate}`)).toBe(false)
  expect((await f.project(undefined, true)).some(o => o.status === 'cancelled')).toBe(true)
  await expect(f.service.execute({ action: 'cancel', scheduleId: row.id, scope: 'all' }, baseline.revision, baseline)).rejects.toThrow(/mudaram/)
  await f.execute({ action: 'cancel', scheduleId: row.id, scope: 'all' })
  expect(await f.project()).toHaveLength(0)
  await f.repository.close()
})
it('rejeita histórico adulterado e comanda dependências cadastrais reais', async () => {
  const f = await fixture()
  await f.execute({ action: 'create', activityId: f.activity.id, rule: { ...rule, pattern: 'once', startDate: '2030-01-01' } })
  let state = await f.controller.readLocal()
  await expect(f.activities.execute({ action: 'complete', kind: 'activity', id: f.activity.id }, state.revision)).rejects.toThrow(/compromisso/)
  await expect(f.activities.execute({ action: 'save', kind: 'activity', id: f.activity.id, fields: { name: 'Estudar', categoryId: id(1), criterion: 'Duration', modality: 'Time Block', flexibility: 'Fixed' } }, state.revision)).rejects.toThrow(/planejamentos/)
  const row = (await f.rows())[0], ref = { scheduleId: row.id, ruleId: latest(scheduleData(row)).segments[0].id, nominalDate: '2030-01-01' }
  await f.execute({ action: 'cancel', scheduleId: row.id, scope: 'single', ref })
  state = await f.controller.readLocal()
  await f.activities.execute({ action: 'complete', kind: 'activity', id: f.activity.id }, state.revision)
  await expect(f.execute({ action: 'create', activityId: f.activity.id, rule })).rejects.toThrow(/Reative/)
  state = await f.controller.readLocal()
  const after = copy(state.document!.records[keyOf(row)]); scheduleData(after).snapshots[0].segments[0].rule.startTime = '08:00'; after.revision = id(900)
  await expect(f.controller.commit(state.revision, [{ key: keyOf(row), before: state.document!.records[keyOf(row)], after }])).rejects.toThrow(/histórico/)
  await expect(f.activities.execute({ action: 'delete', kind: 'activity', id: f.activity.id }, state.revision)).rejects.toThrow(/vínculos/)
  await f.repository.close()
})
it('bloqueia Daily Task individual até o fim do dia e permite concluir só recorrência virtual', async () => {
  const f = await fixture(false)
  const daily: Rule = { pattern: 'daily', startDate: '2026-12-28', zone: 'UTC' }
  await f.execute({ action: 'create', activityId: f.activity.id, rule: daily })
  let state = await f.controller.readLocal()
  await f.activities.execute({ action: 'complete', kind: 'activity', id: f.activity.id }, state.revision)
  state = await f.controller.readLocal(); await f.activities.execute({ action: 'reactivate', kind: 'activity', id: f.activity.id }, state.revision)
  await f.execute({ action: 'create', activityId: f.activity.id, rule: { ...daily, pattern: 'once' } })
  state = await f.controller.readLocal()
  await expect(f.activities.execute({ action: 'complete', kind: 'activity', id: f.activity.id }, state.revision)).rejects.toThrow(/compromisso/)
  f.now('2026-12-29T00:00:00.000Z')
  await f.activities.execute({ action: 'complete', kind: 'activity', id: f.activity.id }, state.revision)
  await f.repository.close()
})
it('não grava snapshot ou fila parcial se IndexedDB aborta', async () => {
  const f = await fixture(), before = await f.controller.readLocal(), original = IDBObjectStore.prototype.put
  const spy = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (this: IDBObjectStore, ...args: Parameters<typeof original>) {
    if (this.name === 'outbox') throw Error('quota')
    return original.apply(this, args)
  })
  await expect(f.execute({ action: 'create', activityId: f.activity.id, rule })).rejects.toThrow(/transação/)
  spy.mockRestore(); expect(await f.controller.readLocal()).toEqual(before)
  await f.repository.close()
})
it('sincroniza preservando identidade, reconhece resposta perdida e não duplica', async () => {
  const f = await fixture()
  await f.execute({ action: 'create', activityId: f.activity.id, rule })
  await f.sync(true); expect((await f.controller.readLocal()).outbox).toHaveLength(1)
  await f.sync(); expect((await f.controller.readLocal()).outbox).toHaveLength(0)
  expect(Object.values(f.remote()!.document.records).filter(r => r.kind === 'schedule')).toHaveLength(1)
  expect(f.remote()!.document.records).toEqual((await f.get()).records)
  await f.repository.close()
})
it('verifica referência, rejeita união inválida e remove acesso após logout', async () => {
  const f = await fixture()
  await f.execute({ action: 'create', activityId: f.activity.id, rule: { ...rule, pattern: 'once' } })
  const document = await f.get(), bad = copy(document.records)
  bad[keyOf(f.activity)].payload.status = 'Completed'; bad[keyOf(f.activity)].payload.completedAt = '2026-12-28T12:00:00.000Z'
  expect(() => validateRecords(bad, f.rules.validators)).toThrow(/compromisso/)
  const row = (await f.rows())[0], ref: OccurrenceRef = { scheduleId: row.id, ruleId: latest(scheduleData(row)).segments[0].id, nominalDate: '2028-01-01' }
  expect(() => resolveOccurrence(row, ref, time)).toThrow(/não existe/)
  f.logout(); await expect(f.controller.readLocal()).rejects.toThrow(/Entre/)
  expect(f.controller.getCatalog()).toBeUndefined(); await f.repository.close()
})

it('reativa em dois ciclos sem backfill e conserva cancelamento', async () => {
  const f = await fixture()
  await f.execute({ action: 'create', activityId: f.activity.id, rule })
  const row = (await f.rows())[0], ref = (await f.project())[6].ref
  await f.execute({ action: 'cancel', scheduleId: row.id, scope: 'single', ref })
  for (const [completed, reactivated] of [['2027-01-02T12:00:00.000Z', '2027-01-04T12:00:00.000Z'], ['2027-01-09T12:00:00.000Z', '2027-01-11T12:00:00.000Z']]) {
    f.now(completed); let state = await f.controller.readLocal()
    await f.activities.execute({ action: 'complete', kind: 'activity', id: f.activity.id }, state.revision)
    f.now(reactivated); state = await f.controller.readLocal()
    await f.activities.execute({ action: 'reactivate', kind: 'activity', id: f.activity.id }, state.revision)
  }
  const dates = (await f.project()).map(o => o.date)
  expect(dates).not.toContain('2027-01-03'); expect(dates).not.toContain('2027-01-10'); expect(dates).not.toContain('2027-01-07')
  expect(dates).toContain('2027-01-02'); expect(dates).toContain('2027-01-12')
  await f.repository.close()
})

it('mede crescimento por edição e preserva o limite de upload sem alterar a fila', async () => {
  const f = await fixture(), codec = new DocumentCodec(f.rules.validators)
  await f.execute({ action: 'create', activityId: f.activity.id, rule })
  const row = (await f.rows())[0], initialBytes = new TextEncoder().encode(codec.encode(await f.get())).length
  await f.execute({ action: 'cancel', scheduleId: row.id, scope: 'single', ref: (await f.project())[0].ref })
  const document = await f.get(), bytes = new TextEncoder().encode(codec.encode(document)).length
  expect(bytes - initialBytes).toBeGreaterThan(0); expect(bytes - initialBytes).toBeLessThan(4096)
  const local = await f.controller.readLocal(), request = vi.fn()
  document.limitFixture = 'x'.repeat(4 * 1024 * 1024)
  await expect(new TimeTrackerDriveStore(request, codec).save(document, 'file', false)).rejects.toThrow(/tamanho suportado/)
  expect(request).not.toHaveBeenCalled(); expect(await f.controller.readLocal()).toEqual(local)
  await f.repository.close()
})

it('preserva conflito na mesma série e exige resolução válida, sem restaurar cancelamento', async () => {
  const f = await fixture()
  await f.execute({ action: 'create', activityId: f.activity.id, rule }); await f.sync()
  const row = (await f.rows())[0], [first, second] = await f.project()
  await f.execute({ action: 'cancel', scheduleId: row.id, scope: 'single', ref: first.ref })
  const remote = f.remote()!, remoteRow = remote.document.records[keyOf(row)], beforeRevision = remoteRow.revision
  const data = scheduleData(remoteRow), snapshot = copy(latest(data))
  snapshot.previousId = snapshot.id; snapshot.id = id(950); snapshot.recordedAt = '2026-12-28T12:01:00.000Z'
  snapshot.exceptions.push({ ref: second.ref, status: 'cancelled', date: second.date, zone: second.zone, startTime: second.startTime!, endTime: second.endTime!, start: second.start!, end: second.end! })
  data.snapshots.push(snapshot); remoteRow.revision = id(951)
  remote.document.receipts[id(952)] = { batchId: id(953), transitions: [{ key: keyOf(row), before: beforeRevision, after: remoteRow.revision, deleted: false }] }
  remote.document.revision = id(953)
  await f.sync()
  expect(f.controller.getSnapshot().phase).toBe('conflict')
  const state = await f.controller.readLocal(); expect(state.conflict?.local.records[keyOf(row)]).toBeDefined(); expect(state.conflict?.remote.document.records[keyOf(row)]).toBeDefined()
  expect(state.recovery.length).toBeGreaterThan(0)
  await f.controller.resolve({ [keyOf(row)]: 'local' }); await f.sync()
  expect((await f.project(undefined, true)).find(o => o.key === first.key)?.status).toBe('cancelled')
  expect(f.controller.getSnapshot().phase).toBe('synced')
  await f.repository.close()
})

it('mescla séries independentes e bloqueia conclusão concorrente com compromisso novo', async () => {
  const f = await fixture()
  await f.execute({ action: 'create', activityId: f.activity.id, rule }); await f.sync()
  const remote = f.remote()!, original = (await f.rows())[0], remoteSeries = copy(remote.document.records[keyOf(original)])
  remoteSeries.id = id(970); remoteSeries.revision = id(971)
  remote.document.records[keyOf(remoteSeries)] = remoteSeries
  await f.execute({ action: 'create', activityId: f.activity.id, rule: { ...rule, startTime: '11:00', endTime: '12:00' } })
  await f.sync(); expect(await f.rows()).toHaveLength(3); expect(f.controller.getSnapshot().phase).toBe('synced')
  await f.execute({ action: 'create', activityId: f.activity.id, rule: { ...rule, pattern: 'once' } })
  const currentRemote = f.remote()!, activity = currentRemote.document.records[keyOf(f.activity)], beforeRevision = activity.revision
  activity.payload.status = 'Completed'; activity.payload.completedAt = '2026-12-28T12:00:00.000Z'; activity.revision = id(975)
  currentRemote.document.receipts[id(976)] = { batchId: id(977), transitions: [{ key: keyOf(activity), before: beforeRevision, after: activity.revision, deleted: false }] }
  await f.sync()
  expect(f.controller.getSnapshot().phase).toBe('conflict'); expect((await f.controller.readLocal()).conflict).toBeDefined()
  await f.repository.close()
})

it('rejeita exclusão concorrente com planejamento e mudança de flexibilidade após primeira regra', async () => {
  const f = await fixture()
  await f.execute({ action: 'create', activityId: f.activity.id, rule })
  const document = await f.get(), records = copy(document.records)
  const activity = records[keyOf(f.activity)], before = copy(activity)
  activity.payload.flexibility = 'Fixed'
  expect(() => f.rules.transition!(before, activity, records, '2026-12-28T12:00:00.000Z', false)).toThrow(/planejamentos/)
  records[keyOf(f.activity)] = { ...before, deleted: true, previousRevision: before.revision, revision: id(990) }
  expect(() => validateRecords(records, f.rules.validators)).toThrow(/atividade inválida/)
  await f.repository.close()
})
