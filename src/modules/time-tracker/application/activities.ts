import { copy } from '../domain/document'
import { equal, keyOf, StorageError, type RecordVersion, type Document } from '../domain/model'
import { fail, guardAction, nameInput, type ActivityFields } from '../domain/activities'
import type { TimeTrackerController } from './controller'
export type CatalogCommand = {action:'save';kind:'category'|'activity';id?:string;fields:{name:string}|ActivityFields;originId?:string}|{action:'delete'|'complete'|'reactivate';kind:'category'|'activity';id:string}
export class ActivityService {
  constructor(private controller:TimeTrackerController,private id:()=>string,private now:()=>number) {}
  prepare(command:CatalogCommand, records:Record<string,RecordVersion>) {
    const before=command.id?records[`${command.kind}:${command.id}`]:undefined
    if(command.id&&(!before||before.deleted)) fail('O cadastro não está mais disponível.')
    let after:RecordVersion
    if(command.action==='save') {
      const fields=copy(command.fields)
      fields.name=before?.payload.name===fields.name?fields.name:nameInput(fields.name)
      after=before?copy(before):{kind:command.kind,id:this.id(),revision:this.id(),payloadVersion:1,payload:{}}
      if(command.kind==='activity'&&!before) after.payload.status='Active'
      for(const [key,value] of Object.entries(fields)) if(value!==undefined) after.payload[key]=value
      if(command.originId) {
        const origin=records[`activity:${command.originId}`]
        if(!origin||origin.deleted||origin.payload.status!=='Completed'||before) fail('Selecione uma atividade concluída como origem.')
        after.payload.originActivityId=command.originId
      }
    } else {
      if(!before) return fail('Cadastro não encontrado.')
      after=copy(before)
      if(command.action==='delete') {guardAction('delete',before,records);after.deleted=true;after.previousRevision=before.revision}
      else if(command.action==='complete') {
        if(before.payload.status!=='Active') fail('A atividade já está concluída.')
        guardAction('complete',before,records)
        after.payload.status='Completed';after.payload.completedAt=new Date(this.now()).toISOString()
      } else {
        if(before.payload.status!=='Completed') fail('A atividade já está ativa.')
        const reactivatedAt=new Date(this.now()).toISOString()
        after.payload.completionPeriods=[...(Array.isArray(before.payload.completionPeriods)?before.payload.completionPeriods:[]),{completedAt:before.payload.completedAt!,reactivatedAt}]
        after.payload.status='Active';delete after.payload.completedAt
      }
    }
    if(before&&equal(before.payload,after.payload)&&before.deleted===after.deleted) return before
    after.revision=this.id()
    this.controller.validateRecords({...records,[keyOf(after)]:after})
    return after
  }
  async execute(command:CatalogCommand, revision:number, expectedCatalog?:Pick<Document,'documentId'|'records'>) {
    const state=await this.controller.readLocal()
    if(!state.document) throw new StorageError('local','Ative o armazenamento antes de salvar.')
    if(expectedCatalog ? state.document.documentId!==expectedCatalog.documentId||!equal(state.document.records,expectedCatalog.records) : state.revision!==revision) throw new StorageError('conflict','Os dados mudaram. Reabra o formulário e revise os campos antes de salvar.')
    const records=state.document.records,after=this.prepare(command,records),before=records[keyOf(after)]
    if(before&&equal(before,after)) return
    await this.controller.commit(state.revision,[{key:keyOf(after),before:before??null,after}],{documentId:state.document.documentId,records})
  }
}
