import { ReportsPage } from './ReportsPage'
import { formatDateTime } from '../../shared/presentation/date-time'
import { CalendarPage } from './CalendarPage'
import { QuickActionsPanel } from './QuickActionsPanel'
import { EntriesPage } from './EntriesPage'
import { entryLabel } from './tracking-view'
import { ScheduleManager } from './ScheduleManager'
import { ActivityCatalog } from './ActivityCatalog'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { Link, NavLink, Navigate, Route, Routes, useMatch } from 'react-router-dom'
import { useAuth, useHub } from '../../shared/session/hooks'
import { DriveFileLink } from '../../shared/components/DriveFileLink'
import type { Conflict } from './application/ports'
import type { RecordVersion } from './domain/model'
import { favoriteIds } from './domain/quick-actions'
const describe = (record?:RecordVersion, records?:Record<string,RecordVersion>):string => {
  if(record?.kind==='quick-action-preferences') {
    const ids=records?favoriteIds({...records,[`quick-action-preferences:${record.id}`]:record}):[]
    return ids.length?ids.map((id,index)=>{const activity=records?.[`activity:${id}`];return `${index+1}. ${activity?.payload.name??'Atividade indisponível'} · ${records?.[`category:${activity?.payload.categoryId}`]?.payload.name??'Categoria indisponível'}${activity?.deleted||activity?.payload.status!=='Active'?' (indisponível)':''}`}).join(' → '):'Nenhuma favorita configurada'
  }
  return !record?'Ausente':record.kind==='time-entry'?`${record.deleted?'Excluído · ':''}${records?.[`activity:${record.payload.activityId}`]?.payload.name??'Atividade'} · ${entryLabel(record,Intl.DateTimeFormat().resolvedOptions().timeZone)} · UTC: ${record.payload.startedAt} / ${record.payload.endedAt??'Em andamento'}`:record.deleted?'Excluído':Object.entries(record.payload).map(([key,value])=>`${({name:'Nome',categoryId:'Categoria',activityId:'Atividade',startedAt:'Início',endedAt:'Fim',status:'Estado',criterion:'Critério',modality:'Modalidade'} as Record<string,string>)[key]??key}: ${value===null?'Em aberto':typeof value==='object'?'Informação vinculada':String(value)}`).join(' · ')
}
function ConflictPanel({conflict}:{conflict:Conflict}) {
  const controller=useHub().timeTracker
  const [choices,setChoices]=useState<Record<string,'local'|'remote'|'remove'>>({})
  const [preview,setPreview]=useState(false)
  const [confirmDelete,setConfirmDelete]=useState(false)
  const [error,setError]=useState('')
  const removesEntry=conflict.keys.some(key=>{
    const choice=choices[key]
    const selected=choice==='local'?conflict.local.records[key]:choice==='remote'?conflict.remote.document.records[key]:undefined
    return !!choice && (!selected||selected.deleted) && (conflict.local.records[key]??conflict.remote.document.records[key])?.kind==='time-entry'
  })
  return <section className="connection-card" aria-label="Resolver conflito de sincronização">
    <h2>Revisar versões em conflito</h2><p>{conflict.message} As cópias continuam preservadas neste dispositivo.</p>
    {conflict.keys.map((key,index)=><fieldset key={key} disabled={preview}>
      <legend>Registro {index+1}</legend>
      <p>Este dispositivo: {describe(conflict.local.records[key],conflict.local.records)}</p><p>Drive: {describe(conflict.remote.document.records[key],conflict.remote.document.records)}</p>
      <label>Versão a manter <select value={choices[key]??''} onChange={event=>setChoices({...choices,[key]:event.target.value as 'local'|'remote'|'remove'})}><option value="" disabled>Escolha uma versão</option><option value="local">Este dispositivo</option><option value="remote">Drive</option><option value="remove">{(conflict.local.records[key]??conflict.remote.document.records[key])?.kind==='quick-action-preferences'?'Esvaziar favoritas':'Excluir este registro'}</option></select></label>
    </fieldset>)}
    {error&&<p role="alert">{error}</p>}
    {!preview?<button disabled={conflict.keys.some(key=>!choices[key])} onClick={()=>{setPreview(true);setError('')}}>Revisar seleção</button>:<>
      <p>Confirme a seleção acima. Alterações independentes serão preservadas. Registros excluídos permanecerão nas cópias de recuperação.</p>
      {removesEntry&&<label><input type="checkbox" checked={confirmDelete} onChange={event=>setConfirmDelete(event.target.checked)}/>Confirmo novamente a exclusão dos apontamentos selecionados.</label>}
      <button disabled={removesEntry&&!confirmDelete} onClick={()=>{void controller.resolve(choices,confirmDelete).catch(error=>setError(error instanceof Error?error.message:'Não foi possível aplicar a seleção.'))}}>Confirmar resolução</button>
      <button onClick={()=>{setPreview(false);setConfirmDelete(false);setError('')}}>Cancelar</button>
    </>}
    <p>Você pode sair desta página e resolver depois. Nenhuma escolha é aplicada antes da confirmação.</p>
  </section>
}
export function TimeTrackerPage() {
  const controller=useHub().timeTracker
  const auth=useAuth()
  const isCalendar=!!useMatch('/time-tracker/calendar')
  const [loading,setLoading]=useState(true)
  const state=useSyncExternalStore(controller.subscribe,controller.getSnapshot)
  useEffect(()=>{let active=true;void controller.activate().finally(()=>{if(active)setLoading(false)});return()=>{active=false;controller.deactivate()}},[controller])
  return <section className="connection-page time-tracker-page"><div className="page-heading"><p className="eyebrow">SEU ESPAÇO PESSOAL</p><h1>Time Tracker</h1><p className="page-description">Organize suas atividades, planeje a rotina e acompanhe a sincronização dos seus dados.</p></div>
    <nav className="tracker-submenu" aria-label="Seções do Time Tracker">
      <NavLink to="/time-tracker/calendar">Calendário</NavLink>
      <NavLink to="/time-tracker/reports">Relatórios</NavLink>
      <NavLink to="/time-tracker/entries">Apontamentos</NavLink>
      <NavLink to="/time-tracker/activities">Atividades</NavLink>
      <NavLink to="/time-tracker/categories">Categorias</NavLink>
      <NavLink to="/time-tracker/schedules">Planejamentos</NavLink>
      <NavLink to="/time-tracker/sync">Sincronização</NavLink>
    </nav>
    {!isCalendar&&<QuickActionsPanel loading={loading} key={`quick-actions-${auth.identity?.googleId}`}/>}
    <Routes>
      <Route index element={<Navigate to="/time-tracker/calendar" replace/>}/>
      <Route path="calendar" element={<CalendarPage loading={loading} key={`calendar-${auth.identity?.googleId}`}/>}/>
      <Route path="reports" element={<ReportsPage loading={loading} key={`reports-${auth.identity?.googleId}`}/>}/>
      <Route path="entries" element={<EntriesPage loading={loading} key={`entries-${auth.identity?.googleId}`}/>}/>
      <Route path="activities" element={<ActivityCatalog key={`activities-${auth.identity?.googleId}`} mode="activity"/>}/>
      <Route path="categories" element={<ActivityCatalog key={`categories-${auth.identity?.googleId}`} mode="category"/>}/>
      <Route path="schedules" element={<ScheduleManager key={`schedules-${auth.identity?.googleId}`}/>}/>
      <Route path="sync" element={<><h2>Sincronização</h2>
    <section className="connection-card" aria-label="Armazenamento do Time Tracker"><h2>Seus dados de tempo</h2>
      <p role={state.phase==='error'||state.phase==='conflict'?'alert':'status'}>{state.message}</p>
      {state.local==='ready'&&<p>Salvo neste dispositivo.{state.pending>0?' Há alterações aguardando confirmação no Drive.':''}</p>}
      {!state.connected&&<p>Drive desconectado. <Link to="/connection">Abrir Conexão</Link> para autorizar a mesma conta.</p>}
      <div className="connection-actions">
        {state.canInitialize&&<button onClick={()=>void controller.initialize()}>Ativar armazenamento do Time Tracker</button>}
        {state.connected&&<button disabled={state.phase==='syncing'||!!state.conflict} onClick={()=>void controller.retry()}>{state.phase==='error'?'Tentar novamente':'Conferir sincronização'}</button>}
      </div>
      {state.snapshot&&<DriveFileLink fileId={state.snapshot.fileId} webViewLink={state.snapshot.webViewLink}>Abrir documento do Time Tracker</DriveFileLink>}
      {state.lastRemoteReadAt&&<p>Última leitura do Drive: <time dateTime={state.lastRemoteReadAt}>{formatDateTime(state.lastRemoteReadAt)}</time></p>}
      {state.lastConfirmedAt&&<p>Última gravação confirmada: <time dateTime={state.lastConfirmedAt}>{formatDateTime(state.lastConfirmedAt)}</time></p>}
    </section>
    {state.conflict&&<ConflictPanel key={state.conflict.remote.document.revision} conflict={state.conflict}/>}
    <p className="page-description">Os dados são salvos neste navegador e sincronizados com autorização válida enquanto este módulo está aberto. Antes de trocar de dispositivo, aguarde a confirmação no Drive e confira a sincronização no próximo. Após recarregar, reconecte o Drive. Use o Calendário para planejar a rotina e Apontamentos para registrar e corrigir a execução real.</p>
      </>}/>
      <Route path="*" element={<Navigate to="/time-tracker/calendar" replace/>}/>
    </Routes>
    {isCalendar&&<QuickActionsPanel loading={loading} key={`quick-actions-${auth.identity?.googleId}`}/>}
  </section>
}
