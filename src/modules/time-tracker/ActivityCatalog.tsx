import { Link } from 'react-router-dom'
import { useRef, useState, useSyncExternalStore } from 'react'
import { useHub } from '../../shared/session/hooks'
import type { CatalogCommand } from './application/activities'
import type { ActivityFields } from './domain/activities'
import type { RecordVersion, Document } from './domain/model'
export function ActivityCatalog({mode}:{mode:'activity'|'category'}) {
  const hub=useHub(), controller=hub.timeTracker
  const status=useSyncExternalStore(controller.subscribe,controller.getSnapshot)
  const catalog=controller.getCatalog()
  const [search,setSearch]=useState(''),[page,setPage]=useState(1)
  const [filter,setFilter]=useState('Active'),[category,setCategory]=useState('')
  const [form,setForm]=useState<{kind:'activity'|'category';row?:RecordVersion;originId?:string;revision:number;baseline:Pick<Document,'documentId'|'records'>;action:'save'|'delete'|'complete'|'reactivate'}>()
  const [name,setName]=useState(''),[categoryId,setCategoryId]=useState(''),[criterion,setCriterion]=useState<'Duration'|'Frequency'>('Duration')
  const [modality,setModality]=useState<'Daily Task'|'Time Block'>('Daily Task'),[flexibility,setFlexibility]=useState<'Fixed'|'Flexible'>('Flexible')
  const [error,setError]=useState(''),[busy,setBusy]=useState(false)
  const opener=useRef<HTMLElement|null>(null),nameRef=useRef<HTMLInputElement|null>(null)
  const rows=Object.values(catalog?.records??{}).filter(r=>!r.deleted)
  const categories=rows.filter(r=>r.kind==='category').sort((a,b)=>String(a.payload.name).localeCompare(String(b.payload.name),'pt-BR')||a.id.localeCompare(b.id))
  const activities=rows.filter(r=>r.kind==='activity'&&r.payload.status===filter&&(!category||r.payload.categoryId===category)).sort((a,b)=>String(a.payload.name).localeCompare(String(b.payload.name),'pt-BR')||a.id.localeCompare(b.id))
  const filtered=(mode==='category'?categories:activities).filter(row=>String(row.payload.name).toLocaleLowerCase('pt-BR').includes(search.trim().toLocaleLowerCase('pt-BR')))
  const pages=Math.max(1,Math.ceil(filtered.length/20)),currentPage=Math.min(page,pages)
  const visible=filtered.slice((currentPage-1)*20,currentPage*20)
  const disabled=!catalog||!!status.conflict||status.local==='error'||(status.phase==='error'&&['invalid','unsupported','ambiguous'].includes(status.errorCode??''))
  function open(kind:'activity'|'category',action:'save'|'delete'|'complete'|'reactivate',row?:RecordVersion,derived=false) {
    if(!catalog) return
    opener.current=document.activeElement as HTMLElement
    setForm({kind,action,row:derived?undefined:row,originId:derived?row?.id:undefined,revision:catalog.revision,baseline:{documentId:catalog.documentId,records:catalog.records}})
    setName(String(row?.payload.name??''));setCategoryId(String(row?.payload.categoryId??categories[0]?.id??''));setCriterion(row?.payload.criterion==='Frequency'?'Frequency':'Duration');setModality(row?.payload.modality==='Time Block'?'Time Block':'Daily Task');setFlexibility(row?.payload.flexibility==='Fixed'?'Fixed':'Flexible');setError('')
  }
  function close(){setForm(undefined);setError('');opener.current?.focus()}
  async function submit() {
    if(!form||busy) return
    setBusy(true);setError('')
    try {
      const fields:ActivityFields={name,categoryId,criterion,...(modality==='Time Block'?{modality,flexibility}:{modality})}
      const command:CatalogCommand=form.action==='save'?{action:'save',kind:form.kind,id:form.row?.id,originId:form.originId,fields:form.kind==='category'?{name}:fields}:{action:form.action,kind:form.kind,id:form.row!.id}
      await hub.activities.execute(command,form.revision,form.baseline);close()
    }catch(cause){setError(cause instanceof Error?cause.message:'Não foi possível salvar.');nameRef.current?.focus()}finally{setBusy(false)}
  }
  return <section className="connection-card" aria-label="Gerenciamento de atividades">
    <h2>{mode==='activity'?'Atividades':'Categorias'}</h2>
    {catalog&&<p className="catalog-save-status">{status.pending?`Salvo neste dispositivo · ${status.pending} alteração(ões) pendente(s).`:status.phase==='synced'?'Dados conferidos no Drive.':'Dados disponíveis neste dispositivo.'}</p>}
    {!catalog&&<p>Ative ou recupere o armazenamento em <Link to="/time-tracker/sync">Abrir Sincronização</Link> para começar a cadastrar.</p>}
    <div className="catalog-toolbar"><label>Buscar por nome <input type="search" value={search} onChange={e=>{setSearch(e.target.value);setPage(1)}} placeholder="Digite para filtrar"/></label><button className="action-primary" disabled={disabled||(mode==='activity'&&!categories.length)} onClick={()=>open(mode,'save')}>{mode==='activity'?'Nova atividade':'Nova categoria'}</button></div>
    {mode==='activity'&&<div className="catalog-filters"><label>Estado <select value={filter} onChange={e=>{setFilter(e.target.value);setPage(1)}}><option value="Active">Ativas</option><option value="Completed">Concluídas</option></select></label><label>Categoria <select value={category} onChange={e=>{setCategory(e.target.value);setPage(1)}}><option value="">Todas</option>{categories.map(c=><option key={c.id} value={c.id}>{String(c.payload.name)}</option>)}</select></label></div>}
    {!categories.length&&catalog&&<p>Cadastre sua primeira categoria para organizar as atividades.</p>}
    <div className="catalog-table-wrap"><table className="catalog-table"><caption className="sr-only">{mode==='category'?'Categorias cadastradas':'Atividades cadastradas'}</caption><thead><tr><th scope="col">Nome</th>{mode==='activity'&&<><th scope="col">Categoria</th><th scope="col">Critério</th><th scope="col">Modalidade</th></>}<th scope="col">Ações</th></tr></thead><tbody>
      {visible.map(row=><tr key={row.id}><td data-label="Nome"><strong>{String(row.payload.name)}</strong></td>{mode==='activity'&&<><td data-label="Categoria">{String(categories.find(c=>c.id===row.payload.categoryId)?.payload.name??'Indisponível')}</td><td data-label="Critério">{row.payload.criterion==='Duration'?'Duração':'Frequência'}</td><td data-label="Modalidade">{row.payload.modality==='Time Block'?`Bloco de horário · ${row.payload.flexibility==='Fixed'?'Fixo':'Flexível'}`:'Tarefa diária'}</td></>}
      <td data-label="Ações"><div className="catalog-actions"><button aria-label={`Editar ${row.payload.name}`} disabled={disabled} onClick={()=>open(mode,'save',row)}>Editar</button>{mode==='activity'&&<><button className="action-success" aria-label={`${row.payload.status==='Active'?'Concluir':'Reativar'} ${row.payload.name}`} disabled={disabled} onClick={()=>open('activity',row.payload.status==='Active'?'complete':'reactivate',row)}>{row.payload.status==='Active'?'Concluir':'Reativar'}</button>{row.payload.status==='Completed'&&<button aria-label={`Criar a partir de ${row.payload.name}`} disabled={disabled} onClick={()=>open('activity','save',row,true)}>Criar relacionada</button>}</>}<button className="catalog-delete action-danger" aria-label={`Excluir ${row.payload.name}`} disabled={disabled} onClick={()=>open(mode,'delete',row)}>Excluir</button></div></td></tr>)}
      {!visible.length&&<tr><td colSpan={mode==='category'?2:5}>Nenhum registro encontrado.</td></tr>}
    </tbody></table></div>
    <nav className="catalog-pagination" aria-label="Paginação"><span>{filtered.length?`${(currentPage-1)*20+1}–${Math.min(currentPage*20,filtered.length)} de ${filtered.length}`:'0 registros'} · 20 por página</span><div><button disabled={currentPage===1} onClick={()=>setPage(currentPage-1)}>Anterior</button><span aria-live="polite"> Página {currentPage} de {pages} </span><button disabled={currentPage===pages} onClick={()=>setPage(currentPage+1)}>Próxima</button></div></nav>
    {form&&<form className="catalog-form" aria-label="Formulário de cadastro" onSubmit={e=>{e.preventDefault();void submit()}}><h3>{form.action==='save'?(form.originId?'Criar atividade relacionada':form.row?'Editar cadastro':'Novo cadastro'):'Confirmar ação'}</h3>
      {form.action==='save'?<><label>Nome <input ref={node=>{nameRef.current=node; if(node&&document.activeElement===opener.current) node.focus()}} value={name} onChange={e=>setName(e.target.value)} aria-describedby="catalog-help catalog-error"/></label><p id="catalog-help">Nome obrigatório, até 120 caracteres. Espaços extras serão removidos.</p>{form.kind==='activity'&&<><label>Categoria da atividade <select value={categoryId} onChange={e=>setCategoryId(e.target.value)}>{categories.map(c=><option key={c.id} value={c.id}>{String(c.payload.name)}</option>)}</select></label><label>Critério principal <select value={criterion} onChange={e=>setCriterion(e.target.value as 'Duration'|'Frequency')}><option value="Duration">Duração</option><option value="Frequency">Frequência</option></select></label><p>Duração destaca o tempo dedicado; frequência destaca apontamentos e dias de execução.</p><label>Modalidade <select disabled={!!form.row} value={modality} onChange={e=>setModality(e.target.value as 'Daily Task'|'Time Block')}><option value="Daily Task">Tarefa diária</option><option value="Time Block">Bloco de horário</option></select></label><p>A modalidade não pode mudar após o cadastro. Para corrigir, recrie quando permitido ou conclua e crie uma atividade relacionada.</p>{modality==='Time Block'&&<label>Flexibilidade <select value={flexibility} onChange={e=>setFlexibility(e.target.value as 'Fixed'|'Flexible')}><option value="Fixed">Fixo</option><option value="Flexible">Flexível</option></select></label>}</>}</>:<p>{form.action==='delete'?`Excluir ${form.row?.payload.name}? A exclusão só é permitida sem vínculos e será sincronizada.`:form.action==='complete'?`Concluir ${form.row?.payload.name}? O histórico será preservado e novos planejamentos e apontamentos exigirão reativação.`:`Reativar ${form.row?.payload.name}? A identidade e o histórico serão preservados.`}</p>}
      <p id="catalog-error" role={error?'alert':undefined}>{error}</p><div className="connection-actions"><button className={form.action==='delete'?'action-danger':'action-primary'} disabled={busy||disabled} type="submit">{busy?'Salvando…':form.action==='save'?'Salvar':'Confirmar'}</button><button disabled={busy} type="button" onClick={close}>Cancelar</button>{error&&catalog?.revision!==form.revision&&<button type="button" onClick={()=>setForm({...form,revision:catalog!.revision,baseline:{documentId:catalog!.documentId,records:catalog!.records}})}>Revisar com os dados atuais</button>}</div>
    </form>}
  </section>
}
