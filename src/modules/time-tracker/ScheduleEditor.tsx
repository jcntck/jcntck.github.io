import { formatDate, formatDateTime, timeZoneLabel, timeZoneOptions } from '../../shared/presentation/date-time'
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { Link } from 'react-router-dom'
import { useHub } from '../../shared/session/hooks'
import type { Document, RecordVersion } from './domain/model'
import { latest, overlapKeys, projectSchedule, resolveOccurrence, scheduleData, type Occurrence, type Pattern, type Rule } from './domain/scheduling'
import { scheduleRows } from './domain/scheduling-validation'
import type { ScheduleCommand, Scope } from './application/scheduling'
import type { IntervalProposal } from './calendar/model'

const patterns: Record<Pattern, string> = { once: 'Eventual', daily: 'Diária', weekly: 'Semanal', fortnightly: 'Quinzenal', monthly: 'Mensal' }
const weekdays = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo']
const describeOccurrence = (o: Occurrence) => `${formatDate(o.date)} · ${o.startTime ? `${o.startTime}–${o.endTime}${o.endTime! < o.startTime ? ' (dia seguinte)' : ''}` : 'Tarefa diária, sem duração prevista'} · ${timeZoneLabel(o.zone)}`
type Form = { action: 'create' | 'edit' | 'cancel'; row?: RecordVersion; occurrence?: Occurrence; baseline: Pick<Document, 'documentId' | 'records'>; revision: number }
export interface EditorRequest { action: 'create' | 'edit' | 'cancel'; row?: RecordVersion; occurrence?: Occurrence; proposal?: Partial<IntervalProposal>; modality?: string; opener?: HTMLElement; baseline?: Pick<Document, 'documentId' | 'records'> & { revision: number } }
export function ScheduleEditor({ request, onClose, onStart }: { request: EditorRequest; onClose: () => void; onStart?: (o: Occurrence, opener: HTMLElement) => void }) {
  const hub = useHub(), controller = hub.timeTracker, time = hub.civilTime
  const status = useSyncExternalStore(controller.subscribe, controller.getSnapshot), catalog = controller.getCatalog()
  const [initial] = useState(() => {
    if (!catalog) throw Error('Ative o armazenamento antes de planejar.')
    const row = request.row, last = row && latest(scheduleData(row)).segments.at(-1)
    let occurrence = request.occurrence
    if (!occurrence && row && last?.rule.pattern === 'once') occurrence = resolveOccurrence(row, { scheduleId: row.id, ruleId: last.id, nominalDate: last.rule.startDate }, time)
    const rule = row ? (occurrence ? scheduleData(row).snapshots.flatMap(s => s.segments).find(s => s.id === occurrence.ref.ruleId) : last)?.rule : undefined
    return { row, occurrence, rule, catalog: request.baseline ?? catalog, opener: request.opener ?? document.activeElement as HTMLElement }
  })
  const today = time.dateAt(new Date().toISOString(), Intl.DateTimeFormat().resolvedOptions().timeZone)
  const [form, setForm] = useState<Form>({ action: request.action, row: initial.row, occurrence: initial.occurrence, revision: initial.catalog.revision, baseline: { documentId: initial.catalog.documentId, records: initial.catalog.records } })
  const records = form.baseline.records, activities = Object.values(records).filter(r => r.kind === 'activity' && !r.deleted)
  const [activityId, setActivityId] = useState(String(initial.row?.payload.activityId ?? activities.find(a => a.payload.status === 'Active' && (!request.modality || a.payload.modality === request.modality))?.id ?? ''))
  const [scope, setScope] = useState<Scope | ''>(initial.rule?.pattern === 'once' || request.action === 'cancel' && initial.occurrence ? 'single' : initial.row ? '' : 'all')
  const [pattern, setPattern] = useState<Pattern>(initial.rule?.pattern ?? 'once')
  const [date, setDate] = useState(request.proposal?.date ?? initial.occurrence?.date ?? initial.rule?.startDate ?? today)
  const [endDate, setEndDate] = useState(initial.rule?.endDate ?? '')
  const [zone, setZone] = useState(request.proposal?.zone ?? initial.occurrence?.zone ?? initial.rule?.zone ?? Intl.DateTimeFormat().resolvedOptions().timeZone)
  const zones = useMemo(() => timeZoneOptions(zone), [zone])
  const [days, setDays] = useState<number[]>(initial.rule?.weekdays ?? [time.weekday(today)])
  const [monthDay, setMonthDay] = useState(initial.rule?.monthDay ?? Number(today.slice(-2)))
  const [startTime, setStartTime] = useState(request.proposal?.startTime ?? initial.occurrence?.startTime ?? initial.rule?.startTime ?? '09:00')
  const [endTime, setEndTime] = useState(request.proposal?.endTime ?? initial.occurrence?.endTime ?? initial.rule?.endTime ?? '10:00')
  const [error, setError] = useState(''), [busy, setBusy] = useState(false)
  const [review, setReview] = useState<{ command: ScheduleCommand; candidate?: RecordVersion; rows: Occurrence[]; conflicts: Set<string>; conflictNames: string[]; cutoff: string }>()
  const formHeading = useRef<HTMLHeadingElement | null>(null), dialog = useRef<HTMLDialogElement | null>(null)
  useEffect(() => { const node = dialog.current; node?.showModal?.(); formHeading.current?.focus(); return () => { node?.close?.() } }, [])
  const eligible = activities.filter(a => a.id === activityId || a.payload.status === 'Active' && (!request.modality || a.payload.modality === request.modality))
  const selectedActivity = records[`activity:${activityId}`], block = selectedActivity?.payload.modality === 'Time Block'
  const disabled = !catalog || !!status.conflict || status.local === 'error' || status.phase === 'error' && ['invalid', 'unsupported', 'ambiguous'].includes(status.errorCode ?? '')
  function close() { dialog.current?.close?.(); onClose(); if (initial.opener?.isConnected) initial.opener.focus(); else document.getElementById('calendar-heading')?.focus() }
  function buildCommand(): ScheduleCommand {
    if (form.row && !scope) throw Error('Escolha o escopo da alteração.')
    if (form.action === 'cancel') return { action: 'cancel', scheduleId: form.row!.id, scope: scope as Scope, ...(form.occurrence ? { ref: form.occurrence.ref } : {}) }
    const type = scope === 'single' && form.row ? 'once' : pattern
    const rule: Rule = { pattern: type, startDate: date, zone, ...(type !== 'once' && endDate ? { endDate } : {}), ...(type === 'weekly' || type === 'fortnightly' ? { weekdays: [...days].sort() } : {}), ...(type === 'monthly' ? { monthDay } : {}), ...(block ? { startTime, endTime } : {}) }
    return form.row ? { action: 'edit', scheduleId: form.row.id, scope: scope as Scope, rule, ...(form.occurrence ? { ref: form.occurrence.ref } : {}) } : { action: 'create', activityId, rule }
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
  return <dialog ref={dialog} className="schedule-dialog" aria-labelledby="schedule-editor-title" onKeyDown={event => {
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); if (!busy) close() }
    if (event.key === 'Tab') {
      const items = [...event.currentTarget.querySelectorAll<HTMLElement>('input:not(:disabled):not([type="hidden"]),select:not(:disabled),button:not(:disabled),a[href],[tabindex="0"]')].filter(node => node.getClientRects().length > 0)
      const first = items[0], last = items.at(-1)
      if (!first) { event.preventDefault(); formHeading.current?.focus() }
      else if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus() }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
    }
  }} onCancel={event => { event.preventDefault(); if (!busy) close() }}>
<form className="catalog-form schedule-form" aria-label="Formulário de planejamento" onSubmit={e => { e.preventDefault(); if (review) void save(); else preview() }}>
      <h3 id="schedule-editor-title" tabIndex={-1} ref={formHeading}>{form.action === 'cancel' ? 'Confirmar cancelamento ou encerramento' : form.row ? 'Editar planejamento' : 'Novo planejamento'}</h3>
      {!eligible.length && <p role="status">Nenhuma atividade ativa compatível. <Link to="/time-tracker/activities" onClick={close}>Abrir Atividades</Link> para cadastrar ou reativar {request.modality === 'Time Block' ? 'um bloco de horário' : 'uma atividade'} antes de planejar.</p>}
      <fieldset disabled={busy || !!review} aria-describedby={error ? 'schedule-form-error' : undefined}><legend>Configuração do planejamento</legend>
        <label>Atividade <select value={activityId} disabled={!!form.row} onChange={e => setActivityId(e.target.value)} required><option value="" disabled>Escolha uma atividade cadastrada</option>{eligible.map(a => <option key={a.id} value={a.id}>{String(a.payload.name)}</option>)}</select></label>
        {selectedActivity && <p>{block ? `Bloco de horário · ${selectedActivity.payload.flexibility === 'Fixed' ? 'Fixo' : 'Flexível'}` : 'Tarefa diária · sem duração prevista'} · Características herdadas da atividade.</p>}
        {form.row && <label>Escopo <select aria-label="Escopo" value={scope} onChange={e => setScope(e.target.value as Scope)} required><option value="" disabled>Escolha o escopo</option><option value="single" disabled={!form.occurrence}>Somente esta ocorrência</option><option value="future" disabled={!form.occurrence || pattern === 'once'}>Esta e as futuras</option><option value="all" disabled={!!form.row && pattern === 'once'}>Todas as planejadas aplicáveis</option></select></label>}
        {form.action !== 'cancel' && <>
          {scope !== 'single' && <label>Recorrência <select value={pattern} onChange={e => setPattern(e.target.value as Pattern)}>{Object.entries(patterns).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>}
          <label>{scope === 'single' || pattern === 'once' ? 'Data' : 'Data inicial'} <input type="date" value={date} onChange={e => setDate(e.target.value)} required/></label>
          {scope !== 'single' && pattern !== 'once' && <label>Data final (opcional) <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)}/></label>}
          <label>Fuso de referência <select value={zone} onChange={e => setZone(e.target.value)} required aria-describedby="schedule-zone-help">{zones.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label><p id="schedule-zone-help">Escolha o horário de referência. Trocar de dispositivo preserva esta escolha.</p>
          {scope !== 'single' && (pattern === 'weekly' || pattern === 'fortnightly') && <fieldset><legend>Dias da semana</legend>{weekdays.map((day, i) => <label key={day}><input type="checkbox" checked={days.includes(i + 1)} onChange={e => setDays(e.target.checked ? [...days, i + 1] : days.filter(d => d !== i + 1))}/>{day}</label>)}</fieldset>}
          {scope !== 'single' && pattern === 'monthly' && <label>Dia do mês <input type="number" min={1} max={31} value={monthDay} onChange={e => setMonthDay(Number(e.target.value))} required/></label>}
          {block && <><label>Início previsto <input type="time" step={60} value={startTime} onChange={e => setStartTime(e.target.value)} required/></label><label>Fim previsto <input type="time" step={60} value={endTime} onChange={e => setEndTime(e.target.value)} required/></label>{endTime < startTime && <p>O término será no dia seguinte.</p>}</>}
        </>}
      </fieldset>
      {form.occurrence && form.action === 'edit' && <button className="action-danger" type="button" disabled={busy} onClick={() => { setForm({ ...form, action: 'cancel' }); setScope('single'); setReview(undefined) }}>Cancelar ocorrência</button>}
      {form.occurrence && <p>{describeOccurrence(form.occurrence)}</p>}
      {onStart && form.occurrence && form.occurrence.status !== 'cancelled' && !form.occurrence.issue && selectedActivity?.payload.status === 'Active' && <button type="button" disabled={busy || disabled} onClick={e => { const o=form.occurrence!; const opener=e.currentTarget; close(); onStart(o,opener) }}>Iniciar esta ocorrência</button>}
      {form.row && scope !== 'single' && pattern === 'fortnightly' && <p>A nova data inicial redefine a âncora quinzenal. Revise os dias antes de confirmar.</p>}
      {form.row && scope !== 'single' && pattern === 'monthly' && <p>Revise o dia mensal da nova configuração antes de confirmar.</p>}
      {review && <section aria-label="Revisar alteração"><h4>Revise antes de confirmar</h4><p>{form.action === 'cancel' ? 'Cancelamentos e configurações anteriores permanecerão no histórico.' : 'O planejamento será salvo somente após a confirmação.'}</p>{form.occurrence && <p>Antes: {describeOccurrence(form.occurrence)}</p>}{form.row && scope !== 'single' && <p>Corte proposto: {formatDateTime(review.cutoff, zone)} · {timeZoneLabel(zone)}. A confirmação usa o instante definitivo quando posterior. Períodos anteriores, exceções e vínculos individuais permanecem preservados.</p>}<p>Prévia de 31 dias a partir de {formatDate(date)}, em {timeZoneLabel(zone)}; a verificação de sobreposição cobre somente esse período.</p>{review.rows.slice(0, 8).map(o => <p key={o.key}>{describeOccurrence(o)} · {o.status === 'cancelled' ? 'cancelada' : 'prevista'}{o.adjusted ? ' · ajuste de fuso' : ''}{review.conflicts.has(o.key) ? ' · sobreposição planejada (salvamento permitido)' : ''}</p>)}{review.candidate && <p>{latest(scheduleData(review.candidate)).exceptions.length} exceção(ões) preservada(s), incluindo cancelamentos.</p>}<p>Atividades com sobreposição na prévia: {review.rows.some(o => review.conflicts.has(o.key)) ? review.conflictNames.join(', ') : 'nenhuma'}.</p><p>Cancelar esta revisão não altera dados.</p></section>}
      {error && <p id="schedule-form-error" role="alert">{error}</p>}
      {error && catalog && <button type="button" disabled={busy} onClick={() => { setForm({ ...form, row: form.row ? catalog.records[`schedule:${form.row.id}`] : undefined, baseline: { documentId: catalog.documentId, records: catalog.records }, revision: catalog.revision }); setError(''); setReview(undefined) }}>Recarregar base para revisar o rascunho</button>}
      <div className="catalog-actions"><button className={form.action === 'cancel' ? 'action-danger' : 'action-primary'} type="submit" disabled={busy || disabled || !eligible.length} aria-describedby={error ? 'schedule-form-error' : undefined}>{busy ? 'Salvando…' : review ? 'Confirmar alteração' : 'Revisar alteração'}</button>{review && <button type="button" disabled={busy} onClick={() => setReview(undefined)}>Voltar ao formulário</button>}<button type="button" disabled={busy} onClick={close}>Cancelar</button></div>
    </form>
  </dialog>
}
