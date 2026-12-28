import { Temporal } from '@js-temporal/polyfill'
import type { CivilTime } from '../domain/civil-time'
import { StorageError } from '../domain/model'

const fail = (): never => { throw new StorageError('invalid', 'Data, horário ou fuso inválido.') }
function date(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value < '0001-01-01' || value > '9999-12-31') return fail()
  const result = Temporal.PlainDate.from(value, { overflow: 'reject' })
  if (result.toString() !== value) return fail()
  return result
}
function checked<T>(action: () => T): T { try { return action() } catch { return fail() } }
export const civilTime: CivilTime = {
  date: value => checked(() => date(value).toString()),
  zone: value => checked(() => {
    if (!value || /^[+-]/.test(value)) fail()
    Temporal.ZonedDateTime.from({ year: 2026, month: 1, day: 1, timeZone: value })
  }),
  addDays: (value, days) => checked(() => date(date(value).add({ days }).toString()).toString()),
  addMonths: (value, months, day) => checked(() => {
    const month = date(value).with({ day: 1 }).add({ months })
    return date(month.with({ day: Math.min(day, month.daysInMonth) }).toString()).toString()
  }),
  weekday: value => checked(() => date(value).dayOfWeek),
  daysBetween: (from, until) => checked(() => date(from).until(date(until), { largestUnit: 'days' }).days),
  resolve: (value, time, zone) => checked(() => {
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) fail()
    const plain = date(value).toPlainDateTime(time)
    const zoned = plain.toZonedDateTime(zone, { disambiguation: 'compatible' })
    const earlier = plain.toZonedDateTime(zone, { disambiguation: 'earlier' })
    const later = plain.toZonedDateTime(zone, { disambiguation: 'later' })
    return { instant: zoned.toInstant().toString({ fractionalSecondDigits: 3 }), adjusted: !earlier.equals(later) }
  }),
  dateAt: (instant, zone) => checked(() => Temporal.Instant.from(instant).toZonedDateTimeISO(zone).toPlainDate().toString()),
}
