import { readingStatus, workType, type ReadingStatus, type WorkType, type Manga } from './model'

export type ReadingOrder = 'date-asc' | 'date-desc'
export const PAGE_SIZE = 12
// Keep the same column count for both the CSS grid and the page capacity.
export function readingLayout(width: number) {
  const columns = Math.min(5, Math.max(1, Math.floor(((Number.isFinite(width) ? width : 0) + 16) / 176)))
  return { columns, pageSize: Math.ceil(PAGE_SIZE / columns) * columns }
}
export function readingPage<T>(items: readonly T[], requested: number, pageSize = PAGE_SIZE) {
  const size = Number.isFinite(pageSize) ? Math.max(1, Math.trunc(pageSize)) : PAGE_SIZE
  const total = Math.max(1, Math.ceil(items.length / size))
  const current = Math.min(total, Math.max(1, Math.trunc(requested) || 1))
  const start = (current - 1) * size
  const numbers = [...new Set([1, current - 1, current, current + 1, total])].filter(value => value >= 1 && value <= total).sort((a, b) => a - b)
  const controls: (number | 'gap')[] = []
  for (const [index, number] of numbers.entries()) {
    if (index > 0 && number - numbers[index - 1] > 1) controls.push('gap')
    controls.push(number)
  }
  return { items: items.slice(start, start + size), current, total, first: items.length ? start + 1 : 0, last: Math.min(start + size, items.length), controls }
}
const collator = new Intl.Collator('pt-BR', { sensitivity: 'base', numeric: true })
const searchable = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('pt-BR')
export function visibleReadings(items: readonly Manga[], query: string, order: ReadingOrder, status?: ReadingStatus, type: WorkType | 'all' = 'all'): Manga[] {
  const term = searchable(query.trim())
  return items.filter(item => (!status || readingStatus(item) === status) && (type === 'all' || workType(item) === type)).filter(item => searchable(item.title).includes(term) || searchable(item.englishTitle ?? '').includes(term)).sort((a, b) => {
    const byTitle = collator.compare(a.title, b.title)
    const primary = a.lastReadOn.localeCompare(b.lastReadOn)
    return (order.endsWith('desc') ? -primary : primary) || byTitle || a.id.localeCompare(b.id)
  })
}
