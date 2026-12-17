import {Chess,DEFAULT_POSITION} from './chess.js'
import {train} from './lessons.js'
import {SAMPLE,MAX_TEXT,MAX_PLIES,coord,uci,num,side,other,showScore,splitGames,gameName,parseGame,branch,chessAt,newGame,addMove,asPGN,lineSAN} from './game.js'
import {Engine,grade,regrade,summary,classes,errors,openingName,terminal} from './engine.js'
import {example} from './example.js'
import {$,esc,icon,btn,badge,piece,toast,copy,download,modal,dialog,readLocal,saveLocal} from './ui.js'
import {setBoard,evaluation,bestArrow,updateBadge} from './board.js'

const saved=readLocal('chessroom-prefs')
const options={
  compatibility:saved.compatibility===true,
  depth:[12,16,20].includes(saved.depth)?saved.depth:16,
  review:[9,12,15].includes(saved.review)?saved.review:12,
  lines:[1,2,3].includes(saved.lines)?saved.lines:3,
  arrows:saved.arrows!==false,coords:saved.coords!==false,meter:saved.meter!==false,
  color:['violet','green','slate'].includes(saved.color)?saved.color:'violet'
}
const pages={analysis:['board','Analysis'],review:['chart','Game review'],learn:['book','Learn'],puzzles:['puzzle','Puzzles']}
// One engine per tab. Live positions interrupt the background queue.
const engine=new Engine(undefined,{onMode:engineStatus})
engine.initial=engine.preferred=options.compatibility?'asm':'wasm'
function engineStatus(mode){
  const edition=mode==='page'?'Stockfish 19 · Limited depth':mode==='asm'?'Stockfish 19 · JavaScript':'Analysis runs on your device'
  $('#status-note').innerHTML=icon('shield')+edition
}
const sample=()=>{
  const g=parseGame(SAMPLE)
  g.scores=example.slice();g.ply=10;g.sample=true;regrade(g)
  return g
}
let game=sample(), parents=[],view='',flipped=false,enabled=true,playing=false,clock,focus=false
let live=null,thinking=false,busy=false,batchId=0,liveId=0,batchError='',liveError='',paused=false,sideFilter='both',drill=null
let offlineMode=typeof OFFLINE_ENGINE!=='undefined',offlineReady=offlineMode

const inCourse=()=>view==='learn'||view==='puzzles'
const inReview=()=>view==='review'
const line=()=>live||game.scores[game.ply]||terminal(game,game.ply)
const isAuto=()=>inReview()||enabled
const turn=()=>game.fens[game.ply].split(' ')[1]
const setTitle=t=>document.title='Chessroom · '+t
function setNav(){
  $('#nav').innerHTML=Object.entries(pages).map(([key,[ic,title]])=>`<a href="#${key}" ${key===view?'class="active" aria-current="page"':''}>${icon(ic)}${title}</a>`).join('')
  const t=inCourse()?(view==='learn'?'Sicilian Defence':'Sicilian puzzles'):inReview()?'Game review':'Analysis board'
  setTitle(t);$('#heading').textContent=t
  $('#reset').innerHTML=icon('plus')+'<span>New<span class="long-label"> board</span></span>'
  $('#import').innerHTML=icon('import')+'<span>Import<span class="long-label"> game</span></span>'
  $('#workspace').hidden=inCourse()
  $('#training').hidden=!inCourse()
  $('#report').hidden=!inReview()
  $('#engine').hidden=inReview()
  $('#review-detail').hidden=!inReview()
  document.body.classList.toggle('reviewing',inReview())
}
function navigate(key,replace=false){
  stopPlay();drill=null;setFocus(false)
  stopLive();stopBatch()
  view=Object.hasOwn(pages,key)?key:'analysis'
  if(location.hash!=='#'+view){
    try{history[replace?'replaceState':'pushState'](null,'','#'+view)}catch{}
  }
  setNav()
  if(inCourse())train(view==='learn'?0:1,mode=>{
    const next=mode===1?'puzzles':'learn'
    if(next!==view){view=next;setNav();try{history.replaceState(null,'','#'+view)}catch{}}
  })
  else{
    paused=false
    if(inReview()&&game.moves.length&&game.ply===0)game.ply=1
    renderPosition();startBatch()
    if(inReview()&&!game.moves.length)importDialog()
  }
  window.scrollTo(0,0)
}
$('#nav').onclick=e=>{
  const a=e.target.closest('a')
  if(!a)return
  e.preventDefault()
  const key=a.hash.slice(1)
  if(key!==view)navigate(key)
  else if(inReview()&&!game.moves.length)importDialog()
}
$('.brand').onclick=e=>{e.preventDefault();navigate('analysis')}
window.addEventListener('hashchange',()=>{if(location.hash!=='#'+view)navigate(location.hash.slice(1),true)})
window.addEventListener('explore',e=>{
  const {moves,flipped:orientation}=e.detail
  const g=moves.length?parseGame(moves.join(' ')):newGame()
  load(g,'analysis',orientation)
})

function load(g,key,orientation=false){
  if(game!==g&&game.moves.length)lastGame={game,parents,flipped}
  game=g;parents=[];flipped=orientation;enabled=true;sideFilter='both'
  navigate(key)
}
let lastGame
$('#import').setAttribute('aria-label','Import game')
$('#reset').setAttribute('aria-label','New board')
$('#reset').title='New board'
$('#reset').onclick=()=>{
  load(newGame(),'analysis')
  if(lastGame)toast('New board. Restore the previous game from the moves menu.')
}
function go(n,auto=false){
  if(!auto)stopPlay()
  drill=null
  game.ply=Math.min(game.moves.length,Math.max(0,n))
  renderPosition()
}
function playMove(token){
  if(drill){answerDrill(token);return}
  const i=game.ply
  if(game.ends[i])return
  if(game.moves[i] && uci(game.moves[i])===token){go(i+1);return}
  if(i>=MAX_PLIES){toast('This line has reached 300 moves. Start from its FEN to continue.');return}
  stopPlay()
  const c=chessAt(game)
  let m
  try{m=c.move(coord(token))}catch{return}
  if(i<game.moves.length){
    stopBatch()
    parents.push(game)
    if(parents.length>32)parents.shift()
    game=branch(game)
  }
  addMove(game,c,m)
  game.sample=false;game.meta.result='*'
  paused=false
  if(inReview()){enabled=true;navigate('analysis');return}
  renderPosition()
  if(!busy)startBatch()
}
function restore(){
  if(!parents.length)return
  game=parents.pop()
  navigate('analysis')
}
function stopPlay(){
  clearInterval(clock);playing=false
}
function play(){
  if(playing){stopPlay();toolbar();if(!inReview())startLive();return}
  if(!game.moves.length)return
  if(game.ply===game.moves.length)go(0)
  playing=true;toolbar()
  clock=setInterval(()=>{
    if(game.ply+1>=game.moves.length)stopPlay()
    go(game.ply+1,true)
  },1300)
}
function setFocus(value){
  focus=value
  document.body.classList.toggle('focused',focus)
  if(focus)window.scrollTo(0,0)
}
function toolbar(){
  const i=game.ply, end=game.ends[i],n=game.moves.length
  $('#toolbar').innerHTML=`<div class="turn-label row"><span class="turn ${turn()}"></span><strong>${drill?'Try '+side(turn()):end?end.split(' · ')[0]:side(turn())+' to move'}</strong></div>
    <div class="row transport">${btn('first','first','First position',!i)}${btn('prev','prev','Previous move',!i)}
    ${btn('play',playing?'pause':'play',playing?'Pause replay':'Play moves',!n,'play')}${btn('next','next','Next move',i===n)}${btn('last','last','Last position',i===n)}</div>
    <div class="row tools">${btn('flip','flip','Flip board (F)')}${btn('focus',focus?'collapse':'expand',focus?'Exit focus mode':'Focus mode')}</div>`
}
function renderPosition(){
  stopLive()
  setBoard(game,options,flipped,inReview()&&!drill,playMove)
  toolbar();chart()
  if(inReview()){report();detail();updateLine()}
  else startLive()
  movePanel()
}
function stopLive(){
  liveId++
  if(thinking)engine.cancel()
  live=null;thinking=false;liveError=''
}
function updateLine(){
  const lines=line(), top=lines?.[0]
  evaluation(drill?null:top)
  bestArrow(!inReview()&&enabled?top?.pv[0]:null)
  if(inReview())return
  const end=game.ends[game.ply]
  const depth=top?.depth||0
  const head=`<div class="panel-head row"><h2>${icon('cpu')}Stockfish 19</h2><div class="row instrument">
  ${enabled&&!end?'<span class="depth '+(thinking?'thinking':'')+'">'+(depth?'Depth '+depth:thinking?'Starting…':'')+'</span>':''}
  ${btn('tune','sliders','Engine settings')}<button class="switch" aria-label="Live engine" role="switch" aria-checked="${enabled}" data-do="toggle"></button></div></div>`
  let body=''
  if(end)body=`<div class="notice">${end}</div>`
  else if(liveError)body=`<button class="error-line" data-do="retry">${esc(liveError)} Retry</button>`
  else if(!enabled)body='<div class="notice">Live analysis is off. Switch it on to see candidate moves.</div>'
  else{
    const max=options.lines
    for(let n=0;n<max;n++){
      const l=lines?.[n]
      if(!l){if(thinking)body+='<div class="pv loading"><span></span><span></span></div>';continue}
      const san=lineSAN(game.fens[game.ply],l.pv,10)
      const seq=san.map((s,i)=>`<span class="${i?'':'leading'}">${s}</span>`).join('')
      body+=`<button class="pv" data-line="${l.pv[0]}" title="Play ${san[0]} · ${san.join(' ')}"><b class="score ${l.cp<0?'minus':''}">${showScore(l)}</b><span class="seq">${seq}</span></button>`
    }
  }
  if(!$('#engine .panel-head')||$('#engine .switch').getAttribute('aria-checked')!==String(enabled)||!$('#engine .depth')||end){
    $('#engine').innerHTML=head+'<div class="pv-body">'+body+'</div>'
  }else{
    const depthLabel=$('#engine .depth')
    depthLabel.textContent=depth?'Depth '+depth:thinking?'Starting…':''
    depthLabel.classList.toggle('thinking',thinking)
    $('#engine .pv-body').innerHTML=body
  }
  $('#engine').style.setProperty('--count',options.lines)
}
async function startLive(){
  const id=++liveId,i=game.ply
  if(!enabled||inReview()||inCourse()||game.ends[i]||playing){updateLine();return}
  const old=game.scores[i]
  if(old?.length>=options.lines&&old[0].depth>=options.depth){updateLine();startBatch();return}
  if(busy)stopBatch()
  thinking=true;updateLine()
  let last=0
  try{
    const lines=await engine.evaluate(game,i,options.depth,options.lines,options.depth===20?15000:options.depth===16?5500:2000,parts=>{
      if(id!==liveId||performance.now()-last<95||parts[0].depth<4||parts[0].depth<(old?.[0].depth||0))return
      last=performance.now();live=parts;updateLine()
    })
    if(id!==liveId||!lines)return
    live=lines
    if(!game.scores[i]&&lines.length>=2&&lines[0].depth>=options.review){
      game.scores[i]=lines
      updateGrades(i);movePanel(false)
    }
  }catch(e){if(id!==liveId)return;liveError=e.message}
  if(id===liveId){thinking=false;updateLine();chart();if(!liveError)startBatch()}
}
function stopBatch(){
  batchId++
  if(busy)engine.cancel()
  busy=false;batchError=''
}
function updateGrades(i){
  for(const k of [i-1,i,i+1])if(k>=0&&k<game.moves.length)game.grades[k]=grade(game,k)
}
function refreshReport(){
  if(inCourse())return
  movePanel(false);chart();updateBadge()
  if(inReview()){report();if(!drill)detail();updateLine()}
  else if(!live)updateLine()
}
async function startBatch(force=false){
  if(thinking||(!force&&busy))return
  stopBatch()
  if(inCourse()||!isAuto()||paused||!game.moves.length)return
  const g=game, id=batchId
  if(!force&&g.scores.length===g.fens.length&&g.fens.every((_,i)=>g.scores[i])&&g.moves.every((_,i)=>g.grades[i]))return
  if(force){g.scores=[];g.grades=[];live=null}
  busy=true
  refreshReport()
  try{
    for(let i=0;i<g.fens.length;i++){
      if(g.scores[i])continue
      const lines=await engine.evaluate(g,i,options.review,2,options.review===9?400:options.review===15?4800:1450)
      if(id!==batchId||g!==game||!lines)return
      g.scores[i]=lines
      updateGrades(i)
      if(i%Math.max(1,Math.floor(g.moves.length/60))===0)refreshReport()
    }
    regrade(g)
  }catch(e){
    if(id!==batchId)return
    batchError=e.message
  }
  if(id===batchId){busy=false;refreshReport()}
}
function movePanel(center=true){
  const area=$('#moves'), prev=area.querySelector('.move-scroll')?.scrollTop||0
  const opening=openingName(game)
  let html=`<div class="panel-head row">
    <h2 class="opening" title="${esc(opening)}">${icon(parents.length?'branch':'book')}<span>${esc(opening).replace(' · ','<span class="variation-title"> · ')}${opening.includes(' · ')?'</span>':''}</span></h2>
    <div class="row menu-buttons">${parents.length?btn('return','back','Return to parent line'):game.sample?'<span class="example">Example</span>':''}
    ${btn('more','dots','Game options')}</div></div>`
  if(!game.moves.length)html+='<div class="empty"><div>'+icon('board')+'<h3>Make your first move</h3><p>Drag a piece or tap two squares.</p></div></div>'
  else{
    let rows=[]
    for(let i=0;i<game.moves.length;i++){
      const m=game.moves[i]
      if(m.color==='w'||!i)rows.push([m.number,'',''])
      const label=game.grades[i]?.label
      const selected=game.ply===i+1
      rows.at(-1)[m.color==='w'?1:2]=`<button data-ply="${i+1}" class="move ${selected?'current':''}" ${selected?'aria-current="step"':''} aria-label="${num(m)}${m.san} ${label||''}" title="${num(m)}${m.san}${label?' · '+label:''}">${m.san}${label?badge(label):''}</button>`
    }
    html+='<div class="move-scroll" tabindex="0" aria-label="Move history">'+rows.map(([n,w,b])=>`<div class="move-row"><span>${n}.</span>${w||'<div></div>'}${b}</div>`).join('')+'</div>'
  }
  area.innerHTML=html
  const sc=area.querySelector('.move-scroll')
  if(!sc)return
  const cur=sc.querySelector('.current')
  sc.scrollTop=center?(cur?cur.offsetTop-sc.clientHeight/2+cur.clientHeight/2:0):prev
}
function axisLabels(){
  const start=game.moves[0].number, finish=game.moves.at(-1).number
  const length=Math.min(4,finish-start+1)
  return '<span>Start</span>'+Array.from({length},(_,j)=>'<span>'+Math.round(start-1+(finish-start+1)*(j+1)/length)+'</span>').join('')
}
function chart(){
  const box=$('#evaluation'),n=game.moves.length,i=game.ply
  const scores=game.scores.map(l=>l?.[0])
  if(live)scores[i]=live[0]
  const count=game.grades.filter(Boolean).length
  const x=k=>n?k/n*500:0, y=l=>52-Math.tanh(l.cp/225)*46
  const value=l=>l?.terminal?(l.cp?'Mate':'Draw'):showScore(l)
  const points=[]
  for(let k=0;k<=n;k++){
    if(!scores[k])break
    points.push([x(k),y(scores[k])])
  }
  const path=points.length>1?'M'+points.map(([a,b])=>a.toFixed(2)+' '+b.toFixed(2)).join(' L'):''
  let marks=''
  for(const [k,[a,b]] of points.entries()){
    const label=game.grades[k-1]?.label
    if(['Miss','Blunder','Mistake','Brilliant'].includes(label))marks+=`<circle cx="${a}" cy="${b}" r="4.6" fill="${classes[label][1]}" stroke="#252431" stroke-width="1.5"/>`
  }
  const desc=batchError?'Retry analysis':paused?'Resume':busy?count+' / '+n+' moves':''
  box.innerHTML=`<div class="panel-head row"><h2>${icon('chart')}Evaluation</h2><div class="row">
    ${desc?'<button class="quiet analyzing" data-do="batch">'+esc(desc)+' '+icon(busy?'pause':'play')+'</button>':''}
    <strong id="chart-score">${value(scores[i])}</strong></div></div>
    <div id="plot" ${n?'role="slider" aria-label="Evaluation by move" tabindex="0" aria-valuemin="0" aria-valuemax="'+n+'" aria-valuenow="'+i+'"':''}>
    <svg viewBox="0 0 500 104" preserveAspectRatio="none" aria-hidden="true">
    <defs><linearGradient id="shade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b39aff" stop-opacity=".38"/><stop offset="1" stop-color="#a68dfb" stop-opacity=".025"/></linearGradient></defs>
    <path d="M0 52H500" stroke="#565364" stroke-dasharray="5 5" stroke-width="1.3"/>
    ${path?'<path d="'+path+' L'+points.at(-1)[0]+' 104 L0 104Z" fill="url(#shade)"/><path d="'+path+'" fill="none" stroke="#baa2ff" stroke-width="2.4" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>':''}
    ${marks}${scores[i]&&n?`<path d="M${x(i)} 0V104" stroke="#e4daff" stroke-width="1.7"/><circle cx="${x(i)}" cy="${y(scores[i])}" r="5.8" fill="#b7a1ff" stroke="#fff" stroke-width="2.3"/>`:''}
    </svg><span id="hover-label" hidden></span></div>
    <div class="axis">${n?axisLabels():'<span>Start</span>'}</div>`
  const plot=$('#plot')
  const nearest=e=>Math.round(Math.max(0,Math.min(1,(e.clientX-plot.getBoundingClientRect().left)/plot.clientWidth))*n)
  plot.onclick=e=>{if(n)go(nearest(e))}
  plot.onpointermove=e=>{
    if(!n||e.pointerType==='touch')return
    const k=nearest(e),label=$('#hover-label')
    label.textContent=(k?num(game.moves[k-1])+game.moves[k-1].san:'Start')+'   '+value(scores[k])
    label.style.left=Math.max(16,Math.min(84,100*k/n))+'%'
    label.hidden=false
  }
  plot.onpointerleave=()=>$('#hover-label').hidden=true
}

function critical(){
  return game.grades.map((g,i)=>g&&errors.includes(g.label)&&(sideFilter==='both'||game.moves[i].color===sideFilter)?i+1:0).filter(Boolean)
}
function nextError(direction=1){
  const list=critical()
  if(!list.length){toast(busy?'Still looking for errors.':'No errors found for this side.');return}
  go(direction===1?(list.find(i=>i>game.ply)??list[0]):(list.filter(i=>i<game.ply).at(-1)??list.at(-1)))
}
function report(){
  const w=summary(game,'w'),b=summary(game,'b'),total=game.moves.length,done=game.grades.filter(Boolean).length
  const card=(color,data)=>`<div class="player"><div class="row"><span class="turn ${color}"></span><b>${esc(game.meta[color==='w'?'white':'black']||side(color))}</b></div>
    <strong>${data.accuracy}${data.accuracy==='—'?'':'%'}</strong><small>Accuracy</small></div>`
  const labels=['Brilliant','Great','Best','Inaccuracy','Mistake','Miss','Blunder']
  $('#report').innerHTML=`<div class="panel-head row"><h2>${icon('review')}${game.sample?'Example game':'Game review'}</h2><div class="row">
  ${game.meta.result&&game.meta.result!=='*'?'<b>'+esc(game.meta.result)+'</b>':''}
  ${btn('rules','info','About move labels')}</div></div>
  ${batchError?'<button class="error-line" data-do="batch">'+esc(batchError)+' Retry</button>':''}
  <div class="players">${card('w',w)}${card('b',b)}</div>
  <div class="mini-breakdown">${labels.map(label=>`<button data-grade="${label}" title="Find ${label.toLowerCase()} moves" ${!w.counts[label]&&!b.counts[label]?'disabled':''}><b>${w.counts[label]||0}</b><span>${badge(label)}${label}</span><b>${b.counts[label]||0}</b></button>`).join('')}</div>
  <div class="report-bottom row"><button class="link" data-do="breakdown">All move labels</button>
    ${done===total&&!busy?'<button class="quiet" data-do="rerun">'+icon('reset')+'Reanalyse</button>':'<button class="quiet" data-do="batch">'+icon(busy?'pause':'play')+done+' / '+total+' moves</button>'}</div>`
}
function explainLoss(fen,after,move,alt,grade){
  const opponent=side(other(move.color))
  if(!alt.length)return classes[grade.label][2]
  const c=new Chess(fen), reply=c.move(coord(after.pv[0]))
  const names={n:'knight',b:'bishop',r:'rook',q:'queen',p:'pawn'}
  if(reply.captured){
    const recapture=c.moves({verbose:true}).some(m=>m.to===reply.to&&m.captured)
    const target=names[reply.captured]
    if(!recapture)return opponent+' can take the '+target+' on '+reply.to+' with '+reply.san+'. There is no immediate recapture.'
    return opponent+' can take the '+target+' with '+reply.san+'. Check the exchange after '+alt.join(' ')+'.'
  }
  if(c.inCheck())return opponent+' gains time with check. One continuation is '+alt.join(' ')+'.'
  return opponent+' can respond with '+alt.join(' ')+'.'
}
function detail(){
  const i=game.ply, m=game.moves[i-1],g=game.grades[i-1]
  if(drill){
    $('#review-detail').innerHTML=`<div class="panel feedback"><h2>Find a better move for ${side(turn())}</h2><p>${esc(drill.feedback||'Play the strongest move on the board. The engine suggestion is hidden.')}</p><div class="row actions"><button class="outline" data-do="reveal">Show solution</button><button class="quiet" data-do="cancelDrill">Cancel</button></div></div>`
    return
  }
  const before=game.scores[i-1]?.[0],after=game.scores[i]?.[0]
  let content=''
  if(g){
    const pv=lineSAN(game.fens[i-1],before.pv,7)
    const best=uci(m)===before.pv[0], name=side(m.color)
    const alt=lineSAN(game.fens[i],after.pv,5)
    const mateIn=score=>score.mate?' in '+Math.abs(score.mate):''
    const reason=game.ends[i]?game.ends[i]+'.':g.allowedMate?'This lets '+side(other(m.color))+' force checkmate'+mateIn(after)+(alt.length?', starting with '+alt[0]:'')+'.':g.missedMate?name+' missed a forced mate'+mateIn(before)+'.':g.label==='Brilliant'?
      'The '+({n:'knight',r:'rook',b:'bishop',q:'queen'})[m.piece]+' can be taken, but '+name+' has enough compensation.':
      g.label==='Great'?'Only this move keeps the best evaluation.':g.label==='Book'?'This move follows a known opening line.':
      errors.includes(g.label)?explainLoss(game.fens[i],after,m,alt,g):classes[g.label][2]
    content=`<div class="row between"><h2>${badge(g.label)}${num(m)}${m.san} · ${g.label}</h2><strong class="delta">${showScore(before)} &nbsp;→&nbsp; ${after.terminal?game.ends[i].split(' · ')[0]:showScore(after)}</strong></div>
      <p>${reason}</p><p class="recommend"><b>${best?'Engine line':'Best was '+g.best}</b> ${(best?pv:pv.slice(1)).join(' ')}</p>
      <div class="row actions">${!best?'<button class="outline" data-do="best">Try '+g.best+'</button>':''}
      ${errors.includes(g.label)?'<button class="primary" data-do="drill">Retry move</button>':''}<button class="quiet" data-do="analyse">Explore position</button></div>`
  }else content=`<h2>${m?num(m)+m.san:'Starting position'}</h2><p>${m?(paused?'Review paused.':busy?'Stockfish is checking this move…':'Resume the review to see this move’s feedback.'):'Select a move to compare it with the engine’s choice.'}</p>`
  const n=critical().length
  $('#review-detail').innerHTML=`<div class="panel feedback">${content}</div><div class="row review-nav">
    <select id="filter" aria-label="Filter errors">${[['both','Both sides'],['w','White'],['b','Black']].map(([k,label])=>`<option value="${k}" ${k===sideFilter?'selected':''}>${label}</option>`).join('')}</select>
    <div class="row">${btn('prevError','prev','Previous error',!n)}<button data-do="nextError" class="outline" ${n?'':'disabled'}>Next error (${n})</button></div></div>`
  $('#filter').onchange=e=>{sideFilter=e.target.value;detail();nextError()}
}
function selectGrade(label,color){
  const matches=game.grades.map((g,i)=>g?.label===label&&(!color||game.moves[i].color===color)?i+1:null).filter(Boolean)
  if(matches.length){dialog.close();go(matches.find(n=>n>game.ply)??matches[0])}
}
function breakdown(){
  const white=summary(game,'w'),black=summary(game,'b')
  const count=(data,label,color)=>`<button data-grade="${label}" data-side="${color}" ${!data.counts[label]?'disabled':''}>${data.counts[label]||0}</button>`
  modal('Move breakdown',`<p>Select a count to visit a move.</p><div class="all-counts"><b>White</b><b>Classification</b><b>Black</b>
    ${Object.keys(classes).map(label=>count(white,label,'w')+'<span>'+badge(label)+label+'</span>'+count(black,label,'b')).join('')}</div>
    <button class="link" data-do="rules">How moves are judged</button>`)
}
function explain(){
  modal('How moves are judged',`<p>Stockfish 19 Lite evaluates each position for both sides. Positive numbers favour White, negative numbers favour Black. One point is roughly a pawn. M means forced mate.</p>
    <p>Chessroom estimates each side’s chances from the score. A drop of 5, 12 or 28 percentage points typically means an inaccuracy, mistake or blunder. Missed wins, mates and sacrifices get extra checks.</p>
    <div class="rules">${Object.entries(classes).map(([label,[,,desc]])=>'<div>'+badge(label)+'<p><strong>'+label+'</strong> '+desc+'</p></div>').join('')}</div>
    <p>Accuracy averages a score that falls as each move loses chances. Labels and percentages are Chessroom estimates. Different engines, depths and platforms may disagree.</p>`)
}
function startDrill(){
  const target=game.ply
  stopPlay()
  game.ply--
  drill={target,answer:game.scores[game.ply][0].pv[0]}
  renderPosition()
  if(innerWidth<840)$('#board').scrollIntoView({block:'center'})
}
function answerDrill(token){
  if(token===drill.answer){toast('Correct · '+game.grades[drill.target-1].best);playBest()}
  else{
    const m=new Chess(game.fens[game.ply]).move(coord(token))
    drill.feedback=m.san+' is legal. Look for a stronger move.'
    detail();toast(drill.feedback)
  }
}
function playBest(){
  const parent=game
  const target=drill?.target||game.ply,i=target-1
  const token=parent.scores[i][0].pv[0]
  drill=null
  game=branch(parent,i);parent.ply=target;parents.push(parent)
  const c=chessAt(game)
  addMove(game,c,c.move(coord(token)))
  enabled=true;navigate('analysis')
}

function importDialog(){
  stopPlay();if(!inCourse())toolbar()
  modal('Import game',`<p>Paste a game to review both sides, or a position to open the analysis board.</p>
  <div class="row import-label"><label for="notation">Game or position</label><button id="sample-fill" class="link">Use example</button></div>
  <textarea id="notation" spellcheck="false" autocapitalize="off" autocomplete="off" maxlength="${MAX_TEXT}" placeholder="1. e4 c5 2. Nf3 d6 3. d4 cxd4 …" autofocus></textarea>
  <div class="row import-tools"><button class="outline" id="browse">${icon('import')}Open file</button><input id="file" type="file" accept=".pgn,.fen,.txt,.epd,.json,.uci,text/plain,application/x-chess-pgn" hidden>
  <button class="quiet" id="clear">Clear</button></div>
  <div id="choose" hidden><label for="game-choice">Choose a game</label><select id="game-choice"></select></div>
  <details class="formats"><summary>Supported formats</summary><p>Standard chess PGN from Chess.com or Lichess, SAN, LAN, UCI, ICCF numbers, figurine moves, FEN, EPD positions and JSON with pgn or moves.</p><p>For annotated games, the main line is reviewed. Archives can contain up to 150 games. Import one at a time, up to 300 full moves and 512 KB. Paste game text instead of a URL.</p></details>
  <div id="problem" role="alert"></div>
  <div class="dialog-actions row"><button class="outline" id="open-board">Open on board</button><button class="primary" id="run-review">Review game</button></div>
  <small class="private row">${icon('shield')}Processed only on this device</small>`,'import-dialog')
  const input=$('#notation'),problem=$('#problem'),choice=$('#game-choice')
  let games=[],isSample=false
  function change(){
    isSample=false;games=[];problem.textContent='';$('#choose').hidden=true
    if(!input.value.trim())return
    try{games=splitGames(input.value)}catch(e){problem.textContent=e.message;return}
    if(games.length>1){
      choice.replaceChildren(...games.map((s,i)=>new Option((i+1)+'. '+gameName(s),String(i))))
      $('#choose').hidden=false
    }
  }
  input.oninput=change
  input.onpaste=e=>{if(e.clipboardData?.getData('text').length>MAX_TEXT){e.preventDefault();problem.textContent='Paste a game under 512 KB.'}}
  $('#clear').onclick=()=>{input.value='';change();input.focus()}
  $('#sample-fill').onclick=()=>{input.value=SAMPLE;change();isSample=true}
  $('#browse').onclick=()=>$('#file').click()
  $('#file').onchange=async e=>{
    const f=e.target.files[0]
    if(!f)return
    if(f.size>MAX_TEXT){problem.textContent='The file exceeds 512 KB.';return}
    try{input.value=await f.text();change()}catch{problem.textContent='This file could not be read as text.'}
  }
  function run(review){
    try{
      if(!games.length)games=splitGames(input.value)
      const g=isSample?sample():parseGame(games[+choice.value||0])
      if(review&&g.moves.length&&!isSample)g.ply=1
      dialog.close()
      load(g,review&&g.moves.length?'review':'analysis')
      if(!g.moves.length&&review)toast('Position loaded. Play moves to review them.')
    }catch(e){problem.textContent=e.message;input.focus()}
  }
  $('#run-review').onclick=()=>run(true)
  $('#open-board').onclick=()=>run(false)
  input.onkeydown=e=>{if((e.ctrlKey||e.metaKey)&&e.key==='Enter')run(true)}
}
$('#import').onclick=importDialog
function gameMenu(){
  const item=(id,ic,label)=>`<button data-do="${id}">${icon(ic)}${label}</button>`
  modal('Game options',`<div class="option-list">
  ${parents.length?item('return','back','Return to parent line'):''}
  ${game.moves.length?item(inReview()?'analyse':'review',inReview()?'board':'chart',inReview()?'Explore on board':'Review this game'):''}
  ${item('copy-fen','copy','Copy current FEN')}${item('copy-pgn','copy','Copy PGN')}${item('download','disk','Save annotated PGN')}
  ${item('example','book','Load example game')}${lastGame?item('restore','reset','Restore previous game'):''}
  </div><p>Only course progress and settings are saved between visits. Save a PGN to keep this game.</p>`)
}

function settings(){
  if(playing){stopPlay();toolbar()}
  const select=(name,key,choices)=>`<label class="setting">${name}<select id="opt-${key}">${choices.map(([v,label])=>`<option value="${v}" ${options[key]===v?'selected':''}>${label}</option>`).join('')}</select></label>`
  const check=(name,key)=>`<label class="setting">${name}<input type="checkbox" id="opt-${key}" ${options[key]?'checked':''}></label>`
  modal('Settings',`<div class="settings">
    ${select('Live depth','depth',[[12,'12 · Fast'],[16,'16 · Balanced'],[20,'20 · Deep']])}
    ${select('Engine lines','lines',[[1,'1'],[2,'2'],[3,'3']])}
    ${select('Game review depth','review',[[9,'9 · Fast'],[12,'12 · Balanced'],[15,'15 · Deep']])}
    ${check('Use JavaScript Stockfish','compatibility')}
    <p>Depth is a target. The time limit may stop a search early on slower devices.</p>
    ${select('Board colour','color',[['violet','Lavender'],['slate','Slate'],['green','Forest']])}
    ${check('Best move arrow','arrows')}${check('Evaluation bar','meter')}${check('Coordinates','coords')}
    </div><button class="primary full" id="apply">Apply settings</button>`)
  $('#apply').onclick=()=>{
    const prev=options.review,previousMode=options.compatibility
    for(const k of Object.keys(options)){
      const el=$('#opt-'+k)
      options[k]=typeof options[k]==='boolean'?el.checked:typeof options[k]==='number'?Number(el.value):el.value
    }
    if(!saveLocal('chessroom-prefs',options))toast('Settings apply for this session only.')
    document.body.dataset.board=options.color
    dialog.close()
    const restart=previousMode!==options.compatibility
    if(restart){
      stopLive();stopBatch();engine.close()
      engine.initial=engine.preferred=engine.mode=options.compatibility?'asm':'wasm'
      engineStatus(engine.mode)
    }
    if(prev!==options.review||restart){if(drill){game.ply=drill.target;drill=null}game.grades=[];game.scores=[];paused=false;stopBatch()}
    if(!inCourse()){renderPosition();if(prev!==options.review||restart)startBatch()}
  }
}
$('#settings').innerHTML=icon('settings')
$('#settings').onclick=settings
function offlineStatus(ready,label){
  offlineReady=ready
  $('#offline').classList.toggle('ready',ready)
  $('#offline').innerHTML=icon(ready?'cloud':'disk')+label
  engineStatus(engine.mode)
}
async function cacheApp(){
  if(offlineMode){offlineStatus(true,'Offline copy');return}
  offlineStatus(false,'Offline access')
  if(!('serviceWorker' in navigator)||!window.isSecureContext){console.warn('Offline storage unavailable');return}
  navigator.serviceWorker.addEventListener('message',e=>{if(e.data?.cacheFailure)console.warn('Offline asset unavailable',e.data.cacheFailure)})
  try{
    const registration=await navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'})
    if(registration.installing)registration.installing.addEventListener('statechange',e=>{
      if(e.target.state==='redundant')console.warn('Offline installation interrupted')
    })
    const verify=async()=>{
      const active=registration.active
      if(!active)return
      const channel=new MessageChannel()
      channel.port1.onmessage=e=>{if(e.data==='cached')offlineStatus(true,'Offline ready');channel.port1.close()}
      active.postMessage('check',[channel.port2])
    }
    navigator.serviceWorker.addEventListener('controllerchange',verify)
    await navigator.serviceWorker.ready
    await verify()
  }catch(e){console.warn('Could not enable offline cache',e.message);offlineStatus(false,'Offline access')}
}
$('#offline').onclick=()=>{
  stopPlay()
  modal('Offline access',`<p>${offlineMode?'This file includes Chessroom, its engine and all course material. You can open it without a connection.':offlineReady?'Chessroom and Stockfish are cached. Reopen this address in the same browser while offline. Clearing site data removes the cache.':'This browser hasn’t confirmed a complete offline cache. Save the standalone file before disconnecting.'}</p>
    ${offlineMode?'':'<button id="save-offline" class="primary full download">'+icon('disk')+'Save offline copy</button><p>Open the downloaded HTML file in your browser. It runs independently of this site. Progress is separate in the downloaded copy.</p>'}
    <h3>Local data</h3><p>Course progress and settings stay in this browser. Game text and evaluations stay in memory until you leave. Save a PGN from the moves menu to keep your game.</p>`)
  if(!offlineMode)$('#save-offline').onclick=async e=>{
    const button=e.currentTarget
    button.disabled=true
    try{
      const [template,wasm,asm]=await Promise.all(['./offline.json','./engine-worker.js','./stockfish-19-asm.js'].map(async file=>{
        const response=await fetch(file,{mode:'same-origin'})
        if(!response.ok)throw Error()
        return file.endsWith('json')?response.json():response.text()
      }))
      const html=template.html.replace('%%WASM_SOURCE%%',()=>wasm).replace('%%ASM_SOURCE%%',()=>asm)
      const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(html))
      if(btoa(String.fromCharCode(...new Uint8Array(hash)))!==template.hash)throw Error()
      download(html,'Chessroom.html','text/html')
      dialog.close()
    }catch{button.textContent='Could not prepare the file. Retry'}
    finally{button.disabled=false}
  }
}
$('#about').onclick=()=>{
  modal('About Chessroom',`<p>Explore both sides of a game, review mistakes and practise positions from the Sicilian Defence course.</p>
    <p>Use the left and right keys to step through moves, Home and End to jump, and F to flip the board. Right-drag to draw an arrow. Right-click a square to circle it.</p>
    <button class="link" data-do="rules">How moves are judged</button>
    <h3>Engine and credits</h3><p>Stockfish 19 Lite with an automatic JavaScript fallback. Both engines run locally. Stockfish.js 19.0.2 by Nathan Rugg and Chess.com, based on Stockfish by T. Romstad, M. Costalba, J. Kiiski, G. Linscott and contributors. Neural network by Chris Bao.</p>
    <div class="licenses"><a data-license="stockfish-license.txt" href="./stockfish-license.txt">GNU GPL v3</a> · <a href="https://github.com/nmrugg/stockfish.js/tree/v19.0.2" target="_blank" rel="noopener noreferrer">Engine source and build scripts</a>
    <p>Rules by <a data-license="license.txt" href="./license.txt">chess.js</a> · Pieces by Cburnett, <a href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noopener noreferrer">CC BY-SA 3.0</a> · <a data-license="font.txt" href="./font.txt">Manrope</a></p></div>`)
  if(typeof OFFLINE_LICENSES!=='undefined')dialog.querySelectorAll('[data-license]').forEach(a=>{
    a.href='#'
    a.onclick=e=>{e.preventDefault();modal('License','<pre>'+esc(OFFLINE_LICENSES[a.dataset.license])+'</pre>')}
  })
}

const actions={
  first:()=>go(0),last:()=>go(game.moves.length),next:()=>go(game.ply+1),prev:()=>go(game.ply-1),play,
  flip:()=>{flipped=!flipped;setBoard(game,options,flipped,inReview()&&!drill,playMove);updateLine()},
  focus:()=>{setFocus(!focus);toolbar();if(!focus)movePanel()},
  tune:settings,toggle:()=>{
    enabled=!enabled;stopLive()
    if(!enabled){stopBatch();engine.close();chart();updateLine()}
    else{paused=false;startLive();startBatch()}
  },
  retry:()=>{stopLive();startLive()},
  batch:()=>{if(busy){paused=true;stopBatch();refreshReport()}else{paused=false;startBatch()}},
  rerun:()=>{if(drill)go(drill.target);paused=false;startBatch(true)},
  review:()=>navigate('review'),analyse:()=>navigate('analysis'),more:gameMenu,
  return:restore,restore:()=>{
    if(!lastGame)return
    const saved=lastGame;lastGame={game,parents,flipped}
    game=saved.game;parents=saved.parents;flipped=saved.flipped;navigate('analysis')
  },
  example:()=>load(sample(),'analysis'),
  'copy-pgn':()=>copy(asPGN(game),'PGN'),'copy-fen':()=>copy(game.fens[game.ply],'FEN'),
  download:()=>download(asPGN(game,true),'Chessroom.pgn','application/x-chess-pgn'),
  breakdown,rules:explain,best:playBest,drill:startDrill,cancelDrill:()=>go(drill.target),reveal:playBest,
  prevError:()=>nextError(-1),nextError:()=>nextError(1)
}
document.addEventListener('click',e=>{
  const b=e.target.closest('button')
  if(!b||b.disabled)return
  const {do:action,ply,line:token,grade:label,side:color}=b.dataset
  if(ply)go(+ply)
  else if(token)playMove(token)
  else if(label)selectGrade(label,color)
  else if(action&&Object.hasOwn(actions,action)){
    if(dialog.open)dialog.close()
    if(action==='more'||action==='tune'){stopPlay();toolbar()}
    actions[action]()
  }
})
document.addEventListener('keydown',e=>{
  if(dialog.open||inCourse()||e.altKey||e.ctrlKey||e.metaKey||/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return
  const action={ArrowLeft:'prev',ArrowRight:'next',Home:'first',End:'last',f:'flip',F:'flip',Escape:focus?'focus':null}[e.key]
  if(action){e.preventDefault();actions[action]()}
})
document.addEventListener('visibilitychange',()=>{if(document.hidden){stopPlay();if(!inCourse())toolbar()}})
document.body.dataset.board=options.color
navigate(location.hash.slice(1),true)
cacheApp()
