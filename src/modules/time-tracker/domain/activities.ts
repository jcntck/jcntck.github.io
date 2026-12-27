import { equal, StorageError, type RecordVersion, type Value } from './model'
export type ActivityFields = { name:string; categoryId:string; criterion:'Duration'|'Frequency' } & ({modality:'Daily Task';flexibility?:never}|{modality:'Time Block';flexibility:'Fixed'|'Flexible'})
export interface Dependencies { hasSchedules:boolean; hasUnresolvedFutureCommitments:boolean; hasOtherProtectedLinks:boolean }
export const noDependencies:Dependencies={hasSchedules:false,hasUnresolvedFutureCommitments:false,hasOtherProtectedLinks:false}
export const fail=(message:string):never=>{throw new StorageError('invalid',message)}
export function nameInput(value:unknown) {
  if(typeof value!=='string') return fail('Informe um nome.')
  const name=value.trim().replace(/\s+/g,' ')
  if(!name||[...name].length>120) return fail('Nome deve ter entre 1 e 120 caracteres.')
  return name
}
export function requireActive(row:RecordVersion) {if(row.deleted||row.payload.status!=='Active') fail('Reative a atividade antes de criar planejamento ou apontamento.')}
export function guardAction(action:'delete'|'complete'|'flexibility', row:RecordVersion, records:Record<string,RecordVersion>, deps=noDependencies) {
  const live=Object.values(records).filter(r=>!r.deleted)
  if(action==='flexibility'&&deps.hasSchedules) fail('Há planejamentos associados; flexibilidade não pode mudar.')
  if(action==='complete'&&(deps.hasUnresolvedFutureCommitments||live.some(r=>r.kind==='time-entry'&&r.payload.activityId===row.id&&r.payload.endedAt===null))) fail('Resolva a execução aberta ou compromisso individual futuro antes de concluir.')
  if(action==='delete'&&live.some(r=>row.kind==='category'?r.kind==='activity'&&r.payload.categoryId===row.id:(r.payload.activityId===row.id||r.payload.originActivityId===row.id))) fail('Há registros associados. Trate os vínculos antes de excluir.')
  if(action==='delete'&&(deps.hasSchedules||deps.hasOtherProtectedLinks||deps.hasUnresolvedFutureCommitments)) fail('Há vínculos preservados; exclusão impedida.')
}
export function validateTransition(before:RecordVersion|undefined, after:RecordVersion) {
  if(after.deleted) return
  if(before&&(after.kind==='category'||after.kind==='activity')&&before.payload.name!==after.payload.name) nameInput(after.payload.name)
  if(!before||before.deleted||before.kind!=='activity') return
  if(before.payload.modality!==after.payload.modality) fail('A modalidade é imutável após o cadastro.')
  if(!equal(before.payload.originActivityId,after.payload.originActivityId)) fail('A origem da atividade é imutável.')
}
export function validatePeriods(p:Record<string,Value>) {
  if(p.completionPeriods===undefined) return
  if(!Array.isArray(p.completionPeriods)) fail('Histórico de conclusão inválido.')
  let end=-Infinity
  for(const item of p.completionPeriods as Value[]) {
    if(!item||typeof item!=='object'||Array.isArray(item)) return fail('Período de conclusão inválido.')
    if(![item.completedAt,item.reactivatedAt].every(value=>typeof value==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?Z$/.test(value))) fail('Use instantes UTC no histórico.')
    const start=Date.parse(String(item.completedAt)),finish=Date.parse(String(item.reactivatedAt))
    if(!Number.isFinite(start)||!Number.isFinite(finish)||start<end||finish<start) fail('Períodos de conclusão inválidos.')
    end=finish
  }
  if(p.status==='Completed'&&Date.parse(String(p.completedAt))<end) fail('Conclusão anterior à última reativação.')
}
