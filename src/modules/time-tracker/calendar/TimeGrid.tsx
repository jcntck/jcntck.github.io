import { formatDate } from '../../../shared/presentation/date-time'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type RefObject } from 'react'
import type { CivilTime } from '../domain/civil-time'
import type { Occurrence } from '../domain/scheduling'
import { calendarDay, changeProposal, clockTime, occurrenceLabel, selectionProposal, type Fragment, type IntervalProposal } from './model'
import type { EntryFragment } from './entries'
import type { RecordVersion } from '../domain/model'
import { entryLabel } from '../tracking-view'
import { intervalLanes } from './layout'

type Day = ReturnType<typeof calendarDay>
type Gesture = { id: number; date: string; minute: number; x: number; y: number; mode: 'select' | 'move' | 'start' | 'end'; occurrence?: Occurrence; moved: boolean; target: HTMLElement }
interface Props {
  days: Day[]; zone: string; time: CivilTime; now: string; wide: boolean; disabled: boolean; scrollPosition: RefObject<number>
  onScroll: (top: number) => void; name: (o: Occurrence) => string
  onChoose: (o: Occurrence, opener: HTMLElement, touch: boolean) => void
  onEdit: (o: Occurrence, opener: HTMLElement) => void
  onPropose: (proposal: IntervalProposal, o?: Occurrence) => void
  entries?: EntryFragment[]
  entryName?: (row: RecordVersion) => string
  onEntry?: (row: RecordVersion, opener: HTMLElement) => void
}
const HEIGHT = 1536
export function TimeGrid({ days, zone, time, now, wide, disabled, scrollPosition, onScroll, name, onChoose, onEdit, onPropose, entries = [], entryName = () => 'Execução', onEntry }: Props) {
  const board = useRef<HTMLDivElement | null>(null), scroller = useRef<HTMLDivElement | null>(null), gesture = useRef<Gesture | undefined>(undefined)
  const suppressed = useRef(false), lastPointer = useRef('mouse')
  const [preview, setPreview] = useState<{ date: string; proposal: IntervalProposal }>(), [error, setError] = useState('')
  useLayoutEffect(() => { if (scroller.current) scroller.current.scrollTop = scrollPosition.current }, [scrollPosition])
  const layouts = useMemo(()=>new Map(days.map(day=>[day.date,intervalLanes([
    ...day.fragments.map(f=>({key:`planned:${f.occurrence.key}`,start:f.start,end:f.end})),
    ...entries.filter(f=>f.date===day.date).map(f=>({key:`entry:${f.entry.id}`,start:f.start,end:f.end})),
  ])])),[days,entries])
  useEffect(() => {
    const cancel = () => { const current = gesture.current; gesture.current = undefined; if (current?.target.hasPointerCapture(current.id)) current.target.releasePointerCapture(current.id); setPreview(undefined) }
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape') cancel() }
    const visibility = () => { if (document.hidden) cancel() }
    window.addEventListener('keydown', key); document.addEventListener('visibilitychange', visibility)
    return () => { window.removeEventListener('keydown', key); document.removeEventListener('visibilitychange', visibility); const current = gesture.current; if (current?.target.hasPointerCapture(current.id)) current.target.releasePointerCapture(current.id) }
  }, [])
  function position(x: number, y: number) {
    const rect = board.current!.getBoundingClientRect()
    const index = Math.floor((x - rect.left) / rect.width * days.length)
    return { date: days[Math.max(0, Math.min(days.length - 1, index))].date, minute: Math.max(0, Math.min(1440, (y - rect.top) / HEIGHT * 1440)), outside: index < 0 || index >= days.length }
  }
  function start(event: ReactPointerEvent<HTMLElement>, date: string, mode: Gesture['mode'], occurrence?: Occurrence) {
    lastPointer.current = event.pointerType
    if (!wide || disabled || event.pointerType === 'touch' || event.button !== 0) return
    event.stopPropagation()
    if (time.transitions(date, zone).length || occurrence?.issue) { setError('Dia com transição de fuso: use o formulário para criar ou editar.'); return }
    const point = position(event.clientX, event.clientY)
    gesture.current = { id: event.pointerId, date, minute: point.minute, x: event.clientX, y: event.clientY, mode, occurrence, moved: false, target: event.currentTarget }
    event.currentTarget.setPointerCapture(event.pointerId); setError('')
  }
  function propose(current: Gesture, x: number, y: number) {
    const point = position(x, y)
    if (point.outside) throw Error('Escolha uma data dentro do período visível ou use o formulário.')
    if (time.transitions(point.date, zone).length) throw Error('Dia com transição de fuso: ajuste pelo formulário.')
    const proposal = current.mode === 'select' ? selectionProposal(current.date, current.minute, point.minute, zone) : changeProposal(current.occurrence!, current.mode, time.daysBetween(current.date, point.date), point.minute - current.minute, zone, time)
    return { date: current.mode === 'select' ? current.date : point.date, proposal }
  }
  function move(event: ReactPointerEvent<HTMLElement>) {
    const current = gesture.current
    if (!current || current.id !== event.pointerId) return
    if (Math.hypot(event.clientX - current.x, event.clientY - current.y) < 6 && !current.moved) return
    current.moved = true
    try { setPreview(propose(current, event.clientX, event.clientY)); setError('') }
    catch (cause) { setPreview(undefined); setError(cause instanceof Error ? cause.message : 'Ajuste pelo formulário.') }
  }
  function finish(event: ReactPointerEvent<HTMLElement>) {
    const current = gesture.current
    if (!current || current.id !== event.pointerId) return
    gesture.current = undefined; setPreview(undefined)
    if (current.target.hasPointerCapture(current.id)) current.target.releasePointerCapture(current.id)
    if (!wide || (board.current?.closest('.calendar-page')?.getBoundingClientRect().width ?? 0) < 840 || Intl.DateTimeFormat().resolvedOptions().timeZone !== zone) return
    if (current.mode !== 'select' && !current.moved) return
    suppressed.current = current.moved || current.mode === 'select'
    window.setTimeout(() => { suppressed.current = false }, 0)
    try { onPropose(propose(current, event.clientX, event.clientY).proposal, current.occurrence) }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Ajuste pelo formulário.') }
  }
  function cancel() { gesture.current = undefined; setPreview(undefined); suppressed.current = true }
  const dayToday = time.dateAt(now, zone), minuteNow = time.at(now, zone).minute
  function occurrence(fragment: Fragment, day: Day) {
    const o = fragment.occurrence, label = `${name(o)} · ${occurrenceLabel(o, time, zone)}${day.conflicts.has(o.key) ? ' · Sobreposição planejada' : ''}${fragment.continuesBefore ? ' · Continua do trecho anterior' : ''}${fragment.continuesAfter ? ' · Continua no trecho seguinte' : ''}`
    const layout = layouts.get(day.date)!.get(`planned:${o.key}`)!
    const width = 100 / layout.lanes / fragment.repeatLanes
    return <div key={fragment.key} className={`calendar-block${day.conflicts.has(o.key) ? ' calendar-conflict' : ''}`} style={{ top: `${fragment.top / 1440 * 100}%`, height: `${fragment.height / 1440 * 100}%`, left: `calc(${layout.lane * 100 / layout.lanes + fragment.repeatLane * width}% + 2px)`, width: `calc(${width}% - 4px)` }}>
      <button type="button" className="calendar-block-main" title={label} aria-label={label} onPointerDown={event => start(event, day.date, 'move', o)} onClick={event => { event.stopPropagation(); if (suppressed.current) { suppressed.current = false; return } onChoose(o, event.currentTarget, lastPointer.current === 'touch') }} onDoubleClick={event => { event.stopPropagation(); onEdit(o, event.currentTarget) }}>
        <strong>{name(o)}</strong><span>{time.at(o.start!, zone).time}–{time.at(o.end!, zone).time}</span>
        {fragment.continuesBefore && <small>↑ Continuação</small>}{fragment.continuesAfter && <small>↓ Continua</small>}
        {day.conflicts.has(o.key) && <small className="calendar-conflict-badge" aria-hidden="true">!</small>}
        {day.transitions.length > 0 && <small>UTC{fragment.offset}</small>}
      </button>
      {wide && !disabled && !day.transitions.length && !fragment.continuesBefore && <span className="calendar-resize calendar-resize-start" aria-hidden="true" onPointerDown={event => start(event, day.date, 'start', o)}/>}
      {wide && !disabled && !day.transitions.length && !fragment.continuesAfter && <span className="calendar-resize calendar-resize-end" aria-hidden="true" onPointerDown={event => start(event, day.date, 'end', o)}/>}
    </div>
  }
  return <>
    <p className="calendar-instructions">{wide ? 'Selecione um intervalo, arraste um bloco ou ajuste suas bordas. Revise no formulário antes de confirmar.' : 'Toque em um bloco para editar. Use Novo planejamento para reservar um horário.'} Todas as ações estão disponíveis por formulário.</p>
    {error && <p role="alert">{error}</p>}
    <div className="calendar-scroll" ref={scroller} onScroll={event => onScroll(event.currentTarget.scrollTop)} tabIndex={0} aria-label="Grade de horários, 24 horas">
      <div className="calendar-grid-head" style={{ gridTemplateColumns: `52px repeat(${days.length}, minmax(0, 1fr))` }}><span>Hora</span>{days.map(day => <span key={day.date} aria-current={day.date === dayToday ? 'date' : undefined}>{new Date(`${day.date}T12:00:00Z`).toLocaleDateString('pt-BR', { timeZone: 'UTC', weekday: 'short', day: '2-digit', month: '2-digit' })}</span>)}</div>
      <div className="calendar-grid-body"><div className="calendar-ruler" aria-hidden="true">{Array.from({ length: 25 }, (_, hour) => <span key={hour} style={{ top: `${hour / 24 * 100}%` }}>{hour === 24 ? '24:00' : clockTime(hour * 60)}</span>)}</div>
        <div className="calendar-board" ref={board} style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }} onPointerMove={move} onPointerUp={finish} onPointerCancel={cancel} onLostPointerCapture={() => { if (gesture.current) cancel() }}>
          {days.map(day => <div key={day.date} className="calendar-day-column" data-date={day.date} aria-label={`Horários de ${formatDate(day.date)}`} onPointerDown={event => start(event, day.date, 'select')}>
            {day.transitions.map(t => <div key={t.instant} className="calendar-transition" style={{ top: `${Math.min(t.beforeMinute, t.afterMinute) / 1440 * 100}%`, height: `${Math.abs(t.deltaMinutes) / 1440 * 100}%` }}><span>{t.deltaMinutes > 0 ? 'Salto de fuso' : 'Hora repetida · dois offsets'}</span></div>)}
            {day.fragments.map(f => occurrence(f, day))}
            {entries.filter(f => f.date === day.date).map(f => {
              const layout = layouts.get(day.date)!.get(`entry:${f.entry.id}`)!, width = 100/layout.lanes/f.repeatLanes
              const label = `Execução · ${entryName(f.entry)} · ${entryLabel(f.entry, zone, now)}${f.continuesBefore?' · Continuação':''}${day.transitions.length?` · UTC${f.offset}`:''}`
              return <div key={f.key} className={`calendar-block calendar-entry${f.entry.payload.endedAt===null?' is-open':''}`} style={{top:`${f.top/1440*100}%`,height:`${f.height/1440*100}%`,left:`calc(${layout.lane*100/layout.lanes+f.repeatLane*width}% + 2px)`,width:`calc(${width}% - 4px)`}}>
                <button type="button" className="calendar-block-main" aria-label={label} title={label} onPointerDown={e=>e.stopPropagation()} onDoubleClick={e=>e.stopPropagation()} onClick={e=>{e.stopPropagation();onEntry?.(f.entry,e.currentTarget)}}><strong>{entryName(f.entry)}</strong><span>{f.entry.payload.endedAt===null?'Em andamento · parcial':'Finalizado'}</span>{f.continuesBefore&&<small>↑ Continuação</small>}{f.continuesAfter&&<small>↓ Continua</small>}{day.transitions.length>0&&<small>UTC{f.offset}</small>}</button>
              </div>
            })}
            {day.date === dayToday && <div className="calendar-now-line" aria-label={`Horário atual ${clockTime(minuteNow)}`} style={{ top: `${minuteNow / 1440 * 100}%` }}/>}
            {preview?.date === day.date && <div className="calendar-gesture-preview" aria-hidden="true" style={{ top: `${Number(preview.proposal.startTime.slice(0, 2)) * 60 / 1440 * 100 + Number(preview.proposal.startTime.slice(3)) / 1440 * 100}%` }}>{preview.proposal.startTime}–{preview.proposal.endTime} · proposta</div>}
          </div>)}
        </div>
      </div>
    </div>
    <p role="status" className="calendar-proposal-status">{preview ? `Proposta: ${formatDate(preview.proposal.date)}, ${preview.proposal.startTime} até ${preview.proposal.endTime}. Nenhuma alteração salva.` : ''}</p>
  </>
}
