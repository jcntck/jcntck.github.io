const locale = 'pt-BR'

/** A civil date has no UTC offset: format without changing its calendar day. */
export function formatDate(date: string) {
  return new Intl.DateTimeFormat(locale, { timeZone: 'UTC', day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(`${date}T12:00:00Z`))
}

export function formatDateTime(instant: string, zone?: string) {
  return new Intl.DateTimeFormat(locale, { timeZone: zone, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(instant))
}

export function timeZoneLabel(zone: string) {
  if (zone === 'America/Sao_Paulo' || zone === 'Brazil/East') return 'Horário de Brasília'
  if (zone === 'UTC' || zone === 'Etc/UTC' || zone === 'Etc/GMT') return 'Horário universal (UTC)'
  const city = zone.split('/').at(-1)!.replaceAll('_', ' ')
  const name = new Intl.DateTimeFormat(locale, { timeZone: zone, timeZoneName: 'longGeneric' }).formatToParts(new Date('2027-01-15T12:00:00Z')).find(part => part.type === 'timeZoneName')!.value
  return `${city} · ${name}`
}

const supportedZones = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : ['America/Manaus', 'America/Fortaleza', 'America/Recife', 'America/Rio_Branco', 'America/New_York', 'Europe/Lisbon', 'Europe/London', 'Asia/Tokyo', 'Pacific/Kiritimati']
/** Preserve a stored alias as an exact option; labels never replace persisted IDs. */
export function timeZoneOptions(current: string) {
  return [...new Set(['America/Sao_Paulo', 'UTC', current, ...supportedZones])].map(value => ({ value, label: timeZoneLabel(value) })).sort((a, b) => a.label.localeCompare(b.label, locale))
}
