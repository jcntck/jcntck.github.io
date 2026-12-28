/** Civil arithmetic and time-zone conversion supplied by the composition root. */
export interface CivilTime {
  date(value: string): string
  zone(value: string): void
  addDays(date: string, days: number): string
  addMonths(date: string, months: number, day: number): string
  weekday(date: string): number
  daysBetween(from: string, until: string): number
  resolve(date: string, time: string, zone: string): { instant: string; adjusted: boolean }
  dateAt(instant: string, zone: string): string
}
