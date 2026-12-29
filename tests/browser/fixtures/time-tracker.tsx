// Test-only entry. Not imported by the production bundle.
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import { App } from '../../../src/app/App'
import { Hub } from '../../../src/shared/session/hub'
import type { AuthCandidate, AuthPort, Identity } from '../../../src/shared/session/auth-session'
import { keyOf, type RecordVersion } from '../../../src/modules/time-tracker/domain/model'
import '../../../src/app/styles.css'
const key='test-tracker-login'
let listener:(candidate:AuthCandidate|null)=>void=()=>{}
const emit=()=>{const raw=localStorage.getItem(key);const identity:Identity|null=raw?JSON.parse(raw):null;listener(identity?{uid:identity.uid,verify:async()=>identity}:null)}
const port:AuthPort={configured:true,initialize:async()=>true,observe(fn){listener=fn;emit();window.addEventListener('storage',emit);return()=>window.removeEventListener('storage',emit)},async login(){const now=Date.now();localStorage.setItem(key,JSON.stringify({uid:'fixture-A',googleId:'test-google-A',name:'Conta de teste',authTime:now,issuedAt:now}));emit()},async logout(){localStorage.removeItem(key);emit()}}
const hub=new Hub(port)
Object.assign(window,{trackerTest:{
  async save(records:RecordVersion[]){const state=await hub.timeTracker.readLocal();await hub.timeTracker.commit(state.revision,records.map(after=>({key:keyOf(after),before:state.document?.records[keyOf(after)]??null,after})),state.document?{documentId:state.document.documentId,records:state.document.records}:undefined)},
  local:()=>hub.timeTracker.readLocal(),disconnect:()=>hub.cloud.disconnect(),
  failNextCommit(){const original=hub.timeTracker.commit.bind(hub.timeTracker);hub.timeTracker.commit=async(...args:Parameters<typeof original>)=>{hub.timeTracker.commit=original;void args;throw Error('Falha local simulada. Nenhuma alteração salva.')}},
}})
createRoot(document.getElementById('root')!).render(<HashRouter><App hub={hub}/></HashRouter>)
