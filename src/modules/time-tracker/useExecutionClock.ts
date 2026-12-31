import { useEffect, useState } from 'react'
export function useExecutionClock() {
  const [now,setNow]=useState(()=>new Date().toISOString())
  useEffect(()=>{const update=()=>{if(!document.hidden)setNow(new Date().toISOString())};const timer=window.setInterval(update,60000);document.addEventListener('visibilitychange',update);return()=>{window.clearInterval(timer);document.removeEventListener('visibilitychange',update)}},[])
  return now
}
