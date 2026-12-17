import {Chess, DEFAULT_POSITION, validateFen} from './chess.js'
export const SAMPLE = '1. e4 e5 2. Nf3 Nc6 3. Bc4 Nf6 4. Ng5 d5 5. exd5 Nxd5 6. Nxf7 Kxf7 7. Qf3+ Ke6 8. Nc3 Ne7 9. d4 c6 10. Bg5 h6 11. Bxe7 Bxe7 12. O-O-O Rf8 13. Qe4 Rxf2'
export const MAX_TEXT = 524288, MAX_PLIES = 600
const names = '♔♕♖♗♘♙♚♛♜♝♞♟'
const fail = message => {throw new Error(message)}
export const side = c => c === 'w' ? 'White' : 'Black'
export const other = c => c === 'w' ? 'b' : 'w'
export const direction = c => c === 'w' ? 1 : -1
export const num = m => m.number + (m.color === 'w' ? '. ' : '... ')
export const uci = m => m.from + m.to + (m.promotion || '')
export const coord = s => ({from:s.slice(0,2), to:s.slice(2,4), promotion:s[4]})
export const showScore = line => line == null ? '—' : line.terminal ? (line.cp?'mate':'draw') : line.mate !== undefined ?
  (line.mate<0?'−':'')+'M'+Math.abs(line.mate) : (line.cp>0?'+':'')+(line.cp/100).toFixed(2).replace('-','−')
export const resultOf = c => c.isCheckmate() ? 'Checkmate · '+side(other(c.turn()))+' wins' :
 c.isStalemate() ? 'Stalemate' : c.isInsufficientMaterial() ? 'Draw · Insufficient material' :
 c.isThreefoldRepetition() ? 'Draw by repetition' : c.isDrawByFiftyMoves() ? 'Draw · 50-move rule' : ''

// Validate the parts of a FEN that would otherwise be passed directly to UCI.
export function position(raw){
  let parts=raw.trim().split(/\s+/)
  if(parts.length===4) parts.push('0','1')
  let fen=parts.join(' '), [placement,turn,rights,ep,half,full]=parts
  if(!/^[1-8pbnrqkPBNRQK/]{15,71}$/.test(placement) || !/^(-|K?Q?k?q?)$/.test(rights) ||
      !/^\d{1,4}$/.test(half)||!/^\d{1,5}$/.test(full)) fail('Check the FEN board, castling rights and counters.')
  const valid=validateFen(fen)
  if(!valid.ok) fail(valid.error)
  const c=new Chess(fen), board=c.board().flat().filter(Boolean)
  for(const color of ['w','b']){
    const pieces=board.filter(p=>p.color===color)
    const count=t=>pieces.filter(p=>p.type===t).length
    const needed=Math.max(0,count('q')-1)+['n','b','r'].reduce((s,t)=>s+Math.max(0,count(t)-2),0)
    if(pieces.length>16 || count('p')+needed>8) fail('This FEN has too many pieces or promotions.')
    if(turn!==color && c.isAttacked(pieces.find(p=>p.type==='k').square,turn)) fail('The side that just moved cannot be in check. Check whose turn it is.')
    const rank=color==='w'?'1':'8'
    for(const [letter,file] of [['k','h'],['q','a']]){
      if(rights.includes(color==='w'?letter.toUpperCase():letter) &&
         (!c.findPiece({color,type:'k'}).includes('e'+rank)||!c.findPiece({color,type:'r'}).includes(file+rank)))
        fail('Castling rights do not match the king and rook squares.')
    }
  }
  if(ep!=='-'){
    const pawn=c.get(ep[0]+(turn==='b'?'4':'5'))
    if(c.get(ep)||c.get(ep[0]+(turn==='b'?'2':'7'))||pawn?.type!=='p'||pawn.color===turn) fail('The en passant target does not match a double pawn move.')
  }
  return c.fen()
}

function readMove(c,token){
  let s=token.replace(/[♔-♟]/gu,x=>'KQRBNPKQRBNP'[names.indexOf(x)])
    .replace(/[!?+#‼⁇⁉⁈]+$/gu,'').replace(/[×:]/g,'x').replace(/[–—]/g,'-')
    .replace(/^[o0]-[o0](-[o0])?$/i,v=>v.toUpperCase().replace(/0/g,'O'))
  if(s.length>16||!s||s==='--') throw Error()
  if(/^[1-8]{4}[1-4]?$/.test(s))s='abcdefgh'[+s[0]-1]+s[1]+'abcdefgh'[+s[2]-1]+s[3]+(' qrbn'[s[4]]||'')
  let long=s.match(/^([KQRBNPkqrnp]?)([a-h][1-8])[-x]?([a-h][1-8])(?:=?([qrbnQRBN]))?$/)
  if(long){
    let [,piece,from,to,promote]=long, p=c.get(from)
    if(!p || (piece && piece.toLowerCase()!==p.type) || (p.type==='p'&&/[18]$/.test(to))!==!!promote)throw Error()
    if(p.type==='k' && (from==='e1'||from==='e8') && to[1]===from[1] && /[ha]/.test(to[0]))to=(to[0]==='h'?'g':'c')+to[1]
    return c.move({from,to,promotion:promote?.toLowerCase()})
  }
  s=s.replace(/^P/,'').replace(/^([a-h](?:x[a-h])?[18])=?([qrbn])$/i,(_,a,b)=>a+'='+b.toUpperCase())
  try{return c.move(s,{strict:true})}catch{
    if(!/^[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](=?[QRBN])?$/.test(s))throw Error()
    const choices=c.moves({verbose:true}).filter(m=>m.san.replace(/[+#x=]/g,'')===s.replace(/[x=]/g,''))
    if(choices.length!==1)throw Error()
    return c.move(choices[0])
  }
}

export function newGame(fen=DEFAULT_POSITION,meta={}){
  let c=new Chess(fen)
  return {start:fen,meta,moves:[],fens:[fen],ends:[resultOf(c)],scores:[],grades:[],ply:0}
}
export function addMove(game,c,m){
  if(game.moves.length>=MAX_PLIES) fail('The limit is 300 full moves per line.')
  const i=game.moves.length
  // Repetition and the 50-move rule may go unclaimed in imported games.
  if(game.ends[i]?.startsWith('Draw by repetition')||game.ends[i]?.startsWith('Draw · 50-move'))game.ends[i]=''
  game.moves.push({color:m.color,san:m.san,from:m.from,to:m.to,promotion:m.promotion,piece:m.piece,captured:m.captured,number:Number(game.fens[i].split(' ')[5])})
  game.fens.push(c.fen())
  game.ends.push(resultOf(c))
  game.ply=i+1
}
export function chessAt(game,ply=game.ply){
  const c=new Chess(game.start)
  for(let i=0;i<ply;i++)c.move(game.moves[i])
  return c
}
export function branch(game,n=game.ply){
  return {...game,meta:{...game.meta,result:'*'},ply:n,moves:game.moves.slice(0,n),fens:game.fens.slice(0,n+1),
    ends:game.ends.slice(0,n+1),scores:game.scores.slice(0,n+1),grades:game.grades.slice(0,n),sample:false}
}
export function lineSAN(fen,sequence,limit=8){
  const c=new Chess(fen), out=[]
  for(const token of sequence.slice(0,limit)){
    try{out.push(c.move(coord(token)).san)}catch{break}
  }
  return out
}
// Skip comments and recursive annotation variations with an iterative scanner.
function mainline(s){
  let variation=0,comment=false,line=false, out=''
  for(let i=0;i<s.length;i++){
    const x=s[i]
    if(line){if(x==='\n')line=false;continue}
    if(comment){if(x==='}')comment=false;continue}
    if(x===';' || (x==='%' && (!i||s[i-1]==='\n'))){line=true;out+=' ';continue}
    if(x==='{'){comment=true;out+=' ';continue}
    if(x==='('){variation++;out+=' ';continue}
    if(x===')'){if(--variation<0)fail('Unmatched variation in the game.');continue}
    if(!variation)out+=x
  }
  if(variation||comment)fail('A comment or variation is missing its closing bracket.')
  return out
}
const tags=/\[\s*([A-Za-z0-9_]{1,64})\s+"((?:[^"\\\n]|\\[^\n])*)"\s*\]/g
const clean=s=>s.replace(/[\x00-\x1F\u202A-\u202E\u2066-\u2069]/g,'').slice(0,72)
export function splitGames(input){
  if(typeof input!=='string'||input.length>MAX_TEXT)fail('Use a file smaller than 512 KB.')
  let s=input.trim().replace(/\r\n?/g,'\n').replace(/^\uFEFF/,'')
  if(!s)fail('Paste moves or a position first.')
  if(s[0]==='{'||s[0]==='['){
    let obj
    try{obj=JSON.parse(s)}catch{}
    if(obj){
      const extract=entry=>{
        if(typeof entry==='string')return entry
        if(typeof entry?.pgn==='string')return entry.pgn
        const list=entry?.moves??entry
        const text=Array.isArray(list)?list.map(m=>typeof m==='string'?m:m?.san??m?.uci??'invalid').join(' '):list
        const fen=entry?.initialFen??entry?.fen
        if(typeof text!=='string' && !fen) fail('Use a JSON game with pgn, moves or fen.')
        return fen && fen!=='startpos'?'position fen '+position(String(fen))+' moves '+(text||''):text
      }
      const entries=Array.isArray(obj.games)?obj.games:Array.isArray(obj)&&obj[0]?.pgn?obj:[obj]
      if(entries.length>150)fail('Choose an archive with up to 150 games.')
      return entries.map(extract)
    }
  }
  if(/^https?:/i.test(s))fail('Links require a network. Paste the PGN or the moves from your game.')
  // The Event tag can be absent on exports. Split only after movetext.
  const games=[]
  let start=0, end=0
  for(const tag of s.matchAll(tags)){
    if(end && s.slice(end,tag.index).trim().replace(/^\{[^}]*\}$/,'')!==''){
      games.push(s.slice(start,tag.index).trim()); start=tag.index
    }
    end=tag.index+tag[0].length
    if(games.length>=150)fail('Choose an archive with up to 150 games.')
  }
  games.push(s.slice(start).trim())
  return games
}
export function gameName(s){
  const value=k=>s.match(new RegExp('\\['+k+'\\s+"([^"\\n]*)"','i'))?.[1]
  return clean((value('White')||'White')+' vs '+(value('Black')||'Black')+(value('Date')?' · '+value('Date'):''))
}
export function parseGame(raw){
  const meta=Object.create(null)
  if(typeof raw!=='string'||raw.length>MAX_TEXT)fail('The game exceeds the import limit.')
  let s=raw.replace(tags,(_,key,value)=>{
    key=key.toLowerCase()
    if(['black','white','fen','result','opening','event','variant'].includes(key))meta[key]=key==='fen'?value:clean(value)
    return ' '
  }).trim()
  if(meta.variant && !/^(chess|standard|normal|from position|classical)$/i.test(meta.variant))fail('This board supports standard chess only.')
  let fen=meta.fen?position(meta.fen):DEFAULT_POSITION, hasFen=!!meta.fen||/^(?:position\s+)?startpos(?:\s|$)/i.test(s)
  s=s.replace(/^(?:position\s+)?startpos\s*(?:moves\s*)?/i,'').replace(/^(?:position\s+)?fen\s+/i,'')
  if(/^[prnbqk1-8]+\/[prnbqk1-8/]+(?=\s|$)/i.test(s)){
    const fields=s.split(/\s+/)
    let n=/^\d+$/.test(fields[4])?6:4
    fen=position(fields.slice(0,n).join(' '));hasFen=true
    s=fields.slice(n).join(' ').replace(/^moves\s*/i,'')
    if(n===4&&/^[a-z][a-z0-9_]*\s.+;/.test(s))s=''
  }
  const game=newGame(fen,meta), c=new Chess(fen)
  s=mainline(s).replace(/[–—‑]/g,'-').replace(/\$\d+/g,' ').replace(/[.…]+/g,m=>m.includes('…')?'...':m)
    .replace(/\b\d{1,5}[ \t]{0,16}\.{1,3}/g,' ').replace(/\.{2,3}/g,' ').replace(/e\.?p\.?(?=\s|$)/gi,' ')
    .replace(/[\u200b\u200e\u200f\ufe0f]/g,'').replace(/[，,|]/g,' ').trim()
  if(s.length>=8 && s.length<=MAX_PLIES*5 && !/\s/.test(s)){
    const moves=s.match(/[a-h][1-8][a-h][1-8](?:[qrbn](?![1-8]))?/g)
    if(moves&&moves.join('')===s) s=moves.join(' ')
  }
  let ended=false
  for(const token of s.split(/\s+/)){
    if(!token||/^[?!]+$/.test(token))continue
    if(/^(?:1-0|0-1|1\/2-1\/2|½-½|\*)$/.test(token)){meta.result=token==='½-½'?'1/2-1/2':token;ended=true;continue}
    if(ended)fail('More moves follow the result. Import one game at a time or use a PGN archive.')
    if(game.ends.at(-1)&&!c.isThreefoldRepetition()&&!c.isDrawByFiftyMoves())fail('The game already ended before “'+clean(token)+'”.')
    let m
    try{m=readMove(c,token)}catch{fail('Cannot play “'+clean(token)+'” on move '+c.moveNumber()+' for '+side(c.turn())+'. Check the notation or starting FEN.')}
    addMove(game,c,m)
  }
  if(!game.moves.length&&!hasFen)fail('No moves found. Paste PGN, a move list or FEN.')
  if(!/^(?:1-0|0-1|1\/2-1\/2|\*)$/.test(meta.result))meta.result='*'
  if(c.isCheckmate())meta.result=c.turn()==='w'?'0-1':'1-0'
  return game
}

export function asPGN(game,annotate=false){
  const c=chessAt(game,game.moves.length)
  const result=c.isCheckmate()?(c.turn()==='b'?'1-0':'0-1'):c.isDraw()?'1/2-1/2':game.meta.result||'*'
  const fields={Event:'Chessroom analysis',White:game.meta.white||'White',Black:game.meta.black||'Black',Result:result}
  if(game.start!==DEFAULT_POSITION){fields.SetUp='1';fields.FEN=game.start}
  const head=Object.entries(fields).map(([k,v])=>'['+k+' "'+v.replace(/["\\\n\r]/g,'')+'"]').join('\n')
  return head+'\n\n'+game.moves.map((m,i)=>{
    let note=''
    const g=game.grades[i]
    if(annotate&&g)note=' {'+g.label+'. Best '+g.best+'. Evaluation '+showScore(game.scores[i+1][0])+'.}'
    return (m.color==='w'||!i?num(m):'')+m.san+note
  }).join(' ')+' '+result
}
