import { LibraryError } from '../../shared/storage/library'
import { DriveStorage, type Account } from './drive'
import type { Grant } from './identity'
import type { AccountStorage } from './session'
/** One volatile grant, independent of either document and its reconciliation policy. */
export class DriveAuthorization {
  private token = ''
  private expires = 0
  private owner?: string
  private generation = 0
  private timer?: ReturnType<typeof setTimeout>
  private listeners = new Set<() => void>()
  private abort = new AbortController()
  phase: 'disconnected' | 'authorizing' | 'ready' | 'expired' = 'disconnected'
  constructor(private identity?: () => string | undefined) {}
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener) } }
  private emit() { this.listeners.forEach(listener => listener()) }
  available = (owner?: string) => this.phase === 'ready' && !!this.token && Date.now() < this.expires && (!owner || this.owner === owner) && (!this.identity || this.identity() === this.owner)
  access() {
    if (!this.token || Date.now() >= this.expires) throw new LibraryError('expired', 'Autorização Drive expirada. Reconecte para sincronizar.')
    if (this.identity && this.identity() !== this.owner) throw new LibraryError('disconnected', 'Sessão encerrada ou conta alterada.')
    return this.token
  }
  disconnect() {
    this.generation++; clearTimeout(this.timer); this.abort.abort(); this.abort = new AbortController()
    this.token = ''; this.owner = undefined; this.expires = 0; this.phase = 'disconnected'; this.emit()
  }
  async connect(authorize: () => Promise<Grant>, factory: (token: () => string) => AccountStorage = token => new DriveStorage(token)): Promise<{ storage: AccountStorage; account: Account } | undefined> {
    this.disconnect()
    const generation = this.generation, expected = this.identity?.()
    this.phase = 'authorizing'; this.emit()
    try {
      const grant = await authorize()
      if (generation !== this.generation) return
      this.owner = expected; this.token = grant.access_token; this.expires = Date.now() + Number(grant.expires_in) * 1000
      const storage = factory(() => {
        if (generation !== this.generation) throw new LibraryError('disconnected', 'A autorização anterior foi encerrada.')
        return this.access()
      })
      if (expected && (!storage.subject || await storage.subject() !== expected)) throw new LibraryError('invalid', 'A conta do Drive é diferente do login. Conecte a mesma conta ou troque o login.')
      if (generation !== this.generation) return
      const account = await storage.account()
      if (generation !== this.generation) return
      this.owner = expected ?? account.id
      this.phase = 'ready'
      this.timer = setTimeout(() => { this.token = ''; this.phase = 'expired'; this.abort.abort(); this.emit() }, Math.max(0, this.expires - Date.now()))
      this.emit()
      return { storage, account }
    } catch (error) { if (generation === this.generation) this.disconnect(); throw error }
  }
  request(owner: string, fetcher: typeof fetch = fetch) {
    if (!this.available(owner)) throw new LibraryError('expired', 'Reconecte o Drive da mesma conta para sincronizar.')
    const generation = this.generation, token = this.access(), signal = this.abort.signal
    return async (url: string, init: RequestInit = {}) => {
      if (generation !== this.generation || !this.available(owner)) throw new LibraryError('disconnected', 'A conta ou autorização foi alterada.')
      const response = await fetcher(url, { ...init, headers: { ...init.headers, Authorization: `Bearer ${token}` }, cache: 'no-store', signal })
      if (generation !== this.generation || !this.available(owner)) throw new LibraryError('disconnected', 'A conta ou autorização foi alterada.')
      if(response.status===401) {this.token='';this.phase='expired';clearTimeout(this.timer);this.emit()}
      return response
    }
  }
}
