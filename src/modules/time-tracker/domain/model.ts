import { validatePeriods } from './activities'
export type Value = null | boolean | number | string | Value[] | { [key: string]: Value }
export interface RecordVersion {
  kind: string
  id: string
  revision: string
  payloadVersion: number
  payload: { [key: string]: Value }
  deleted?: boolean
  previousRevision?: string
  [key: string]: Value | undefined
}
export interface Transition { key: string; before: string | null; after: string; deleted: boolean }
export interface Receipt { batchId: string; transitions: Transition[] }
export interface Document {
  schemaVersion: 1
  documentType: 'my-hub-time-tracker'
  documentId: string
  revision: string
  records: { [key: string]: RecordVersion }
  receipts: { [operationId: string]: Receipt }
  [key: string]: unknown
}
export class StorageError extends Error {
  constructor(readonly code: 'invalid' | 'conflict' | 'local' | 'expired' | 'network' | 'quota' | 'remote' | 'ambiguous' | 'unsupported', message: string, readonly retryAfter?: number, readonly recovery?: unknown) { super(message) }
}
export const keyOf = (record: Pick<RecordVersion, 'kind' | 'id'>) => `${record.kind}:${record.id}`
export const uuid = (value: unknown): value is string => typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)
export function equal(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false
  const x = a as { [key: string]: unknown }, y = b as { [key: string]: unknown }
  const keys = Object.keys(x)
  return keys.length === Object.keys(y).length && keys.every(key => Object.hasOwn(y, key) && equal(x[key], y[key]))
}
export type PayloadValidator = (record: RecordVersion, records: Readonly<Record<string, RecordVersion>>) => void
export interface RecordRules {
  validators: Readonly<Record<string, PayloadValidator>>
  transition?(before: RecordVersion | undefined, after: RecordVersion, records: Readonly<Record<string, RecordVersion>>, now: string, local: boolean): void
}
const invalid = (message: string): never => { throw new StorageError('invalid', message) }
const text = (value: Value | undefined) => typeof value === 'string' && !!value.trim()
const instant = (value: Value | undefined) => typeof value === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?Z$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0,19) === value.slice(0,19)
export const normalizeName = (value: string) => value.trim().replace(/\s+/g, ' ').toLocaleLowerCase('pt-BR')
export const coreValidators: Readonly<Record<string, PayloadValidator>> = {
  category: ({ payload: p }) => { if (!text(p.name)) invalid('Categoria sem nome válido.') },
  activity: ({ payload: p }) => {
    if (!text(p.name) || !uuid(p.categoryId) || !['Duration', 'Frequency'].includes(String(p.criterion)) || !['Time Block', 'Daily Task'].includes(String(p.modality)) || !['Active', 'Completed'].includes(String(p.status))) invalid('Atividade inválida.')
    if (p.modality === 'Time Block' && !['Fixed', 'Flexible'].includes(String(p.flexibility))) invalid('Flexibilidade inválida.')
    if (p.modality === 'Daily Task' && p.flexibility !== undefined) invalid('Tarefa diária não possui flexibilidade de bloco.')
    if (p.status === 'Completed' && !instant(p.completedAt)) invalid('Conclusão sem instante válido.')
    validatePeriods(p)
    if (p.originActivityId !== undefined && !uuid(p.originActivityId)) invalid('Origem inválida.')
  },
  'time-entry': ({ payload: p }) => {
    if (!uuid(p.activityId) || !instant(p.startedAt) || !(p.endedAt === null || instant(p.endedAt))) invalid('Apontamento inválido.')
    if (p.endedAt !== null && Date.parse(String(p.endedAt)) <= Date.parse(String(p.startedAt))) invalid('O fim deve ser posterior ao início.')
    if (p.occurrenceRef !== undefined) throw new StorageError('unsupported', 'O formato de planejamento vinculado ainda não é suportado.')
  },
}
export function validateRecords(records: Readonly<Record<string, RecordVersion>>, validators = coreValidators) {
  const names = new Set<string>()
  const entries: RecordVersion[] = []
  const exists = (kind: string, id: Value | undefined) => typeof id === 'string' && Object.hasOwn(records, `${kind}:${id}`) && records[`${kind}:${id}`] && !records[`${kind}:${id}`].deleted
  for (const [key, record] of Object.entries(records)) {
    if (key !== keyOf(record) || !uuid(record.id) || !uuid(record.revision) || record.payloadVersion !== 1) invalid('Identidade ou versão de registro inválida.')
    if (!Object.hasOwn(validators, record.kind)) throw new StorageError('unsupported', 'Tipo de registro não suportado; gravação bloqueada.')
    if (record.deleted) { if (!uuid(record.previousRevision)) invalid('Exclusão sem revisão anterior.'); continue }
    validators[record.kind](record, records)
    const p = record.payload
    if (record.kind === 'category' || (record.kind === 'activity' && p.status === 'Active')) {
      const name = `${record.kind}:${record.kind === 'activity' ? p.categoryId : ''}:${normalizeName(String(p.name))}`
      if (names.has(name)) invalid('Nomes equivalentes não são permitidos neste grupo.')
      names.add(name)
    }
    if (record.kind === 'activity') {
      if (!exists('category', p.categoryId)) invalid('A categoria referenciada não está disponível.')
      validatePeriods(p)
    if (p.originActivityId !== undefined && (!exists('activity', p.originActivityId) || p.originActivityId === record.id)) invalid('A atividade de origem não está disponível.')
    }
    if (record.kind === 'time-entry') { if (!exists('activity', p.activityId)) invalid('A atividade do apontamento não está disponível.'); entries.push(record) }
  }
  for(const record of Object.values(records).filter(row => row.kind === 'activity' && !row.deleted)) {
    const seen=new Set<string>([record.id])
    let origin=record.payload.originActivityId
    while(typeof origin === 'string') {
      if(seen.has(origin)) invalid('As referências de origem formam um ciclo.')
      seen.add(origin);origin=records[`activity:${origin}`]?.payload.originActivityId
    }
  }
  for (const entry of entries) if(entry.payload.endedAt === null && records[`activity:${entry.payload.activityId}`]?.payload.status === 'Completed') invalid('Atividade concluída possui execução aberta.')
  entries.sort((a,b) => Date.parse(String(a.payload.startedAt)) - Date.parse(String(b.payload.startedAt)))
  for (let i = 1; i < entries.length; i++) {
    const previous = entries[i-1].payload
    if ((previous.endedAt === null ? Infinity : Date.parse(String(previous.endedAt))) > Date.parse(String(entries[i].payload.startedAt))) {
      const name = (entry: RecordVersion) => String(records[`activity:${entry.payload.activityId}`]?.payload.name ?? entry.payload.activityId)
      invalid(`Existem execuções simultâneas ou intervalos reais sobrepostos: ${name(entries[i-1])} (${previous.startedAt} até ${previous.endedAt ?? 'em andamento'}) e ${name(entries[i])} (${entries[i].payload.startedAt} até ${entries[i].payload.endedAt ?? 'em andamento'}). Corrija os apontamentos manualmente.`)
    }
  }
}
export function mergeRecords(base: Readonly<Record<string, RecordVersion>>, local: Readonly<Record<string, RecordVersion>>, remote: Readonly<Record<string, RecordVersion>>) {
  const records: Record<string, RecordVersion> = {}, conflicts: string[] = []
  for (const key of new Set([...Object.keys(base), ...Object.keys(local), ...Object.keys(remote)])) {
    const b = base[key], l = local[key], r = remote[key]
    if (b && (!l || !r)) { conflicts.push(key); continue }
    if (l && r && l.revision === r.revision && !equal(l,r)) { conflicts.push(key); continue }
    const chosen = equal(l,r) ? l : equal(l,b) ? r : equal(r,b) ? l : undefined
    if (chosen) records[key] = chosen
    else if (l || r) conflicts.push(key)
  }
  return { records, conflicts }
}
