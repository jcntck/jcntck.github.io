import type { Document, RecordVersion } from '../domain/model'

export interface Mutation { key: string; before: RecordVersion | null; after: RecordVersion }
export interface Operation { id: string; mutations: Mutation[] }
export interface RemoteSnapshot { fileId: string; webViewLink?: string; document: Document }
export interface Attempt { id: string; operationIds: string[]; candidate: Document; base: RemoteSnapshot | null; sent: boolean }
export interface Conflict { keys: string[]; message: string; base: RemoteSnapshot | null; local: Document; remote: RemoteSnapshot }
export interface LocalState {
  revision: number
  document: Document | null
  base: RemoteSnapshot | null
  outbox: Operation[]
  attempt?: Attempt
  conflict?: Conflict
  reservedFileId?: string
  lastRemoteReadAt?: string
  lastConfirmedAt?: string
  retries: number
  nextAttemptAt?: number
  recovery: unknown[]
}
export const emptyLocal = (): LocalState => ({ revision: 0, document: null, base: null, outbox: [], retries: 0, recovery: [] })
export interface TimeTrackerRepository {
  subscribe?(listener: () => void): () => void
  read(owner: string): Promise<LocalState>
  /** Atomically replaces state only if the durable local revision still matches. */
  replace(owner: string, expectedRevision: number, next: LocalState): Promise<LocalState>
}
export interface TimeTrackerRemoteStore {
  load(known?: RemoteSnapshot | null): Promise<RemoteSnapshot | null>
  reserveId(): Promise<string>
  save(candidate: Document, fileId: string, creating: boolean): Promise<void>
}
export interface DriveAccessPort {
  available(owner: string): boolean
  subscribe(listener: () => void): () => void
}
export interface SyncRuntime {
  id(): string
  now(): number
  active(): boolean
  online(): boolean
  schedule(callback: () => void, delay: number): () => void
  exclusive<T>(owner: string, action: () => Promise<T>): Promise<T>
}
