import { useState } from 'react'
import { useHub } from '../../shared/session/hooks'
import type { QuickBase } from './application/quick-actions'
import { executable, favoriteIds } from './domain/quick-actions'

export function QuickFavorites({ baseline, disabled, onExecute }: { baseline: QuickBase; disabled: boolean; onExecute: (id: string, opener: HTMLElement) => void }) {
  const hub = useHub(), records = baseline.records, ids = favoriteIds(records)
  const [manage, setManage] = useState(false), [search, setSearch] = useState(''), [page, setPage] = useState(1), [busy, setBusy] = useState(false), [error, setError] = useState('')
  const listed = manage ? ids : ids.filter(id => executable(records[`activity:${id}`]))
  const pages = Math.max(1, Math.ceil(listed.length / 20)), current = Math.min(page, pages)
  const candidates = Object.values(records).filter(row => row.kind === 'activity' && executable(row) && !ids.includes(row.id) && String(row.payload.name).toLocaleLowerCase('pt-BR').includes(search.toLocaleLowerCase('pt-BR')))
  const [addPage, setAddPage] = useState(1), addPages = Math.max(1, Math.ceil(candidates.length / 20)), currentAdd = Math.min(addPage, addPages)
  async function save(next: string[], moveTo?: number) {
    if (busy) return
    setBusy(true); setError('')
    try { await hub.quickActions.favorites(next, baseline); if (moveTo !== undefined) setPage(Math.floor(moveTo / 20) + 1) }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Não foi possível salvar favoritas.') }
    finally { setBusy(false) }
  }
  function move(index: number, offset: number) { const next = [...ids], target = index + offset; [next[index], next[target]] = [next[target], next[index]]; void save(next, target) }
  return <section className="quick-favorites" aria-label="Atividades favoritas">
    <header><h3>Favoritas</h3><button aria-expanded={manage} onClick={() => { setManage(!manage); setPage(1) }}>{manage ? 'Concluir gerenciamento' : 'Gerenciar favoritas'}</button></header>
    {error && <p role="alert">{error}</p>}
    {!listed.length && <p>{manage ? 'Nenhuma favorita configurada.' : 'Escolha suas atividades frequentes em Gerenciar favoritas.'}</p>}
    <ul className="quick-list">{listed.slice((current - 1) * 20, current * 20).map(id => {
      const activity = records[`activity:${id}`], available = executable(activity), title = String(activity?.payload.name ?? 'Atividade indisponível'), index = ids.indexOf(id)
      return <li key={id}><div><strong>{title}</strong><small>{String(records[`category:${activity?.payload.categoryId}`]?.payload.name ?? 'Categoria indisponível')}{!available && ' · Indisponível'}</small></div>
        {manage ? <div className="quick-order"><button disabled={disabled || busy || index === 0} aria-label={`Mover ${title} para cima`} onClick={() => move(index, -1)}>↑</button><button disabled={disabled || busy || index === ids.length - 1} aria-label={`Mover ${title} para baixo`} onClick={() => move(index, 1)}>↓</button><button disabled={disabled || busy} aria-label={`Remover favorita ${title}`} onClick={() => void save(ids.filter(value => value !== id))}>Remover</button></div>
          : <button disabled={disabled} aria-label={`Executar favorita ${title}`} onClick={e => onExecute(id, e.currentTarget)}>Executar</button>}
      </li>
    })}</ul>
    {pages > 1 && <nav aria-label="Paginação de favoritas"><button disabled={current === 1} onClick={() => setPage(current - 1)}>Favoritas anteriores</button><span>Página {current} de {pages}</span><button disabled={current === pages} onClick={() => setPage(current + 1)}>Próximas favoritas</button></nav>}
    {manage && <section aria-label="Adicionar favoritas"><label>Buscar atividade para favoritar<input type="search" value={search} onChange={e => { setSearch(e.target.value); setAddPage(1) }}/></label>
      <ul className="quick-list">{candidates.slice((currentAdd - 1) * 20, currentAdd * 20).map(row => <li key={row.id}><span>{String(row.payload.name)} · {String(records[`category:${row.payload.categoryId}`]?.payload.name)}</span><button disabled={disabled || busy} aria-label={`Favoritar ${row.payload.name}`} onClick={() => void save([...ids, row.id])}>Favoritar</button></li>)}</ul>
      {!candidates.length && <p>Nenhuma atividade disponível para adicionar.</p>}
      {addPages > 1 && <nav aria-label="Paginação de atividades para favoritar"><button disabled={currentAdd === 1} onClick={() => setAddPage(currentAdd - 1)}>Atividades anteriores</button><span>Página {currentAdd} de {addPages}</span><button disabled={currentAdd === addPages} onClick={() => setAddPage(currentAdd + 1)}>Mais atividades</button></nav>}
      <p>A ordem é manual, sem limite fixo. Remover uma favorita preserva atividade e histórico.</p>
    </section>}
  </section>
}
