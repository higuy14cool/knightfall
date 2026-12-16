'use strict';
const $=id=>document.getElementById(id);
// NOTE: pawn glyph carries U+FE0E (text presentation) — iOS/iPadOS otherwise renders ♟
// from its colour emoji font, which ignores CSS colour and makes white pawns black.
const GLYPH={k:'♚',q:'♛',r:'♜',b:'♝',n:'♞',p:'♟︎'};
// Outline ("hollow") glyphs used for white pieces when the Outline piece style is selected in Settings.
const GLYPH_W={k:'♔',q:'♕',r:'♖',b:'♗',n:'♘',p:'♙'};
function glyphFor(col,t){
  const outline = typeof loadSettings=='function' && loadSettings().pieces=='outline';
  return (col=='w' && outline)? GLYPH_W[t] : GLYPH[t];
}
function escHtml(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
const MATVAL={p:1,n:3,b:3,r:5,q:9,k:0};
let game=new Chess();
let snapshots=[]; // deep states before each move
let sanList=[];
let moveCoords=[]; // {from,to,promotion} per ply, for saving/review replay
let inReview=false; // true while the game-review view is open
let currentView='play'; // 'play' | 'learn' | 'history'
let selected=-1, legalForSel=[], lastMove=null, hintMove=null;
let orientation='w';
let mode='ai', playerColor='w', difficulty='medium';
let timeCtrl=300; // seconds, 0 = unlimited
let clocks={w:300,b:300}, clockStarted=false, clockTimer=null, gameOver=false, thinking=false;
let paused=false; // paused by the player: clocks frozen, board locked
let soundOn=true, audioCtx=null;
let promoPending=null; // {from,to,moves}
let drag=null; // {from, el clone info, pointerId, moved}

function snapshot(){
  return JSON.stringify({board:game.board,turn:game.turn,castling:game.castling,ep:game.ep,half:game.half,full:game.full});
}
function restore(s){
  const o=JSON.parse(s); game.board=o.board; game.turn=o.turn; game.castling=o.castling; game.ep=o.ep; game.half=o.half; game.full=o.full;
}
function sqName(i){return 'abcdefgh'[i%8]+(8-Math.floor(i/8))}
function isHumanTurn(){
  if(gameOver) return false;
  if(mode=='2p') return true;
  return game.turn==playerColor;
}
function playSound(kind){
  if(!soundOn) return;
  if(typeof loadSettings=='function' && loadSettings().sound===false) return; // Settings → Sound effects off
  try{
    audioCtx=audioCtx||new (window.AudioContext||window.webkitAudioContext)();
    const t=audioCtx.currentTime, o=audioCtx.createOscillator(), g=audioCtx.createGain();
    o.connect(g); g.connect(audioCtx.destination);
    const f={move:220,capture:140,check:520,castle:330,end:180,promo:440}[kind]||220;
    o.frequency.setValueAtTime(f,t); o.frequency.exponentialRampToValueAtTime(Math.max(60,f*0.6),t+0.12);
    if(kind=='capture'){o.type='square'}else{o.type='triangle'}
    g.gain.setValueAtTime(0.18,t); g.gain.exponentialRampToValueAtTime(0.001,t+0.16);
    o.start(t); o.stop(t+0.17);
  }catch(e){}
}
function toast(msg,ms=2200){const t=$('toast'); t.textContent=msg; t.classList.remove('hidden'); clearTimeout(t._h); t._h=setTimeout(()=>t.classList.add('hidden'),ms);}
// In-site confirmation dialog (replaces the browser's native confirm(), which shows the site URL).
let _confirmResolve=null;
function askConfirm(message,opts){
  opts=opts||{};
  return new Promise(resolve=>{
    _confirmResolve=resolve;
    $('confirmTitle').textContent=opts.title||'Are you sure?';
    $('confirmMsg').textContent=message;
    const ok=$('confirmOk');
    ok.textContent=opts.confirmLabel||'OK';
    ok.className=opts.danger?'btn-danger':'btn-green';
    $('confirmCancel').textContent=opts.cancelLabel||'Cancel';
    $('confirmModal').classList.remove('hidden');
  });
}
function closeConfirm(val){
  $('confirmModal').classList.add('hidden');
  if(_confirmResolve){ const r=_confirmResolve; _confirmResolve=null; r(val); }
}
$('confirmOk').onclick=()=>closeConfirm(true);
$('confirmCancel').onclick=()=>closeConfirm(false);
$('confirmModal').addEventListener('click',e=>{ if(e.target.id=='confirmModal') closeConfirm(false); });
document.addEventListener('keydown',e=>{ if(e.key=='Escape' && _confirmResolve) closeConfirm(false); });

// ---------- rendering ----------
function displaySquares(){
  const sqs=[];
  for(let dr=0;dr<8;dr++) for(let dc=0;dc<8;dc++){
    const r= orientation=='w'? dr : 7-dr;
    const c= orientation=='w'? dc : 7-dc;
    sqs.push(idx(r,c));
  }
  return sqs;
}
function capturedLists(){
  // pieces each side has captured (opponent pieces missing captured by side)
  const start={p:8,n:2,b:2,r:2,q:1};
  const missing={w:{...start},b:{...start}};
  // count present (promotions complicate: count only originals crudely by excess)
  const present={w:{p:0,n:0,b:0,r:0,q:0},b:{p:0,n:0,b:0,r:0,q:0}};
  for(const p of game.board){ if(p&&p.t!='k') present[p.col][p.t]++; }
  const capBy={w:[],b:[]}; // pieces white captured = black missing, adjusted for promotions (extra pieces reduce missing)
  for(const col of ['w','b']){
    for(const t of ['q','r','b','n','p']){
      let miss=start[t]-present[col][t];
      if(miss>0) for(let i=0;i<miss;i++) capBy[col=='w'?'b':'w'].push({t,col:col=='w'?'b':'w'});
    }
  }
  const order={q:5,r:4,b:3,n:2,p:1};
  capBy.w.sort((a,b)=>order[b.t]-order[a.t]); capBy.b.sort((a,b)=>order[b.t]-order[a.t]);
  let matW=0,matB=0;
  for(const p of game.board){ if(p){matW+= p.col=='w'?MATVAL[p.t]:0; matB+= p.col=='b'?MATVAL[p.t]:0;}}
  return {capBy, diffW:matW-matB, diffB:matB-matW};
}
function fmtClock(sec){
  sec=Math.max(0,Math.ceil(sec));
  const m=Math.floor(sec/60), s=sec%60;
  return timeCtrl>=600||m>=10? m+':'+String(s).padStart(2,'0') : String(m).padStart(2,'0')+':'+String(s).padStart(2,'0');
}
function playerHTML(col,top){
  const {capBy,diffW,diffB}=capturedLists();
  const captured = col=='w'? capBy.w : capBy.b;
  const capHtml=captured.map(p=>`<span class="${p.col=='w'?'cw':'cb'}">${glyphFor(p.col,p.t)}</span>`).join('');
  const diff = col=='w'? diffW : diffB;
  let name,sub,icon;
  if(mode=='ai'){
    const isAI = col!=playerColor;
    const myName = typeof loadSettings=='function'? loadSettings().name.trim() : '';
    name= isAI? 'Musty' : (myName? escHtml(myName) : 'You');
    sub= isAI? ({easy:'Easy · ~600',medium:'Medium · ~1100',hard:'Hard · ~1600'}[difficulty]) : ((playerColor=='w'?'White':'Black')+' · ⭐ '+(typeof loadRating=='function'?loadRating().rating:800));
    icon= isAI? '♞':'😎';
  } else {
    name= col=='w'?'White':'Black'; sub='Player '+(col=='w'?'1':'2')+' · local'; icon= col=='w'?'♔':'♚';
  }
  const active = !gameOver && game.turn==col && clockStarted!==false && sanList.length>=0 && game.turn==col;
  const clockHtml = timeCtrl>0? `<div class="clock ${game.turn==col&&!gameOver?'on':''} ${clocks[col]<20?'low':''}" id="clock-${col}">${fmtClock(clocks[col])}</div>`:'';
  return `<div class="avatar">${icon}</div><div class="p-info"><div class="p-name">${name} <span style="color:#9a958e;font-size:12px">(${col=='w'?'White':'Black'})</span></div>
    <div class="captured">${capHtml}${diff>0?`<span class="mat">+${diff}</span>`:''}</div><div class="p-sub">${sub}</div></div>${clockHtml}`;
}
function renderPlayers(){
  const topCol= orientation=='w'?'b':'w';
  const botCol= orientation=='w'?'w':'b';
  $('topPlayer').innerHTML=playerHTML(topCol,true);
  $('bottomPlayer').innerHTML=playerHTML(botCol,false);
  $('topPlayer').classList.toggle('active-turn', game.turn==topCol&&!gameOver);
  $('bottomPlayer').classList.toggle('active-turn', game.turn==botCol&&!gameOver);
}
function renderBoard(){
  // size pieces from the board itself (not screen height) so glyphs always fit their squares
  const bEl=document.getElementById('board'), bw=bEl&&bEl.clientWidth;
  if(bw) bEl.style.setProperty('--piece', (bw/8*0.82)+'px');
  const board=$('board'); board.innerHTML='';
  const checkSq = game.inCheck(game.turn)? game.kingPos(game.turn) : -1;
  const legalTos=new Map();
  if(selected>=0) for(const m of legalForSel) legalTos.set(m.to,m);
  for(const sq of displaySquares()){
    const r=Math.floor(sq/8), c=sq%8;
    const div=document.createElement('div');
    div.className='sq '+(((r+c)%2==0)?'light':'dark');
    div.dataset.sq=sq;
    if(lastMove&&(sq==lastMove.from||sq==lastMove.to)) div.classList.add('last');
    if(sq==checkSq) div.classList.add('check');
    if(sq==selected) div.classList.add('sel');
    // coordinates
    const isEdgeFile = orientation=='w'? c==0 : c==7;
    const isEdgeRank = orientation=='w'? r==7 : r==0;
    if(isEdgeFile){const s=document.createElement('span'); s.className='coord rank'; s.textContent=8-r; div.appendChild(s);}
    if(isEdgeRank){const s=document.createElement('span'); s.className='coord file'; s.textContent='abcdefgh'[c]; div.appendChild(s);}
    const p=game.board[sq];
    if(p){
      const el=document.createElement('span');
      el.className='piece '+p.col; el.textContent=glyphFor(p.col,p.t); el.dataset.sq=sq;
      // 2-player on a flat device: the player on the far side reads their own pieces upright
      if(mode=='2p' && p.col!=orientation) el.classList.add('rot');
      div.appendChild(el);
    }
    if(legalTos.has(sq)){
      const m=legalTos.get(sq);
      const d=document.createElement('div'); d.className=(m.captured||m.enPassant)?'ring':'dot'; div.appendChild(d);
    }
    board.appendChild(div);
  }
  // hint arrow (simple highlight overlay using a div positioned over board)
  document.querySelectorAll('.hint-arrow').forEach(e=>e.remove());
  if(hintMove){
    const bw=board.clientWidth;
    for(const s of [hintMove.from,hintMove.to]){
      const rectSq = sqToDisplayPos(s);
      const el=document.createElement('div'); el.className='hint-arrow';
      el.style.width=bw/8+'px'; el.style.height=bw/8+'px';
      el.style.left=(rectSq.c*bw/8)+'px'; el.style.top=(rectSq.r*bw/8)+'px';
      el.style.background='rgba(255,170,0,.55)'; el.style.borderRadius='0';
      board.appendChild(el);
    }
  }
}
function sqToDisplayPos(sq){
  let r=Math.floor(sq/8), c=sq%8;
  if(orientation=='b'){r=7-r;c=7-c;}
  return {r,c};
}
function renderMoves(){
  const el=$('moveList');
  if(!sanList.length){el.innerHTML='<div class="empty-moves">No moves yet.<br>White to move — good luck!</div>'; return;}
  let html='';
  for(let i=0;i<sanList.length;i+=2){
    html+=`<div class="mrow"><span class="mnum">${i/2+1}.</span><span class="mv ${i==sanList.length-1?'cur':''}">${sanList[i]}</span><span class="mv ${i+1==sanList.length-1?'cur':''}">${sanList[i+1]||''}</span></div>`;
  }
  el.innerHTML=html; el.scrollTop=el.scrollHeight;
}
function renderEval(){
  const ev=game.evaluate();
  // clamp to +/- 500cp for bar, mate awareness via status
  let pct=50 + 50*Math.tanh(ev/600);
  $('evalWhite').style.height=pct+'%';
  $('evalText').textContent= gameOver? '' : (ev>=0? '+':'')+(ev/100).toFixed(1);
}
function renderStatus(){
  let txt='';
  if(gameOver) txt=$('goTitle').textContent;
  else if(paused) txt='Paused ⏸';
  else if(thinking) txt='Musty is thinking…';
  else{
    const st=game.status();
    txt= (game.turn=='w'?'White':'Black')+' to move'+(st.check?' · Check!':'');
  }
  $('statusLine').textContent=txt;
}
function renderRatingLine(){
  const el=$('ratingLine'); if(!el) return;
  if(mode!='ai'){ el.classList.add('hidden'); return; }
  el.classList.remove('hidden');
  const r= typeof loadRating=='function'? loadRating() : {rating:800,games:0};
  el.innerHTML=`⭐ <b>Your rating vs Musty: ${r.rating}</b> <span class="muted">(${r.games} rated game${r.games==1?'':'s'})</span><br><span class="muted">You start at 800. Beat Musty to gain points, draw to gain a little, lose to drop. Musty is rated ~600 (Easy), ~1100 (Medium), ~1600 (Hard). Full details on the History page.</span>`;
}
function renderAll(){renderBoard(); renderPlayers(); renderMoves(); renderEval(); renderStatus(); renderRatingLine(); updateModeButtons(); renderTimeLock();}
// Vs Musty: no Offer Draw button (Hint stays). 2 Players: no Hint, and the top player gets their own Offer Draw / Resign buttons above their player bar.
function updateModeButtons(){
  const is2p = mode=='2p';
  const show = is2p && !inReview && !gameOver;
  $('drawBtn').classList.toggle('hidden', !show);
  $('hintBtn').classList.toggle('hidden', is2p || inReview);
  const ta=$('topActions'); if(ta) ta.classList.toggle('hidden', !show);
  const pz=$('pauseBtn'); if(pz) pz.classList.toggle('hidden', gameOver||inReview);
  const pt=$('pauseTopBtn'); if(pt) pt.classList.toggle('hidden', gameOver||inReview);
}
function colName(col){ return col=='w'?'White':'Black'; }
async function offerDraw(fromCol){
  if(gameOver||inReview||paused||!sanList.length) return;
  const otherCol = fromCol=='w'?'b':'w';
  const ok=await askConfirm(`${colName(otherCol)} — do you agree to a draw with ${colName(fromCol)}?`,{title:'🤝 Draw offer',confirmLabel:'Agree to draw'});
  if(ok){
    endGame(null,'draw');
  } else {
    toast(`½ ${colName(otherCol)} declines the draw`);
  }
}
async function resignPlayer(col){
  if(gameOver||inReview||paused) return;
  const who = mode=='ai'? 'You' : colName(col);
  if(!await askConfirm(`${who} resign this game? The result will be saved to your history.`,{title:'🏳 Resign?',confirmLabel:'Yes, resign',danger:true})) return;
  endGame(col=='w'?'b':'w','resign');
}

// ---------- pause ----------
function updatePauseUI(){
  const ov=$('pauseOverlay'); if(ov) ov.classList.toggle('hidden',!paused);
  if(paused && $('pauseSub')){
    $('pauseSub').textContent = timeCtrl? 'Clocks are stopped and the board is locked.' : 'The board is locked while you take a break.';
  }
  if(paused) $('thinking').classList.add('hidden');
  document.body.classList.toggle('paused',paused);
}
function pauseGame(){
  if(paused||gameOver||inReview) return;
  paused=true; selected=-1; legalForSel=[]; hintMove=null;
  renderBoard(); updatePauseUI(); renderStatus();
}
function resumeGame(){
  if(!paused) return;
  paused=false; updatePauseUI(); renderStatus();
  if(mode=='ai' && game.turn!=playerColor) maybeAI();
}
$('pauseBtn').onclick=pauseGame;
$('pauseTopBtn').onclick=pauseGame;
$('resumeBtn').onclick=resumeGame;
document.addEventListener('keydown',e=>{
  if(e.key=='p'||e.key=='P'){ if(currentView=='play' && !inReview) (paused?resumeGame():pauseGame()); }
});

// ---------- clocks ----------
function startClock(){
  if(clockTimer) return;
  clockTimer=setInterval(()=>{
    if(gameOver||!clockStarted||timeCtrl==0||inReview||paused||currentView!='play') return;
    clocks[game.turn]=Math.max(0,clocks[game.turn]-0.1);
    const el=document.getElementById('clock-'+game.turn);
    if(el){el.textContent=fmtClock(clocks[game.turn]); el.classList.toggle('low',clocks[game.turn]<20);}
    if(clocks[game.turn]<=0){
      const winner= game.turn=='w'?'b':'w';
      endGame(winner,'timeout');
    }
  },100);
}
function stopGameOverUI(){
  $('gameOver').classList.add('hidden');
}

// ---------- move making ----------
function applyMove(m){
  snapshots.push(snapshot());
  const san=game.moveSAN(m);
  const wasCapture=!!(m.captured||m.enPassant);
  game.make(m);
  sanList.push(san);
  moveCoords.push({from:m.from,to:m.to,promotion:m.promotion||null,castle:m.castle||null});
  lastMove=m; selected=-1; legalForSel=[]; hintMove=null;
  clockStarted=true; startClock();
  const st=game.status();
  if(st.over){ renderAll(); endGame(st.winner,st.reason==='checkmate'?'checkmate':st.reason); playSound(st.reason=='checkmate'?'end':'move'); return; }
  if(st.check) playSound('check'); else if(m.castle) playSound('castle'); else if(m.promotion) playSound('promo'); else if(wasCapture) playSound('capture'); else playSound('move');
  renderAll();
  maybeAI();
}
function tryMove(from,to){
  const cands=legalForSel.filter(m=>m.to==to);
  if(!cands.length) return false;
  if(cands[0].promotion){
    promoPending={from,to,cands};
    showPromo(game.board[from].col);
    return true;
  }
  applyMove(cands[0]); return true;
}
function showPromo(col){
  const modal=$('promoModal'); modal.innerHTML='';
  const wrap=document.createElement('div'); wrap.className='promo-pieces';
  for(const t of ['q','r','b','n']){
    const b=document.createElement('button');
    b.innerHTML=`<span class="piece ${col}" style="font-size:56px;pointer-events:none">${glyphFor(col,t)}</span>`;
    b.onclick=()=>{
      const m=promoPending.cands.find(x=>x.promotion==t);
      modal.classList.add('hidden'); promoPending=null;
      if(m) applyMove(m);
    };
    wrap.appendChild(b);
  }
  modal.appendChild(wrap); modal.classList.remove('hidden');
}
function maybeAI(){
  if(gameOver||inReview||mode!='ai'||game.turn==playerColor) return;
  thinking=true; renderStatus();
  $('thinking').classList.remove('hidden');
  setTimeout(()=>{
    if(gameOver||inReview||paused){thinking=false;$('thinking').classList.add('hidden');return;}
    const m=findBestMove(game,difficulty);
    thinking=false; $('thinking').classList.add('hidden');
    if(m) applyMove(m); else renderStatus();
  },350);
}
function endGame(winner,reason){
  if(gameOver) return;
  gameOver=true; thinking=false; $('thinking').classList.add('hidden');
  if(paused){ paused=false; updatePauseUI(); }
  updateModeButtons();
  let title,sub;
  const nameOf=col=> mode=='ai'? (col==playerColor?'You win!':'Musty wins') : (col=='w'?'White wins!':'Black wins!');
  if(reason=='checkmate'){ title=nameOf(winner); sub= winner?'by checkmate':'by checkmate'; if(mode=='2p') title=(winner=='w'?'White':'Black')+' wins by checkmate'; }
  else if(reason=='timeout'){ title=nameOf(winner); sub='on time ⏰'; if(mode=='2p') title=(winner=='w'?'White':'Black')+' wins on time'; }
  else if(reason=='resign'){ title=nameOf(winner); sub='by resignation 🏳'; if(mode=='2p') title=(winner=='w'?'White':'Black')+' wins by resignation'; }
  else if(reason=='stalemate'){ title='Draw'; sub='by stalemate'; }
  else if(reason=='draw'){ title='Draw'; sub='by agreement ½–½'; }
  else { title='Draw'; sub=reason; }
  $('goTitle').textContent=title; $('goSub').textContent=sub;
  $('gameOver').classList.remove('hidden');
  if(typeof lastRatingChange!='undefined') lastRatingChange=null;
  // Save this finished game to History (history.js), if there was any play.
  if(typeof recordFinishedGame=='function' && sanList.length>=1){
    try{ recordFinishedGame({winner,reason,mode,playerColor: mode=='ai'?playerColor:null,difficulty: mode=='ai'?difficulty:null,timeCtrl,sanList:sanList.slice(),moves:moveCoords.map(m=>({...m}))}); }catch(e){}
  }
  if(mode=='ai' && typeof lastRatingChange!='undefined' && lastRatingChange){
    const rc=lastRatingChange;
    $('goSub').textContent=sub+`  ·  ⭐ ${rc.before} → ${rc.after} (${rc.delta>=0?'+':''}${rc.delta})`;
  }
  playSound('end'); renderAll();
  // renderAll calls renderStatus which reads goTitle - fine
}

// ---------- input: click + drag ----------
function sqFromEvent(e){
  const board=$('board'); const rect=board.getBoundingClientRect();
  const x=e.clientX-rect.left, y=e.clientY-rect.top;
  if(x<0||y<0||x>=rect.width||y>=rect.height) return -1;
  const dc=Math.floor(x/rect.width*8), dr=Math.floor(y/rect.height*8);
  const r= orientation=='w'? dr : 7-dr;
  const c= orientation=='w'? dc : 7-dc;
  return idx(r,c);
}
function selectSquare(sq){
  selected=sq; legalForSel=game.legalMovesFor(sq); hintMove=null; renderBoard();
}
function handleSqTap(sq){
  if(inReview||paused||gameOver||thinking||!isHumanTurn()||promoPending) return;
  if(selected>=0){
    if(sq==selected){selected=-1;legalForSel=[];renderBoard();return;}
    if(tryMove(selected,sq)) return;
  }
  const p=game.board[sq];
  if(p&&p.col==game.turn) selectSquare(sq);
  else {selected=-1;legalForSel=[];renderBoard();}
}
$('board').addEventListener('pointerdown',e=>{
  if(inReview||paused||gameOver||thinking||!isHumanTurn()||promoPending) return;
  const sq=sqFromEvent(e); if(sq<0) return;
  const p=game.board[sq];
  // start potential drag if own piece
  if(p&&p.col==game.turn){
    selectSquare(sq);
    drag={from:sq,startX:e.clientX,startY:e.clientY,moved:false,pid:e.pointerId};
  } else {
    drag=null;
  }
});
$('board').addEventListener('pointermove',e=>{
  if(!drag||e.pointerId!=drag.pid) return;
  const dx=e.clientX-drag.startX, dy=e.clientY-drag.startY;
  if(!drag.moved&&Math.hypot(dx,dy)<8) return;
  drag.moved=true;
  // move the piece glyph
  const board=$('board'); const bw=board.clientWidth, sqSize=bw/8;
  let ghost=document.getElementById('dragGhost');
  if(!ghost){
    const p=game.board[drag.from]; if(!p) return;
    ghost=document.createElement('span'); ghost.id='dragGhost'; ghost.className='piece dragging '+p.col+(mode=='2p'&&p.col!=orientation?' rot':'');
    ghost.textContent=glyphFor(p.col,p.t);
    document.body.appendChild(ghost);
    const src=document.querySelector(`.piece[data-sq="${drag.from}"]`); if(src) src.style.opacity='0.25';
  }
  ghost.style.fontSize=sqSize*0.82+'px';
  ghost.style.left=(e.clientX-sqSize/2)+'px'; ghost.style.top=(e.clientY-sqSize/2)+'px';
});
function endDrag(e,cancel=true){
  if(!drag) return;
  const wasDrag=drag.moved, from=drag.from;
  const ghost=document.getElementById('dragGhost'); if(ghost) ghost.remove();
  const src=document.querySelector(`.piece[data-sq="${from}"]`); if(src) src.style.opacity='';
  drag=null;
  if(!wasDrag) return; // it was a click - handled on pointerup below via tap logic? we handle click separately
  const to=sqFromEvent(e);
  if(to>=0&&to!=from){
    if(!tryMove(from,to)){ selected=-1;legalForSel=[];renderBoard(); }
  } else { renderBoard(); }
}
$('board').addEventListener('pointerup',e=>{
  if(drag&&drag.moved){ endDrag(e); return; }
  if(drag){ drag=null; /* click: selection already done on pointerdown; if tapping a target square handle here */ return; }
  // click on empty/enemy/target square (pointerdown didn't select own piece)
  const sq=sqFromEvent(e); if(sq>=0) handleSqTap(sq);
});
// For click-to-move when piece already selected and clicking target: pointerdown on target does nothing, pointerup above goes to drag==null branch. Good.
// But clicking own other piece: pointerdown selects it. Good.

// ---------- controls ----------
function segWire(id,fn){
  $(id).addEventListener('click',e=>{
    const b=e.target.closest('button'); if(!b) return;
    [...$(id).children].forEach(x=>x.classList.remove('on')); b.classList.add('on'); fn(b);
  });
}
segWire('modeSeg',b=>{mode=b.dataset.mode; $('aiOptions').classList.toggle('hidden',mode!='ai'); $('modeLabel').textContent= mode=='ai'?'Play vs Musty':'2 Players — same device'; renderRatingLine(); renderBoard();});
segWire('colorSeg',b=>{playerColor=b.dataset.col;});
segWire('diffSeg',b=>{difficulty=b.dataset.diff;});

// The time control belongs to the game, not to the screen: once a game has started it can only be
// changed by starting a fresh one, so nobody can turn a lost 1-minute game into an unlimited one.
function gameStarted(){ return clockStarted || sanList.length>0; }
function fmtTimeCtrl(t){ return t==0? 'Unlimited' : (t<60? t+' sec' : (t%60==0? (t/60)+' min' : Math.floor(t/60)+'m '+Math.round(t%60)+'s')); }
function renderTimeLock(){
  const locked=gameStarted() && !gameOver;
  const seg=$('timeSeg'); if(seg) seg.classList.toggle('locked-time',locked);
  const msg=$('timeLockMsg');
  if(msg) msg.innerHTML = locked
    ? `Time control locked at <b>${fmtTimeCtrl(timeCtrl)}</b> for this game. Changing it starts a new game.`
    : '';
}
async function setTimeCtrl(t){
  if(t===timeCtrl) return;
  if(gameStarted() && !gameOver){
    const ok=await askConfirm(
      `The time control is set to ${fmtTimeCtrl(timeCtrl)} and this game is already in progress. Changing it to ${fmtTimeCtrl(t)} starts a brand-new game — your current game will be lost.`,
      {title:'Change time control?',confirmLabel:'Restart game',danger:true});
    if(!ok){ renderTimeSeg(); return; }
    timeCtrl=t; renderTimeSeg(); renderTimeLock(); newGame(true); return;
  }
  // A finished game keeps its score sheet on screen, so only touch the displayed clocks when the
  // next New Game will actually use the new setting on a fresh board.
  timeCtrl=t;
  if(!gameOver){ clocks={w:t,b:t}; clockStarted=false; }
  renderTimeSeg(); renderAll();
}
function renderTimeSeg(){
  const seg=$('timeSeg'); if(!seg) return;
  [...seg.children].forEach(b=>b.classList.toggle('on', parseInt(b.dataset.time)===timeCtrl));
}
$('timeSeg').addEventListener('click',e=>{
  const b=e.target.closest('button'); if(!b) return;
  setTimeCtrl(parseInt(b.dataset.time));
});

async function newGame(confirmed){
  // Confirm before discarding a game that's still in progress (no prompt for a fresh board or a finished game).
  if(!confirmed && sanList.length && !gameOver){
    if(!await askConfirm(`Your current game (${sanList.length} move${sanList.length==1?'':'s'}) will be lost.`,{title:'Start a new game?',confirmLabel:'New Game',danger:true})) return;
  }
  if(inReview && typeof exitReviewMode=='function') exitReviewMode(true);
  game=new Chess(); snapshots=[]; sanList=[]; moveCoords=[]; selected=-1; legalForSel=[]; lastMove=null; hintMove=null;
  gameOver=false; thinking=false; clockStarted=false; promoPending=null;
  if(paused){ paused=false; updatePauseUI(); }
  $('promoModal').classList.add('hidden'); $('gameOver').classList.add('hidden'); $('thinking').classList.add('hidden');
  if(mode=='ai'){
    const randSel=document.querySelector('#colorSeg .on')?.dataset.col=='rand';
    if(randSel||playerColor=='rand') playerColor=Math.random()<0.5?'w':'b';
    orientation=playerColor;
  } else {
    orientation='w';
  }
  clocks={w:timeCtrl||0,b:timeCtrl||0};
  renderAll(); startClock();
  toast(mode=='ai'? ('New game vs Musty — you play '+(playerColor=='w'?'White':'Black')) : 'New 2-player game — White to move');
  maybeAI();
}
$('newGameBtn').onclick=()=>newGame();
$('goRematch').onclick=()=>{newGame();};
$('goNew').onclick=()=>{ $('gameOver').classList.add('hidden'); document.querySelector('.setup').scrollIntoView({behavior:'smooth'}); };
$('flipBtn').onclick=flip; $('flipBtn2').onclick=flip;
function flip(){orientation= orientation=='w'?'b':'w'; selected=-1;legalForSel=[]; renderAll();}
$('undoBtn').onclick=()=>{
  if(inReview||thinking||paused) return;
  const plies= mode=='ai'? Math.min(2,snapshots.length) : 1;
  if(!snapshots.length){toast('Nothing to undo');return;}
  if(gameOver && typeof unsaveCurrentGame=='function'){ try{unsaveCurrentGame();}catch(e){} }
  gameOver=false; $('gameOver').classList.add('hidden');
  let target=null;
  for(let i=0;i<plies;i++){ target=snapshots.pop(); sanList.pop(); moveCoords.pop(); }
  restore(target);
  // if undoing in AI mode ended with AI to move shouldn't happen (2 plies), but guard:
  lastMove=null; selected=-1; legalForSel=[]; hintMove=null;
  // recompute lastMove highlight from sanList length not needed
  renderAll(); toast('Undone'); maybeAI();
};
// Bottom buttons belong to the bottom player (in AI mode: you). Top buttons (2P only) belong to the top player.
$('resignBtn').onclick=()=>{ resignPlayer(mode=='ai'? playerColor : orientation); };
$('drawBtn').onclick=()=>{ offerDraw(orientation); };
$('resignTopBtn').onclick=()=>{ resignPlayer(orientation=='w'?'b':'w'); };
$('drawTopBtn').onclick=()=>{ offerDraw(orientation=='w'?'b':'w'); };
$('hintBtn').onclick=()=>{
  if(inReview||paused) return;
  if(gameOver||thinking||!isHumanTurn()){ if(!isHumanTurn()&&!gameOver) toast('Wait for your turn'); return; }
  const m=findBestMove(game,'hard',{deterministic:true});
  if(m){hintMove=m; renderBoard(); toast('💡 Hint: '+sqName(m.from)+' → '+sqName(m.to)); setTimeout(()=>{if(hintMove==m){hintMove=null;renderBoard();}},4000);}
};
$('copyBtn').onclick=async()=>{
  let pgn='';
  for(let i=0;i<sanList.length;i+=2) pgn+=`${i/2+1}. ${sanList[i]}${sanList[i+1]?' '+sanList[i+1]:''} `;
  try{await navigator.clipboard.writeText(pgn.trim()); toast('PGN copied 📋');}
  catch(e){toast(pgn.trim()||'No moves yet');}
};
function syncSoundBtn(){ const b=$('soundBtn'); if(b) b.textContent=soundOn?'🔊':'🔇'; }
$('soundBtn').onclick=()=>{
  soundOn=!soundOn; syncSoundBtn();
  if(typeof loadSettings=='function'){ const s=loadSettings(); s.sound=soundOn; saveSettings(s); } // keep Settings in sync
  if(soundOn) playSound('move');
};
$('navRules').onclick=()=>$('rulesModal').classList.remove('hidden');
$('rulesClose').onclick=()=>$('rulesModal').classList.add('hidden');
$('rulesModal').addEventListener('click',e=>{if(e.target==$('rulesModal')) $('rulesModal').classList.add('hidden');});
$('sideVsAI').onclick=()=>{ showView('play'); $('sidePlay').classList.remove('active'); $('sideVsAI').classList.add('active'); if(mode!='ai') document.querySelector('[data-mode="ai"]').click(); window.scrollTo({top:0,behavior:'smooth'}); $('newGameBtn').focus(); };
$('side2P').onclick=()=>{ showView('play'); $('sidePlay').classList.remove('active'); $('side2P').classList.add('active'); if(mode!='2p') document.querySelector('[data-mode="2p"]').click(); window.scrollTo({top:0,behavior:'smooth'}); };
$('sideNew').onclick=()=>{ showView('play'); newGame(); };
$('goReview').onclick=()=>{
  $('gameOver').classList.add('hidden');
  if(typeof enterLiveReview=='function') enterLiveReview();
};

// ---------- views: Play / Learn / History ----------
function showView(name){
  if(name!='play' && inReview && typeof exitReviewMode=='function') exitReviewMode();
  currentView=name;
  $('viewPlay').classList.toggle('hidden',name!='play');
  $('viewLearn').classList.toggle('hidden',name!='learn');
  $('viewHistory').classList.toggle('hidden',name!='history');
  const vsEl=$('viewSettings'); if(vsEl) vsEl.classList.toggle('hidden',name!='settings');
  document.querySelectorAll('.navbtn[data-tab]').forEach(b=>b.classList.toggle('active',b.dataset.tab==name));
  document.querySelectorAll('.sidenav .side-item').forEach(el=>el.classList.remove('active'));
  const sideFor={play:'sidePlay',learn:'sideLearn',history:'sideHistory',settings:'sideSettings'}[name];
  const sideEl=sideFor&&$(sideFor); if(sideEl) sideEl.classList.add('active');
  if(name=='history' && typeof refreshHistory=='function') refreshHistory();
  if(name=='learn' && typeof refreshLearn=='function') refreshLearn();
  if(name=='settings' && typeof refreshSettings=='function') refreshSettings();
  if(name=='play') renderBoard();
  window.scrollTo({top:0});
}
document.querySelectorAll('.navbtn[data-tab]').forEach(b=>{ b.onclick=()=>showView(b.dataset.tab); });
const sidePlayEl=$('sidePlay'); if(sidePlayEl) sidePlayEl.onclick=()=>showView('play');
const sideLearnEl=$('sideLearn'); if(sideLearnEl) sideLearnEl.onclick=()=>showView('learn');
const sideHistEl=$('sideHistory'); if(sideHistEl) sideHistEl.onclick=()=>showView('history');
const sideSetEl=$('sideSettings'); if(sideSetEl) sideSetEl.onclick=()=>showView('settings');
window.addEventListener('resize',()=>renderBoard());

// keyboard: u undo, f flip, n new
document.addEventListener('keydown',e=>{
  if(e.target.tagName=='INPUT') return;
  if(e.key=='u'||e.key=='U') $('undoBtn').click();
  if(e.key=='f'||e.key=='F') flip();
});

newGame();
