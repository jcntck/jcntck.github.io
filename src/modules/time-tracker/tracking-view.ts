import { formatDateTime } from '../../shared/presentation/date-time'
import { entryData, entryDuration } from './domain/tracking'
import type { RecordVersion } from './domain/model'
export function formatElapsed(milliseconds: number) {
  const minutes = Math.floor(milliseconds / 60000)
  return `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2,'0')}min`
}
export function entryLabel(row: RecordVersion, zone: string, now?: string) {
  const p = entryData(row)
  return `${formatDateTime(p.startedAt,zone)} até ${p.endedAt ? formatDateTime(p.endedAt,zone) : 'Em andamento'} · ${formatElapsed(entryDuration(p,now))}${p.endedAt === null ? ' (parcial)' : ''}`
}
