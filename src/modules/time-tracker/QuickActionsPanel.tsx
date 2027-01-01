import { useMemo, useState, useSyncExternalStore } from 'react'
import { Link } from 'react-router-dom'
import { useHub } from '../../shared/session/hooks'
import { EntryEditor, type EntryRequest } from './EntryEditor'
import { ExecutionSummary } from './ExecutionSummary'
import { QuickActionDialog, type QuickRequest } from './QuickActionDialog'
import { QuickFavorites } from './QuickFavorites'
import { useExecutionClock } from './useExecutionClock'
import { quickContextSelector } from './domain/quick-actions'
import { activeEntry, associate, associationKey, AssociationRequired } from './domain/tracking'
import type { RecordVersion } from './domain/model'
import type { Occurrence, OccurrenceRef } from './domain/scheduling'
import { occurrenceLabel } from './calendar/model'
import './quick-actions.css'
import './tracking.css'

function ContextList({ title, rows, records, disabled, onSelect }: { title: string; rows: Occurrence[]; records: Record<string, RecordVersion>; disabled: boolean; onSelect: (id: string, opener: HTMLElement, ref: OccurrenceRef) => void }) {
  const time = useHub().civilTime, [page, setPage] = useState(1)
  const pages = Math.max(1, Math.ceil(rows.length / 20)), current = Math.min(page, pages)
  return <section aria-label={title}><h4>{title}</h4>{!rows.length ? <p>{title === 'Próxima previsão' ? 'Nenhum bloco previsto nos próximos 366 dias.' : 'Nenhuma atividade neste contexto.'}</p> : <ul className="quick-list">{rows.slice((current - 1) * 20, current * 20).map(o => {
    const name = String(records[`activity:${o.activityId}`]?.payload.name)
    return <li key={o.key}><div><strong>{name}</strong><small>{occurrenceLabel(o, time)}</small></div><button disabled={disabled} aria-label={`Iniciar ${name} · ${title} · ${o.key}`} onClick={e => onSelect(o.activityId, e.currentTarget, o.ref)}>Iniciar</button></li>
  })}</ul>}{pages > 1 && <nav aria-label={`Paginação ${title}`}><button disabled={current === 1} onClick={() => setPage(current - 1)}>Anterior</button><span>{current} de {pages}</span><button disabled={current === pages} onClick={() => setPage(current + 1)}>Próxima</button></nav>}</section>
}

export function QuickActionsPanel({ loading }: { loading: boolean }) {
  const hub = useHub(), controller = hub.timeTracker, time = hub.civilTime
  const status = useSyncExternalStore(controller.subscribe, controller.getSnapshot), clock = useExecutionClock()
  const catalog = status.local === 'ready' ? controller.getCatalog() : undefined
  // Stable snapshot across acknowledgements; clock ticks never reproject unchanged records.
  const recordsKey = JSON.stringify(catalog?.records ?? {})
  const records = useMemo(() => JSON.parse(recordsKey) as Record<string, RecordVersion>, [recordsKey])
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
  const selector = useMemo(() => quickContextSelector(records, zone, time), [records, zone, time])
  const now = useMemo(() => { void clock; void recordsKey; return new Date().toISOString() }, [clock, recordsKey])
  const context = selector(now)
  const [request, setRequest] = useState<QuickRequest>(), [detail, setDetail] = useState<EntryRequest>(), [busy, setBusy] = useState(false), [error, setError] = useState(''), [message, setMessage] = useState('')
  const disabled = busy || loading || !catalog || !!status.conflict || status.local === 'error' || status.phase === 'error' && ['invalid', 'unsupported', 'ambiguous'].includes(status.errorCode ?? '')
  const focusSummary = () => document.getElementById('quick-actions-heading')?.focus()
  function close(saved = false) {
    const opener = request?.opener
    setRequest(undefined)
    if (saved) setMessage('Salvo neste dispositivo. Confira abaixo o estado do Drive.')
    requestAnimationFrame(() => { if (!saved && opener?.isConnected) opener.focus(); else focusSummary() })
  }
  async function select(activityId: string, opener: HTMLElement, ref?: OccurrenceRef) {
    if (disabled || !catalog) return
    setError(''); setMessage('')
    const active = activeEntry(catalog.records)
    if (active?.payload.activityId === activityId) { setMessage('Esta atividade já está em execução. Nenhum novo apontamento criado.'); return }
    if (active) { setRequest({ activityId, ref, opener, baseline: catalog }); return }
    try {
      const association = ref ? { mode: 'explicit' as const, ref } : { mode: 'auto' as const }
      const reviewed = associate(catalog.records, activityId, new Date().toISOString(), association, time)
      setBusy(true)
      await hub.quickActions.execute({ action: 'select', activityId, association, reviewedAssociation: associationKey(reviewed) }, catalog)
      setMessage('Início salvo neste dispositivo. Confira o estado do Drive.'); focusSummary()
    } catch (cause) {
      if (cause instanceof AssociationRequired) setRequest({ activityId, ref, opener, baseline: catalog })
      else setError(cause instanceof Error ? cause.message : 'Não foi possível iniciar.')
    } finally { setBusy(false) }
  }
  async function stop() {
    if (!catalog || !context.active || disabled) return
    setBusy(true); setError(''); setMessage('')
    try { await hub.quickActions.execute({ action: 'stop', entryId: context.active.id }, catalog); setMessage('Finalização salva neste dispositivo. Confira o estado do Drive.'); focusSummary() }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Não foi possível finalizar.') }
    finally { setBusy(false) }
  }
  return <section className="connection-card quick-actions" aria-label="Ações rápidas">
    <header className="quick-heading"><div><p className="eyebrow">REGISTRE SEU TEMPO</p><h2 id="quick-actions-heading" tabIndex={-1}>Ações rápidas</h2></div><div className="catalog-actions"><button disabled={disabled} onClick={e => { if (catalog) setRequest({ opener: e.currentTarget, baseline: catalog }) }}>Escolher atividade</button><button disabled={disabled} onClick={e => { if (catalog) setRequest({ create: true, opener: e.currentTarget, baseline: catalog }) }}>Nova atividade e início</button></div></header>
    {error && <p role="alert">{error}</p>}{message && <p role="status">{message}</p>}
    {!catalog ? <p>{loading ? 'Carregando ações rápidas…' : 'Ative ou recupere o armazenamento em Sincronização para registrar seu tempo.'} <Link to="/time-tracker/sync">Abrir Sincronização</Link></p> : <>
      <ExecutionSummary records={records} now={now} disabled={disabled} onOpen={setDetail} onFinish={() => void stop()}/>
      <p className="quick-storage">{status.message} {!status.connected && 'Drive desconectado.'} <Link to="/time-tracker/sync">Ver estado e recuperação</Link></p>
      <div className="quick-columns"><details open><summary>Contexto de agora</summary><div className="quick-context">
        {context.current.length > 1 && <p>Há previsões sobrepostas. Escolha a atividade que representa sua dedicação principal.</p>}
        <ContextList title="Previstas agora" rows={context.current} records={records} disabled={disabled} onSelect={(id, opener, ref) => void select(id, opener, ref)}/>
        <ContextList title="Próxima previsão" rows={context.next} records={records} disabled={disabled} onSelect={(id, opener, ref) => void select(id, opener, ref)}/>
        <ContextList title="Tarefas de hoje" rows={context.tasks} records={records} disabled={disabled} onSelect={(id, opener, ref) => void select(id, opener, ref)}/>
      </div></details><details open><summary>Suas favoritas</summary><QuickFavorites baseline={catalog} disabled={disabled} onExecute={(id, opener) => void select(id, opener)}/></details></div>
    </>}
    {request && <QuickActionDialog request={request} onClose={close}/>}
    {detail && catalog && <EntryEditor request={detail} onClose={() => setDetail(undefined)}/>}
  </section>
}
