import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { Link } from 'react-router-dom'
import { useHub } from '../../shared/session/hooks'
import { ScheduleEditor, type EditorRequest } from './ScheduleEditor'
import type { Occurrence } from './domain/scheduling'
import { calendarDay, calendarOccurrences, mondayOf, nextProjection, occurrenceLabel, type IntervalProposal } from './calendar/model'
import { TimeGrid } from './calendar/TimeGrid'
import { formatDate, formatDateTime, timeZoneLabel } from '../../shared/presentation/date-time'
import './calendar/calendar.css'
import './tracking.css'
import { EntryEditor, type EntryRequest } from './EntryEditor'
import { ExecutionSummary } from './ExecutionSummary'
import { timeEntries } from './domain/tracking'
import { entryFragments, executedOccurrenceKeys } from './calendar/entries'

function useClock() {
  const [now, setNow] = useState(() => new Date().toISOString())
  useEffect(() => {
    const update = () => { if (!document.hidden) setNow(new Date().toISOString()) }
    const timer = window.setInterval(update, 60000)
    document.addEventListener('visibilitychange', update)
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', update) }
  }, [])
  return now
}
export function CalendarPage({ loading = false }: { loading?: boolean }) {
  const hub = useHub(), controller = hub.timeTracker, time = hub.civilTime, now = useClock()
  const status = useSyncExternalStore(controller.subscribe, controller.getSnapshot)
  const catalog = useMemo(() => status.local === 'ready' ? controller.getCatalog() : undefined, [controller, status])
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone, today = time.dateAt(now, zone)
  const [selectedDate, setSelectedDate] = useState(today), [wide, setWide] = useState(false)
  const [form, setForm] = useState<EditorRequest>(), [detail, setDetail] = useState<Occurrence>()
  const [entryForm, setEntryForm] = useState<EntryRequest>()
  const [scrollReset, setScrollReset] = useState(0)
  const scrollPosition = useRef(Math.max(0, time.at(now, zone).minute - 60) / 1440 * 1536)
  const viewport = useRef<HTMLDivElement | null>(null)
  useEffect(() => {
    const node = viewport.current
    if (!node) return
    const resize = () => setWide(node.getBoundingClientRect().width >= 840)
    resize()
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : undefined
    observer?.observe(node); window.addEventListener('resize', resize)
    return () => { observer?.disconnect(); window.removeEventListener('resize', resize) }
  }, [])
  const records = useMemo(() => catalog?.records ?? {}, [catalog])
  const from = wide ? mondayOf(selectedDate, time) : selectedDate, count = wide ? 7 : 1
  const rows = useMemo(() => calendarOccurrences(records, from, count, zone, time), [records, from, count, zone, time])
  const entries = useMemo(()=>timeEntries(records),[records])
  const executed = useMemo(()=>executedOccurrenceKeys(entries),[entries])
  const planned = useMemo(()=>rows.filter(o=>!executed.has(o.key)),[rows,executed])
  const days = useMemo(() => Array.from({ length: count }, (_, i) => calendarDay(planned, time.addDays(from, i), zone, time)), [planned, from, count, zone, time])
  const facts = useMemo(() => entryFragments(entries,from,count,zone,now,time),[entries,from,count,zone,now,time])
  const projectedNext = useMemo(() => nextProjection(records, zone, time, executed), [records, zone, time, executed])
  const next = projectedNext(now)
  const name = (o: Occurrence) => String(records[`activity:${o.activityId}`]?.payload.name ?? 'Atividade indisponível')
  const currentDetail = detail && planned.find(o => o.key === detail.key)
  const active = Object.values(records).filter(r => r.kind === 'activity' && !r.deleted && r.payload.status === 'Active')
  const disabled = loading || !catalog || !!status.conflict || status.local === 'error' || status.phase === 'error' && ['invalid', 'unsupported', 'ambiguous'].includes(status.errorCode ?? '')
  const week = mondayOf(selectedDate, time)
  // A changed data baseline remounts gestures, while metadata-only sync keeps scroll and selection.
  const baselineKey = `${catalog?.documentId}/${JSON.stringify(records)}/${from}/${wide}/${zone}/${scrollReset}`
  function open(o: Occurrence, opener?: HTMLElement, action: 'edit' | 'cancel' = 'edit') {
    if (disabled) return
    setEntryForm(undefined)
    setDetail(undefined); setForm({ action, baseline: catalog, row: records[`schedule:${o.ref.scheduleId}`], occurrence: o, opener })
  }
  function propose(proposal: IntervalProposal, o?: Occurrence) {
    if (disabled) return
    setEntryForm(undefined)
    setDetail(undefined)
    setForm({ action: o ? 'edit' : 'create', baseline: catalog, row: o ? records[`schedule:${o.ref.scheduleId}`] : undefined, occurrence: o, proposal, modality: 'Time Block', opener: document.getElementById('calendar-heading') ?? undefined })
  }
  function navigate(date: string) { setSelectedDate(date); setDetail(undefined) }
  function goToday() { navigate(today); scrollPosition.current=Math.max(0, time.at(now, zone).minute - 60) / 1440 * 1536; setScrollReset(n => n + 1) }
  function openEntry(request: EntryRequest) { setForm(undefined);setDetail(undefined);setEntryForm(request) }
  return <section className="calendar-page" aria-label="Calendário de planejamento" ref={viewport}>
    <header className="calendar-heading"><div><p className="eyebrow">SUA ROTINA</p><h2 id="calendar-heading" tabIndex={-1}>Calendário</h2><p>{wide ? 'Semana de segunda a domingo' : 'Um dia de cada vez'}</p></div><button disabled={disabled || !active.length} onClick={event => setForm({ action: 'create', baseline: catalog, proposal: { date: selectedDate }, opener: event.currentTarget })}>Novo planejamento</button></header>
    {catalog && <ExecutionSummary records={records} now={now} disabled={disabled} onOpen={openEntry}/>}
    <section className="calendar-summary" aria-label="Resumo do planejamento">
      <div className="calendar-summary-card calendar-current"><span className="calendar-summary-label">Agora</span><time dateTime={now}>{time.at(now, zone).time}</time><span>{formatDate(today)}</span></div>
      <div className="calendar-summary-card"><span className="calendar-summary-label">Próxima atividade prevista:</span>{next ? <><strong>{name(next)}</strong><time dateTime={next.start}>{formatDateTime(next.start!, zone)}</time></> : <strong>Nenhum bloco previsto nos próximos 366 dias.</strong>}<small>Busca de até 366 dias</small></div>
      <div className={`calendar-summary-card calendar-storage${!status.connected || status.pending || status.conflict || status.phase === 'error' ? ' calendar-storage-attention' : ''}`}><span className="calendar-summary-label">Armazenamento e Drive</span>
        {loading && !catalog ? <p role="status">Carregando planejamento…</p> : catalog ? <p>Salvo neste dispositivo.{status.pending > 0 && ` ${status.pending} alteração(ões) aguardando o Drive.`}{!status.connected && ' Drive desconectado.'}{status.connected && status.phase === 'synced' && ' Dados conferidos no Drive.'} <Link to="/time-tracker/sync">Ver sincronização</Link></p> : <p>{status.local === 'error' ? 'Não foi possível carregar a base local.' : 'Ative ou recupere o armazenamento para começar.'} <Link to="/time-tracker/sync">Abrir Sincronização</Link></p>}
        {status.conflict && <p role="alert">Resolva o conflito em Sincronização antes de alterar o planejamento.</p>}
        {status.phase === 'error' && <p role="alert">{status.message}</p>}
      </div>
    </section>
    <div className="calendar-toolbar"><div className="calendar-period-buttons"><button aria-label={wide ? 'Semana anterior' : 'Dia anterior'} onClick={() => navigate(time.addDays(selectedDate, wide ? -7 : -1))}>←</button><button onClick={goToday}>Hoje</button><button aria-label={wide ? 'Próxima semana' : 'Próximo dia'} onClick={() => navigate(time.addDays(selectedDate, wide ? 7 : 1))}>→</button></div><label>Data selecionada<input type="date" min="0002-01-01" max="9998-12-24" value={selectedDate} onChange={event => { if (event.target.validity.valid && event.target.value) navigate(time.date(event.target.value)) }}/></label><p><strong>{formatDate(from)}</strong>{wide && ` — ${formatDate(time.addDays(from, 6))}`}</p></div>
    {!wide && <nav className="calendar-week-selector" aria-label="Selecionar dia da semana"><button aria-label="Semana anterior do seletor" onClick={() => navigate(time.addDays(selectedDate, -7))}>‹</button>{Array.from({ length: 7 }, (_, i) => { const date = time.addDays(week, i); return <button key={date} aria-label={`Selecionar ${formatDate(date)}`} aria-pressed={date === selectedDate} aria-current={date === today ? 'date' : undefined} onClick={() => navigate(date)}><span>{['S', 'T', 'Q', 'Q', 'S', 'S', 'D'][i]}</span><strong>{date.slice(-2)}</strong></button> })}<button aria-label="Próxima semana do seletor" onClick={() => navigate(time.addDays(selectedDate, 7))}>›</button></nav>}
    {catalog && !active.length && <p>Cadastre ou reative uma <Link to="/time-tracker/activities">atividade</Link> para planejar.</p>}
    {catalog && rows.length === 0 && <p>Nenhum planejamento neste período.</p>}
    <p className="calendar-instructions">Previsto: contorno tracejado. Real: preenchido. <button disabled={disabled||!active.length} onClick={e=>openEntry({action:'start',opener:e.currentTarget})}>Iniciar atividade</button></p>
    <section className="calendar-tasks" aria-label="Tarefas diárias" style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}>{days.map(day => <div key={day.date}><h3>Tarefas · {day.date.slice(-2)}</h3>{day.tasks.length ? day.tasks.map(o => <button key={o.key} disabled={disabled} onClick={event => open(o, event.currentTarget)} aria-label={`${name(o)} · ${occurrenceLabel(o, time)}`}>{name(o)}<small>{timeZoneLabel(o.zone)}</small></button>) : <p>Sem tarefas</p>}<button className="calendar-add-task" disabled={disabled || !active.some(a => a.payload.modality === 'Daily Task')} onClick={event => setForm({ action: 'create', baseline: catalog, modality: 'Daily Task', proposal: { date: day.date }, opener: event.currentTarget })}>+ Tarefa diária</button></div>)}</section>
    <TimeGrid key={baselineKey} days={days} zone={zone} time={time} now={now} wide={wide} disabled={disabled} scrollPosition={scrollPosition} onScroll={top=>{scrollPosition.current=top}} name={name} onChoose={(o, opener, touch) => touch ? open(o, opener) : setDetail(o)} onEdit={open} onPropose={propose} entries={facts} entryName={r=>String(records[`activity:${r.payload.activityId}`]?.payload.name)} onEntry={(entry,opener)=>openEntry({action:'correct',entry,opener})}/>
    {currentDetail && <section className="calendar-details" aria-label="Detalhes da ocorrência"><h3>{name(currentDetail!)}</h3><p>{occurrenceLabel(currentDetail!, time, zone)}</p><button disabled={disabled} onClick={event => open(currentDetail!, event.currentTarget)}>Editar ocorrência</button><button className="action-danger" disabled={disabled} onClick={event => open(currentDetail!, event.currentTarget, 'cancel')}>Cancelar ocorrência</button><button onClick={() => setDetail(undefined)}>Fechar detalhes</button></section>}
    {days.some(day => day.issues.length > 0) && <section className="calendar-issues" aria-label="Planejamentos que precisam de atenção">{days.flatMap(day => day.issues).map(o => <p key={o.key}><strong>{name(o)} · {formatDate(o.date)}</strong>: {o.issue} <button disabled={disabled} onClick={event => open(o, event.currentTarget)}>Corrigir planejamento</button></p>)}</section>}
    {currentDetail && <button disabled={disabled||records[`activity:${currentDetail.activityId}`]?.payload.status!=='Active'} onClick={e=>openEntry({action:'start',activityId:currentDetail.activityId,ref:currentDetail.ref,opener:e.currentTarget})}>Iniciar ocorrência selecionada</button>}
    {form && catalog && <ScheduleEditor request={form} onClose={() => setForm(undefined)} onStart={(o,opener)=>openEntry({action:'start',activityId:o.activityId,ref:o.ref,opener})}/>}
    {entryForm && catalog && <EntryEditor request={entryForm} onClose={()=>setEntryForm(undefined)}/>}
  </section>
}
