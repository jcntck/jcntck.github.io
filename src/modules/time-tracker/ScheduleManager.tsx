import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Link } from 'react-router-dom'
import { useHub } from '../../shared/session/hooks'
import type { Document, RecordVersion } from './domain/model'
import { latest, overlapKeys, projectSchedule, resolveOccurrence, scheduleData, type Occurrence, type Pattern, type Rule } from './domain/scheduling'
import { scheduleRows } from './domain/scheduling-validation'
import type { ScheduleCommand, Scope } from './application/scheduling'

const patterns: Record<Pattern, string> = { once: 'Eventual', daily: 'Diária', weekly: 'Semanal', fortnightly: 'Quinzenal', monthly: 'Mensal' }
const weekdays = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo']
const describeRule = (rule: Rule) => `${patterns[rule.pattern]}${rule.weekdays ? ` · ${rule.weekdays.map(d => weekdays[d - 1]).join(', ')}` : ''}${rule.monthDay ? ` · dia ${rule.monthDay}` : ''}${rule.startTime ? ` · ${rule.startTime}–${rule.endTime}${rule.endTime! < rule.startTime ? ' (dia seguinte)' : ''}` : ' · sem horário'}`
const describeOccurrence = (o: Occurrence) => `${o.date} · ${o.startTime ? `${o.startTime}–${o.endTime}${o.endTime! < o.startTime ? ' (dia seguinte)' : ''}` : 'Tarefa diária, sem duração prevista'} · ${o.zone}`
type Form = { action: 'create' | 'edit' | 'cancel'; row?: RecordVersion; occurrence?: Occurrence; baseline: Pick<Document, 'documentId' | 'records'>; revision: number }
export function ScheduleManager() {
  const hub = useHub(), controller = hub.timeTracker, time = hub.civilTime
  const status = useSyncExternalStore(controller.subscribe, controller.getSnapshot), catalog = controller.getCatalog()
  const deviceZone = Intl.DateTimeFormat().resolvedOptions().timeZone
  const today = time.dateAt(new Date().toISOString(), deviceZone)
  const monday = time.addDays(today, 1 - time.weekday(today))
  const [view, setView] = useState<'series' | 'occurrences'>('series')
  const [from, setFrom] = useState(monday), [until, setUntil] = useState(time.addDays(monday, 6))
  const [search, setSearch] = useState(''), [category, setCategory] = useState(''), [modality, setModality] = useState(''), [stateFilter, setStateFilter] = useState('current'), [page, setPage] = useState(1)
  const [form, setForm] = useState<Form>(), [detail, setDetail] = useState<RecordVersion>()
  const [activityId, setActivityId] = useState(''), [scope, setScope] = useState<Scope>('all'), [pattern, setPattern] = useState<Pattern>('once')
  const [date, setDate] = useState(today), [endDate, setEndDate] = useState(''), [zone, setZone] = useState(deviceZone), [days, setDays] = useState<number[]>([time.weekday(today)]), [monthDay, setMonthDay] = useState(new Date().getDate())
  const [startTime, setStartTime] = useState('09:00'), [endTime, setEndTime] = useState('10:00')
  const [error, setError] = useState(''), [busy, setBusy] = useState(false)
  const [review, setReview] = useState<{ command: ScheduleCommand; candidate?: RecordVersion; rows: Occurrence[]; conflicts: Set<string>; conflictNames: string[]; cutoff: string }>()
  const opener = useRef<HTMLElement | null>(null), formHeading = useRef<HTMLHeadingElement | null>(null)
  useEffect(() => { if (form) formHeading.current?.focus() }, [form])
  const records = catalog?.records ?? {}, live = Object.values(records).filter(r => !r.deleted)
  const activities = live.filter(r => r.kind === 'activity'), categories = live.filter(r => r.kind === 'category')
  const selectedActivity = records[`activity:${activityId}`], block = selectedActivity?.payload.modality === 'Time Block'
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
  function close() { setForm(undefined); setReview(undefined); setError(''); opener.current?.focus() }
  function open(action: Form['action'], row?: RecordVersion, occurrence?: Occurrence) {
    if (!catalog) return
    opener.current = document.activeElement as HTMLElement
    const eventual = row && latest(scheduleData(row)).segments.at(-1)
    if (!occurrence && row && eventual?.rule.pattern === 'once') occurrence = resolveOccurrence(row, { scheduleId: row.id, ruleId: eventual.id, nominalDate: eventual.rule.startDate }, time)
    const rule = row ? (occurrence ? scheduleData(row).snapshots.flatMap(s => s.segments).find(s => s.id === occurrence.ref.ruleId) : latest(scheduleData(row)).segments.at(-1))?.rule : undefined
    setForm({ action, row, occurrence, revision: catalog.revision, baseline: { documentId: catalog.documentId, records: catalog.records } })
    setActivityId(String(row?.payload.activityId ?? activities.find(a => a.payload.status === 'Active')?.id ?? ''))
    setScope(occurrence ? 'single' : 'all'); setPattern(rule?.pattern ?? 'once'); setDate(occurrence?.date ?? rule?.startDate ?? today); setEndDate(rule?.endDate ?? '')
    setZone(occurrence?.zone ?? rule?.zone ?? deviceZone); setDays(rule?.weekdays ?? [time.weekday(today)]); setMonthDay(rule?.monthDay ?? Number(today.slice(-2)))
    setStartTime(occurrence?.startTime ?? rule?.startTime ?? '09:00'); setEndTime(occurrence?.endTime ?? rule?.endTime ?? '10:00'); setError(''); setReview(undefined); setDetail(undefined)
  }
  function buildCommand(): ScheduleCommand {
    if (!form) throw Error('Abra o formulário.')
    if (form.action === 'cancel') return { action: 'cancel', scheduleId: form.row!.id, scope, ...(form.occurrence ? { ref: form.occurrence.ref } : {}) }
    const type = scope === 'single' && form.row ? 'once' : pattern
    const rule: Rule = { pattern: type, startDate: date, zone, ...(type !== 'once' && endDate ? { endDate } : {}), ...(type === 'weekly' || type === 'fortnightly' ? { weekdays: [...days].sort() } : {}), ...(type === 'monthly' ? { monthDay } : {}), ...(block ? { startTime, endTime } : {}) }
    return form.row ? { action: 'edit', scheduleId: form.row.id, scope, rule, ...(form.occurrence ? { ref: form.occurrence.ref } : {}) } : { action: 'create', activityId, rule }
  }
  function preview() {
    if (!form) return
    try {
      const command = buildCommand(), stamp = new Date().toISOString(), candidate = hub.schedules.prepare(command, form.baseline.records, stamp)
      const changed = candidate ?? form.row
      const previewStart = time.resolve(date, '00:00', zone).instant, previewEnd = time.resolve(time.addDays(date, 31), '00:00', zone).instant
      const all = changed ? [...scheduleRows(form.baseline.records).filter(r => r.id !== changed.id), changed] : []
      const rows = all.flatMap(r => projectSchedule(r, form.baseline.records[`activity:${r.payload.activityId}`], previewStart, previewEnd, time, true))
      const candidates = changed ? rows.filter(o => o.ref.scheduleId === changed.id) : []
      if (candidates.some(o => o.issue && o.status !== 'cancelled')) throw Error(candidates.find(o => o.issue)!.issue)
      const conflicts = overlapKeys(rows)
      const conflictNames = [...new Set(rows.filter(o => conflicts.has(o.key)).map(o => String(form.baseline.records[`activity:${o.activityId}`]?.payload.name)))]
      const cutoff = scope === 'future' && form.occurrence && form.occurrence.originalStart > stamp ? form.occurrence.originalStart : stamp
      setReview({ command, candidate, rows: candidates, conflicts, conflictNames, cutoff }); setError('')
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Não foi possível revisar.'); formHeading.current?.focus() }
  }
  async function save() {
    if (!form || !review || busy) return
    setBusy(true); setError('')
    try { await hub.schedules.execute(review.command, form.revision, form.baseline); close() }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Não foi possível salvar.'); setReview(undefined); formHeading.current?.focus() }
    finally { setBusy(false) }
  }
  function shiftWeek(amount: number) { setFrom(time.addDays(from, amount)); setUntil(time.addDays(until, amount)); setPage(1) }
  return <section className="connection-card schedule-manager" aria-label="Gerenciamento de planejamentos">
    <h2>Planejamentos</h2>
    <p className="page-description">Planeje atividades e preserve as alterações da sua rotina. Blocos podem se sobrepor; você decide quando reorganizar.</p>
    {catalog ? <p className="catalog-save-status">Salvo neste dispositivo{status.pending ? ` · ${status.pending} alteração(ões) aguardando o Drive.` : status.phase === 'synced' ? ' · Dados conferidos no Drive.' : '.'} {!status.connected && 'Drive desconectado.'} <Link to="/time-tracker/sync">Sincronização</Link></p> : <p>Ative ou recupere o armazenamento em <Link to="/time-tracker/sync">Sincronização</Link> para começar.</p>}
    {status.conflict && <p role="alert">Resolva o conflito em Sincronização antes de alterar planejamentos.</p>}
    <div className="catalog-toolbar"><label>Consulta <select value={view} onChange={e => { setView(e.target.value as typeof view); setPage(1) }}><option value="series">Configurações e séries</option><option value="occurrences">Ocorrências</option></select></label><button disabled={disabled || !activities.some(a => a.payload.status === 'Active')} onClick={() => open('create')}>Novo planejamento</button></div>
    {catalog && !activities.some(a => a.payload.status === 'Active') && <p>Cadastre ou reative uma <Link to="/time-tracker/activities">atividade</Link> antes de planejar.</p>}
    <div className="catalog-filters"><label>Buscar atividade <input type="search" value={search} onChange={e => { setSearch(e.target.value); setPage(1) }}/></label><label>Categoria <select value={category} onChange={e => { setCategory(e.target.value); setPage(1) }}><option value="">Todas</option>{categories.map(c => <option key={c.id} value={c.id}>{String(c.payload.name)}</option>)}</select></label><label>Modalidade <select value={modality} onChange={e => { setModality(e.target.value); setPage(1) }}><option value="">Todas</option><option value="Time Block">Bloco de horário</option><option value="Daily Task">Tarefa diária</option></select></label></div>
    {view === 'occurrences' && <div className="schedule-period"><label>De <input type="date" value={from} onChange={e => { setFrom(e.target.value); setPage(1) }}/></label><label>Até <input type="date" value={until} onChange={e => { setUntil(e.target.value); setPage(1) }}/></label><button onClick={() => shiftWeek(-7)}>Semana anterior</button><button onClick={() => { setFrom(monday); setUntil(time.addDays(monday, 6)); setPage(1) }}>Hoje</button><button onClick={() => shiftWeek(7)}>Próxima semana</button><label>Exibir <select value={stateFilter} onChange={e => { setStateFilter(e.target.value); setPage(1) }}><option value="current">Previsão vigente</option><option value="history">Incluir cancelamentos</option><option value="cancelled">Somente cancelamentos</option></select></label><p>Período em {deviceZone}. A verificação de sobreposição cobre somente esta janela.</p>{windowError && <p role="alert">{windowError}</p>}</div>}
    <div className="catalog-table-wrap"><table className="catalog-table"><caption className="sr-only">{view === 'series' ? 'Configurações e séries' : 'Ocorrências planejadas'}</caption><thead><tr><th scope="col">Atividade</th><th scope="col">{view === 'series' ? 'Configuração' : 'Data e horário'}</th><th scope="col">Estado</th><th scope="col">Ações</th></tr></thead><tbody>
      {view === 'series' ? slice(series).map(row => {
        const data = scheduleData(row), snapshot = latest(data), segment = snapshot.segments.at(-1), activity = records[`activity:${data.activityId}`]
        return <tr key={row.id}><td data-label="Atividade"><strong>{String(activity?.payload.name)}</strong></td><td data-label="Configuração">{segment ? <>{describeRule(segment.rule)}<br/>{segment.rule.zone} · {segment.rule.startDate}{segment.rule.endDate ? ` até ${segment.rule.endDate}` : ''}</> : 'Sem projeção futura'}</td><td data-label="Estado">{snapshot.segments.some(s => !s.until || s.until > new Date().toISOString()) ? 'Vigente' : 'Encerrado'} · {activity?.payload.status === 'Completed' ? 'Atividade concluída' : 'Atividade ativa'}</td><td data-label="Ações"><div className="catalog-actions"><button onClick={() => setDetail(row)}>Detalhes</button><button disabled={disabled || activity?.payload.status !== 'Active'} onClick={() => open('edit', row)}>Editar série</button><button disabled={disabled} onClick={() => open('cancel', row)}>Encerrar série</button></div></td></tr>
      }) : slice(occurrences).map(o => <tr key={o.key}><td data-label="Atividade"><strong>{String(records[`activity:${o.activityId}`]?.payload.name)}</strong></td><td data-label="Data e horário">{describeOccurrence(o)}{o.adjusted && <p>Ajuste de fuso aplicado.</p>}{o.issue && <p role="alert">{o.issue}</p>}</td><td data-label="Estado">{o.status === 'cancelled' ? 'Cancelada' : o.status === 'rescheduled' ? 'Remarcada' : o.status === 'preserved' ? 'Preservada' : 'Planejada'}{overlaps.has(o.key) && <p>Sobreposição planejada. Salvamento permitido.</p>}</td><td data-label="Ações"><div className="catalog-actions"><button disabled={disabled} onClick={() => open('edit', records[`schedule:${o.ref.scheduleId}`], o)}>Editar ocorrência</button><button disabled={disabled || o.status === 'cancelled'} onClick={() => open('cancel', records[`schedule:${o.ref.scheduleId}`], o)}>Cancelar ocorrência</button></div></td></tr>)}
      {!count && <tr><td colSpan={4}>Nenhum planejamento encontrado.</td></tr>}
    </tbody></table></div>
    <nav className="catalog-pagination" aria-label="Paginação de planejamentos"><span>{count} resultado(s) · 20 por página</span><div><button disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>Anterior</button><span aria-live="polite">Página {currentPage} de {pages}</span><button disabled={currentPage === pages} onClick={() => setPage(currentPage + 1)}>Próxima</button></div></nav>
    {detail && <section className="catalog-form" aria-label="Histórico do planejamento"><h3>Histórico de {String(records[`activity:${detail.payload.activityId}`]?.payload.name)}</h3>{scheduleData(detail).snapshots.map((snapshot, i) => <div key={snapshot.id}><h4>Configuração {i + 1} · <time dateTime={snapshot.recordedAt}>{new Date(snapshot.recordedAt).toLocaleString('pt-BR')}</time></h4>{snapshot.segments.map(s => <p key={s.id}>{describeRule(s.rule)} · {s.rule.zone} · vigência {s.from}{s.until ? ` até ${s.until}` : ' em aberto'}</p>)}{snapshot.exceptions.map(e => <p key={`${e.ref.ruleId}/${e.ref.nominalDate}`}>{e.ref.nominalDate}: {e.status === 'cancelled' ? 'cancelada' : `preservada em ${e.date}`} · {e.zone}</p>)}</div>)}<button onClick={() => setDetail(undefined)}>Fechar histórico</button></section>}
    {form && <form className="catalog-form schedule-form" aria-label="Formulário de planejamento" onSubmit={e => { e.preventDefault(); if (review) void save(); else preview() }}>
      <h3 tabIndex={-1} ref={formHeading}>{form.action === 'cancel' ? 'Confirmar cancelamento ou encerramento' : form.row ? 'Editar planejamento' : 'Novo planejamento'}</h3>
      <fieldset disabled={busy || !!review} aria-describedby={error ? 'schedule-form-error' : undefined}><legend>Configuração do planejamento</legend>
        <label>Atividade <select value={activityId} disabled={!!form.row} onChange={e => setActivityId(e.target.value)} required>{activities.filter(a => a.payload.status === 'Active' || a.id === activityId).map(a => <option key={a.id} value={a.id}>{String(a.payload.name)}</option>)}</select></label>
        {selectedActivity && <p>{block ? `Bloco de horário · ${selectedActivity.payload.flexibility === 'Fixed' ? 'Fixo' : 'Flexível'}` : 'Tarefa diária · sem duração prevista'} · Características herdadas da atividade.</p>}
        {form.row && <label>Escopo <select value={scope} onChange={e => setScope(e.target.value as Scope)}><option value="single" disabled={!form.occurrence}>Somente esta ocorrência</option><option value="future" disabled={!form.occurrence || pattern === 'once'}>Esta e as futuras</option><option value="all" disabled={!!form.row && pattern === 'once'}>Todas as planejadas aplicáveis</option></select></label>}
        {form.action !== 'cancel' && <>
          {scope !== 'single' && <label>Recorrência <select value={pattern} onChange={e => setPattern(e.target.value as Pattern)}>{Object.entries(patterns).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>}
          <label>{scope === 'single' || pattern === 'once' ? 'Data' : 'Data inicial'} <input type="date" value={date} onChange={e => setDate(e.target.value)} required/></label>
          {scope !== 'single' && pattern !== 'once' && <label>Data final (opcional) <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)}/></label>}
          <label>Fuso de referência <input value={zone} onChange={e => setZone(e.target.value)} required aria-describedby="schedule-zone-help"/></label><p id="schedule-zone-help">Use um fuso IANA, por exemplo America/Sao_Paulo. Trocar de dispositivo preserva este fuso.</p>
          {scope !== 'single' && (pattern === 'weekly' || pattern === 'fortnightly') && <fieldset><legend>Dias da semana</legend>{weekdays.map((day, i) => <label key={day}><input type="checkbox" checked={days.includes(i + 1)} onChange={e => setDays(e.target.checked ? [...days, i + 1] : days.filter(d => d !== i + 1))}/>{day}</label>)}</fieldset>}
          {scope !== 'single' && pattern === 'monthly' && <label>Dia do mês <input type="number" min={1} max={31} value={monthDay} onChange={e => setMonthDay(Number(e.target.value))} required/></label>}
          {block && <><label>Início previsto <input type="time" value={startTime} onChange={e => setStartTime(e.target.value)} required/></label><label>Fim previsto <input type="time" value={endTime} onChange={e => setEndTime(e.target.value)} required/></label>{endTime < startTime && <p>O término será no dia seguinte.</p>}</>}
        </>}
      </fieldset>
      {review && <section aria-label="Revisar alteração"><h4>Revise antes de confirmar</h4><p>{form.action === 'cancel' ? 'Cancelamentos e configurações anteriores permanecerão no histórico.' : 'O planejamento será salvo somente após a confirmação.'}</p>{form.occurrence && <p>Antes: {describeOccurrence(form.occurrence)}</p>}{form.row && scope !== 'single' && <p>Corte proposto: {review.cutoff} (UTC). A confirmação usa o instante definitivo quando posterior. Períodos anteriores, exceções e vínculos individuais permanecem preservados.</p>}<p>Prévia de 31 dias a partir de {date}, em {zone}; a verificação de sobreposição cobre somente esse período.</p>{review.rows.slice(0, 8).map(o => <p key={o.key}>{describeOccurrence(o)} · {o.status === 'cancelled' ? 'cancelada' : 'prevista'}{o.adjusted ? ' · ajuste de fuso' : ''}{review.conflicts.has(o.key) ? ' · sobreposição planejada (salvamento permitido)' : ''}</p>)}{review.candidate && <p>{latest(scheduleData(review.candidate)).exceptions.length} exceção(ões) preservada(s), incluindo cancelamentos.</p>}<p>Atividades com sobreposição na prévia: {review.rows.some(o => review.conflicts.has(o.key)) ? review.conflictNames.join(', ') : 'nenhuma'}.</p><p>Cancelar esta revisão não altera dados.</p></section>}
      {error && <p id="schedule-form-error" role="alert">{error}</p>}
      {error && catalog && <button type="button" disabled={busy} onClick={() => { setForm({ ...form, row: form.row ? catalog.records[`schedule:${form.row.id}`] : undefined, baseline: { documentId: catalog.documentId, records: catalog.records }, revision: catalog.revision }); setError(''); setReview(undefined) }}>Recarregar base para revisar o rascunho</button>}
      <div className="catalog-actions"><button type="submit" disabled={busy || disabled} aria-describedby={error ? 'schedule-form-error' : undefined}>{busy ? 'Salvando…' : review ? 'Confirmar alteração' : 'Revisar alteração'}</button>{review && <button type="button" disabled={busy} onClick={() => setReview(undefined)}>Voltar ao formulário</button>}<button type="button" disabled={busy} onClick={close}>Cancelar</button></div>
    </form>}
  </section>
}
