import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { useHub } from '../../shared/session/hooks'
import { formatDate, formatDateTime, timeZoneLabel, timeZoneOptions } from '../../shared/presentation/date-time'
import { equal, type RecordVersion } from './domain/model'
import { associationKey, entryData, occurrenceCandidates, type Association } from './domain/tracking'
import { refKey, type OccurrenceRef } from './domain/scheduling'
import type { TrackingCommand } from './application/tracking'
import { entryLabel } from './tracking-view'
import './calendar/calendar.css'

export interface EntryRequest { action: 'start' | 'stop' | 'createClosed' | 'correct' | 'delete'; entry?: RecordVersion; activityId?: string; ref?: OccurrenceRef; opener?: HTMLElement }
interface InputTime { date: string; time: string; offset: string; original: string; dirty: boolean }
const titles = { start:'Iniciar atividade', stop:'Finalizar apontamento', createClosed:'Registrar intervalo retroativo', correct:'Corrigir apontamento', delete:'Excluir apontamento' }
export function EntryEditor({ request, onClose }: { request: EntryRequest; onClose: () => void }) {
  const hub=useHub(),controller=hub.timeTracker,time=hub.civilTime
  const status=useSyncExternalStore(controller.subscribe,controller.getSnapshot)
  const catalog=controller.getCatalog()
  const [baseline,setBaseline]=useState(()=>catalog!)
  const [zone,setZone]=useState(()=>Intl.DateTimeFormat().resolvedOptions().timeZone)
  const [openedAt]=useState(()=>new Date().toISOString()),[opener]=useState(()=>request.opener??document.activeElement as HTMLElement)
  const row=request.entry,creating=request.action==='start'||request.action==='createClosed'
  const [activityId,setActivityId]=useState(()=>String(request.activityId??row?.payload.activityId??Object.values(baseline.records).find(r=>r.kind==='activity'&&!r.deleted&&r.payload.status==='Active')?.id??''))
  const input=(instant:string,zoneValue=zone):InputTime=>({...time.at(instant,zoneValue),original:instant,dirty:false})
  const [start,setStart]=useState(()=>input(String(row?.payload.startedAt??openedAt)))
  const [end,setEnd]=useState(()=>input(String(row?.payload.endedAt??openedAt)))
  const [startNow,setStartNow]=useState(request.action==='start'),[endNow,setEndNow]=useState(request.action==='stop')
  const [selection,setSelection]=useState(request.ref?refKey(request.ref):'auto')
  const [error,setError]=useState(''),[busy,setBusy]=useState(false)
  const [deleteAcknowledged,setDeleteAcknowledged]=useState(false)
  const [review,setReview]=useState<{command:TrackingCommand;candidate:RecordVersion}>()
  const dialog=useRef<HTMLDialogElement>(null),heading=useRef<HTMLHeadingElement>(null)
  useEffect(()=>{const node=dialog.current;node?.showModal?.();heading.current?.focus();return()=>{node?.close?.()}},[])
  const zones=useMemo(()=>timeZoneOptions(zone),[zone])
  const activities=Object.values(baseline.records).filter(r=>r.kind==='activity'&&!r.deleted&&(r.payload.status==='Active'||r.id===activityId))
  const disabled=!catalog||!!status.conflict||status.local==='error'||status.phase==='error'&&['invalid','unsupported','ambiguous'].includes(status.errorCode??'')
  const changed=!!catalog&&(catalog.documentId!==baseline.documentId||!equal(catalog.records,baseline.records))
  function instant(value:InputTime) {
    if(!value.dirty)return value.original
    const choices=time.factual(value.date,value.time,zone)
    if(!choices.length)throw Error('Horário inexistente neste fuso. Corrija a data ou hora.')
    if(choices.length>1&&!value.offset)throw Error('Horário repetido: escolha explicitamente o offset de início/fim.')
    const selected=choices.length===1?choices[0]:choices.find(c=>c.offset===value.offset)
    if(!selected)throw Error('Escolha um offset válido para o horário repetido.')
    return selected.instant
  }
  let candidates:ReturnType<typeof occurrenceCandidates>=[]
  if(creating){try{candidates=occurrenceCandidates(baseline.records,activityId,startNow?openedAt:instant(start),time)}catch{/* Incomplete input is validated on review. */}}
  function close(){dialog.current?.close?.();onClose();if(opener?.isConnected)opener.focus();else (document.getElementById('entries-heading')??document.getElementById('calendar-heading'))?.focus()}
  function modify(which:'start'|'end',patch:Partial<InputTime>){const set=which==='start'?setStart:setEnd;set(value=>({...value,...patch,offset:'',dirty:true}));setReview(undefined);setError('')}
  function changeZone(value:string){try{const a=instant(start),b=instant(end);setStart(input(a,value));setEnd(input(b,value));setZone(value);setReview(undefined);setError('')}catch(cause){setError(cause instanceof Error?cause.message:'Confira os horários antes de trocar de fuso.')}}
  function command():TrackingCommand {
    if(request.action==='delete')return {action:'delete',id:row!.id,confirmed:true}
    if(creating){
      const ref=selection===refKey(request.ref??{scheduleId:'',ruleId:'',nominalDate:''})?request.ref:candidates.find(o=>o.key===selection)?.ref
      const association:Association=selection==='auto'?{mode:'auto'}:selection==='spontaneous'?{mode:'spontaneous'}:ref?{mode:'explicit',ref}:(()=>{throw Error('Escolha uma ocorrência válida ou registre como espontâneo.')})()
      return {action:request.action as 'start'|'createClosed',activityId,...(!startNow?{startedAt:instant(start)}:{}),...(request.action==='createClosed'?{endedAt:instant(end)}:{}),association}
    }
    return {action:request.action as 'stop'|'correct',id:row!.id,startedAt:instant(start),...(request.action==='stop'?(endNow?{}:{endedAt:instant(end)}):row!.payload.endedAt!==null?{endedAt:instant(end)}:{})}
  }
  function preview(){try{if(changed)throw Error('Os dados mudaram. Revise o rascunho com a base atual.');const c=command(),candidate=hub.tracking.prepare(c,baseline.records);if('activityId'in c)c.reviewedAssociation=associationKey(entryData(candidate).occurrenceRef);setReview({command:c,candidate});setError('')}catch(cause){setError(cause instanceof Error?cause.message:'Não foi possível revisar.');heading.current?.focus()}}
  async function save(){if(!review||busy)return;setBusy(true);setError('');try{await hub.tracking.execute(review.command,baseline.revision,baseline);close()}catch(cause){setError(cause instanceof Error?cause.message:'Não foi possível salvar.');setReview(undefined);heading.current?.focus()}finally{setBusy(false)}}
  function fields(which:'start'|'end',value:InputTime){
    let choices:{instant:string;offset:string}[]=[]
    try{choices=time.factual(value.date,value.time,zone)}catch{/* Invalid fields are handled on submit. */}
    const label=which==='start'?'início':'fim'
    return <div className="entry-time-fields"><label>Data de {label}<input type="date" required min="0002-01-01" max="9998-12-31" value={value.date} onChange={e=>modify(which,{date:e.target.value})} aria-describedby="entry-error"/></label><label>Hora de {label}<input type="time" step={60} required value={value.time} onChange={e=>modify(which,{time:e.target.value})} aria-describedby="entry-error"/></label>{choices.length>1&&<label>Offset de {label}<select value={value.offset} required onChange={e=>{const set=which==='start'?setStart:setEnd;set({...value,offset:e.target.value,dirty:true});setReview(undefined)}}><option value="">Escolha o horário repetido</option>{choices.map(c=><option key={c.offset} value={c.offset}>UTC{c.offset} · {formatDateTime(c.instant,'UTC')} UTC</option>)}</select></label>}</div>
  }
  return <dialog ref={dialog} className="schedule-dialog entry-dialog" aria-labelledby="entry-editor-title" onCancel={e=>{e.preventDefault();if(!busy)close()}} onKeyDown={e=>{
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();if(!busy)close()}
    if(e.key==='Tab'){const nodes=[...e.currentTarget.querySelectorAll<HTMLElement>('input:not(:disabled),select:not(:disabled),button:not(:disabled),a[href]')].filter(n=>n.getClientRects().length>0);const first=nodes[0],last=nodes.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus()}}
  }}><form className="catalog-form schedule-form" aria-label="Formulário de apontamento" onSubmit={e=>{e.preventDefault();if(review)void save();else preview()}}>
    <h3 id="entry-editor-title" ref={heading} tabIndex={-1}>{titles[request.action]}</h3>
    <p>Registre o que aconteceu. O planejamento será preservado.</p>
    <fieldset disabled={busy||!!review}><legend>{request.action==='delete'?'Primeira confirmação':'Dados reais'}</legend>
      <label>Atividade do apontamento<select required disabled={!creating} value={activityId} onChange={e=>{setActivityId(e.target.value);setSelection('auto');setReview(undefined)}}><option value="" disabled>Escolha uma atividade existente</option>{activities.map(a=><option key={a.id} value={a.id}>{String(a.payload.name)}{a.payload.status==='Completed'?' · Concluída':''}</option>)}</select></label>
      {request.action==='delete'?<><p>{row&&entryLabel(row,zone,openedAt)}</p><p>A remoção será sincronizada e manterá informação de recuperação. {row?.payload.endedAt===null?'O apontamento deixará de estar em andamento após confirmar.':''}</p><label><input type="checkbox" required checked={deleteAcknowledged} onChange={e=>setDeleteAcknowledged(e.target.checked)}/>Confirmo que desejo excluir este apontamento.</label></>:<>
        <label>Fuso dos horários<select value={zone} onChange={e=>changeZone(e.target.value)}>{zones.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select></label>
        {request.action==='start'&&<label><input type="checkbox" checked={startNow} onChange={e=>setStartNow(e.target.checked)}/>Início agora, no instante da confirmação</label>}
        {!startNow&&fields('start',start)}
        {request.action==='stop'&&<label><input type="checkbox" checked={endNow} onChange={e=>setEndNow(e.target.checked)}/>Fim agora, no instante da confirmação</label>}
        {(request.action==='createClosed'||request.action==='correct'&&row?.payload.endedAt!==null||request.action==='stop'&&!endNow)&&fields('end',end)}
        {request.action==='correct'&&row?.payload.endedAt===null&&<p>Este apontamento está em andamento. Use Finalizar para informar o fim.</p>}
        {creating&&<><label>Vínculo com planejamento<select value={selection} onChange={e=>setSelection(e.target.value)}><option value="auto">Associar automaticamente quando inequívoco</option><option value="spontaneous">Registrar como espontâneo</option>{request.ref&&!candidates.some(o=>o.key===refKey(request.ref!))&&<option value={refKey(request.ref)}>Ocorrência selecionada · {formatDate(request.ref.nominalDate)}</option>}{candidates.map(o=><option key={o.key} value={o.key}>{formatDate(o.date)} · {o.startTime?`${o.startTime}–${o.endTime}`:'Tarefa diária'} · {timeZoneLabel(o.zone)}</option>)}</select></label><p>{candidates.length} ocorrência(s) candidata(s). Na dúvida, escolha uma ou registre como espontâneo.</p></>}
      </>}
    </fieldset>
    {review&&<section aria-label="Revisão do apontamento"><h4>{request.action==='delete'?'Segunda confirmação de exclusão':'Revise antes de confirmar'}</h4><p><strong>{String(baseline.records[`activity:${activityId}`]?.payload.name)}</strong></p><p>{entryLabel(review.candidate,zone,openedAt)}</p>{request.action!=='delete'&&<p>{review.candidate.payload.occurrenceRef?'Vinculado à ocorrência planejada.':'Execução espontânea, sem vínculo com planejamento.'}</p>}{(startNow||endNow)&&request.action!=='delete'&&<p>O campo Agora usará o instante da confirmação. Se isso mudar o vínculo, será preciso revisar novamente.</p>}{request.action==='delete'&&<p>Confirme novamente para remover o apontamento da consulta. As cópias de recuperação serão preservadas.</p>}</section>}
    <p id="entry-error" role={error?'alert':undefined}>{error}</p>
    {changed&&<p role="alert">Os registros da base mudaram. Revise antes de confirmar.</p>}
    {changed&&catalog&&<button type="button" disabled={busy} onClick={()=>{setBaseline(catalog);setReview(undefined);setDeleteAcknowledged(false);setError('')}}>Recarregar base para revisar o rascunho</button>}
    <div className="catalog-actions"><button type="submit" className={request.action==='delete'?'action-danger':'action-primary'} disabled={busy||disabled||!activityId}>{busy?'Salvando…':review?(request.action==='delete'?'Confirmar exclusão':'Confirmar apontamento'):(request.action==='delete'?'Continuar exclusão':'Revisar apontamento')}</button>{review&&<button type="button" disabled={busy} onClick={()=>setReview(undefined)}>Voltar ao formulário</button>}<button type="button" disabled={busy} onClick={close}>Cancelar</button></div>
  </form></dialog>
}
