import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {Chess,DEFAULT_POSITION} from './dist/chess.js'
import {tasks,split} from './dist/course.js'
import {example} from './dist/example.js'
import {parseGame,splitGames,position,lineSAN,SAMPLE,asPGN,branch,showScore,MAX_TEXT,uci,coord} from './dist/game.js'
import {grade,Engine,regrade,summary,infoLine,openingName,classes} from './dist/engine.js'
import {localWorker} from './seed.mjs'
const hash=data=>createHash('sha256').update(data).digest('base64')
assert.equal(tasks.length,50)
assert.equal(split,38)
for(const t of tasks){
  const c=new Chess()
  for(const move of t.pre.split(' '))c.move(move,{strict:true})
  assert.equal(c.turn(),'b')
  c.move(t.answer,{strict:true})
  assert.equal(c.turn(),'w')
  assert.equal(parseGame(t.pre+' '+t.answer).fens.at(-1),c.fen())
}
console.log('Passed all 50 guided decisions and puzzles')
const notation=s=>parseGame(splitGames(s)[0]).moves.map(m=>m.san).join(' ')
const target='e4 e5 Nf3 Nc6'
for(const text of [
  '1.e4 e5 2.Nf3 Nc6 *','e4, e5, Nf3, Nc6','1.e4 $1 e5?! 2.♘f3 ♞c6',
  '1. e4 {[%clk 0:00:13]} (1. d4 d5 (1... c5)) 1...e5 2. Nf3 ; comment\nNc6',
  '[Event "Example"]\r\n[White "Test"]\r\n\r\n1. e4 e5 2. Nf3 Nc6 1/2-1/2',
  'e2e4 e7e5 g1f3 b8c6','e2e4e7e5g1f3b8c6','position startpos moves e2e4 e7e5 g1f3 b8c6',
  'position fen '+DEFAULT_POSITION+' moves e2e4 e7e5 g1f3 b8c6',
  'Pe2-e4 e7-e5 Ng1-f3 Nb8c6','5254 5755 7163 2836',
  '["e4","e5","Nf3","Nc6"]','{"pgn":"1.e4 e5 2.Nf3 Nc6"}',
  '{"moves":[{"san":"e4"},{"uci":"e7e5"},{"san":"Nf3"},{"uci":"b8c6"}]}'
])assert.equal(notation(text),target,text)
assert.equal(notation('e2e4b8c6'),'e4 Nc6')
assert.equal(notation('1.e4 e5 2.Nf3 Nc6 3.Bc4 Nf6 4.0-0'),'e4 e5 Nf3 Nc6 Bc4 Nf6 O-O')
assert.equal(notation('1. e4 a6 2. e5 d5 3. exd6 e.p.'),'e4 a6 e5 d5 exd6')
assert.equal(notation('8/8/8/3pP3/7k/8/8/K7 w - d6 0 1 moves e5d6'),'exd6')
assert.equal(notation('[SetUp "1"]\n[FEN "7k/4P3/8/8/8/8/8/K7 w - - 0 1"]\n1.e8=Q+'),'e8=Q+')
assert.equal(notation('position fen 7k/4P3/8/8/8/8/8/K7 w - - 0 1 moves e7e8n'),'e8=N')
assert.equal(notation('7k/8/8/8/8/8/8/K7 w - - bm Kb2; id "test";'),'')
assert.equal(notation('7k/8/8/8/8/8/7p/K7 b - - 0 14 moves h2h1q'),'h1=Q+')
assert.equal(position(DEFAULT_POSITION),DEFAULT_POSITION)
const archive=splitGames('[White "A"]\n[Black "B"]\n1.e4 *\n\n[White "C"]\n[Black "D"]\n1.d4 *')
assert.equal(archive.length,2)
assert.equal(parseGame(archive[1]).meta.white,'C')
assert.equal(splitGames('{"games":[{"pgn":"1.e4"},{"pgn":"1.d4"}]}').length,2)
assert.equal(parseGame('[White "<img src=x>"]\n1.d4').meta.white,'<img src=x>')
for(const text of ['','1. e5','e4 e5 Nf3 Nc6 3. Qh9', 'e4 <img>', 'e4 e5 2. --','1. f3 e5 2. g4 Qh4# 3. e4',
  '1. e4 {missing','1. e4 (1. d4','1.e4 1-0 d5','https://example.com/1','[Variant "Atomic"]\n1.e4',
  '8/8/8/8/8/8/8/8 w - - 0 1','8/8/8/8/8/8/8/Kk6 w - - 0 1',
  '7k/8/8/8/8/8/8/K7 w K - 0 1','7k/8/8/8/8/8/8/K7 w - d6 0 1',
  '7k/8/8/8/8/8/8/K7 w - - 0 1\nquit','7k/7Q/8/8/8/8/8/K7 w - - 0 1',
  '7k/4P3/8/8/8/8/8/K7 w - - 0 1 moves e7e8','1'.repeat(MAX_TEXT),'a'.repeat(MAX_TEXT+1)
])assert.throws(()=>notation(text),Error,text.slice(0,50))
console.log('Passed standard formats, special moves, archives, illegal moves, malformed and oversized input')
const g=parseGame(SAMPLE)
g.scores=example
assert.equal(example.length,g.fens.length)
for(const [i,lines] of example.entries()){
  for(const line of lines)assert.equal(lineSAN(g.fens[i],line.pv,16).length,line.pv.length,'illegal PV at '+i)
}
regrade(g)
assert.ok(g.grades.every(x=>x&&classes[x.label]))
assert.equal(g.grades[10].label,'Brilliant')
assert.equal(g.grades[10].best,'Nxf7')
assert.equal(openingName(g),'Italian Game · Fried Liver Attack')
assert.equal(openingName(parseGame('e4 c5 Nf3 Nc6 d4')),'Open Sicilian')
assert.equal(openingName(parseGame('e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6')),'Sicilian Defence · Accelerated Dragon')
assert.equal(branch(g,4).moves.length,4)
assert.equal(g.moves.length,26)
assert.deepEqual(parseGame(asPGN(g,true)).fens,g.fens)
assert.deepEqual(parseGame(asPGN(parseGame('7k/8/8/8/8/8/7p/K7 b - - 0 14 moves h2h1q'))).moves.map(uci),['h2h1q'])
for(const color of ['w','b']){
  const {accuracy,counts}=summary(g,color)
  assert.ok(+accuracy>0&&+accuracy<=100)
  assert.equal(Object.values(counts).reduce((a,b)=>a+b),13)
}
assert.equal(infoLine('info depth 10 seldepth 5 multipv 1 score mate 2 nodes 133 pv d8h4','b').mate,-2)
const test=parseGame('f3')
for(const [before,after,label] of [[23,-50,'Inaccuracy'],[40,-130,'Mistake'],[240,42,'Miss'],[55,-750,'Blunder'],[6,0,'Excellent'],[30,-3,'Good']]){
  test.scores=[[{pv:['e2e4'],cp:before}],[{pv:['e7e5'],cp:after}]]
  assert.equal(grade(test,0).label,label)
}
console.log('Passed move grading, principal variations, branching, accuracy and annotated PGN round trips')
const engine=new Engine(localWorker)
try{
  const mate=parseGame('1.f3 e5 2.g4 Qh4#')
  for(let i=0;i<mate.fens.length;i++)mate.scores[i]=await engine.evaluate(mate,i,10,2,2000)
  regrade(mate)
  assert.ok(mate.grades[2].allowedMate)
  assert.equal(mate.grades[2].label,'Blunder')
  assert.equal(mate.scores[3][0].mate,-1)
  assert.equal(mate.scores[3][0].pv[0],'d8h4')
  assert.ok(mate.ends[4].startsWith('Checkmate'))
  const lines=await engine.evaluate(parseGame('e4 c5'),2,10,3,3000)
  assert.equal(lines.length,3)
  assert.ok(lines.every(l=>l.depth>=8))
  console.log('Stockfish evaluated both sides, detected mate and returned three live lines')
}finally{engine.close()}
// Exercise automatic handover without relying on a browser extension or a server.
const quiet=()=>({postMessage(){},terminate(){}})
const matePosition=parseGame('1.f3 e5 2.g4')
const started=[]
const recovery=new Engine(mode=>{
  started.push(mode)
  if(mode==='wasm')return quiet()
  assert.equal(mode,'asm')
  return localWorker(mode)
},{bootMs:3500})
try{
  const first=recovery.evaluate(matePosition,3,9,2,1000)
  const found=await first
  assert.equal(found[0].pv[0],'d8h4')
  assert.equal(found[0].mate,-1)
  const second=await recovery.evaluate(matePosition,2,8,2,800)
  assert.notEqual(second[0].pv[0],'d8h4')
  assert.deepEqual(started,['wasm','asm'])
}finally{recovery.close()}

function mockWorker(mode,command){
  const worker=quiet()
  const emit=data=>queueMicrotask(()=>worker.onmessage?.({data}))
  worker.postMessage=text=>{
    if(text==='uci')emit('uciok')
    else if(text==='isready')emit('readyok')
    else command(text,emit,mode)
  }
  return worker
}
function sendLine(emit,move){
  emit('info depth 7 seldepth 12 multipv 1 score cp 18 nodes 1000 pv '+move)
}
const hung=new Engine(mode=>mockWorker(mode,(text,emit)=>{
  if(text.startsWith('go ')&&mode==='asm'){sendLine(emit,'e2e4');emit('bestmove e2e4')}
}),{graceMs:25})
const standard=parseGame(DEFAULT_POSITION)
assert.equal((await hung.evaluate(standard,0,7,1,10))[0].pv[0],'e2e4')
assert.equal(hung.mode,'asm')
hung.close()
const partial=new Engine(mode=>mockWorker(mode,(text,emit)=>{
  if(text.startsWith('go '))sendLine(emit,'d2d4')
}),{graceMs:25})
assert.equal((await partial.evaluate(standard,0,7,1,10))[0].pv[0],'d2d4')
assert.equal(partial.phase,'idle')
partial.close()
let searches=0
const race=new Engine(mode=>mockWorker(mode,(text,emit)=>{
  if(text==='stop'){sendLine(emit,'d2d4');emit('bestmove d2d4')}
  if(text.startsWith('go ')&&++searches===2){sendLine(emit,'d8h4');emit('bestmove d8h4')}
}))
const old=race.evaluate(standard,0,12,1,500)
await new Promise(r=>setTimeout(r,5))
const newest=race.evaluate(matePosition,3,10,1,500)
assert.equal(await old,null)
assert.equal((await newest)[0].pv[0],'d8h4')
assert.equal(searches,2)
race.close()
const denied=[]
const blocked=new Engine(mode=>{
  denied.push(mode)
  if(mode!=='page')throw Error('Workers unavailable')
  return mockWorker(mode,(text,emit)=>{
    if(text.startsWith('go ')){sendLine(emit,'c2c4');emit('bestmove c2c4')}
  })
})
assert.equal((await blocked.evaluate(standard,0,7,1,100))[0].pv[0],'c2c4')
assert.deepEqual(denied,['wasm','asm','page'])
blocked.close()
console.log('Passed stalled startup and search, real JavaScript Stockfish, worker restrictions, partial results and rapid cancellation')
const file=f=>readFileSync('dist/'+f)
const sw=file('sw.js').toString()
const hashes=JSON.parse(sw.match(/const ASSETS=(\{[^]*?\n\})/)[1])
for(const name of readdirSync('dist').filter(n=>n!=='sw.js'&&!n.startsWith('qa-')))assert.equal(hashes[name],'sha256-'+hash(file(name)),name)
const template=JSON.parse(file('offline.json'))
const offline=template.html.replace('%%WASM_SOURCE%%',()=>file('engine-worker.js').toString()).replace('%%ASM_SOURCE%%',()=>file('stockfish-19-asm.js').toString())
assert.equal(hash(offline),template.hash)
assert.ok(offline.includes("'sha256-"+hash(file('stockfish-19-asm.js'))+"'"))
assert.ok(file('engine-worker.js').includes(readFileSync('vendor/stockfish-19-lite-single.wasm').toString('base64')))
const script=offline.match(/<script>([^]*?)<\/script>/)[1]
assert.ok(offline.includes("'sha256-"+hash(script)+"'"))
assert.ok(offline.includes("connect-src 'none'"))
assert.ok(!/<script [^>]*src=|<link rel="stylesheet"/i.test(offline))
assert.equal(hash(readFileSync('vendor/stockfish-19-lite-single.wasm')),'7k8RW9stMsrflsraEEoFtewlfXrW9XWCGQtJvHHwlt4=')
console.log('Verified offline assets, standalone reconstruction, script policy and engine checksum')
