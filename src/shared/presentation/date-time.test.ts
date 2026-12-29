import { describe, expect, it } from 'vitest'
import { formatDate, formatDateTime, timeZoneLabel, timeZoneOptions } from './date-time'

describe('apresentação temporal em português', () => {
  it('preserva o dia civil e converte somente instantes ao fuso solicitado', () => {
    expect(formatDate('2027-01-04')).toBe('04/01/2027')
    expect(formatDate('2028-02-29')).toBe('29/02/2028')
    expect(formatDateTime('2027-01-04T01:07:00Z', 'America/Sao_Paulo')).toBe('03/01/2027, 22:07')
    expect(formatDateTime('2027-01-04T00:00:00Z', 'UTC')).toBe('04/01/2027, 00:00')
  })

  it('apresenta Brasília sem expor seu identificador e distingue outras zonas', () => {
    expect(timeZoneLabel('America/Sao_Paulo')).toBe('Horário de Brasília')
    expect(timeZoneLabel('Brazil/East')).toBe('Horário de Brasília')
    expect(timeZoneLabel('America/New_York')).not.toMatch(/America\/|Brasília/)
    expect(timeZoneLabel('UTC')).toBe('Horário universal (UTC)')
  })

  it('oferece valores válidos e preserva aliases existentes sem digitação livre', () => {
    const options = timeZoneOptions('US/Eastern')
    expect(options).toContainEqual({ value: 'America/Sao_Paulo', label: 'Horário de Brasília' })
    expect(options.some(o => o.value === 'UTC')).toBe(true)
    expect(options.some(o => o.value === 'US/Eastern')).toBe(true)
    expect(new Set(options.map(o => o.value)).size).toBe(options.length)
    for (const option of options) expect(() => new Intl.DateTimeFormat('pt-BR', { timeZone: option.value })).not.toThrow()
  })
})
