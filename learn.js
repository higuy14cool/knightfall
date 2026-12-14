'use strict';
// ---------- Learn: bite-size chapters with demo boards ----------
let currentChapter=0;
const LEARN_KEY='knightfall-learn-v1';

function sqIdx(name){ return (name.charCodeAt(1)-49)*8 + (name.charCodeAt(0)-97); }
function applyUci(g,uci){
  const from=sqIdx(uci.slice(0,2)), to=sqIdx(uci.slice(2,4));
  const promo=uci.length>4?uci[4].toLowerCase():null;
  const m=g.allLegal(g.turn).find(x=>x.from==from&&x.to==to&&(x.promotion||null)==promo);
  if(m) g.make(m); return !!m;
}
function renderMiniBoard(el,movesUci,orientation){
  const g=new Chess();
  for(const u of movesUci) applyUci(g,u);
  const orient=orientation||'w';
  let html='';
  for(let r=0;r<8;r++){
    for(let f=0;f<8;f++){
      const file= orient=='w'? f : 7-f;
      const rank= orient=='w'? 7-r : r;
      const idx=rank*8+file;
      const p=g.board[idx];
      const dark=(file+rank)%2==1;
      html+=`<div class="msq ${dark?'dark':''}">${p?`<span class="mpiece ${p.col}">${PIECES[p.t]}</span>`:''}</div>`;
    }
  }
  el.innerHTML=html;
}

const CHAPTERS=[
{
  icon:'♟️', title:'The board & the pieces',
  body:`<h3>Meet the battlefield</h3>
<p>The board is an 8×8 grid. Files are the columns (a–h, left to right for White) and ranks are the rows (1–8). Every square has a name like <strong>e4</strong> — the file letter plus the rank number. The bottom-right square for White is always light: "white on right"!</p>
<p>Each side starts with 16 pieces:</p>
<ul><li>👑 <strong>King</strong> — the piece you protect. Lose it to checkmate and the game is over.</li>
<li>👸 <strong>Queen</strong> — the strongest piece on the board.</li>
<li>🏰 <strong>Rooks</strong> (the castles) — power on open files and ranks.</li>
<li>⛪ <strong>Bishops</strong> — glide along diagonals.</li>
<li>🐴 <strong>Knights</strong> — the horses that jump in an L-shape.</li>
<li>♟️ <strong>Pawns</strong> — small, brave, and able to become queens!</li></ul>
<p><strong>Material values</strong> (roughly): pawn = 1, knight = 3, bishop = 3, rook = 5, queen = 9. When you trade pieces, aim to come out ahead.</p>`,
  demo:{moves:[],caption:'The starting position. White pieces on ranks 1–2, Black on ranks 7–8.'}
},
{
  icon:'♟️', title:'How pawns move',
  body:`<h3>Small but mighty</h3>
<ul><li>Pawns move <strong>one square forward</strong> — or <strong>two squares</strong> on their very first move.</li>
<li>Pawns <strong>capture diagonally</strong>, one square.</li>
<li>Pawns only move forward, never backward — every push is permanent!</li>
<li><strong>En passant:</strong> if an enemy pawn jumps two squares and lands beside your pawn, you may capture it as if it moved one square — but only on the very next move.</li>
<li><strong>Promotion:</strong> a pawn that reaches the far rank becomes a queen (or knight, rook or bishop). Most pawns dream of this moment.</li></ul>
<p>Tip: pawns in the center (d4, e4, d5, e5) control the most important squares, so fighting for the center is how almost every game begins.</p>`,
  demo:{moves:['e2e4','a7a6','e4e5','d7d5'],caption:'Black just pushed d7–d5, landing beside White\'s e5 pawn. White may capture en passant: exd6!'}
},
{
  icon:'🐴', title:'How knights jump',
  body:`<h3>The jumper</h3>
<p>A knight moves in an <strong>L-shape</strong>: two squares in one direction, then one square sideways. It is the only piece that can <strong>jump over</strong> other pieces.</p>
<p>That odd move is also its weakness and its strength: a knight in the center attacks 8 squares, but near the edge it attacks far fewer — "a knight on the rim is dim!"</p>
<p>Knights love outposts — squares where no enemy pawn can chase them away. And a knight near your opponent's king can be devastating, because defending against jumps is hard.</p>
<p><strong>Try it:</strong> play <strong>1.e4 e5 2.Nf3</strong> in a game and watch how the knight lands on a central square, attacks the pawn, and prepares to castle.</p>`,
  demo:{moves:['g1f3'],caption:'From g1 the knight hops over the pawn to f3 — no piece can block a jump.'}
},
{
  icon:'⛪', title:'Bishops, rooks & the queen',
  body:`<h3>The sliding pieces</h3>
<ul><li>🏰 <strong>Rook</strong> — any distance horizontally or vertically. Rooks love open files (columns with no pawns).</li>
<li>⛪ <strong>Bishop</strong> — any distance diagonally. Each bishop stays on its own color forever, so the pair covers the whole board.</li>
<li>👸 <strong>Queen</strong> — rook + bishop combined: any distance in any direction. Powerful, but don't bring her out too early or she'll be chased around.</li></ul>
<p>Sliding pieces need open lines. That's why opening pawns (like <strong>1.e4</strong>) matters: it frees the bishop and queen to join the game.</p>`,
  demo:{moves:['e2e4','e7e5','f1c4'],caption:'After 1.e4 e5, the bishop slides along the diagonal opened by the pawn — now it eyes the weak f7 square.'}
},
{
  icon:'👑', title:'Castling & king safety',
  body:`<h3>Tuck the king away</h3>
<p><strong>Castling</strong> is the one move that moves two pieces at once. Slide your king two squares toward a rook, and the rook jumps to the other side of the king.</p>
<ul><li>White kingside: <strong>O-O</strong> (king g1, rook f1).</li>
<li>White queenside: <strong>O-O-O</strong> (king c1, rook d1).</li></ul>
<p>Rules: neither piece may have moved, no pieces between them, and the king may not castle <em>through</em> or <em>out of</em> check.</p>
<p>Why bother? In the opening the center is dangerous. Castling hides the king behind pawns and connects your rooks. The old advice still works: <strong>castle early, every game.</strong></p>`,
  demo:{moves:['e2e4','e7e5','g1f3','b8c6','f1c4','g8f6','e1g1'],caption:'White castled kingside (O-O): king on g1 safely behind its pawns, rook on f1 ready for action.'}
},
{
  icon:'⚔️', title:'Check, checkmate & stalemate',
  body:`<h3>Winning (and not winning)</h3>
<ul><li><strong>Check (+):</strong> the king is attacked and must escape on the next move — move the king, block the attack, or capture the attacker.</li>
<li><strong>Checkmate (#):</strong> the king is in check with no escape. Game over!</li>
<li><strong>Stalemate:</strong> it's a player's turn, they're not in check, but have <em>no legal moves</em>. That's a <strong>draw</strong> — a famous trap when you're winning!</li></ul>
<p>The fastest mate is <strong>Fool's Mate</strong>: 1.f3 e5 2.g4 Qh4#. Two pawn moves weakened the king's diagonal, and the queen says goodnight. The lesson: never weaken the squares around your king without a reason.</p>`,
  demo:{moves:['f2f3','e7e5','g2g4','d8h4'],caption:'Fool\'s Mate: Qh4 is checkmate. The white king has no escape — the f3 and g4 pawns cut off its flight.'}
},
{
  icon:'🎯', title:'Tactics: checks, captures, threats',
  body:`<h3>Finding the good moves</h3>
<p>Before every move, run the <strong>checks–captures–threats scan</strong>:</p>
<ul><li>1️⃣ <strong>Checks</strong> — can I give check? Checks force replies and often win material.</li>
<li>2️⃣ <strong>Captures</strong> — can I take something, and can I take it back? Count the attackers and defenders.</li>
<li>3️⃣ <strong>Threats</strong> — what is my opponent threatening? What did their last move attack?</li></ul>
<p>Classic patterns you'll meet again and again:</p>
<ul><li><strong>Fork:</strong> one piece attacks two things at once (knights are great forkers).</li>
<li><strong>Pin:</strong> a piece can't move or it exposes something behind it.</li>
<li><strong>Skewer:</strong> the opposite — the valuable piece is in front.</li>
<li><strong>Back-rank mate:</strong> a trapped king behind its own pawns gets mated by a rook or queen on the last rank.</li></ul>
<p><strong>Scholar's Mate</strong> below shows checks and threats working together: 1.e4 e5 2.Bc4 Nc6 3.Qh5 Nf6?? 4.Qxf7#.</p>`,
  demo:{moves:['e2e4','e7e5','f1c4','b8c6','d1h5','g8f6','h5f7'],caption:'Scholar\'s Mate! Qxf7 is checkmate — the queen is protected by the bishop, and the black king is trapped.'}
},
{
  icon:'🧭', title:'Opening principles & the plan',
  body:`<h3>How to start (and think) like a chess player</h3>
<p>The three golden opening principles:</p>
<ul><li>♟️ <strong>Control the center</strong> with pawns (e4, d4 and friends).</li>
<li>🐴 <strong>Develop</strong> knights and bishops toward the center — every move should bring a new piece into play.</li>
<li>👑 <strong>Castle early</strong> to keep your king safe.</li></ul>
<p>Then a simple middlegame recipe:</p>
<ul><li>Ask: <em>"What is my opponent threatening?"</em> before celebrating your own ideas.</li>
<li>Improve your worst-placed piece — a rook behind a pawn that wants to move is a rook looking for work.</li>
<li>Trade when you're ahead in material; keep pieces on the board when you're behind and looking for counterplay.</li></ul>
<p>And a word on <strong>notation</strong>: moves like <strong>Nf3</strong>, <strong>exd5</strong>, <strong>O-O</strong> and <strong>Qh4#</strong> are how games are recorded. <span class="muted">N</span> = knight, <span class="muted">x</span> = capture, <span class="muted">+</span> = check, <span class="muted">#</span> = mate.</p>
<p>Ready? Finish this chapter, then go play — and use <strong>Review</strong> afterwards. That's where the real learning happens. ♞</p>`,
  demo:{moves:['e2e4','e7e5','g1f3','b8c6','f1b5'],caption:'The Ruy López: pawn to the center, knight developed, bishop aimed at the center — the three principles in action.'}
},
];

function loadLearnDone(){
  try{ const d=JSON.parse(localStorage.getItem(LEARN_KEY)||'{}'); return Array.isArray(d.done)?d.done:[]; }catch(e){ return []; }
}
function saveLearnDone(done){
  try{ localStorage.setItem(LEARN_KEY,JSON.stringify({done})); }catch(e){}
}
function selectChapter(i){
  currentChapter=Math.max(0,Math.min(i,CHAPTERS.length-1));
  refreshLearn(true);
}
function refreshLearn(keepScroll){
  const listEl=document.getElementById('learnChapterList');
  const mainEl=document.getElementById('learnMain');
  const progEl=document.getElementById('learnProgress');
  if(!listEl||!mainEl) return;
  const done=loadLearnDone();
  progEl.innerHTML=`<div class="learn-progress-bar"><div style="width:${Math.round(done.length/CHAPTERS.length*100)}%"></div></div><span>${done.length} of ${CHAPTERS.length} chapters complete ${done.length==CHAPTERS.length?'🎉':''}</span>`;
  listEl.innerHTML=CHAPTERS.map((c,i)=>`
    <button class="learn-ch ${i==currentChapter?'cur':''}" data-ch="${i}">
      <span class="learn-ch-icon">${c.icon}</span>
      <span class="learn-ch-title">${c.title}</span>
      <span class="learn-ch-check">${done.includes(i)?'✅':''}</span>
    </button>`).join('');
  listEl.querySelectorAll('[data-ch]').forEach(b=>{ b.onclick=()=>selectChapter(parseInt(b.dataset.ch)); });
  const c=CHAPTERS[currentChapter];
  const isDone=done.includes(currentChapter);
  mainEl.innerHTML=`
    <div class="learn-head"><span class="learn-head-icon">${c.icon}</span><div>
      <div class="learn-kicker">Chapter ${currentChapter+1} of ${CHAPTERS.length}</div>
      <h2>${c.title}</h2></div></div>
    <div class="learn-body">${c.body}</div>
    ${c.demo?`<div class="learn-demo"><div id="learnDemoBoard" class="mini-board"></div><p class="learn-caption">${c.demo.caption}</p></div>`:''}
    <div class="learn-actions">
      <button class="btn-gray" id="learnPrev" ${currentChapter==0?'disabled':''}>◀ Previous</button>
      <button class="btn-green" id="learnDoneBtn">${isDone?'✅ Completed':'✓ Mark chapter complete'}</button>
      <button class="btn-gray" id="learnNext" ${currentChapter==CHAPTERS.length-1?'disabled':''}>Next ▶</button>
      <button class="btn-gray" id="learnPractice">♞ Practice on the board</button>
    </div>`;
  if(c.demo){
    const boardEl=document.getElementById('learnDemoBoard');
    if(boardEl) renderMiniBoard(boardEl,c.demo.moves,'w');
  }
  document.getElementById('learnPrev').onclick=()=>selectChapter(currentChapter-1);
  document.getElementById('learnNext').onclick=()=>selectChapter(currentChapter+1);
  document.getElementById('learnDoneBtn').onclick=()=>{
    let d=loadLearnDone();
    if(d.includes(currentChapter)) d=d.filter(x=>x!=currentChapter); else d.push(currentChapter);
    saveLearnDone(d); refreshLearn(true);
  };
  document.getElementById('learnPractice').onclick=()=>{ if(typeof showView=='function') showView('play'); };
  if(!keepScroll) window.scrollTo({top:0});
}
refreshLearn(true);
