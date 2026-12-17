import {pieces} from './pieces.js'
import {classes} from './engine.js'
export const $=s=>document.querySelector(s)
export const esc=s=>String(s??'').replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]))
const icons={
  board:'M4 3h16a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Zm5 0v18m6-18v18M3 9h18M3 15h18',
  chart:'M3 20V5M3 20h18M7 15l4-5 4 2 6-8',
  review:'M4 20v-7h3v7zm6.5 0V4h3v16zm6.5 0V9h3v11z',
  book:'M2 5Q7 3 12 6Q17 3 22 5V20Q17 18 12 21Q7 18 2 20Z M12 6V21',
  puzzle:'M4 4H10A3 3 0 1 1 16 4H20V10A3 3 0 1 1 20 16V20H14A3 3 0 1 0 8 20H4V15A3 3 0 1 0 4 9Z',
  cpu:'M6 4h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm2 4h8v8H8zM9 1v3m6-3v3M1 9h3m-3 6h3m5 5v3m6-3v3m5-14h3m-3 6h3',
  settings:'M10 2h4l.7 2.6 1.9 1.1 2.6-.7 2 3.5-1.9 1.9v3.2l1.9 1.9-2 3.5-2.6-.7-1.9 1.1L14 22h-4l-.7-2.6-1.9-1.1-2.6.7-2-3.5 1.9-1.9v-3.2L2.8 8.5l2-3.5 2.6.7 1.9-1.1ZM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
  sliders:'M3 7h5m4 0h9M3 17h9m4 0h5M12 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M16 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  cloud:'M6 18H5a4.6 4.6 0 0 1-.4-9.2A7.1 7.1 0 0 1 18 7.6a5.2 5.2 0 0 1 1 10.2M8 14l3 3 5-6',
  disk:'M12 2v12m-5-5 5 5 5-5M4 15v5h16v-5',
  plus:'M12 4v16M4 12h16',
  import:'M12 16V3M7 8l5-5 5 5M4 14v5a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-5',
  copy:'M9 9h12v12H9zM15 6V3H3v12h3',
  paste:'M8 5H5v16h14V5h-3M9 3h6v4H9zM9 12h6M9 16h4',
  close:'M6 6l12 12M6 18 18 6',
  first:'M5 5v14M18 5l-8 7 8 7',prev:'M15 5 8 12l7 7',next:'M9 5l7 7-7 7',last:'M19 5v14M6 5l8 7-8 7',
  play:'M6 4l13 8-13 8Z',pause:'M8 5h2v14H8zM15 5h2v14h-2z',
  flip:'M3 8h17l-4-4m5 12H4l4 4',
  expand:'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
  collapse:'M9 4v5H4m16 0h-5V4m0 16v-5h5M4 15h5v5',
  back:'M8 4 3 9l5 5M4 9h11a6 6 0 0 1 0 12h-2',
  list:'M8 5h13M8 12h13M8 19h13M3 5h.7M3 12h.7M3 19h.7',
  info:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM12 11v5M12 7.5v.1',
  dots:'M5 12a.7.7 0 1 1-1.4 0 .7.7 0 1 1 1.4 0M12.7 12a.7.7 0 1 1-1.4 0 .7.7 0 1 1 1.4 0M20.4 12a.7.7 0 1 1-1.4 0 .7.7 0 1 1 1.4 0',
  shield:'M12 2 4 5v6c0 5 4 9 8 11 4-2 8-6 8-11V5ZM9 12l2 2 4-5',
  check:'M4 12l5 5 11-11',
  reset:'M3 10A9 9 0 1 1 5 18M3 4V10H9',
  spark:'M3 12h4l3-8 4 16 3-8h4',
  branch:'M5 4v16M5 14c2-6 11 1 11-9M5 19h.01M16 5h.01'
}
export const icon=name=>`<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="${['play','pause','dots'].includes(name)?'currentColor':'none'}" stroke="currentColor" stroke-width="${name==='dots'?2.7:1.8}" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[name]}"/></svg>`
export const piece=(color,type)=>`<svg aria-hidden="true" viewBox="0 0 45 45" class="piece">${pieces[color+type.toUpperCase()]}</svg>`
export const btn=(id,ic,title,disabled=false,more='')=>`<button class="square ${more}" data-do="${id}" title="${title}" aria-label="${title}" ${disabled?'disabled':''}>${icon(ic)}</button>`
export function badge(label){
  if(!label || !classes[label])return ''
  const [symbol,color]=classes[label]
  return `<span class="badge" aria-label="${label}" title="${label}" style="--badge:${color}">${symbol==='book'?icon('book'):symbol}</span>`
}
export const dialog=$('#dialog')
export function modal(title,content,cls=''){
  dialog.className=cls
  dialog.innerHTML=`<div class="dialog-head row"><h2 id="dialog-title">${title}</h2>${btn('close','close','Close')}</div>${content}`
  dialog.querySelector('[data-do=close]').onclick=()=>dialog.close()
  if(!dialog.open)dialog.showModal()
  dialog.scrollTop=0
}
dialog.addEventListener('click',e=>{
  if(e.target!==dialog)return
  const r=dialog.getBoundingClientRect()
  if(e.clientX<r.x||e.clientX>r.right||e.clientY<r.y||e.clientY>r.bottom)dialog.close()
})
let timer
export function toast(msg){
  clearTimeout(timer)
  const el=$('#toast');el.textContent=msg;el.hidden=false
  timer=setTimeout(()=>el.hidden=true,2700)
}
export function download(text,file,type='text/plain'){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([text],{type: type+';charset=utf-8'}))
  a.download=file;a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
export async function copy(text,what){
  try{await navigator.clipboard.writeText(text);toast(what+' copied')}
  catch{modal('Copy '+what,'<textarea readonly id="copy-text"></textarea>');$('#copy-text').value=text;$('#copy-text').select()}
}
export function readLocal(key){
  try{const v=JSON.parse(localStorage.getItem(key));return v&&typeof v==='object'&&!Array.isArray(v)?v:{}}catch{return {}}
}
export function saveLocal(key,value){
  try{localStorage.setItem(key,JSON.stringify(value));return true}catch{return false}
}

