import { Link } from 'react-router-dom'
import type { RecordVersion } from './domain/model'
import { activeEntry } from './domain/tracking'
import type { EntryRequest } from './EntryEditor'
import { entryLabel } from './tracking-view'
export function ExecutionSummary({records,now,disabled,onOpen,onFinish}:{records:Record<string,RecordVersion>;now:string;disabled:boolean;onOpen:(request:EntryRequest)=>void;onFinish?:()=>void}) {
  const active=activeEntry(records),zone=Intl.DateTimeFormat().resolvedOptions().timeZone
  return <section className="execution-summary" aria-label="Execução atual"><h3>Em execução</h3>{active?<><strong>{String(records[`activity:${active.payload.activityId}`]?.payload.name)}</strong><p>{entryLabel(active,zone,now)}</p>{Date.parse(String(active.payload.startedAt))>Date.parse(now)&&<p role="alert">O início está à frente do relógio deste dispositivo. Confira o relógio antes de corrigir ou finalizar.</p>}<div className="catalog-actions"><button className="action-primary" disabled={disabled} onClick={e=>onFinish?onFinish():onOpen({action:'stop',entry:active,opener:e.currentTarget})}>Finalizar</button><button disabled={disabled} onClick={e=>onOpen({action:'correct',entry:active,opener:e.currentTarget})}>Corrigir início</button></div></>:<p>Nenhuma atividade em execução.</p>}<Link to="/time-tracker/entries">Ver apontamentos</Link></section>
}
