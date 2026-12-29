import { useMemo, useState, useSyncExternalStore } from 'react'
import { Link } from 'react-router-dom'
import { useHub } from '../../shared/session/hooks'
import { EntryEditor, type EntryRequest } from './EntryEditor'
import { ExecutionSummary } from './ExecutionSummary'
import { useExecutionClock } from './useExecutionClock'
import { entryData, timeEntries } from './domain/tracking'
import { mondayOf } from './calendar/model'
import { entryLabel } from './tracking-view'
import './tracking.css'
export function EntriesPage({loading=false}:{loading?:boolean}) {
  const hub=useHub(),controller=hub.timeTracker,time=hub.civilTime,now=useExecutionClock()
  const status=useSyncExternalStore(controller.subscribe,controller.getSnapshot)
  const catalog=useMemo(()=>status.local==='ready'?controller.getCatalog():undefined,[controller,status])
  const records=useMemo(()=>catalog?.records??{},[catalog])
  const zone=Intl.DateTimeFormat().resolvedOptions().timeZone
  const [from,setFrom]=useState(()=>mondayOf(time.dateAt(now,zone),time)),[until,setUntil]=useState(()=>time.addDays(mondayOf(time.dateAt(now,zone),time),6))
  const [activity,setActivity]=useState(''),[page,setPage]=useState(1),[form,setForm]=useState<EntryRequest>()
  const disabled=loading||!catalog||!!status.conflict||status.local==='error'||status.phase==='error'&&['invalid','unsupported','ambiguous'].includes(status.errorCode??'')
  const all=useMemo(()=>timeEntries(records).sort((a,b)=>Date.parse(String(b.payload.startedAt))-Date.parse(String(a.payload.startedAt))||a.id.localeCompare(b.id)),[records])
  let error='',rows=all.filter(r=>!activity||r.payload.activityId===activity)
  try{time.date(from);time.date(until);if(until<from)throw Error('O fim do período deve ser igual ou posterior ao início.');const low=Date.parse(time.resolve(from,'00:00',zone).instant),high=Date.parse(time.resolve(time.addDays(until,1),'00:00',zone).instant);rows=rows.filter(r=>Date.parse(String(r.payload.startedAt))<high&&(r.payload.endedAt===null?Math.max(Date.parse(now),Date.parse(String(r.payload.startedAt))):Date.parse(String(r.payload.endedAt)))>low)}catch(cause){error=cause instanceof Error?cause.message:'Período inválido.';rows=[]}
  const pages=Math.max(1,Math.ceil(rows.length/20)),current=Math.min(page,pages),visible=rows.slice((current-1)*20,current*20)
  const activities=Object.values(records).filter(r=>r.kind==='activity'&&!r.deleted)
  return <section className="connection-card entries-page" aria-label="Apontamentos reais"><h2 id="entries-heading" tabIndex={-1}>Apontamentos</h2>
    {catalog&&<ExecutionSummary records={records} now={now} disabled={disabled} onOpen={setForm}/>}
    {loading&&!catalog?<p role="status">Carregando apontamentos…</p>:!catalog?<p>Ative ou recupere o armazenamento em <Link to="/time-tracker/sync">Sincronização</Link> para registrar execuções.</p>:<p>{status.pending?`Salvo neste dispositivo · ${status.pending} alteração(ões) aguardando o Drive.`:status.phase==='synced'?'Dados conferidos no Drive.':'Dados disponíveis neste dispositivo.'}{!status.connected&&' Drive desconectado.'} <Link to="/time-tracker/sync">Ver sincronização</Link></p>}
    {status.conflict&&<p role="alert">Resolva o conflito em Sincronização antes de alterar os apontamentos. As cópias foram preservadas.</p>}
    {status.phase==='error'&&<p role="alert">{status.message}</p>}
    <div className="catalog-actions"><button className="action-primary" disabled={disabled||!activities.some(a=>a.payload.status==='Active')} onClick={e=>setForm({action:'start',opener:e.currentTarget})}>Iniciar atividade</button><button disabled={disabled||!activities.some(a=>a.payload.status==='Active')} onClick={e=>setForm({action:'createClosed',opener:e.currentTarget})}>Registrar intervalo retroativo</button></div>
    <div className="catalog-filters"><label>Período inicial<input type="date" min="0002-01-01" max="9998-12-30" value={from} onChange={e=>{setFrom(e.target.value);setPage(1)}}/></label><label>Período final<input type="date" min="0002-01-01" max="9998-12-30" value={until} onChange={e=>{setUntil(e.target.value);setPage(1)}}/></label><label>Filtrar atividade<select value={activity} onChange={e=>{setActivity(e.target.value);setPage(1)}}><option value="">Todas</option>{activities.map(a=><option key={a.id} value={a.id}>{String(a.payload.name)}</option>)}</select></label></div>
    {error&&<p role="alert">{error}</p>}
    <div className="catalog-table-wrap"><table className="catalog-table"><caption className="sr-only">Histórico de apontamentos por interseção com o período</caption><thead><tr><th>Atividade</th><th>Intervalo real e duração</th><th>Vínculo</th><th>Ações</th></tr></thead><tbody>{visible.map(row=>{const p=entryData(row),name=String(records[`activity:${p.activityId}`]?.payload.name);return <tr key={row.id}><td data-label="Atividade"><strong>{name}</strong></td><td data-label="Intervalo">{entryLabel(row,zone,now)}</td><td data-label="Vínculo">{p.occurrenceRef?'Ocorrência planejada':'Espontâneo'}</td><td data-label="Ações"><div className="catalog-actions">{p.endedAt===null?<button disabled={disabled} onClick={e=>setForm({action:'stop',entry:row,opener:e.currentTarget})}>Finalizar {name}</button>:<button disabled={disabled||records[`activity:${p.activityId}`]?.payload.status!=='Active'} onClick={e=>setForm({action:'start',activityId:p.activityId,ref:p.occurrenceRef,opener:e.currentTarget})}>Retomar {name}</button>}<button disabled={disabled} onClick={e=>setForm({action:'correct',entry:row,opener:e.currentTarget})}>Corrigir {name}</button><button className="action-danger" disabled={disabled} onClick={e=>setForm({action:'delete',entry:row,opener:e.currentTarget})}>Excluir {name}</button></div></td></tr>})}{!rows.length&&<tr><td colSpan={4}>Nenhum apontamento neste período.</td></tr>}</tbody></table></div>
    <nav className="catalog-pagination" aria-label="Paginação de apontamentos"><span>{rows.length} registros · 20 por página</span><div><button disabled={current===1} onClick={()=>setPage(current-1)}>Anterior</button><span> Página {current} de {pages} </span><button disabled={current===pages} onClick={()=>setPage(current+1)}>Próxima</button></div></nav>
    {form&&catalog&&<EntryEditor request={form} onClose={()=>setForm(undefined)}/>}
  </section>
}
