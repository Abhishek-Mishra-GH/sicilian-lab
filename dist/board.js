import {Chess} from './chess.js'
import {side,uci,showScore} from './game.js'
import {chance} from './engine.js'
import {$,piece,modal,dialog,badge} from './ui.js'
const names={k:'king',q:'queen',r:'rook',b:'bishop',n:'knight',p:'pawn'}
const files='abcdefgh'
const element=$('#board')
let game,c,settings,move,selected,flipped,end,last,labels,gesture,arrow,notes=[]
const at=s=>element.querySelector('[data-square="'+s+'"]')
function coords(square){
  let x=files.indexOf(square[0]),y=8-Number(square[1])
  if(flipped){x=7-x;y=7-y}
  return [x*100+50,y*100+50]
}
function under(e){
  const rect=element.getBoundingClientRect()
  const x=Math.floor((e.clientX-rect.left)*8/rect.width), y=Math.floor((e.clientY-rect.top)*8/rect.height)
  if(x<0||x>=8||y<0||y>=8)return ''
  return files[flipped?7-x:x]+(flipped?1+y:8-y)
}
function renderArrows(){
  const list=notes.slice()
  if(arrow&&settings.arrows&&!selected&&!end)list.unshift([arrow.slice(0,2),arrow.slice(2,4),'#55bb86'])
  if(gesture?.right&&gesture.hover)list.push([gesture.from,gesture.hover,'#e79934'])
  $('#arrows').innerHTML=list.map(([a,b,color])=>{
    const [x,y]=coords(a),[tx,ty]=coords(b)
    if(a===b)return `<circle cx="${x}" cy="${y}" r="44" stroke="${color}" stroke-width="9" opacity=".9" fill="none"/>`
    const length=Math.hypot(tx-x,ty-y),angle=Math.atan2(ty-y,tx-x)*180/Math.PI
    return `<path opacity=".86" fill="${color}" transform="translate(${x} ${y}) rotate(${angle})" d="M16 -10 H${length-53} V-26 L${length-7} 0 L${length-53} 26 V10 H16 Q6 10 6 0 T16 -10Z"/>`
  }).join('')
}
export function evaluation(line){
  const meter=$('#meter')
  const value=line?chance(line.cp)*100:50
  meter.className=(flipped?'flip ':'')+(line?.cp<0?'negative':'')+(!settings.meter?' hide':'')
  meter.firstElementChild.style.height=value+'%'
  meter.lastElementChild.textContent=line?.terminal?(line.cp?'#':'½'):showScore(line).replace(/^(\+|−)/,'')
  meter.setAttribute('aria-valuenow',Math.round(value))
  meter.setAttribute('aria-valuetext',line?.terminal?end:showScore(line))
  $('#playfield').parentElement.classList.toggle('no-meter',!settings.meter)
}
export function bestArrow(next){
  arrow=next
  renderArrows()
}
function select(square){
  selected=square
  element.querySelectorAll('.sel,.dot').forEach(el=>el.classList.remove('sel','dot'))
  if(selected){
    at(square).classList.add('sel')
    for(const m of c.moves({square,verbose:true}))at(m.to).classList.add('dot')
  }
  renderArrows()
}
function render(){
  let html=''
  for(let j=0;j<64;j++){
    const k=flipped?63-j:j,x=k%8,y=k>>3,s=files[x]+(8-y),p=c.get(s)
    const label=s+(p?' '+side(p.color)+' '+names[p.type]:'')
    const style=['sq',(x+y)%2?'dark':'',last&&(s===last.from||s===last.to)?'last':'',p?.type==='k'&&p.color===c.turn()&&c.inCheck()?'check':''].join(' ')
    html+=`<button aria-label="${label}" data-square="${s}" class="${style}">${settings.coords&&j%8===0?'<i>'+s[1]+'</i>':''}${settings.coords&&j>=56?'<b>'+s[0]+'</b>':''}${p?piece(p.color,p.type):''}${labels&&last?.to===s?badge(game.grades[game.ply-1]?.label):''}</button>`
  }
  element.innerHTML=html
  renderArrows()
}
export function setBoard(g,opts,flip,showLabels,callback){
  cleanup()
  if(game!==g||c?.fen()!==g.fens[g.ply])notes=[]
  game=g;settings=opts;flipped=flip;labels=showLabels;move=callback
  c=new Chess(g.fens[g.ply]);end=g.ends[g.ply];last=g.moves[g.ply-1]
  arrow=null;selected=''
  render()
}
export function updateBadge(){
  if(!labels||!last)return
  at(last.to).querySelector('.badge')?.remove()
  at(last.to).insertAdjacentHTML('beforeend',badge(game.grades[game.ply-1]?.label))
}
function attempt(from,to){
  const choices=c.moves({square:from,verbose:true}).filter(m=>m.to===to)
  select('')
  if(!choices.length)return false
  if(choices.length===1){move(uci(choices[0]));return true}
  modal('Promote pawn','<div class="promote">'+['q','r','b','n'].map(p=>`<button data-promote="${p}" title="${names[p]}" aria-label="${names[p]}">${piece(c.turn(),p)}</button>`).join('')+'</div>')
  dialog.querySelectorAll('[data-promote]').forEach(b=>b.onclick=()=>{dialog.close();move(from+to+b.dataset.promote)})
  return true
}
function tap(s){
  if(!s||end)return
  if(c.get(s)?.color===c.turn())select(selected===s?'':s)
  else if(selected)attempt(selected,s)
}
function cleanup(){
  if(gesture){
    gesture.ghost?.remove()
    at(gesture.from)?.classList.remove('held')
    if(element.hasPointerCapture(gesture.id))element.releasePointerCapture(gesture.id)
    gesture=null
  }
}
element.oncontextmenu=e=>e.preventDefault()
element.onpointerdown=e=>{
  if(!e.isPrimary||gesture||![0,2].includes(e.button))return
  const from=under(e)
  if(!from)return
  if(e.button===0)notes=[]
  const canDrag=!end&&c.get(from)?.color===c.turn()
  gesture={from,right:e.button===2,id:e.pointerId,x:e.clientX,y:e.clientY,canDrag}
  element.setPointerCapture(e.pointerId)
  e.preventDefault()
}
element.onpointermove=e=>{
  if(!gesture||e.pointerId!==gesture.id)return
  let g=gesture
  if(g.right){g.hover=under(e);renderArrows();return}
  if(!g.canDrag)return
  if(!g.ghost&&Math.hypot(e.clientX-g.x,e.clientY-g.y)>5){
    select(g.from)
    g.ghost=at(g.from).querySelector('.piece').cloneNode(true)
    g.ghost.classList.add('ghost')
    g.ghost.style.width=element.clientWidth/8+'px'
    document.body.append(g.ghost)
    at(g.from).classList.add('held')
  }
  if(g.ghost){g.ghost.style.left=e.clientX+'px';g.ghost.style.top=e.clientY+'px'}
}
element.onpointerup=e=>{
  if(!gesture||gesture.id!==e.pointerId)return
  const {from,ghost,right}=gesture,to=under(e)
  cleanup()
  if(right&&to){
    const i=notes.findIndex(n=>n[0]===from&&n[1]===to)
    if(i>=0)notes.splice(i,1)
    else if(notes.length<32)notes.push([from,to,'#e79934'])
  }else if(ghost){if(to)attempt(from,to);else select('')}
  else if(to===from)tap(to)
  renderArrows()
}
element.onpointercancel=()=>{cleanup();select('')}
element.onclick=e=>{if(e.detail===0)tap(e.target.closest('button')?.dataset.square)}
window.addEventListener('blur',()=>{if(gesture){cleanup();select('')}})
