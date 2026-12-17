import {Chess} from './chess.js'
import {tasks} from './course.js'
import {uci,coord,lineSAN,direction,other} from './game.js'

// UCI scores are relative to the player to move. Everywhere else, positive favors White.
export function infoLine(text,color){
  if(!text.startsWith('info depth ')||/upperbound|lowerbound/.test(text))return
  const match=/^info depth (\d+) .*?multipv (\d+) score (cp|mate) (-?\d+) .*? pv (.+)/.exec(text)
  if(!match)return
  const [,depth,index,kind,value,body]=match
  const pv=body.trim().split(/\s+/).filter(v=>/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(v)).slice(0,16)
  if(!pv.length)return
  const score=Number(value)*direction(color)
  return {index:+index-1,depth:+depth,pv,...(kind==='mate'?{mate:score,cp:Math.sign(score)*(32000-Math.abs(score))}:{cp:score})}
}

export function terminal(game,i){
  if(!game.ends[i])return null
  const sign=game.fens[i].split(' ')[1]==='w'?-1:1
  return [{depth:0,pv:[],cp:game.ends[i].startsWith('Checkmate')?sign*32000:0,terminal:true}]
}
// The JavaScript edition has a classic-script factory as well as a worker
// entry point. Keep the main-thread path for WebViews that disallow workers.
let scriptFactory
function localFactory(){
  const embedded=document.getElementById('sf-asm')
  if(embedded?._exports)return Promise.resolve(embedded._exports)
  if(!scriptFactory){
    scriptFactory=new Promise((resolve,reject)=>{
      const tag=document.createElement('script')
      tag.src='./stockfish-19-asm.js'
      tag.integrity='sha256-qLqbJKAOwY5LNEy5dk2kJoabAA2ZWlGntq4VoSs7rbU='
      tag.onload=()=>tag._exports?resolve(tag._exports):reject(Error('Missing engine'))
      tag.onerror=()=>reject(Error('Cannot load engine'))
      document.head.append(tag)
    }).catch(e=>{scriptFactory=null;throw e})
  }
  return scriptFactory
}
function inPageEngine(){
  let active=true
  const channel={
    terminate(){active=false},
    postMessage(command){
      // Yield to rendering between commands. A separate task for output also
      // prevents sending a new command during an Emscripten callback.
      work=work.then(async instance=>{
        await new Promise(r=>setTimeout(r,0))
        if(active)await instance.ccall('command',null,['string'],[command],{async:command.startsWith('go ')})
        return instance
      }).catch(fail)
    }
  }
  const fail=()=>{if(active)channel.onerror?.({})}
  const listener=data=>{if(active)queueMicrotask(()=>channel.onmessage?.({data}))}
  let work=localFactory().then(load=>active?load({listener,onDoneSearching(){}}):null).catch(fail)
  return channel
}

export function makeWorker(mode){
  if(mode==='page')return inPageEngine()
  if(typeof OFFLINE_ENGINE!=='undefined')return OFFLINE_ENGINE(mode)
  return new Worker(mode==='asm'?'./stockfish-19-asm.js':'./engine-worker.js')
}

// During iterative deepening a move can temporarily change its rank.
function distinctLines(lines){
  return lines.filter((line,i)=>line&&lines.findIndex(x=>x?.pv[0]===line.pv[0])===i)
}

const modes=['wasm','asm','page']
export class Engine{
  constructor(factory=makeWorker,{bootMs=6500,graceMs=2500,drainMs=1200,onMode}={}){
    this.factory=factory
    this.bootMs=bootMs
    this.graceMs=graceMs
    this.drainMs=drainMs
    this.onMode=onMode
    this.preferred=this.initial='wasm'
    this.mode='wasm'
    this.phase='idle'
  }
  watch(ms,handler){
    clearTimeout(this.timer)
    const worker=this.worker
    this.timer=setTimeout(()=>{if(worker===this.worker)handler()},ms)
  }
  dispose(){
    clearTimeout(this.timer)
    const w=this.worker
    this.worker=null
    this.phase='idle'
    if(w){
      w.onmessage=w.onerror=w.onmessageerror=null
      w.terminate()
    }
  }
  close(){
    this.dispose()
    this.job?.resolve(null)
    this.job=null
  }
  cancel(){
    this.job?.resolve(null)
    this.job=null
    // Retain a booting worker through quick move changes. When a search is
    // running, drain its bestmove before accepting output for a new position.
    if(this.phase!=='search')return
    this.phase='drain'
    this.watch(this.drainMs,()=>{
      this.dispose()
      if(this.job)this.boot()
    })
    try{this.worker.postMessage('stop')}catch{this.dispose()}
  }
  recover(){
    const failed=this.mode
    this.dispose()
    const job=this.job
    if(!job)return
    const partial=distinctLines(job.lines)
    if(partial.length&&partial[0].depth>=3){
      this.job=null
      job.resolve(partial)
      return
    }
    const next=modes[modes.indexOf(failed)+1]
    if(next){
      job.lines=[]
      this.boot(next)
      return
    }
    this.job=null
    this.preferred=this.initial||'wasm'
    job.reject(Error('Stockfish could not start in this browser. Open the downloaded copy in a full browser.'))
  }
  boot(mode=this.preferred){
    this.mode=mode
    this.phase='boot'
    if(mode==='wasm'&&typeof WebAssembly==='undefined'){this.recover();return}
    try{
      const w=this.worker=this.factory(mode)
      this.onMode?.(mode)
      w.onerror=w.onmessageerror=e=>{
        e.preventDefault?.()
        if(this.worker===w)this.recover()
      }
      w.onmessage=e=>{
        if(this.worker!==w)return
        const text=e.data
        if(text?.type==='engineFailure'){this.recover();return}
        if(typeof text!=='string')return
        if(this.phase==='boot'){
          if(text==='uciok'){
            w.postMessage('setoption name Hash value 8')
            w.postMessage('isready')
          }else if(text==='readyok'){
            clearTimeout(this.timer)
            this.preferred=mode
            this.phase='ready'
            if(this.job)this.launch()
          }
          return
        }
        if(this.phase==='drain'){
          if(text.startsWith('bestmove ')){
            clearTimeout(this.timer)
            this.phase='ready'
            if(this.job)this.launch()
          }
          return
        }
        const job=this.job
        if(!job||this.phase!=='search')return
        if(text.startsWith('bestmove ')){
          const lines=distinctLines(job.lines)
          if(!lines.length){this.recover();return}
          clearTimeout(this.timer)
          this.phase='ready'
          this.job=null
          job.resolve(lines)
        }else{
          const line=infoLine(text,job.color)
          if(!line||line.index<0||line.index>=job.count)return
          job.lines[line.index]=line
          if(line.index===0||line.index===job.count-1)job.onInfo?.(distinctLines(job.lines))
        }
      }
      this.watch(this.bootMs,()=>this.recover())
      w.postMessage('uci')
    }catch{this.recover()}
  }
  launch(){
    const {command,depth,count,ms}=this.job
    // Short slices keep the emergency no-worker mode usable on phones.
    const budget=this.mode==='page'?Math.min(ms,220):ms
    this.phase='search'
    this.watch(budget+this.graceMs,()=>this.recover())
    try{
      this.worker.postMessage('setoption name MultiPV value '+count)
      this.worker.postMessage(command)
      this.worker.postMessage('go depth '+depth+' movetime '+budget)
    }catch{this.recover()}
  }
  evaluate(game,i,depth,count,ms,onInfo){
    if(this.job)this.cancel()
    const end=terminal(game,i)
    if(end)return Promise.resolve(end)
    return new Promise((resolve,reject)=>{
      // Only normalized chess.js FEN and legal UCI moves reach the engine.
      const history=game.moves.slice(0,i).map(uci).join(' ')
      const command='position fen '+game.start+(history?' moves '+history:'')
      this.job={command,depth,count,ms,color:game.fens[i].split(' ')[1],lines:[],onInfo,resolve,reject}
      if(!this.worker)this.boot()
      else if(this.phase==='ready')this.launch()
    })
  }
}

export const classes={
  Brilliant:['!!','#26bcb4','A top engine move that offers material while keeping a sound position.'],
  Great:['!','#5b9ff7','The best move when the second choice is much weaker.'],
  Best:['★','#7dbb62','The engine’s top move.'],
  Excellent:['✓','#91bb85','Very close to the engine’s choice.'],
  Good:['✓','#93a5c0','A playable move with a small drop in evaluation.'],
  Book:['book','#ac8b70','A move in the built-in opening lines.'],
  Forced:['□','#91929f','The only legal move.'],
  Inaccuracy:['?!','#f1bb47','A small but meaningful loss of advantage.'],
  Mistake:['?','#f18f45','A significant loss of advantage.'],
  Miss:['×','#e56d83','A missed forced mate or a lost chance to win or recover.'],
  Blunder:['??','#ed595e','A major swing or a newly allowed forced mate.']
}
export const errors=['Inaccuracy','Mistake','Miss','Blunder']
const values={p:1,b:3,n:3,r:5,q:9,k:0}
const theory=new Map(),book=new Set()
// A book continuation can have a more specific name than its prefix.
function opening(text,title,firstPly){
  const seq=text.split(' ')
  for(let n=1;n<=seq.length;n++){
    const key=seq.slice(0,n).join(' ')
    book.add(key)
    if(n>=(firstPly||seq.length))theory.set(key,title)
  }
}
opening('e4','King’s Pawn Opening')
opening('d4','Queen’s Pawn Opening')
opening('e4 e5 Nf3','King’s Knight Opening')
opening('e4 c5 Nf3 Nc6 d4 cxd4 Nxd4','Open Sicilian',5)
opening('e4 e5','Open Game')
opening('e4 e5 Nf3 Nc6','King’s Knight Opening')
opening('e4 e5 Nf3 Nc6 Bc4','Italian Game')
opening('e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5','Italian Game · Two Knights Defence',6)
opening('e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4','Italian Game · Giuoco Piano',6)
opening('e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7','Ruy Lopez',5)
opening('e4 e5 Nf3 Nc6 d4 exd4 Nxd4','Scotch Game',5)
opening('e4 e5 Nc3 Nf6 f4','Vienna Game',3)
opening('e4 e5 f4 exf4','King’s Gambit',3)
opening('e4 c5','Sicilian Defence')
opening('e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3','Open Sicilian',5)
opening('e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6','Sicilian Defence · Najdorf')
opening('e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6','Sicilian Defence · Dragon')
opening('e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6','Sicilian Defence · Accelerated Dragon')
opening('e4 c5 c3 d5','Sicilian Defence · Alapin',3)
opening('e4 c5 d4 cxd4 c3','Sicilian Defence · Smith–Morra')
opening('e4 c6 d4 d5','Caro-Kann Defence',2)
opening('e4 e6 d4 d5','French Defence',2)
opening('e4 d5 exd5 Qxd5','Scandinavian Defence',2)
opening('e4 d6 d4 Nf6 Nc3 g6','Pirc Defence',2)
opening('d4 d5','Queen’s Pawn Game')
opening('d4 d5 c4','Queen’s Gambit')
opening('d4 d5 c4 e6 Nc3 Nf6','Queen’s Gambit Declined',4)
opening('d4 d5 c4 c6','Slav Defence')
opening('d4 d5 Bf4','London System',3)
opening('d4 d5 Nf3 Nf6 Bf4','London System')
opening('d4 Nf6','Indian Defence')
opening('d4 Nf6 c4 g6 Nc3 Bg7 e4 d6','King’s Indian Defence')
opening('d4 Nf6 c4 e6 Nc3 Bb4','Nimzo-Indian Defence',6)
theory.set('Nf3','Réti Opening')
theory.set('c4','English Opening')
book.add('Nf3');book.add('c4')
for(const t of tasks.slice(0,38)){
  const seq=(t.pre+' '+t.answer).split(' ')
  for(let n=1;n<=Math.min(16,seq.length);n++) book.add(seq.slice(0,n).join(' '))
}
export function openingName(game){
  if(!game.start.startsWith('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w '))return 'Custom position'
  const seq=game.moves.slice(0,Math.min(18,game.ply)).map(m=>m.san)
  if(seq.slice(0,11).join(' ')==='e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5 Nxf7')return 'Italian Game · Fried Liver Attack'
  while(seq.length){
    const name=theory.get(seq.join(' '))
    if(name)return name
    seq.pop()
  }
  return game.ply?game.meta.opening||'Opening moves':'Starting position'
}
export const chance=cp=>1/(1+Math.exp(-cp/270))
function offered(game,i,m){
  if(values[m.piece]<3||values[m.piece]<=values[m.captured||'k'])return false
  const c=new Chess(game.fens[i+1])
  // A simple equal trade is not a sacrifice. Check whether a legal capture
  // costs at least two points of material, allowing for an immediate recapture.
  for(const take of c.moves({verbose:true})){
    if(take.to!==m.to||!take.captured)continue
    c.move(take)
    const reply=c.moves({verbose:true}).some(r=>r.to===take.to&&r.captured)
    c.undo()
    if(values[m.piece]-(values[m.captured]||0)-(reply?values[take.piece]:0)>=2)return true
  }
  return false
}
export function grade(game,i){
  const m=game.moves[i], before=game.scores[i], after=game.scores[i+1]?.[0]
  if(!m||!before?.[0]?.pv.length||!after)return null
  const [first,runner]=before, sign=direction(m.color)
  const top=uci(m)===first.pv[0]
  const a=sign*first.cp, b=sign*after.cp
  const loss=top?0:Math.max(0,a-b)
  const drop=top?0:Math.max(0,(chance(a)-chance(b))*100)
  const gap=runner?100*(chance(a)-chance(sign*runner.cp)):0
  const best=lineSAN(game.fens[i],first.pv,1)[0]
  const missedMate=a>31000&&b<500
  const allowedMate=b< -31000&&a> -31000
  const theoryMove=i<16&&game.start.startsWith('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w ')&&book.has(game.moves.slice(0,i+1).map(m=>m.san).join(' '))
  let label
  if(!runner&&new Chess(game.fens[i]).moves().length===1)label='Forced'
  else if(theoryMove && drop<7)label='Book'
  else if(top&&a>=-35&&(a<450||first.mate)&&b>=-80&&offered(game,i,m))label='Brilliant'
  else if(top&&gap>=11&&a> -250)label='Great'
  else if(top)label='Best'
  else if(allowedMate||(drop>=28&&(!missedMate||b< -140)))label='Blunder'
  else if(missedMate || (a>140&&b<55&&drop>=10) ||
    (i>0&&errors.includes(game.grades[i-1]?.label)&&a>=-50&&b<-135&&drop>=10))label='Miss'
  else if(drop>=12)label='Mistake'
  else if(drop>=5)label='Inaccuracy'
  else if(drop>=2)label='Good'
  else label='Excellent'
  const accuracy=Math.max(0,Math.min(100,103*Math.exp(-0.043*drop)-3))
  return {label,best,drop,loss,accuracy,missedMate:!top&&missedMate,allowedMate:!top&&allowedMate}
}
export function regrade(game){
  game.grades=game.moves.map(()=>null)
  for(let i=0;i<game.moves.length;i++)game.grades[i]=grade(game,i)
}
export function summary(game,color){
  const grades=game.grades.filter((g,i)=>g&&game.moves[i].color===color)
  const accuracy=grades.length?(grades.reduce((sum,g)=>sum+g.accuracy,0)/grades.length).toFixed(1):'—'
  return {accuracy,counts:grades.reduce((acc,g)=>{acc[g.label]=(acc[g.label]||0)+1;return acc},{})}
}
