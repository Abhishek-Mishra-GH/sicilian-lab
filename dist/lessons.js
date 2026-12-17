import {readLocal,saveLocal,toast} from './ui.js'
import {Chess} from './chess.js'
import {tasks,chap,split} from './course.js'
import {pieces} from './pieces.js'
const $=s=>document.querySelector(s), paths={Learn:'M2 5Q7 3 12 6Q17 3 22 5V20Q17 18 12 21Q7 18 2 20Z M12 6V21',Puzzles:'M4 4H10A3 3 0 1 1 16 4H20V10A3 3 0 1 1 20 16V20H14A3 3 0 1 0 8 20H4V15A3 3 0 1 0 4 9Z',Review:'M3 10A9 9 0 1 1 5 18M3 4V10H9M12 7V12L16 14',Hint:'M9 17C9 14 5 14 5 9A7 7 0 1 1 19 9C19 14 15 14 15 17ZM10 21H14',Flip:'M3 8H21L16 3M21 16H3L8 21',Back:'M15 5L8 12L15 19',Forward:'M9 5L16 12L9 19',Start:'M5 5V19M19 5L11 12L19 19',End:'M19 5V19M5 5L13 12L5 19',Map:'M8 6H21M8 12H21M8 18H21M3 6H4M3 12H4M3 18H4',Play:'M6 4L20 12L6 20Z',Eye:'M2 12Q12 -3 22 12Q12 27 2 12ZM9 12A3 3 0 1 0 15 12A3 3 0 1 0 9 12'}
const icon=n=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[n]+'"/></svg>'
const piece=k=>'<svg viewBox="0 0 45 45">'+pieces[k]+'</svg>'
$('#jump').innerHTML=icon('Map')+'Course map'
$('#jump').onclick=()=>$('#list').scrollIntoView({behavior:'smooth'})
let stats=readLocal('sicLab'),mode=0,id,t,seq,pos,c,sel,flip=false,solved,help,msg,queue,hint,finished
const modes=['Learn','Puzzles','Review'],all=tasks.map((_,i)=>i),group=i=>all.filter(j=>i===0?j<split:i===1?j>=split:stats[j]==1),save=()=>{if(!saveLocal('sicLab',stats))toast('Storage unavailable. Progress will last for this session.')}
function enter(i){mode=i;queue=group(i);if(!queue.length)queue=all.filter(j=>stats[j]==2);if(!queue.length)queue=all.slice(0,7);if(i===2)queue.sort(()=>Math.random()-.5);load(queue.find(j=>!stats[j])??queue[0])}
function load(j){id=j;t=tasks[j];seq=t.pre.split(' ');pos=seq.length;solved=help=hint=finished=false;sel=msg='';render()}
function mark(){help=true;stats[id]=1;save()}
function goto(n){pos=n;sel='';render()}
function click(s){
 if(pos!=seq.length||solved||finished)return
 if(c.get(s)?.color==='b'){sel=sel===s?'':s;draw();return}
 if(!sel)return
 let m=c.moves({square:sel,verbose:true}).find(x=>x.to===s)
 sel=''
 if(!m){msg='That move is illegal. Select a black piece and use a marked square.'}
 else if(m.san!==t.answer){mark();msg=m.san+' is legal, but outside this line. '+(mode===0?t.hint:'Try again or use a hint to narrow the choice.')}
 else{solved=true;seq.push(m.san);pos++;stats[id]=help?1:2;save()}
 render()
}
function draw(){
 let targets=sel?c.moves({square:sel,verbose:true}).map(x=>x.to):[],last=c.history({verbose:true}).at(-1),answer=hint&&!solved&&pos===seq.length?c.moves({verbose:true}).find(x=>x.san===t.answer):null
 let html=''
 for(let j=0;j<64;j++){let k=flip?63-j:j,x=k%8,y=k>>3,s='hgfedcba'[x]+(y+1),p=c.get(s)
 html+='<button aria-label="'+s+(p?' '+(p.color==='b'?'black ':'white ')+({p:'pawn',k:'king',q:'queen',b:'bishop',r:'rook',n:'knight'})[p.type]:'')+'" data-square="'+s+'" class="sq '+[(x+y)%2?'dark':'',last&&[last.from,last.to].includes(s)?'last':'',sel===s?'sel':'',targets.includes(s)?'dot':'',answer&&(s===answer.from||hint===2&&s===answer.to)?'hi':''].join(' ')+'">'+(j%8?'':'<i>'+s[1]+'</i>')+(j<56?'':'<b>'+s[0]+'</b>')+(p?piece(p.color+p.type.toUpperCase()):'')+'</button>'
 }
 $('#lesson-board').innerHTML=html
}
$('#lesson-board').onclick=e=>{let b=e.target.closest('button');if(b)click(b.dataset.square)}
function render(){
 if(!$('#training').hidden) syncTrainingNav(mode)
 c=new Chess();seq.slice(0,pos).forEach(m=>c.move(m));draw()
 $('#lesson-modes').innerHTML=modes.map((m,i)=>'<button class="'+(i===mode?'active':'')+'">'+icon(m)+m+'</button>').join('')
 $('#lesson-modes').querySelectorAll('button').forEach((b,i)=>b.onclick=()=>enter(i))
 let count=Object.values(stats).filter(x=>x===2).length
 $('#progress').innerHTML='<div class=ring style="background:conic-gradient(var(--a) '+count*2+'%,#383942 0)"></div>'+count+' / 50 mastered'
 let past=pos<seq.length
 $('#lesson-title').textContent=mode===1?'Sicilian puzzles':mode===2?'Position review':'Sicilian Defence'
 $('.lesson-controls').innerHTML='<span class=turn></span><strong>'+(past?'Replay · '+(c.turn()==='b'?'Black':'White')+' to move':solved?'Position solved':'Black to move')+'</strong>'+['Start','Back','Forward','End','Flip'].map((n,i)=>'<button title="'+n+'" aria-label="'+n+'" '+(i<2&&!pos||i>=2&&i<4&&!past?'disabled':'')+'>'+icon(n)+'</button>').join('')
 $('.lesson-controls').querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{if(i===4){flip=!flip;draw()}else goto([0,pos-1,pos+1,seq.length][i])})
 let sub=mode?queue:queue.filter(j=>tasks[j].name===t.name),step=sub.indexOf(id)+1,idx=queue.indexOf(id),last=idx===queue.length-1
 let label=mode?modes[mode]: 'Chapter '+(chap.indexOf(t.name)+1)+' · '+t.name
 let text=past?'Use the controls under the board to step through the moves.':solved?t.why:msg||(hint===2?'Play '+t.answer+' using the highlighted squares.':hint?t.hint:mode?'Find the move on the board. Solve without help to master this position.':'Select a black piece, then tap its destination. The dots show legal moves.')
 $('.lesson').innerHTML='<div><div class="row between"><span class=tag>'+label+'</span><small>'+step+' / '+sub.length+'</small></div><div class=track>'+sub.map(j=>'<i class="'+(j===id?'here':stats[j]===2?'done':'')+'"></i>').join('')+'</div></div><div><h2>'+(mode&&!solved&&!hint?'Find the move':t.title)+'</h2><p>'+t.goal+'</p></div><div class=lesson-moves>'+seq.map((m,i)=>(i%2?'':'<span>'+(i/2+1)+'.</span>')+'<button class="'+(pos===i+1?'purple':'')+'">'+m+'</button>').join('')+'</div><div class="message '+(solved&&!past?'good':'')+'"><strong class=row>'+icon(past?'Review':solved?'Learn':hint?'Hint':'Play')+(past?'Replaying moves':solved?(help?'Solved with help':'Correct · '+t.answer):msg?'Try again':hint?'Hint':'Your move')+'</strong>'+text+'</div><div class=actions>'+(past?'<button class=primary>Return to position</button>':solved?'<button class=outline>Retry</button><button class=primary>'+(last?'Finish session':mode?'Next position':'Next lesson')+'</button>':'<button class=outline>'+icon('Hint')+'Hint</button><button class=primary>'+icon('Eye')+'Show move</button>')+'</div>'
 $('.lesson-moves').querySelectorAll('button').forEach((b,i)=>b.onclick=()=>goto(i+1))
 $('.lesson-moves').scrollTop=$('.lesson-moves .purple')?.offsetTop-$('.lesson-moves').offsetTop-40||0
 $('.lesson .actions').querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{if(past)return goto(seq.length);if(solved){if(!i)return load(id);if(!last)return load(queue[idx+1]);return finish()}mark();hint=i+1;sel=msg='';render()})
 let explore=document.createElement("button")
 explore.className="explore";explore.textContent="Analyse this position"; explore.onclick=()=>window.dispatchEvent(new CustomEvent("explore",{detail:{moves:seq.slice(0,pos),flipped:!flip}}))
 $('.lesson').append(explore)
 map()
}
function finish(){finished=true;let n=queue.filter(j=>stats[j]===2).length;$('.lesson').innerHTML='<h2>Session complete</h2><p>'+n+' of '+queue.length+' positions mastered. Positions solved with help stay in Review until you solve them cleanly.</p><p>Play a 15+10 game. Before each move, check what White attacks, then look for checks, captures and threats for both sides. Afterwards find the first move where you lost material or missed a threat.</p><button class=primary>'+(mode?'Review positions':'Start puzzles')+'</button>';$('.lesson button').onclick=()=>enter(mode?2:1)}
function map(){
 $('#list').innerHTML='<h2>Course map</h2><p class=muted>38 guided decisions · 12 puzzles · Solve without hints or mistakes to master a position.</p>'+chap.map((n,i)=>{let a=all.filter(j=>tasks[j].name===n);return '<details '+(t.name===n?'open':'')+'><summary>'+n+'<small>'+a.filter(j=>stats[j]===2).length+' / '+a.length+'</small></summary>'+a.map(j=>'<button data-id="'+j+'" class="'+(j===id?'purple':'')+'">'+tasks[j].title+'<small>'+(stats[j]===2?'Mastered':stats[j]?'Review':j===id?'Current':'')+'</small></button>').join('')+'</details>'}).join('')+'<details><summary>Rapid game plan</summary><div style="padding:0 20px 24px"><p>At 930, start with the first seven moves. Before every move, name White’s last threat. A safe king and intact pieces matter more than remembering the next move.</p><p>After ten games, count how often you lost a piece in one move. Replay each mistake from the opponent’s side. Spend as much practice time on forks, pins, mate threats and basic rook endings as on opening recall.</p><p>For the next ten games, record whether …d5 worked, which piece was least active and where you spent the most time. Replay your first uncertain position without an engine, then check your ideas with analysis.</p><p>Retest missed positions a day later and again a week later. Review shuffles missed positions, or mastered positions if none are pending. Before your first attempt it uses the opening chapter.</p></div></details>'
 $('#list').querySelectorAll('button').forEach(b=>b.onclick=()=>{let j=+b.dataset.id;mode=+(j>=split);queue=group(mode);load(j);window.scrollTo(0,0)})
}

let syncTrainingNav=()=>{}
export function train(which,callback){
 syncTrainingNav=callback
 if(!t||(which===1)!==(mode===1))enter(which)
 else if(finished)finish()
 else render()
}
