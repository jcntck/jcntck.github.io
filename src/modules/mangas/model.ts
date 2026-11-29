import type { Json } from '../../shared/storage/library'
import { localDay, validDay } from './dates'

export type ReadingStatus = 'in-progress' | 'completed'
export type WorkType = 'comics' | 'novel'
export const readingStatus = (item: { readingStatus?: ReadingStatus }) => item.readingStatus ?? 'in-progress'
export const workType = (item: { workType?: WorkType }) => item.workType ?? 'comics'
export type Manga = { [key: string]: Json } & { id: string; title: string; readingStatus?: ReadingStatus; workType?: WorkType; englishTitle?: string; lastChapter: string; lastReadOn: string; updatedAt: string; scanUrl?: string; scanName?: string; coverUrl?: string }
export type DeletedManga = { [key: string]: Json } & { id: string; title: string; updatedAt: string; workType?: WorkType }
export interface MangaSection { [key: string]: Json; items: Manga[] }
export type Fields = Pick<Manga, 'title' | 'englishTitle' | 'lastChapter' | 'lastReadOn' | 'scanUrl' | 'readingStatus' | 'workType' | 'coverUrl'>
export type Errors = Partial<Record<keyof Fields, string>>
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value)
export function validScanUrl(value: string): boolean {
  try {
    const url = new URL(value)
    return ['https:', 'http:'].includes(url.protocol) && !!url.hostname && !url.username && !url.password
  } catch { return false }
}
export function validCoverUrl(value: string): boolean { return validScanUrl(value) && new URL(value).protocol === 'https:' }
export function validateFields(fields: Fields, today = localDay()): Errors {
  const errors: Errors = {}
  if (!fields.title.trim()) errors.title = 'Informe o título.'
  if (!fields.lastChapter.trim()) errors.lastChapter = 'Informe o último capítulo lido.'
  if (!validDay(fields.lastReadOn)) errors.lastReadOn = 'Informe uma data de leitura válida.'
  else if (fields.lastReadOn > today) errors.lastReadOn = 'A data de leitura não pode estar no futuro.'
  if (fields.scanUrl?.trim() && !validScanUrl(fields.scanUrl.trim())) errors.scanUrl = 'Informe um link completo http:// ou https://, sem usuário ou senha.'
  if (fields.coverUrl?.trim() && !validCoverUrl(fields.coverUrl.trim())) errors.coverUrl = 'Informe o link direto HTTPS de uma imagem, sem usuário ou senha.'
  if (fields.readingStatus !== undefined && !['in-progress', 'completed'].includes(fields.readingStatus)) errors.readingStatus = 'Progresso inválido.'
  if (fields.workType !== undefined && !['comics', 'novel'].includes(fields.workType)) errors.workType = 'Tipo inválido.'
  return errors
}
export function readSection(value: Json | undefined): MangaSection {
  if (value === undefined) return { items: [] }
  if (!object(value) || !Array.isArray(value.items)) throw new Error('A seção de mangás é incompatível. Nada foi substituído.')
  const ids = new Set<string>()
  for (const item of value.items) {
    if (!object(item) || typeof item.id !== 'string' || !uuid.test(item.id) || ids.has(item.id) || typeof item.title !== 'string' || !item.title.trim() || typeof item.lastChapter !== 'string' || !item.lastChapter.trim() || typeof item.lastReadOn !== 'string' || !validDay(item.lastReadOn) || typeof item.updatedAt !== 'string' || !/^\d{4}-\d{2}-\d{2}T/.test(item.updatedAt) || !Number.isFinite(Date.parse(item.updatedAt))) {
      throw new Error('Há um registro de mangá inválido. Nada foi substituído.')
    }
    if (item.readingStatus !== undefined && (typeof item.readingStatus !== 'string' || !['in-progress', 'completed'].includes(item.readingStatus))) throw new Error('Progresso incompatível. Nada foi substituído.')
    if (item.workType !== undefined && (typeof item.workType !== 'string' || !['comics', 'novel'].includes(item.workType))) throw new Error('Tipo incompatível. Nada foi substituído.')
    ids.add(item.id)
    if (item.englishTitle !== undefined && typeof item.englishTitle !== 'string') throw new Error('Há um nome em inglês inválido. Nada foi substituído.')
    if (item.scanUrl !== undefined && (typeof item.scanUrl !== 'string' || (item.scanUrl !== '' && !validScanUrl(item.scanUrl)))) throw new Error('Há um link de scan inválido. Nada foi substituído.')
    if (item.scanName !== undefined && typeof item.scanName !== 'string') throw new Error('Há um nome de scan inválido. Nada foi substituído.')
    if (item.coverUrl !== undefined && (typeof item.coverUrl !== 'string' || (item.coverUrl !== '' && !validCoverUrl(item.coverUrl)))) throw new Error('Há uma capa com endereço inválido. Nada foi substituído.')
  }
  if (value.deletedItems !== undefined && (!Array.isArray(value.deletedItems) || value.deletedItems.some(item => !object(item) || typeof item.id !== 'string' || !uuid.test(item.id) || typeof item.title !== 'string' || !item.title.trim() || typeof item.updatedAt !== 'string' || !/^\d{4}-\d{2}-\d{2}T/.test(item.updatedAt) || !Number.isFinite(Date.parse(item.updatedAt))))) throw new Error('Há um marcador de exclusão inválido. Nada foi substituído.')
  if (Array.isArray(value.deletedItems) && value.deletedItems.some(item => object(item) && item.workType !== undefined && (typeof item.workType !== 'string' || !['comics', 'novel'].includes(item.workType)))) throw new Error('Tipo de exclusão incompatível.')
  return structuredClone(value) as MangaSection
}
export function updateReading(section: MangaSection, record: Manga, today = localDay()): MangaSection {
  if (Object.keys(validateFields(record, today)).length) throw new Error('Confira os campos da leitura.')
  const current = section.items.find(item => item.id === record.id)
  const next: Manga = { ...current, id: record.id, title: record.title.trim(), lastChapter: record.lastChapter.trim(), lastReadOn: record.lastReadOn, updatedAt: record.updatedAt }
  if (record.readingStatus !== undefined) next.readingStatus = record.readingStatus
  if (record.workType !== undefined) next.workType = record.workType
  if (record.englishTitle?.trim()) next.englishTitle = record.englishTitle.trim()
  else delete next.englishTitle
  if (record.scanUrl?.trim()) next.scanUrl = new URL(record.scanUrl.trim()).href
  else delete next.scanUrl
  if (!next.scanUrl || next.scanUrl !== current?.scanUrl) delete next.scanName
  if (record.coverUrl?.trim()) next.coverUrl = new URL(record.coverUrl.trim()).href
  else delete next.coverUrl
  const result = { ...section, items: current ? section.items.map(item => item.id === next.id ? next : item) : [...section.items, next] }
  return readSection(result)
}

export function removeReading(section: MangaSection, id: string, now = new Date().toISOString()): MangaSection {
  const valid = readSection(section)
  const item = valid.items.find(item => item.id === id)
  if (!item) return valid
  const updatedAt = new Date(Math.max(Date.parse(now), Date.parse(item.updatedAt) + 1)).toISOString()
  return { ...valid, items: valid.items.filter(item => item.id !== id), deletedItems: [...(valid.deletedItems as DeletedManga[] | undefined ?? []), { id, title: item.title, updatedAt, workType: workType(item) }] }
}
