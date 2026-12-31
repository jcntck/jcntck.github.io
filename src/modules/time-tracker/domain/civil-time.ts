/** Civil arithmetic and time-zone conversion supplied by the composition root. */
export interface CivilTime {
  date(value: string): string
  zone(value: string): void
  addDays(date: string, days: number): string
  addMonths(date: string, months: number, day: number): string
  weekday(date: string): number
  daysBetween(from: string, until: string): number
  resolve(date: string, time: string, zone: string): { instant: string; adjusted: boolean }
  factual(date: string, time: string, zone: string): { instant: string; offset: string }[]
  dateAt(instant: string, zone: string): string
  at(instant: string, zone: string): { date: string; time: string; minute: number; offset: string }
  transitions(date: string, zone: string): { instant: string; beforeMinute: number; afterMinute: number; deltaMinutes: number }[]
}
