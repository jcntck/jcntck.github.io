import type { RemoteSnapshot, TimeTrackerRemoteStore } from '../application/ports'
import { StorageError, type Document } from '../domain/model'
import { DocumentCodec } from './codec'
const API='https://www.googleapis.com/drive/v3'
export interface RequestMetric { method: string; endpoint: 'discover'|'read'|'reserve'|'create'|'update'; status: number; bytes: number; durationMs: number }
export class TimeTrackerDriveStore implements TimeTrackerRemoteStore {
  constructor(private request:(url:string,init?:RequestInit)=>Promise<Response>, private codec=new DocumentCodec(), private metric:(metric:RequestMetric)=>void=()=>{}) {}
  private async call(url:string,endpoint:RequestMetric['endpoint'],init:RequestInit={}):Promise<Response> {
    const started=Date.now(),bytes=typeof init.body==='string'?new TextEncoder().encode(init.body).length:0
    let response:Response
    try {response=await this.request(url,{...init,cache:'no-store'})} catch(error) {this.metric({method:init.method??'GET',endpoint,status:0,bytes,durationMs:Date.now()-started});if(error&&typeof error==='object'&&'code' in error&&['expired','disconnected'].includes(String(error.code))) throw new StorageError('expired','Reconecte o Drive da mesma conta. As alterações locais foram preservadas.');throw new StorageError('network','Falha de rede. As alterações locais foram preservadas.')}
    this.metric({method:init.method??'GET',endpoint,status:response.status,bytes,durationMs:Date.now()-started})
    if(response.ok) return response
    const data=await response.clone().json().catch(()=>null)
    const quota=response.status===429 || (response.status===403 && ['rateLimitExceeded','userRateLimitExceeded','quotaExceeded'].some(reason=>data?.error?.errors?.some((e:{reason?:string})=>e.reason===reason)))
    const retry=response.headers.get('Retry-After')
    const retryAfter=retry ? (/^\d+$/.test(retry)?Number(retry)*1000:Math.max(0,Date.parse(retry)-Date.now())) : undefined
    const code=response.status===401?'expired':quota?'quota':response.status>=500?'network':response.status===409?'conflict':'remote'
    throw new StorageError(code, response.status===404?'O documento conhecido não está acessível. A criação de substituto foi bloqueada.':response.status===401?'Reconecte o Drive para continuar.':quota?'O Drive limitou temporariamente o uso. As pendências estão preservadas.':`O Drive recusou a operação (${response.status}). Nenhum substituto foi criado.`,retryAfter)
  }
  async load(known?:RemoteSnapshot|null):Promise<RemoteSnapshot|null> {
    const files:{id:string;webViewLink?:string}[]=[]
    let page:string|undefined
    const pages=new Set<string>()
    do {
      const query=new URLSearchParams({q:"trashed = false and appProperties has { key='myHubDocument' and value='time-tracker-v1' }",spaces:'drive',pageSize:'100',fields:'files(id,webViewLink),nextPageToken,incompleteSearch',...(page?{pageToken:page}:{})})
      const data=await (await this.call(`${API}/files?${query}`,'discover')).json()
      if(!Array.isArray(data.files)||data.incompleteSearch||data.files.some((f:{id?:unknown})=>typeof f?.id!=='string')||(data.nextPageToken!==undefined&&typeof data.nextPageToken!=='string')) throw new StorageError('ambiguous','A busca do documento está incompleta. Gravação bloqueada.')
      files.push(...data.files);page=data.nextPageToken
      if(page&&pages.has(page)) throw new StorageError('ambiguous','A paginação do Drive não foi concluída.')
      if(page) pages.add(page)
    } while(page)
    if(files.length>1) throw new StorageError('ambiguous','Há mais de um documento Time Tracker. Confira os arquivos no Drive antes de continuar.')
    if(!files.length) {if(known) throw new StorageError('remote','O documento conhecido desapareceu. Nenhum substituto foi criado.');return null}
    if(known&&known.fileId!==files[0].id) throw new StorageError('conflict','O documento remoto foi trocado. Confira antes de sincronizar.')
    const raw=await (await this.call(`${API}/files/${encodeURIComponent(files[0].id)}?alt=media`,'read')).text()
    let document:Document
    try {document=this.codec.parse(raw)} catch(error) {throw new StorageError(error instanceof StorageError?error.code:'invalid',error instanceof Error?error.message:'Documento inválido.',undefined,{fileId:files[0].id,raw})}
    if(known&&known.document.documentId!==document.documentId) throw new StorageError('conflict','A identidade da biblioteca mudou. Gravação bloqueada.',undefined,{fileId:files[0].id,document})
    return {fileId:files[0].id,...(typeof files[0].webViewLink==='string'?{webViewLink:files[0].webViewLink}:{}),document}
  }
  async reserveId() {
    const data=await (await this.call(`${API}/files/generateIds?count=1&space=drive&type=files`,'reserve')).json()
    if(!Array.isArray(data.ids)||data.ids.length!==1||typeof data.ids[0]!=='string'||!data.ids[0]) throw new StorageError('invalid','Não foi possível reservar a identidade do arquivo.')
    return data.ids[0] as string
  }
  async save(document:Document,fileId:string,creating:boolean) {
    const content=this.codec.encode(document)
    if(new TextEncoder().encode(content).length>4*1024*1024) throw new StorageError('unsupported','O documento ultrapassa o tamanho suportado. Os dados locais foram preservados.')
    if(!creating) {await this.call(`https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(fileId)}?uploadType=media`,'update',{method:'PATCH',headers:{'Content-Type':'application/json'},body:content});return}
    const boundary=`time_tracker_${document.revision}`
    const metadata={id:fileId,name:'my-hub-time-tracker.json',mimeType:'application/json',appProperties:{myHubDocument:'time-tracker-v1'}}
    const body=`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n--${boundary}\r\nContent-Type: application/json\r\n\r\n${content}\r\n--${boundary}--`
    await this.call('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id','create',{method:'POST',headers:{'Content-Type':`multipart/related; boundary=${boundary}`},body})
  }
}
/** Aggregate counts only; no URLs, account identifiers, tokens or document contents. */
export class DriveRequestMetrics {
  private totals: Record<string,{requests:number;bytes:number;durationMs:number}> = {}
  record = (metric:RequestMetric) => {
    const key=`${metric.method}:${metric.endpoint}:${metric.status}`
    const previous=this.totals[key]??{requests:0,bytes:0,durationMs:0}
    this.totals={...this.totals,[key]:{requests:previous.requests+1,bytes:previous.bytes+metric.bytes,durationMs:previous.durationMs+metric.durationMs}}
  }
  getSnapshot = () => ({...this.totals})
  clear = () => {this.totals={}}
}
