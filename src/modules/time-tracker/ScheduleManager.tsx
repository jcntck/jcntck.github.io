import { formatDate, formatDateTime, timeZoneLabel } from '../../shared/presentation/date-time'
import { useState, useSyncExternalStore } from 'react'
import { Link } from 'react-router-dom'
import { useHub } from '../../shared/session/hooks'
import type { RecordVersion } from './domain/model'
import { latest, overlapKeys, projectSchedule, scheduleData, type Occurrence, type Pattern, type Rule } from './domain/scheduling'
import { scheduleRows } from './domain/scheduling-validation'
import { ScheduleEditor, type EditorRequest } from './ScheduleEditor'

const patterns: Record<Pattern, string> = { once: 'Eventual', daily: 'Diária', weekly: 'Semanal', fortnightly: 'Quinzenal', monthly: 'Mensal' }
const weekdays = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo']
const describeRule = (rule: Rule) => `${patterns[rule.pattern]}${rule.weekdays ? ` · ${rule.weekdays.map(d => weekdays[d - 1]).join(', ')}` : ''}${rule.monthDay ? ` · dia ${rule.monthDay}` : ''}${rule.startTime ? ` · ${rule.startTime}–${rule.endTime}${rule.endTime! < rule.startTime ? ' (dia seguinte)' : ''}` : ' · sem horário'}`
const describeOccurrence = (o: Occurrence) => `${formatDate(o.date)} · ${o.startTime ? `${o.startTime}–${o.endTime}${o.endTime! < o.startTime ? ' (dia seguinte)' : ''}` : 'Tarefa diária, sem duração prevista'} · ${timeZoneLabel(o.zone)}`
export function ScheduleManager() {
  const hub = useHub(), controller = hub.timeTracker, time = hub.civilTime
  const status = useSyncExternalStore(controller.subscribe, controller.getSnapshot), catalog = controller.getCatalog()
  const deviceZone = Intl.DateTimeFormat().resolvedOptions().timeZone
  const today = time.dateAt(new Date().toISOString(), deviceZone)
  const monday = time.addDays(today, 1 - time.weekday(today))
  const [view, setView] = useState<'series' | 'occurrences'>('series')
  const [from, setFrom] = useState(monday), [until, setUntil] = useState(time.addDays(monday, 6))
  const [search, setSearch] = useState(''), [category, setCategory] = useState(''), [modality, setModality] = useState(''), [stateFilter, setStateFilter] = useState('current'), [page, setPage] = useState(1)
  const [form, setForm] = useState<EditorRequest>(), [detail, setDetail] = useState<RecordVersion>()
  const records = catalog?.records ?? {}, live = Object.values(records).filter(r => !r.deleted)
  const activities = live.filter(r => r.kind === 'activity'), categories = live.filter(r => r.kind === 'category')
  const disabled = !catalog || !!status.conflict || status.local === 'error' || status.phase === 'error' && ['invalid', 'unsupported', 'ambiguous'].includes(status.errorCode ?? '')
  let windowError = '', projected: Occurrence[] = []
  try {
    const start = time.resolve(time.date(from), '00:00', deviceZone).instant, end = time.resolve(time.addDays(time.date(until), 1), '00:00', deviceZone).instant
    if (time.daysBetween(from, until) < 0 || time.daysBetween(from, until) > 365) throw Error('Selecione de 1 a 366 dias.')
    projected = scheduleRows(records).flatMap(row => projectSchedule(row, records[`activity:${row.payload.activityId}`], start, end, time, stateFilter !== 'current'))
  } catch (cause) { windowError = cause instanceof Error ? cause.message : 'Período inválido.' }
  const matches = (id: string) => {
    const activity = records[`activity:${id}`]
    return !!activity && String(activity.payload.name).toLocaleLowerCase('pt-BR').includes(search.trim().toLocaleLowerCase('pt-BR')) && (!category || activity.payload.categoryId === category) && (!modality || activity.payload.modality === modality)
  }
  const series = scheduleRows(records).filter(r => matches(String(r.payload.activityId))).sort((a, b) => String(records[`activity:${a.payload.activityId}`]?.payload.name).localeCompare(String(records[`activity:${b.payload.activityId}`]?.payload.name), 'pt-BR') || a.id.localeCompare(b.id))
  const occurrences = projected.filter(o => matches(o.activityId) && (stateFilter !== 'cancelled' || o.status === 'cancelled')).sort((a, b) => a.date.localeCompare(b.date) || (a.start ?? '').localeCompare(b.start ?? '') || a.key.localeCompare(b.key))
  const overlaps = overlapKeys(projected), count = view === 'series' ? series.length : occurrences.length
  const pages = Math.max(1, Math.ceil(count / 20)), currentPage = Math.min(page, pages)
  const slice = <T,>(rows: T[]) => rows.slice((currentPage - 1) * 20, currentPage * 20)
  function open(action: EditorRequest['action'], row?: RecordVersion, occurrence?: Occurrence) {
    if (!catalog) return
    setForm({ action, row, occurrence, baseline: catalog, opener: document.activeElement as HTMLElement }); setDetail(undefined)
  }
  function shiftWeek(amount: number) { setFrom(time.addDays(from, amount)); setUntil(time.addDays(until, amount)); setPage(1) }
  return <section className="connection-card schedule-manager" aria-label="Gerenciamento de planejamentos">
    <h2>Planejamentos</h2>
    <p className="page-description">Planeje atividades e preserve as alterações da sua rotina. Blocos podem se sobrepor; você decide quando reorganizar.</p>
    {catalog ? <p className="catalog-save-status">Salvo neste dispositivo{status.pending ? ` · ${status.pending} alteração(ões) aguardando o Drive.` : status.phase === 'synced' ? ' · Dados conferidos no Drive.' : '.'} {!status.connected && 'Drive desconectado.'} <Link to="/time-tracker/sync">Sincronização</Link></p> : <p>Ative ou recupere o armazenamento em <Link to="/time-tracker/sync">Sincronização</Link> para começar.</p>}
    {status.conflict && <p role="alert">Resolva o conflito em Sincronização antes de alterar planejamentos.</p>}
    <div className="catalog-toolbar"><label>Consulta <select value={view} onChange={e => { setView(e.target.value as typeof view); setPage(1) }}><option value="series">Configurações e séries</option><option value="occurrences">Ocorrências</option></select></label><button className="action-primary" disabled={disabled || !activities.some(a => a.payload.status === 'Active')} onClick={() => open('create')}>Novo planejamento</button></div>
    {catalog && !activities.some(a => a.payload.status === 'Active') && <p>Cadastre ou reative uma <Link to="/time-tracker/activities">atividade</Link> antes de planejar.</p>}
    <div className="catalog-filters"><label>Buscar atividade <input type="search" value={search} onChange={e => { setSearch(e.target.value); setPage(1) }}/></label><label>Categoria <select value={category} onChange={e => { setCategory(e.target.value); setPage(1) }}><option value="">Todas</option>{categories.map(c => <option key={c.id} value={c.id}>{String(c.payload.name)}</option>)}</select></label><label>Modalidade <select value={modality} onChange={e => { setModality(e.target.value); setPage(1) }}><option value="">Todas</option><option value="Time Block">Bloco de horário</option><option value="Daily Task">Tarefa diária</option></select></label></div>
    {view === 'occurrences' && <div className="schedule-period"><label>De <input type="date" value={from} onChange={e => { setFrom(e.target.value); setPage(1) }}/></label><label>Até <input type="date" value={until} onChange={e => { setUntil(e.target.value); setPage(1) }}/></label><button onClick={() => shiftWeek(-7)}>Semana anterior</button><button onClick={() => { setFrom(monday); setUntil(time.addDays(monday, 6)); setPage(1) }}>Hoje</button><button onClick={() => shiftWeek(7)}>Próxima semana</button><label>Exibir <select value={stateFilter} onChange={e => { setStateFilter(e.target.value); setPage(1) }}><option value="current">Previsão vigente</option><option value="history">Incluir cancelamentos</option><option value="cancelled">Somente cancelamentos</option></select></label><p>Período em {timeZoneLabel(deviceZone)}. A verificação de sobreposição cobre somente esta janela.</p>{windowError && <p role="alert">{windowError}</p>}</div>}
    <div className="catalog-table-wrap"><table className="catalog-table"><caption className="sr-only">{view === 'series' ? 'Configurações e séries' : 'Ocorrências planejadas'}</caption><thead><tr><th scope="col">Atividade</th><th scope="col">{view === 'series' ? 'Configuração' : 'Data e horário'}</th><th scope="col">Estado</th><th scope="col">Ações</th></tr></thead><tbody>
      {view === 'series' ? slice(series).map(row => {
        const data = scheduleData(row), snapshot = latest(data), segment = snapshot.segments.at(-1), activity = records[`activity:${data.activityId}`]
        return <tr key={row.id}><td data-label="Atividade"><strong>{String(activity?.payload.name)}</strong></td><td data-label="Configuração">{segment ? <>{describeRule(segment.rule)}<br/>{timeZoneLabel(segment.rule.zone)} · {formatDate(segment.rule.startDate)}{segment.rule.endDate ? ` até ${formatDate(segment.rule.endDate)}` : ''}</> : 'Sem projeção futura'}</td><td data-label="Estado">{snapshot.segments.some(s => !s.until || s.until > new Date().toISOString()) ? 'Vigente' : 'Encerrado'} · {activity?.payload.status === 'Completed' ? 'Atividade concluída' : 'Atividade ativa'}</td><td data-label="Ações"><div className="catalog-actions"><button onClick={() => setDetail(row)}>Detalhes</button><button disabled={disabled || activity?.payload.status !== 'Active'} onClick={() => open('edit', row)}>Editar série</button><button className="action-danger" disabled={disabled} onClick={() => open('cancel', row)}>Encerrar série</button></div></td></tr>
      }) : slice(occurrences).map(o => <tr key={o.key}><td data-label="Atividade"><strong>{String(records[`activity:${o.activityId}`]?.payload.name)}</strong></td><td data-label="Data e horário">{describeOccurrence(o)}{o.adjusted && <p>Ajuste de fuso aplicado.</p>}{o.issue && <p role="alert">{o.issue}</p>}</td><td data-label="Estado">{o.status === 'cancelled' ? 'Cancelada' : o.status === 'rescheduled' ? 'Remarcada' : o.status === 'preserved' ? 'Preservada' : 'Planejada'}{overlaps.has(o.key) && <p>Sobreposição planejada. Salvamento permitido.</p>}</td><td data-label="Ações"><div className="catalog-actions"><button disabled={disabled} onClick={() => open('edit', records[`schedule:${o.ref.scheduleId}`], o)}>Editar ocorrência</button><button className="action-danger" disabled={disabled || o.status === 'cancelled'} onClick={() => open('cancel', records[`schedule:${o.ref.scheduleId}`], o)}>Cancelar ocorrência</button></div></td></tr>)}
      {!count && <tr><td colSpan={4}>Nenhum planejamento encontrado.</td></tr>}
    </tbody></table></div>
    <nav className="catalog-pagination" aria-label="Paginação de planejamentos"><span>{count} resultado(s) · 20 por página</span><div><button disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>Anterior</button><span aria-live="polite">Página {currentPage} de {pages}</span><button disabled={currentPage === pages} onClick={() => setPage(currentPage + 1)}>Próxima</button></div></nav>
    {detail && <section className="catalog-form" aria-label="Histórico do planejamento"><h3>Histórico de {String(records[`activity:${detail.payload.activityId}`]?.payload.name)}</h3>{scheduleData(detail).snapshots.map((snapshot, i) => <div key={snapshot.id}><h4>Configuração {i + 1} · <time dateTime={snapshot.recordedAt}>{formatDateTime(snapshot.recordedAt)}</time></h4>{snapshot.segments.map(s => <p key={s.id}>{describeRule(s.rule)} · {timeZoneLabel(s.rule.zone)} · vigência {formatDateTime(s.from)}{s.until ? ` até ${formatDateTime(s.until)}` : ' em aberto'}</p>)}{snapshot.exceptions.map(e => <p key={`${e.ref.ruleId}/${e.ref.nominalDate}`}>{formatDate(e.ref.nominalDate)}: {e.status === 'cancelled' ? 'cancelada' : `preservada em ${formatDate(e.date!)}`} · {timeZoneLabel(e.zone)}</p>)}</div>)}<button onClick={() => setDetail(undefined)}>Fechar histórico</button></section>}
    {form && <ScheduleEditor request={form} onClose={() => setForm(undefined)}/>}
  </section>
}
