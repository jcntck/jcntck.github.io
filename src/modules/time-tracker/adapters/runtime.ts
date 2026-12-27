import type { SyncRuntime } from '../application/ports'
import { StorageError } from '../domain/model'
export const browserRuntime:SyncRuntime={
  id:()=>crypto.randomUUID(),now:()=>Date.now(),active:()=>document.visibilityState!=='hidden',online:()=>navigator.onLine,
  schedule(callback,delay){const timer=setTimeout(callback,delay);return()=>clearTimeout(timer)},
  async exclusive(owner,action){if(!navigator.locks) throw new StorageError('unsupported','Este navegador não permite coordenar a sincronização entre abas. Use um navegador com suporte a Web Locks.');return navigator.locks.request(`my-hub-time-tracker:${owner}`,action)},
}
