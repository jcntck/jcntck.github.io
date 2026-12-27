import { coreValidators, keyOf, StorageError, uuid, validateRecords, type Document, type PayloadValidator, type RecordVersion } from './model'
export function copy<T>(value: T): T {
  if (Array.isArray(value)) return value.map(item => copy(item)) as T
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key,item]) => [key,copy(item)])) as T
  return value
}
export const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value)
function json(value: unknown, depth = 0): boolean {
  if (depth > 100) return false
  if (value === null || typeof value === 'boolean' || typeof value === 'string') return true
  if (typeof value === 'number') return Number.isFinite(value)
  if (Array.isArray(value)) return value.every(v => json(v, depth+1))
  return object(value) && Object.entries(value).every(([k,v]) => !['__proto__','prototype','constructor'].includes(k) && json(v, depth+1))
}
export function validateDocument(value: unknown, validators: Readonly<Record<string, PayloadValidator>> = coreValidators, checkReceipts = true): Document {
  const fail = (): never => { throw new StorageError('invalid','O documento Time Tracker é inválido. Os dados não foram substituídos.') }
  if (!object(value) || !json(value) || value.documentType !== 'my-hub-time-tracker') return fail()
  if (value.schemaVersion !== 1) throw new StorageError('unsupported','Versão de armazenamento não suportada. Atualize a aplicação antes de gravar.')
  if (!uuid(value.documentId) || !uuid(value.revision) || !object(value.records) || !object(value.receipts)) return fail()
  for (const [key,row] of Object.entries(value.records)) {
    if (!object(row) || !object(row.payload) || typeof row.kind !== 'string' || !uuid(row.id) || !uuid(row.revision) || key !== keyOf(row as unknown as RecordVersion) || (row.deleted !== undefined && typeof row.deleted !== 'boolean')) return fail()
  }
  for (const [id,receipt] of Object.entries(value.receipts)) {
    if (!uuid(id) || !object(receipt) || !uuid(receipt.batchId) || !Array.isArray(receipt.transitions)) return fail()
    for (const t of receipt.transitions) if (!object(t) || typeof t.key !== 'string' || !(t.before === null || uuid(t.before)) || !uuid(t.after) || typeof t.deleted !== 'boolean' || t.before === t.after) return fail()
  }
  const document = value as unknown as Document
  validateRecords(document.records,validators)
  const all = Object.values(document.receipts).flatMap(receipt => receipt.transitions)
  for(const transition of checkReceipts ? all : []) {
    let head = transition.after
    const seen = new Set<string>()
    while(head !== document.records[transition.key]?.revision) {
      if(seen.has(head)) return fail()
      seen.add(head)
      const next = all.filter(t => t.key === transition.key && t.before === head)
      if(new Set(next.map(t => t.after)).size !== 1) return fail()
      head = next[0].after
    }
  }
  return document
}
export function emptyDocument(documentId: string, revision: string): Document {
  return { schemaVersion:1,documentType:'my-hub-time-tracker',documentId,revision,records:{},receipts:{} }
}
