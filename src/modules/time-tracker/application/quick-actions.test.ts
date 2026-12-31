import { IDBFactory, IDBObjectStore } from 'fake-indexeddb'
import { expect, it, vi } from 'vitest'
import { IndexedDbRepository } from '../adapters/indexeddb'
import { DocumentCodec } from '../adapters/codec'
import { civilTime as time } from '../adapters/civil-time'
import { copy, emptyDocument } from '../domain/document'
import { keyOf, type RecordVersion, type Value } from '../domain/model'
import { favoriteIds, preferencesKey, quickActionRules } from '../domain/quick-actions'
import { activeEntry, associate, associationKey, timeEntries, trackingRules } from '../domain/tracking'
import { ActivityService } from './activities'
import { acknowledged, TimeTrackerController } from './controller'
import { emptyLocal, type RemoteSnapshot } from './ports'
import { QuickActionsService, type QuickCommand } from './quick-actions'
import { TrackingService } from './tracking'

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
let serial = 1000
async function fixture(shared = { snapshot: null as RemoteSnapshot | null }, empty = false) {
  const rules = quickActionRules(time), factory = new IDBFactory(), repository = new IndexedDbRepository(factory, undefined, rules.validators)
  const category: RecordVersion = { kind: 'category', id: id(1), revision: id(101), payloadVersion: 1, payload: { name: 'Pessoal' } }
  const activities = Array.from({ length: 25 }, (_, n): RecordVersion => ({ kind: 'activity', id: id(n + 2), revision: id(n + 102), payloadVersion: 1, payload: { name: `Atividade ${n}`, categoryId: category.id, criterion: 'Duration', modality: 'Daily Task', status: 'Active' } }))
  const document = emptyDocument(id(500), id(501)); document.records = Object.fromEntries([category, ...activities].map(row => [keyOf(row), row]))
  if (!empty) await repository.replace('A', 0, { ...emptyLocal(), document })
  let owner = 'A', now = Date.parse('2027-01-02T12:00:00.123Z'), connected = false, lost = false
  const runtime = { id: () => id(serial++), now: () => now, active: () => true, online: () => true, schedule: () => () => {}, exclusive: async <T,>(_owner: string, action: () => Promise<T>) => action() }
  const writes = vi.fn(async (doc: typeof document) => { shared.snapshot = { fileId: 'file', document: copy(doc) }; if (lost) { lost = false; throw Error('resposta perdida') } })
  const controller = new TimeTrackerController(repository, { available: () => connected, subscribe: () => () => {} }, () => ({ load: async () => copy(shared.snapshot), reserveId: async () => 'file', save: writes }), runtime, () => owner, rules)
  await controller.activate()
  const tracking = new TrackingService(controller, time, runtime.id, runtime.now), catalog = new ActivityService(controller, runtime.id, runtime.now)
  const quick = new QuickActionsService(controller, tracking, catalog, runtime.id, runtime.now)
  const base = () => controller.getCatalog()!
  const select = (activityId: string, switchConfirmed = false): QuickCommand => ({ action: 'select', activityId, association: { mode: 'auto' }, reviewedAssociation: associationKey(associate(base().records, activityId, new Date(now).toISOString(), { mode: 'auto' }, time)), switchConfirmed })
  return { controller, repository, factory, rules, quick, tracking, catalog, base, select, state: () => controller.readLocal(), now: (stamp: string) => { now = Date.parse(stamp) }, logout: () => { owner = ''; controller.clear() }, sync: async (lose = false) => { connected = true; lost = lose; await controller.sync() }, writes, shared }
}
it('inicia/finaliza diretamente e seleciona a própria ativa sem escrita, preservando o fluxo padrão', async () => {
  const f = await fixture(); await f.quick.execute(f.select(id(2)), f.base())
  const before = await f.state(); await f.quick.execute(f.select(id(2)), f.base()); expect(await f.state()).toEqual(before)
  await expect(f.tracking.execute({ action: 'start', activityId: id(3) }, before.revision)).rejects.toThrow(/Finalize/)
  await expect(f.quick.execute(f.select(id(3)), f.base())).rejects.toThrow(/duas etapas/)
  f.now('2027-01-02T12:01:00.456Z'); await f.quick.execute({ action: 'stop', entryId: activeEntry(f.base().records)!.id }, f.base())
  expect(timeEntries(f.base().records)[0].payload.endedAt).toBe('2027-01-02T12:01:00.456Z'); await f.repository.close()
})
it('troca em uma operação integral com timestamp final comum e identidade/vínculo da origem preservados', async () => {
  const f = await fixture(); await f.quick.execute(f.select(id(2)), f.base()); const before = await f.state(), old = activeEntry(f.base().records)!
  f.now('2027-01-02T12:02:03.456Z'); await f.quick.execute(f.select(id(3), true), f.base())
  const state = await f.state(), entries = timeEntries(f.base().records), next = activeEntry(f.base().records)!
  expect(entries).toHaveLength(2); expect(f.base().records[keyOf(old)]).toMatchObject({ id: old.id, payload: { ...old.payload, endedAt: next.payload.startedAt } })
  expect(next.payload.startedAt).toBe('2027-01-02T12:02:03.456Z'); expect(state.outbox).toHaveLength(before.outbox.length + 1); expect(state.outbox.at(-1)!.mutations).toHaveLength(2)
  const reopened = new IndexedDbRepository(f.factory, undefined, f.rules.validators); expect(await reopened.read('A')).toEqual(state); expect((await reopened.read('B')).document).toBeNull(); await reopened.close(); await f.repository.close()
})
it.each(['records', 'outbox'])('abort ao gravar %s reverte todos os stores e mantém origem ativa', async store => {
  const f = await fixture(); await f.quick.execute(f.select(id(2)), f.base()); const before = await f.state(); f.now('2027-01-02T12:01:00.000Z')
  const original = IDBObjectStore.prototype.put, spy = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (this: IDBObjectStore, ...args: Parameters<typeof original>) { if (this.name === store) throw Error('quota'); return original.apply(this, args) })
  await expect(f.quick.execute(f.select(id(3), true), f.base())).rejects.toThrow(/transação/); spy.mockRestore()
  const reopened = new IndexedDbRepository(f.factory, undefined, f.rules.validators); expect(await reopened.read('A')).toEqual(before); expect(activeEntry((await reopened.read('A')).document!.records)?.payload.activityId).toBe(id(2)); await reopened.close(); await f.repository.close()
})
it('rejeita intervalo não positivo, destino concluído e base obsoleta sem alteração parcial', async () => {
  const f = await fixture(); await f.quick.execute(f.select(id(2)), f.base()); let before = await f.state()
  await expect(f.quick.execute(f.select(id(3), true), f.base())).rejects.toThrow(/posterior/); expect(await f.state()).toEqual(before)
  const stale = f.base(); await f.catalog.execute({ action: 'complete', kind: 'activity', id: id(3) }, (await f.state()).revision)
  f.now('2027-01-02T13:00:00.000Z'); before = await f.state()
  await expect(f.quick.execute(f.select(id(3), true), f.base())).rejects.toThrow(/Reative/)
  await expect(f.quick.execute(f.select(id(4), true), stale)).rejects.toThrow(/mudaram/); expect(await f.state()).toEqual(before); await f.repository.close()
})
it('cria atividade e início/troca juntos, preservando modalidade e rejeitando unicidade/categoria', async () => {
  const f = await fixture(), fields = { name: 'Nova', categoryId: id(1), criterion: 'Frequency' as const, modality: 'Time Block' as const, flexibility: 'Fixed' as const }
  await f.quick.execute({ action: 'create', fields }, f.base())
  let state = await f.state(); expect(state.outbox.at(-1)!.mutations).toHaveLength(2)
  const started = activeEntry(f.base().records)!, activity = f.base().records[`activity:${started.payload.activityId}`]; expect(activity.payload).toMatchObject({ ...fields, status: 'Active' })
  f.now('2027-01-02T13:00:00.000Z')
  await expect(f.quick.execute({ action: 'create', fields, switchConfirmed: true }, f.base())).rejects.toThrow(/Nomes/)
  expect(await f.state()).toEqual(state)
  await expect(f.quick.execute({ action: 'create', fields: { ...fields, categoryId: id(999) }, switchConfirmed: true }, f.base())).rejects.toThrow(/categoria/)
  await f.quick.execute({ action: 'create', fields: { name: 'Outra', categoryId: id(1), criterion: 'Duration', modality: 'Daily Task' }, switchConfirmed: true }, f.base())
  state = await f.state(); expect(state.outbox.at(-1)!.mutations).toHaveLength(3)
  const changed: RecordVersion = { ...activity, revision: id(9999), payload: { ...activity.payload, modality: 'Daily Task' } }; delete changed.payload.flexibility
  await expect(f.controller.commit(state.revision, [{ key: keyOf(changed), before: activity, after: changed }])).rejects.toThrow(/imutável/)
  await f.repository.close()
})
it('favoritas sem limite fixo, no-op e ciclo de vida não alteram fatos', async () => {
  const f = await fixture(), ids = Array.from({ length: 25 }, (_, n) => id(n + 2))
  await f.quick.favorites(ids, f.base()); const before = await f.state(); await f.quick.favorites(ids, f.base()); expect(await f.state()).toEqual(before)
  await f.quick.favorites([ids[24], ...ids.slice(0, 24)], f.base()); expect(favoriteIds(f.base().records)[0]).toBe(ids[24])
  await f.catalog.execute({ action: 'save', kind: 'activity', id: id(2), fields: { name: 'Renomeada', categoryId: id(1), criterion: 'Frequency', modality: 'Daily Task' } }, (await f.state()).revision)
  await f.catalog.execute({ action: 'complete', kind: 'activity', id: id(2) }, (await f.state()).revision)
  await f.catalog.execute({ action: 'reactivate', kind: 'activity', id: id(2) }, (await f.state()).revision)
  await f.catalog.execute({ action: 'delete', kind: 'activity', id: id(2) }, (await f.state()).revision)
  expect(favoriteIds(f.base().records)).toContain(id(2)); expect(timeEntries(f.base().records)).toEqual([])
  const codec = new DocumentCodec(f.rules.validators), document = (await f.state()).document!
  expect(codec.parse(codec.encode(document))).toEqual(document)
  expect(() => new DocumentCodec(trackingRules(time).validators).parse(codec.encode(document))).toThrow(/suportado/)
  await f.quick.favorites([], f.base()); expect(f.base().records[preferencesKey].payload.activityIds).toEqual([]); await f.repository.close()
})
it('sincroniza integralmente, reconhece resposta perdida e recupera execução no outro dispositivo', async () => {
  const a = await fixture(); await a.quick.execute(a.select(id(2)), a.base()); await a.sync()
  a.now('2027-01-02T13:00:00.123Z'); await a.quick.execute(a.select(id(3), true), a.base()); const pending = (await a.state()).outbox.at(-1)!
  await a.sync(true); expect((await a.state()).outbox).toHaveLength(1); const remote = a.shared.snapshot!.document
  expect(acknowledged(pending, remote)).toBe(true)
  const incomplete = copy(remote); incomplete.receipts[pending.id].transitions.pop(); expect(acknowledged(pending, incomplete)).toBe(false)
  await a.sync(); expect((await a.state()).outbox).toHaveLength(0); expect(timeEntries(a.base().records)).toHaveLength(2)
  const b = await fixture(a.shared, true); await b.sync(); expect(b.base().records).toEqual(a.base().records)
  await a.repository.close(); await b.repository.close()
})
it('duas instâncias com a mesma base não confirmam trocas concorrentes', async () => {
  const f = await fixture(); await f.quick.execute(f.select(id(2)), f.base()); const base = f.base(); f.now('2027-01-02T13:00:00.000Z')
  const second = new QuickActionsService(f.controller, f.tracking, f.catalog, () => id(serial++), () => Date.parse('2027-01-02T13:00:00.000Z'))
  const results = await Promise.allSettled([f.quick.execute(f.select(id(3), true), base), second.execute(f.select(id(4), true), base)])
  expect(results.filter(r => r.status === 'fulfilled')).toHaveLength(1); expect(timeEntries(f.base().records)).toHaveLength(2); await f.repository.close()
})
it('aceita metadados sem mudança factual e rejeita logout durante leitura', async () => {
  const f = await fixture(), baseline = f.base(), state = await f.state()
  await f.repository.replace('A', state.revision, { ...state, retries: 2 }); await f.quick.execute(f.select(id(2)), baseline)
  const original = f.repository.read.bind(f.repository)
  vi.spyOn(f.repository, 'read').mockImplementation(async owner => { const result = await original(owner); f.logout(); return result })
  await expect(f.quick.execute(f.select(id(3), true), f.base())).rejects.toThrow(/sessão/)
  expect(f.controller.getCatalog()).toBeUndefined(); await f.repository.close()
})
it('mudança de candidata no instante final exige nova revisão', async () => {
  const f = await fixture(), s: RecordVersion = { kind: 'schedule', id: id(700), revision: id(701), payloadVersion: 1, payload: { activityId: id(3), createdAt: '2026-12-01T00:00:00.000Z', snapshots: [{ id: id(702), recordedAt: '2026-12-01T00:00:00.000Z', segments: [{ id: id(703), from: '0001-01-01T00:00:00.000Z', rule: { pattern: 'daily', startDate: '2027-01-01', zone: 'UTC' } }], exceptions: [], reservedDates: [] }] } as unknown as Record<string, Value> }
  await f.controller.commit((await f.state()).revision, [{ key: keyOf(s), before: null, after: s }]); const command = f.select(id(3)), before = await f.state()
  f.now('2027-01-03T00:00:00.000Z'); await expect(f.quick.execute(command, f.base())).rejects.toThrow(/vínculo/); expect(await f.state()).toEqual(before); await f.repository.close()
})

it('mescla favoritas e fatos independentes, preserva divergência da ordem e resolve lista integral', async () => {
  const a = await fixture(); await a.quick.favorites([id(2), id(3)], a.base()); await a.sync()
  const b = await fixture(a.shared, true); await b.sync()
  await a.quick.favorites([id(3), id(2)], a.base())
  await b.quick.execute(b.select(id(4)), b.base()); await b.sync(); await a.sync()
  expect(favoriteIds(a.base().records)).toEqual([id(3), id(2)]); expect(activeEntry(a.base().records)?.payload.activityId).toBe(id(4))
  await b.sync()
  await a.quick.favorites([id(2), id(3)], a.base()); await b.quick.favorites([id(3), id(2), id(5)], b.base()); await b.sync(); await a.sync()
  const conflict = (await a.state()).conflict; expect(conflict?.keys).toContain(preferencesKey)
  const reopened = new IndexedDbRepository(a.factory, undefined, a.rules.validators); expect((await reopened.read('A')).conflict).toEqual(conflict); await reopened.close()
  await a.controller.resolve({ [preferencesKey]: 'local' }); expect(favoriteIds(a.base().records)).toEqual([id(2), id(3)]); await a.sync(); await b.sync()
  expect(favoriteIds(b.base().records)).toEqual([id(2), id(3)]); expect(activeEntry(b.base().records)?.payload.activityId).toBe(id(4))
  await a.repository.close(); await b.repository.close()
})

it('trocas desconectadas conflitantes não publicam união inválida', async () => {
  const a = await fixture(); await a.quick.execute(a.select(id(2)), a.base()); await a.sync()
  const b = await fixture(a.shared, true); await b.sync()
  a.now('2027-01-02T13:00:00.000Z'); b.now('2027-01-02T13:30:00.000Z')
  await a.quick.execute(a.select(id(3), true), a.base()); await b.quick.execute(b.select(id(4), true), b.base()); await a.sync(); const published = copy(a.shared.snapshot)
  await b.sync(); expect((await b.state()).conflict).toBeDefined(); expect(a.shared.snapshot).toEqual(published); expect(activeEntry(b.base().records)?.payload.activityId).toBe(id(4)); expect((await b.state()).outbox).toHaveLength(1)
  await a.repository.close(); await b.repository.close()
})

it('captura o instante final antes de leitura assíncrona e preserva favoritas em abort local', async () => {
  const f = await fixture(); await f.quick.execute(f.select(id(2)), f.base()); f.now('2027-01-02T13:00:00.321Z')
  const read = f.controller.readLocal.bind(f.controller)
  const delayed = vi.spyOn(f.controller, 'readLocal').mockImplementationOnce(async () => { const state = await read(); f.now('2027-01-02T13:05:00.000Z'); return state })
  await f.quick.execute(f.select(id(3), true), f.base()); delayed.mockRestore()
  expect(activeEntry(f.base().records)!.payload.startedAt).toBe('2027-01-02T13:00:00.321Z')
  await f.quick.favorites([id(2)], f.base()); const before = await f.state(), original = IDBObjectStore.prototype.put
  const fail = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (this: IDBObjectStore, ...args: Parameters<typeof original>) { if (this.name === 'outbox') throw Error('quota'); return original.apply(this, args) })
  await expect(f.quick.favorites([id(3), id(2)], f.base())).rejects.toThrow(/transação/); fail.mockRestore()
  const reopened = new IndexedDbRepository(f.factory, undefined, f.rules.validators); expect(await reopened.read('A')).toEqual(before); await reopened.close(); await f.repository.close()
})
