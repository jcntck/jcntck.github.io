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
  factual: (value, time, zone) => checked(() => {
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) fail()
    const plain = date(value).toPlainDateTime(time)
    const choices = ['earlier', 'later'].map(disambiguation => plain.toZonedDateTime(zone, { disambiguation: disambiguation as 'earlier' | 'later' }))
    return choices.filter((item, index) => item.toPlainDateTime().equals(plain) && !choices.slice(0, index).some(previous => previous.equals(item))).map(item => ({ instant: item.toInstant().toString({ fractionalSecondDigits: 3 }), offset: item.offset }))
  }),
  dateAt: (instant, zone) => checked(() => Temporal.Instant.from(instant).toZonedDateTimeISO(zone).toPlainDate().toString()),
  at: (instant, zone) => checked(() => {
    const value = Temporal.Instant.from(instant).toZonedDateTimeISO(zone)
    return { date: value.toPlainDate().toString(), time: value.toPlainTime().toString({ smallestUnit: 'minute' }), minute: value.hour * 60 + value.minute, offset: value.offset }
  }),
  transitions: (value, zone) => checked(() => {
    const from = date(value).toZonedDateTime(zone), until = date(value).add({ days: 1 }).toZonedDateTime(zone)
    const result = []
    let next = from.offsetNanoseconds !== from.subtract({ milliseconds: 1 }).offsetNanoseconds ? from : from.getTimeZoneTransition('next')
    while (next && next.epochMilliseconds < until.epochMilliseconds) {
      const before = next.subtract({ milliseconds: 1 })
      result.push({ instant: next.toInstant().toString({ fractionalSecondDigits: 3 }), beforeMinute: next.hour * 60 + next.minute - (next.offsetNanoseconds - before.offsetNanoseconds) / 60e9, afterMinute: next.hour * 60 + next.minute, deltaMinutes: (next.offsetNanoseconds - before.offsetNanoseconds) / 60e9 })
      next = next.getTimeZoneTransition('next')
    }
    return result
  }),
}
