import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Link } from 'react-router-dom'
import { useHub } from '../../shared/session/hooks'
import type { QuickBase, QuickCommand } from './application/quick-actions'
import { type ActivityFields } from './domain/activities'
import { equal } from './domain/model'
import { executable } from './domain/quick-actions'
import { activeEntry, associate, associationKey, occurrenceCandidates, type Association } from './domain/tracking'
import { refKey, resolveOccurrence, type OccurrenceRef } from './domain/scheduling'
import { occurrenceLabel } from './calendar/model'

export interface QuickRequest { activityId?: string; ref?: OccurrenceRef; create?: boolean; opener: HTMLElement; baseline: QuickBase }

export function QuickActionDialog({ request, onClose }: { request: QuickRequest; onClose: (saved?: boolean) => void }) {
  const hub = useHub(), controller = hub.timeTracker, time = hub.civilTime
  const status = useSyncExternalStore(controller.subscribe, controller.getSnapshot)
  const current = controller.getCatalog()
  const [baseline, setBaseline] = useState(request.baseline)
  const [activityId, setActivityId] = useState(request.activityId ?? '')
  const [filter, setFilter] = useState('')
  const [name, setName] = useState(''), [categoryId, setCategoryId] = useState(''), [criterion, setCriterion] = useState('')
  const [modality, setModality] = useState<'Daily Task' | 'Time Block'>('Daily Task'), [flexibility, setFlexibility] = useState<'Fixed' | 'Flexible' | ''>('')
  const [selection, setSelection] = useState(request.ref ? refKey(request.ref) : 'auto')
  const [review, setReview] = useState<QuickCommand | undefined>(() => {
    if (!request.activityId || request.create || !activeEntry(request.baseline.records)) return undefined
    const selected: Association = request.ref ? { mode: 'explicit', ref: request.ref } : { mode: 'auto' }
    try { return { action: 'select', activityId: request.activityId, association: selected, reviewedAssociation: associationKey(associate(request.baseline.records, request.activityId, new Date().toISOString(), selected, time)) } }
    catch { return undefined }
  }), [stage, setStage] = useState<'edit' | 'first' | 'final'>(() => review ? 'first' : 'edit')
  const [error, setError] = useState(''), [busy, setBusy] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null), heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => { const node = dialog.current; node?.showModal?.(); heading.current?.focus(); return () => node?.close?.() }, [])
  const changed = !current || current.documentId !== baseline.documentId || !equal(current.records, baseline.records)
  const active = activeEntry(baseline.records)
  const switching = !!active && (request.create || active.payload.activityId !== activityId)
  const activities = Object.values(baseline.records).filter(row => row.kind === 'activity' && executable(row))
  const categories = Object.values(baseline.records).filter(row => row.kind === 'category' && !row.deleted)
  const now = new Date().toISOString()
  const candidates = !request.create && activityId ? occurrenceCandidates(baseline.records, activityId, now, time) : []
  const blocked = busy || !current || !!status.conflict || status.local === 'error' || status.phase === 'error' && ['invalid', 'unsupported', 'ambiguous'].includes(status.errorCode ?? '')
  function close(saved = false) { dialog.current?.close?.(); onClose(saved) }
  function association(): Association {
    if (selection === 'auto' || selection === 'spontaneous') return { mode: selection }
    if (request.ref && selection === refKey(request.ref)) return { mode: 'explicit', ref: request.ref }
    const candidate = candidates.find(o => o.key === selection)
    if (!candidate) throw Error('A ocorrência mudou. Revise o vínculo ou escolha espontâneo.')
    return { mode: 'explicit', ref: candidate.ref }
  }
  async function save(command: QuickCommand) {
    if (busy) return
    setBusy(true); setError('')
    try { await hub.quickActions.execute(command, baseline); close(true) }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Não foi possível salvar.'); setReview(undefined); setStage('edit'); heading.current?.focus() }
    finally { setBusy(false) }
  }
  function prepare() {
    try {
      if (changed) throw Error('Os dados mudaram. Atualize a base e revise novamente a ação.')
      let command: QuickCommand
      if (request.create) {
        if (!criterion || !categoryId || !name.trim()) throw Error('Informe nome, categoria e critério de acompanhamento.')
        if (modality === 'Time Block' && !flexibility) throw Error('Escolha Fixed ou Flexible para o Time Block.')
        const fields: ActivityFields = { name, categoryId, criterion: criterion as 'Duration' | 'Frequency', ...(modality === 'Daily Task' ? { modality } : { modality, flexibility: flexibility as 'Fixed' | 'Flexible' }) }
        const staged = hub.activities.prepare({ action: 'save', kind: 'activity', fields }, baseline.records)
        // Preparation validates the same cadastral contract without persisting anything.
        void staged
        command = { action: 'create', fields }
      } else {
        if (!activityId) throw Error('Selecione uma atividade.')
        const selected = association(), ref = associate(baseline.records, activityId, now, selected, time)
        command = { action: 'select', activityId, association: selected, reviewedAssociation: associationKey(ref) }
      }
      setError('')
      if (switching) { setReview(command); setStage('first'); heading.current?.focus() }
      else void save(command)
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Não foi possível revisar.'); heading.current?.focus() }
  }
  const destination = request.create ? name : String(baseline.records[`activity:${activityId}`]?.payload.name ?? 'Selecione uma atividade')
  let linkLabel = 'Registro espontâneo'
  if (review?.action === 'select' && review.reviewedAssociation) {
    const [scheduleId, ruleId, nominalDate] = review.reviewedAssociation.split('/')
    linkLabel = `Ocorrência planejada: ${occurrenceLabel(resolveOccurrence(baseline.records[`schedule:${scheduleId}`], { scheduleId, ruleId, nominalDate }, time), time)}`
  }
  return <dialog ref={dialog} className="schedule-dialog entry-dialog quick-dialog" aria-labelledby="quick-dialog-title" onCancel={event => { event.preventDefault(); if (!busy) close() }} onKeyDown={event => {
    if (event.key === 'Enter' && event.target instanceof HTMLInputElement) event.preventDefault()
    if (event.key === 'Tab') {
      const nodes = [...event.currentTarget.querySelectorAll<HTMLElement>('input:not(:disabled),select:not(:disabled),button:not(:disabled),a[href]')].filter(node => node.getClientRects().length > 0)
      if (event.shiftKey && document.activeElement === nodes[0]) { event.preventDefault(); nodes.at(-1)?.focus() }
      else if (!event.shiftKey && document.activeElement === nodes.at(-1)) { event.preventDefault(); nodes[0]?.focus() }
    }
  }}>
    <h2 id="quick-dialog-title" tabIndex={-1} ref={heading}>{stage === 'first' ? 'Revisar troca de atividade' : stage === 'final' ? 'Segunda confirmação de troca' : request.create ? 'Nova atividade e início' : 'Escolher atividade e vínculo'}</h2>
    {error && <p id="quick-error" role="alert">{error}</p>}
    {changed && <div role="alert"><p>Os dados mudaram. Nada desta ação foi salvo.</p><button disabled={busy || !current} onClick={() => { if (current) { setBaseline(current); setStage('edit'); setReview(undefined); setSelection('auto'); setError(''); heading.current?.focus() } }}>Atualizar base para revisar ação</button></div>}
    {stage === 'edit' ? <>
      {request.create ? <div className="quick-fields">
        <label>Nome da nova atividade<input aria-describedby={error ? 'quick-error' : undefined} value={name} onChange={e => setName(e.target.value)} required maxLength={240}/></label>
        <label>Categoria<select aria-describedby={error ? 'quick-error' : undefined} value={categoryId} onChange={e => setCategoryId(e.target.value)} required><option value="">Escolha uma categoria</option>{categories.map(row => <option key={row.id} value={row.id}>{String(row.payload.name)}</option>)}</select></label>
        <label>Critério de acompanhamento<select aria-describedby={error ? 'quick-error' : undefined} value={criterion} onChange={e => setCriterion(e.target.value)} required><option value="">Escolha um critério</option><option value="Duration">Duration · duração</option><option value="Frequency">Frequency · frequência</option></select></label>
        <label>Modalidade de planejamento<select aria-describedby={error ? 'quick-error' : undefined} value={modality} onChange={e => setModality(e.target.value as typeof modality)}><option>Daily Task</option><option>Time Block</option></select></label>
        {modality === 'Time Block' && <label>Flexibilidade<select aria-describedby={error ? 'quick-error' : undefined} value={flexibility} onChange={e => setFlexibility(e.target.value as typeof flexibility)} required><option value="">Escolha a flexibilidade</option><option>Fixed</option><option>Flexible</option></select></label>}
        <p>A modalidade será imutável após o cadastro. Cadastro e início serão salvos juntos, sem criar planejamento.</p>
        {!categories.length && <p>Crie primeiro uma <Link to="/time-tracker/categories" onClick={() => close()}>categoria</Link>.</p>}
      </div> : <div className="quick-fields">
        {!request.activityId && <label>Buscar atividade<input aria-describedby={error ? 'quick-error' : undefined} type="search" onChange={e => { const query = e.target.value.toLocaleLowerCase('pt-BR'); setFilter(query) }}/></label>}
        <label>Atividade para iniciar<select aria-describedby={error ? 'quick-error' : undefined} value={activityId} onChange={e => { setActivityId(e.target.value); setSelection('auto') }}><option value="">Escolha uma atividade</option>{activities.filter(row => String(row.payload.name).toLocaleLowerCase('pt-BR').includes(filter) || row.id === activityId).map(row => <option key={row.id} value={row.id}>{String(row.payload.name)} · {String(baseline.records[`category:${row.payload.categoryId}`]?.payload.name)}</option>)}</select></label>
        <label>Vínculo da ação rápida<select aria-describedby={error ? 'quick-error' : undefined} value={selection} onChange={e => setSelection(e.target.value)}><option value="auto">Automático quando inequívoco</option><option value="spontaneous">Espontâneo, sem vínculo</option>{request.ref && !candidates.some(o => o.key === refKey(request.ref!)) && <option value={refKey(request.ref)}>Ocorrência selecionada no contexto</option>}{candidates.map(o => <option key={o.key} value={o.key}>{occurrenceLabel(o, time)}</option>)}</select></label>
        {candidates.length > 1 && selection === 'auto' && <p>Há várias ocorrências candidatas. Escolha uma ou registre como espontâneo.</p>}
      </div>}
      <p>Precisa planejar? Use o <Link to="/time-tracker/activities" onClick={() => close()}>cadastro completo</Link> e <Link to="/time-tracker/schedules" onClick={() => close()}>Planejamentos</Link>.</p>
      <button className="action-primary" disabled={blocked || changed} onClick={prepare}>{switching ? 'Revisar troca' : request.create ? 'Cadastrar e iniciar' : 'Iniciar agora'}</button>
    </> : <>
      <p>Encerrar <strong>{String(baseline.records[`activity:${active?.payload.activityId}`]?.payload.name)}</strong> e iniciar <strong>{destination}</strong>.</p>
      <p>{linkLabel}. Ambos os horários usarão o mesmo instante da confirmação final.</p>
      {stage === 'first' ? <button className="action-primary" disabled={blocked || changed} onClick={() => { setStage('final'); heading.current?.focus() }}>Continuar troca</button> : <button className="action-primary" disabled={blocked || changed} onClick={() => { if (review && review.action !== 'stop') void save({ ...review, switchConfirmed: true }) }}>Confirmar troca</button>}
      <button disabled={busy} onClick={() => { setStage('edit'); setReview(undefined) }}>Voltar e revisar</button>
    </>}
    <button disabled={busy} onClick={() => close()}>Cancelar</button>
  </dialog>
}
