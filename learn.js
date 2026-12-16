'use strict';
// ---------- Learn: 8 sections, bite-size chapters with demo boards ----------
let currentChapter=0;
const LEARN_KEY='knightfall-learn-v1';

// engine index: 0 = a8, 63 = h1 (row 0 is rank 8)
function sqIdx(name){ return (8-(name.charCodeAt(1)-48))*8 + (name.charCodeAt(0)-97); }
function applyUci(g,uci){
  const from=sqIdx(uci.slice(0,2)), to=sqIdx(uci.slice(2,4));
  const promo=uci.length>4?uci[4].toLowerCase():null;
  const m=g.allLegal(g.turn).find(x=>x.from==from&&x.to==to&&(x.promotion||null)==promo);
  if(m) g.make(m); return !!m;
}
// Minimal FEN reader for diagrams (placement, side to move, castling, en passant).
function loadFen(g,fen){
  const [place,turn,cast,ep]=fen.trim().split(/\s+/);
  g.board=new Array(64).fill(null);
  let i=0;
  for(const ch of place){
    if(ch=='/') continue;
    if(/\d/.test(ch)){ i+=parseInt(ch,10); continue; }
    const lower=ch.toLowerCase();
    g.board[i++]={t:lower,col:ch==lower?'b':'w'};
  }
  g.turn=turn||'w';
  const c=cast||'-';
  g.castling={wK:c.includes('K'),wQ:c.includes('Q'),bK:c.includes('k'),bQ:c.includes('q')};
  g.ep= ep&&ep!='-' ? sqIdx(ep) : null;
  g.half=0; g.full=1; g.history=[]; g.posHistory=[];
  return g;
}
function renderMiniBoard(el,demo){
  const g=new Chess();
  if(demo.fen) loadFen(g,demo.fen);
  for(const u of (demo.moves||[])) applyUci(g,u);
  const orient=demo.orientation||'w';
  let html='';
  for(let r=0;r<8;r++){
    for(let f=0;f<8;f++){
      const col= orient=='w'? f : 7-f;
      const row= orient=='w'? r : 7-r;
      const p=g.board[row*8+col];
      const rank8=8-row, dark=(col+rank8)%2==1;
      html+=`<div class="msq ${dark?'dark':''}">${p?`<span class="mpiece ${p.col}">${PIECES[p.t]}</span>`:''}</div>`;
    }
  }
  el.innerHTML=html;
}

const SECTIONS=[
// ======================= SECTION 1 — THE BASICS =======================
{icon:'♟️', title:'1 · The Basics', blurb:'The board, the pieces, and how a game ends',
 chapters:[
{
  icon:'🗺️', title:'The board & the pieces',
  body:`<h3>Meet the battlefield</h3>
<p>The board is an 8×8 grid. <strong>Files</strong> are the columns (a–h) and <strong>ranks</strong> are the rows (1–8). Every square has a name like <strong>e4</strong>: the file letter plus the rank number. For White, the bottom-right square is always light — "white on right".</p>
<p>Each side starts with 16 pieces:</p>
<ul><li>👑 <strong>King</strong> — the piece you protect. Lose it and the game is over.</li>
<li>👸 <strong>Queen</strong> — the strongest piece.</li>
<li>🏰 <strong>Rooks</strong> (the castles) — power on open files and ranks.</li>
<li>⛪ <strong>Bishops</strong> — glide along diagonals.</li>
<li>🐴 <strong>Knights</strong> — jump in an L-shape.</li>
<li>♟️ <strong>Pawns</strong> — small, brave, and able to become queens.</li></ul>
<p><strong>Material values</strong> (rough guide): pawn 1, knight 3, bishop 3, rook 5, queen 9. When you trade, aim to come out ahead.</p>`,
  demo:{caption:'The starting position. White on ranks 1–2, Black on ranks 7–8.'}
},
{
  icon:'♟️', title:'Pawns: push, capture, promote',
  body:`<h3>Small but mighty</h3>
<ul><li>Pawns move <strong>one square forward</strong>, or <strong>two</strong> from their starting square.</li>
<li>They <strong>capture diagonally</strong>, one square forward-left or forward-right.</li>
<li>They never move backward — every pawn push is permanent.</li>
<li><strong>En passant:</strong> if an enemy pawn jumps two squares and lands beside yours, you may capture it as if it had moved one — but only immediately.</li>
<li><strong>Promotion:</strong> a pawn reaching the far rank becomes a queen (or knight, rook, bishop).</li></ul>
<p>Pawns in the centre (d4, e4, d5, e5) control the most squares, which is why almost every game starts with a fight for the centre.</p>`,
  demo:{moves:['e2e4','a7a6','e4e5','d7d5'],caption:'Black just played d7–d5, landing beside White\'s e5 pawn. White can capture en passant with exd6.'}
},
{
  icon:'🐴', title:'Knights: the L-shaped jump',
  body:`<h3>The only jumper</h3>
<p>A knight moves <strong>two squares one way, then one square sideways</strong>. It is the only piece that jumps over others, so a blocked position never stops it.</p>
<p>A knight in the centre reaches 8 squares; on the edge only 3 or 4 — "a knight on the rim is dim". Knights love <strong>outposts</strong>: squares no enemy pawn can attack.</p>
<p><strong>Try it:</strong> play <strong>1.e4 e5 2.Nf3</strong> and watch the knight land in the centre, attack e5, and prepare castling.</p>`,
  demo:{moves:['g1f3'],caption:'From g1 the knight hops over the pawn to f3 — nothing can block a jump.'}
},
{
  icon:'🏰', title:'Bishops, rooks & the queen',
  body:`<h3>The sliding pieces</h3>
<ul><li>⛪ <strong>Bishop</strong> — any distance diagonally. It stays on one colour forever, so a pair of bishops covers the whole board.</li>
<li>🏰 <strong>Rook</strong> — any distance along a rank or file. Rooks love <strong>open files</strong> (columns with no pawns).</li>
<li>👸 <strong>Queen</strong> — rook + bishop in one: any distance, any direction. Don't bring her out too early or she becomes a target.</li></ul>
<p>Sliding pieces need open lines, which is why <strong>1.e4</strong> matters: it frees the bishop and queen. Compare a bishop stuck behind its own pawns with one looking at the enemy king.</p>`,
  demo:{moves:['e2e4','e7e5','f1c4'],caption:'After 1.e4 e5, the bishop slides out on the diagonal the pawn opened — now it eyes the soft f7 square.'}
},
{
  icon:'👑', title:'King, check, checkmate, stalemate',
  body:`<h3>How games end</h3>
<ul><li><strong>Check (+):</strong> the king is attacked. You must escape: move the king, block, or capture the attacker.</li>
<li><strong>Checkmate (#):</strong> the king is in check with no escape — game over.</li>
<li><strong>Stalemate:</strong> it's your turn, you're <em>not</em> in check, and you have no legal move. That is a <strong>draw</strong> — a classic way to throw away a winning game.</li>
<li><strong>Draws</strong> also come from agreement, threefold repetition, the 50-move rule, or not enough material to mate.</li></ul>
<p>The fastest mate is <strong>Fool's Mate</strong>: 1.f3 e5 2.g4 Qh4#. Two careless pawn moves opened the diagonal to the king. The lesson: don't weaken the squares around your king.</p>`,
  demo:{moves:['f2f3','e7e5','g2g4','d8h4'],caption:'Fool\'s Mate: Qh4# — the f3 and g4 pawns block the king\'s escape squares.'}
},
{
  icon:'🏯', title:'Castling & king safety',
  body:`<h3>Tuck the king away</h3>
<p><strong>Castling</strong> moves two pieces at once: the king slides two squares toward a rook, and the rook jumps to the far side of the king.</p>
<ul><li>Kingside: <strong>O-O</strong> (king g1, rook f1).</li>
<li>Queenside: <strong>O-O-O</strong> (king c1, rook d1).</li>
<li>You may not castle if the king or rook has moved, if pieces are in between, or if the king is in check or passes through an attacked square.</li></ul>
<p>Why? In the opening the centre is dangerous. Castling hides the king behind pawns and connects the rooks — two benefits for one move. <strong>Castle early, in almost every game.</strong></p>`,
  demo:{moves:['e2e4','e7e5','g1f3','b8c6','f1c4','g8f6','e1g1'],caption:'White castled kingside (O-O): king on g1 behind its pawns, rook active on f1.'}
},
]},

// ======================= SECTION 2 — TACTICS =======================
{icon:'⚔️', title:'2 · Tactics', blurb:'Win material and land the knockout punch',
 chapters:[
{
  icon:'🔍', title:'The checks–captures–threats scan',
  body:`<h3>Think in this order, every move</h3>
<ul><li>1️⃣ <strong>Checks</strong> — can I check? Checks force replies and often win material.</li>
<li>2️⃣ <strong>Captures</strong> — can I take something safely? Count attackers and defenders before you do.</li>
<li>3️⃣ <strong>Threats</strong> — what is my opponent threatening? What did their last move attack?</li></ul>
<p>This three-step scan is how strong players spot 90% of tactics. Do it in your own position <em>and</em> in your opponent's — a move that creates a threat while ignoring theirs is how you lose.</p>
<p><strong>Count before you capture:</strong> if two pieces attack a defended piece, the first capture wins it only if the exchange comes out ahead. "Free" pieces are rarely free.</p>`,
  demo:{moves:['e2e4','e7e5','g1f3','b8c6','f1b5'],caption:'Every White move here does one of the three jobs: takes the centre, develops, or creates a threat.'}
},
{
  icon:'🍴', title:'The fork',
  body:`<h3>One piece, two targets</h3>
<p>A <strong>fork</strong> is one piece attacking two things at once. Your opponent can only save one, so you win the other.</p>
<ul><li>🐴 <strong>Knight forks</strong> are the deadliest because nothing blocks a jump — especially <strong>family forks</strong> hitting king, queen and rook.</li>
<li>♟️ <strong>Pawn forks</strong> are cheap and sneaky (a pawn on e5 forking d6 and f6).</li>
<li>👸 <strong>Queen forks</strong> work by checking the king while eyeing a loose piece.</li></ul>
<p>Technique: look for a move that gives <strong>check</strong>, because your opponent must respond — then see what else your piece now attacks.</p>`,
  demo:{moves:['e2e4','e7e5','g1f3','b8c6','f1c4','g8f6','f3g5','d7d5','e4d5','f6d5','g5f7'],caption:'The Fried Liver fork: the knight on f7 checks the king and attacks the queen on d8 and the rook on h8.'}
},
{
  icon:'📌', title:'The pin',
  body:`<h3>Frozen in place</h3>
<p>A <strong>pin</strong> stops a piece from moving, because moving it would expose something more valuable behind it.</p>
<ul><li><strong>Absolute pin:</strong> the piece in front of the <em>king</em> may not move at all — that would be illegal.</li>
<li><strong>Relative pin:</strong> the piece in front of the queen or rook <em>can</em> move, but it costs material.</li></ul>
<p>How to use a pin: attack the pinned piece again. A pinned knight is a wonderful target because it cannot run — pile up on it with a pawn or another piece.</p>
<p>How to escape a pin: move the king, block the line with another piece, or break the pin by attacking the pinning piece.</p>`,
  demo:{moves:['e2e4','e7e5','g1f3','b8c6','f1b5'],caption:'Bb5 pins the c6 knight to the king. The knight is frozen, so White can attack it again with d4 or d5.'}
},
{
  icon:'🗡️', title:'The skewer',
  body:`<h3>A pin in reverse</h3>
<p>A <strong>skewer</strong> attacks a valuable piece in front so it must move, leaving a lesser piece behind it to be captured.</p>
<p>Classic skewers:</p>
<ul><li>Rook checks the king along a file, and the queen behind it falls next move.</li>
<li>Bishop checks along a diagonal with the rook lined up behind the king.</li>
<li>Queen checks and, after the king steps aside, takes the rook on the same line.</li></ul>
<p>Spotting them: look at long lines — files, ranks and diagonals — with the <strong>enemy king and another piece on the same line</strong>. If a heavy piece can join that line, a skewer may be waiting.</p>`,
  demo:{fen:'8/8/4kq2/8/8/8/8/K3R3 w - - 0 1',caption:'White to move: Re6+ skewers the black king in front of the queen on e7. The king must move, and White wins the queen.'}
},
{
  icon:'💥', title:'Discovered attacks & double check',
  body:`<h3>Move one piece, wake another</h3>
<p>A <strong>discovered attack</strong> happens when moving one piece uncovers an attack from a piece behind it. If the moving piece also creates a threat, your opponent has two problems at once — and only one move.</p>
<p>The strongest version is <strong>double check</strong>: two pieces check the king at the same time. The king <em>must</em> move, because blocking or capturing cannot stop both checks.</p>
<p>Watch for lines where your own piece sits between a friendly bishop, rook or queen and an enemy piece. Every time that front piece can move with a threat, ask: <em>"what does it uncover?"</em></p>`,
  demo:{moves:['e2e4','e7e5','g1f3','b8c6','f1c4','g8f6','f3g5','d7d5','e4d5','c6a5','c4b5'],caption:'White\'s bishop leaves the c4–f7 line open for ideas like Nxf7 — moving one piece can unleash another.'}
},
{
  icon:'🧲', title:'Removing the defender & deflection',
  body:`<h3>Take away the bodyguard</h3>
<p>Many pieces look safe only because something defends them. Two ways to change that:</p>
<ul><li><strong>Remove the defender:</strong> capture, pin or lure away the piece that guards a target — then take the target.</li>
<li><strong>Deflection:</strong> force a defender onto a square where it no longer does its job (a sacrifice that drags it away, or a check that pulls it off the file).</li></ul>
<p>This is the idea behind most sacrifices. Before you sacrifice, verify the follow-up <em>works</em>: count the material, check that the defender really cannot come back.</p>`,
  demo:{moves:['e2e4','e7e5','g1f3','b8c6','f1c4','g8f6','g2g4','f6g4','c4f7'],caption:'A crude but classic example: the f6 knight left its post, so the bishop could take on f7. Real games use the same logic, more quietly.'}
},
{
  icon:'🪤', title:'Traps & how to avoid them',
  body:`<h3>If it looks too good…</h3>
<p>Tactics cut both ways. A few habits that save games:</p>
<ul><li><strong>Ask what the last move attacked.</strong> Every move has a purpose — find it before you reply.</li>
<li><strong>Check all checks.</strong> Your opponent's forcing moves come first, not your plans.</li>
<li><strong>Beware the "free" pawn</strong> near your king or on an open file. It's often bait.</li>
<li><strong>Watch your queen.</strong> Loose queens get forked, pinned and skewered constantly.</li>
<li><strong>Blunder-check before you move:</strong> does this leave a piece hanging, a mate on the back rank, or a knight fork?</li></ul>
<p>Common traps to know by name: Scholar's Mate, the Fried Liver, Légal's Mate, the Blackburne Shilling Gambit. Knowing them is defence — and a warning to be careful when <em>you</em> play them.</p>`,
  demo:{moves:['e2e4','e7e5','f1c4','b8c6','d1h5','g8f6','h5f7'],caption:'Scholar\'s Mate. Black played Nf6, ignoring the attack on f7 — the classic beginner trap (and a lesson in checking every threat).'}
},
]},

// ======================= SECTION 3 — OPENINGS =======================
{icon:'📖', title:'3 · Openings', blurb:'Start well without memorising 40 moves',
 chapters:[
{
  icon:'🎯', title:'The three opening goals',
  body:`<h3>Every opening is judged on three things</h3>
<ul><li>1️⃣ <strong>Control the centre</strong> — e4, d4, e5, d5. Pieces are strongest when they have reach.</li>
<li>2️⃣ <strong>Develop your pieces</strong> — bring knights and bishops out before chasing pawns. Knights first (f3, c3), then bishops.</li>
<li>3️⃣ <strong>King safety</strong> — castle early, usually within the first 10 moves.</li></ul>
<p>Then, and only then, look for a plan. Beginner losses are rarely from missing an opening line; they come from moving the same piece twice, grabbing pawns, and leaving the king in the centre.</p>
<p><strong>The golden rules:</strong> don't move a piece twice without reason · don't bring the queen out early · don't open the position before you're developed.</p>`,
  demo:{moves:['e2e4','e7e5','g1f3','b8c6','f1c4','g8f6','e1g1','f8c5'],caption:'A textbook healthy start: both sides claim the centre, develop knights and bishops, and castle by move 4–5.'}
},
{
  icon:'♙', title:'1.e4 openings: Italian & Scotch',
  body:`<h3>Open games — fast and sharp</h3>
<p><strong>Italian Game:</strong> 1.e4 e5 2.Nf3 Nc6 3.Bc4. The bishop aims at f7 (the weakest square in Black's camp). Simple, sound, and perfect for learning.</p>
<p><strong>Scotch Game:</strong> 1.e4 e5 2.Nf3 Nc6 3.d4. White strikes in the centre immediately, opening lines for a quick fight.</p>
<p><strong>Against the Sicilian (1.e4 c5):</strong> Black fights for the centre asymmetrically. Beginners can answer with 2.Nf3 and 3.d4 to play an open position, or 2.Nc3 for a quieter game.</p>
<p>With 1.e4, expect open files, early piece contact, and attacks. Learn one line well rather than five badly.</p>`,
  demo:{moves:['e2e4','e7e5','g1f3','b8c6','f1c4'],caption:'The Italian Game: the bishop on c4 trains on f7, and White can follow with d3 and castling.'}
},
{
  icon:'♙', title:'1.d4 openings: Queen\'s Gambit & London',
  body:`<h3>Closed games — patient and strategic</h3>
<p><strong>Queen's Gambit:</strong> 1.d4 d5 2.c4. White offers a pawn to deflect Black's d5 pawn and dominate the centre. It is not really a gamble — the pawn is usually regained.</p>
<p><strong>London System:</strong> 1.d4 d5 2.Nf3 Nf6 3.Bf4. White builds a solid pyramid (d4, e3, c3, Bd3, Nbd2) with a clear plan: e4 or a kingside attack. Very easy to play as a beginner.</p>
<p>Other common replies to 1.d4: <strong>Nimzo-Indian</strong> (1.d4 Nf6 2.c4 e6 3.Nc3 Bb4 — pressure on the centre), <strong>King's Indian</strong> (…g6, …Bg7, then …e5).</p>
<p>With 1.d4, expect slower games where structure matters more than speed.</p>`,
  demo:{moves:['d2d4','d7d5','c2c4','e7e6','b1c3','g8f6','c1g5'],caption:'Queen\'s Gambit declined: White pressures d5 while Black keeps a firm centre.'}
},
{
  icon:'🛡️', title:'Choosing a repertoire & avoiding traps',
  body:`<h3>Pick one white, two black</h3>
<p>A repertoire is just "the openings I always play". Keep it small:</p>
<ul><li><strong>As White:</strong> choose 1.e4 <em>or</em> 1.d4 and learn 2–3 main lines.</li>
<li><strong>As Black vs 1.e4:</strong> one answer only — e.g. 1…e5 or the Caro-Kann (1…c6).</li>
<li><strong>As Black vs 1.d4:</strong> one answer only — e.g. 1…d5 or the King's Indian.</li></ul>
<p>Then learn the <strong>ideas</strong>, not the moves: where do my pieces go, which pawn breaks matter, what is my plan in the middlegame?</p>
<p><strong>Trap warning:</strong> avoid early queen raids (2.Qh5) and g4/long-diagonal tricks as your main plan. They beat careless players once; they lose to anyone who defends calmly and develops. Devilish but unreliable.</p>`,
  demo:{moves:['e2e4','e7e5','d1h5','b8c6','f1c4','g8f6','h5f7'],caption:'A queen raid that fails once Black defends: after Nf6, the queen on h5 is a target and the attack fizzles.'}
},
]},

// ======================= SECTION 4 — STRATEGY =======================
{icon:'🧠', title:'4 · Strategy', blurb:'Plans, squares and long-term advantages',
 chapters:[
{
  icon:'🎯', title:'Strong squares & outposts',
  body:`<h3>Where do pieces belong?</h3>
<p>A <strong>strong square</strong> (outpost) is one your piece can never be chased away from — usually a square no enemy pawn can attack.</p>
<ul><li>A knight on d5 or e5 supported by a pawn is often worth a rook.</li>
<li>Knights love outposts; bishops love long open diagonals; rooks love open files and the 7th rank.</li>
<li>The 7th rank is a rook's dream: it hits pawns and traps the king on the back rank.</li></ul>
<p><strong>How to make an outpost:</strong> trade off the enemy pawns that could attack the square, then plant your knight there. Then defend it.</p>`,
  demo:{moves:['e2e4','e7e5','g1f3','b8c6','f1c4','f8c5','d2d3','g8f6','b1c3','d7d6','c1g5','c8e6','c3d5'],caption:'White\'s knight lands on d5 — defended, central, and hard to remove.'}
},
{
  icon:'🏰', title:'Open files, half-open files & rooks',
  body:`<h3>Give the rooks a road</h3>
<p>Rooks need open space. Two definitions:</p>
<ul><li><strong>Open file:</strong> no pawns at all on the column.</li>
<li><strong>Half-open file:</strong> no <em>friendly</em> pawns — only enemy ones.</li></ul>
<p>Put a rook on the file where your opponent has a weakness, then double rooks by putting the second rook behind the first. Sometimes the plan is simply <strong>invade on the 7th rank</strong>, where a rook eats pawns and cuts off the king.</p>
<p>Conversely, don't give your opponent an open file pointing at your king. Every pawn move opens some line; check which one.</p>`,
  demo:{moves:['e2e4','e7e5','g1f3','b8c6','f1c4','g8f6','e1g1','f8c5','d2d3','d7d6','c1g5','h7h6','g5f6','d8f6','b1c3','c8g4'],caption:'Both sides compete for central files; whoever owns the only open file gets the initiative.'}
},
{
  icon:'⚖️', title:'Good and bad pieces',
  body:`<h3>Improve your worst piece</h3>
<p>Before hunting a tactic, ask: <strong>"which of my pieces is doing nothing?"</strong> Then find it a better square.</p>
<ul><li>A <strong>bad bishop</strong> is stuck behind its own pawns on its own colour. Fix it by moving those pawns, or trade it for a good piece.</li>
<li>A <strong>knight on the edge</strong> is nearly a bystander. Route it through the centre.</li>
<li>A rook on a closed file is furniture. Roll it to an open one.</li></ul>
<p>Capablanca's rule: <em>every move should improve your worst-placed piece.</em> Chess is usually won by small improvements, not by brilliance.</p>`,
  demo:{moves:['d2d4','d7d5','c1f4','c8f5','b1c3','b8c6','e2e3','e7e6','g1f3','g8f6','f1d3','f8d6'],caption:'Both bishops are developed outside the pawn chain — the classic "good bishop" setup.'}
},
{
  icon:'🏗️', title:'Pawn structure: chains & holes',
  body:`<h3>Pawns are the skeleton</h3>
<p>Pawns can't move backward, so the pawn structure decides where the game will be played.</p>
<ul><li><strong>Pawn chain:</strong> pawns defending each other (d4–e5). Attack the <em>base</em> of a chain, not its head.</li>
<li><strong>Hole:</strong> a square no pawn can ever defend again. Enemy knights live there.</li>
<li><strong>Isolated pawn:</strong> no friendly pawns on neighbouring files. It needs piece protection and is a long-term target.</li>
<li><strong>Doubled pawns:</strong> two on one file — less mobile, but they open a file for rooks.</li>
<li><strong>Passed pawn:</strong> no enemy pawns in front on its file or neighbours. In the endgame, a passed pawn is a monster.</li></ul>
<p>Read the pawns first, then place your pieces to match.</p>`,
  demo:{moves:['e2e4','e7e5','d2d4','e5d4','g1f3','b8c6','f3d4','g8f6','d4c6','b7c6'],caption:'Black accepts doubled c-pawns in exchange for the centre — a normal trade-off to weigh up.'}
},
{
  icon:'⏱️', title:'Initiative, tempo & the exchange',
  body:`<h3>Time is a resource</h3>
<p><strong>Tempo</strong> is one move. Gaining a tempo means making a threat that forces your opponent to respond while you improve your position. Two tempi can be worth a pawn.</p>
<p><strong>Initiative</strong> is having the threats. It matters most with the king exposed: with the initiative, even a materially equal position can be winning.</p>
<p><strong>The exchange</strong> means trading a rook for a bishop or knight. Usually bad, but good when you get a dominant knight, a passed pawn, or a shattered enemy king.</p>
<p>Use it when <em>your</em> position is better: when ahead in material, trade pieces. When behind, keep pieces on and complicate.</p>`,
  demo:{moves:['e2e4','e7e5','g1f3','b8c6','f1c4','g8f6','f3g5','d7d5','e4d5','c6a5','c4b5','c7c6','d5c6','b7c6'],caption:'Each move here forces a reply. Chasing tempi keeps the opponent reacting instead of planning.'}
},
]},

// ======================= SECTION 5 — ATTACKING THE KING =======================
{icon:'🔥', title:'5 · Attacking the king', blurb:'Mating patterns and how to break through',
 chapters:[
{
  icon:'🎯', title:'The mating squares: f7 and h7',
  body:`<h3>Find the soft spot</h3>
<p>After castling short, the king sits on g1/g8 behind f2-g2-h2. Before castling, the weakest square is usually <strong>f7 (or f2)</strong>: only the king defends it.</p>
<ul><li>Attacks on f7 with bishop + knight (Italian) or queen + bishop (Scholar's) are the fastest mates beginners face.</li>
<li>After castling, <strong>h7</strong> becomes the target: it's guarded by the king alone.</li></ul>
<p><strong>Recipe for a kingside attack:</strong> keep the centre stable or closed, aim two pieces at h7/f7, then a sacrifice (Bxh7+ or Nxf7) opens the king. It only works if enough attackers are near.</p>`,
  demo:{moves:['e2e4','e7e5','g1f3','b8c6','f1c4','g8f6','f3g5','d7d5','e4d5','f6d5','g5f7'],caption:'Two attackers on f7 (bishop + knight) is the classic count for a sacrifice to work.'}
},
{
  icon:'♛', title:'Back-rank mate & rook lifts',
  body:`<h3>Locked in by your own pawns</h3>
<p>A castled king behind unmoved pawns (f2, g2, h2) is safe from the front but <strong>blind along the back rank</strong>. If no piece guards the first rank, a rook or queen arriving on it mates.</p>
<ul><li><strong>Back-rank mate:</strong> Qe1#/Rd1# with the king trapped by its own pawns.</li>
<li><strong>Defence:</strong> make <em>luft</em> — one quiet pawn move (h3 or g3) creates an escape square.</li>
<li><strong>Rook lift:</strong> bring a rook up via the third rank (Re3–h3) to join a kingside attack — a standard attacking technique.</li></ul>
<p>Always check: is my back rank defended? If not, a single check can end the game.</p>`,
  demo:{fen:'6k1/5ppp/8/8/8/8/8/4R1K1 w - - 0 1',caption:'Black has no luft and no defender on the 8th rank: Re8# is back-rank mate.'}
},
{
  icon:'👑', title:'Queen + knight & the smothered mate',
  body:`<h3>The prettiest mate in chess</h3>
<p><strong>Smothered mate:</strong> a knight mates a king completely surrounded by its own pieces — typically <strong>Nf7#</strong> with the king on h8 boxed in by a rook on g8 and pawns.</p>
<p>The classic setup is the <strong>Philidor's Legacy</strong>: Qxe6+ (or Qg8+) forces the king into the corner, then a knight delivers mate.</p>
<p>Other patterns to know:</p>
<ul><li><strong>Queen + knight mates</strong> often use Qg8+ forcing Rxg8, then Nf7#.</li>
<li><strong>Two rooks</strong> win by ladder mate: check, check, mate up the board.</li>
<li><strong>Queen + bishop</strong> mates on the long diagonal when the king is stuck in the corner.</li></ul>`,
  demo:{fen:'6rk/6pp/8/5N2/8/8/8/6K1 w - - 0 1',caption:'A smothered mate is ready: the knight on f5 heads to g7 or e7, and the black king has no square left.'}
},
{
  icon:'💣', title:'Sacrifices that work (and when they don\'t)',
  body:`<h3>Count attackers before you leap</h3>
<p>A sacrifice is sound when the attack produces mate or wins more than you gave up. Checklist before sacrificing:</p>
<ul><li><strong>Count attackers vs defenders</strong> near the king. Two attackers is rarely enough; three usually is.</li>
<li><strong>Is the king's escape blocked?</strong> Own pawns, or your pieces covering flight squares.</li>
<li><strong>Do you have a follow-up check?</strong> Sacrifices without a forcing continuation usually fail.</li>
<li><strong>Is your own king safe?</strong> Counter-attacks decide many games.</li></ul>
<p>If a sacrifice fails, the game is usually lost. Practise the patterns first, then trust your calculation.</p>`,
  demo:{moves:['e2e4','e7e5','g1f3','b8c6','f1c4','f8c5','b2b4','c5b4','c2c3','b4a5','d2d4'],caption:'A gambit: White gives a pawn for fast development and open lines — a sacrifice measured in time, not mate.'}
},
]},

// ======================= SECTION 6 — ENDGAMES =======================
{icon:'🏁', title:'6 · Endgames', blurb:'Convert your advantage into a win',
 chapters:[
{
  icon:'♔', title:'King & pawn: the opposition',
  body:`<h3>One pawn can win a whole game</h3>
<p>With only kings and pawns, the <strong>king becomes a fighting piece</strong>. The key idea is <strong>opposition</strong>: put your king directly in front of the enemy king with one square between you, and it's their move — they must step aside.</p>
<ul><li><strong>Rule of the square:</strong> a lone king catches a running pawn only if it starts inside the square drawn from the pawn to its promotion square.</li>
<li><strong>Key squares:</strong> for a pawn on e5, the winning squares are d6, e6, f6. Get the king there and the pawn promotes.</li>
<li>Push the pawn <em>after</em> the king leads — don't race ahead of your own king.</li></ul>`,
  demo:{fen:'8/8/8/4P3/8/8/8/4K1k1 w - - 0 1',caption:'White to move: the king walks up while the pawn waits. Only advance the pawn once the king controls the promotion square.'}
},
{
  icon:'🏰', title:'Rook endgames: Lucena & Philidor',
  body:`<h3>The most common endgame of all</h3>
<p><strong>Lucena position</strong> (winning): your king is on the 8th in front of its pawn, the enemy rook checks from behind. Build a <strong>bridge</strong>: bring your rook to the 4th rank, then block the checks with it and promote.</p>
<p><strong>Philidor position</strong> (drawing): as the defender, keep your rook on the 3rd rank until the pawn reaches it, then check from behind forever. One accurate defence draws a whole pawn down.</p>
<p>Two practical rules:</p>
<ul><li><strong>Rooks belong behind passed pawns</strong> — yours or theirs.</li>
<li><strong>Cut off the enemy king</strong> with your rook, then march your own king up.</li></ul>`,
  demo:{fen:'1K6/1P6/8/8/8/8/r7/2k5 w - - 0 1',caption:'A rook behind the passed pawn: Black checks from behind while White tries to build the bridge.'}
},
{
  icon:'♝', title:'Minor-piece mates & basic technique',
  body:`<h3>Finish the job</h3>
<p><strong>K+Q vs K:</strong> push the king to the edge with the queen a knight's-move away, then bring your own king. Watch for stalemate at the end!</p>
<p><strong>K+R vs K:</strong> use the rook to make a shrinking box, then mate on the edge.</p>
<p><strong>K+B+B vs K</strong> wins; <strong>K+B or K+N vs K</strong> is a draw — not enough force.</p>
<p><strong>Practical tips:</strong></p>
<ul><li>Activate your king early — it's a strong piece in the endgame.</li>
<li>Create a passed pawn, then escort it.</li>
<li>Before every pawn move, check for stalemate and for the opponent's drawing tricks.</li></ul>`,
  demo:{fen:'8/8/8/8/8/8/2k5/K1q5 w - - 0 1',caption:'Queen and king against a lone king: force the king to the edge, then mate — and avoid stalemate.'}
},
{
  icon:'⚖️', title:'Draws: repetition, 50 moves, insufficient material',
  body:`<h3>Know when it\'s a draw</h3>
<ul><li><strong>Threefold repetition:</strong> the same position with the same side to move, three times — either player may claim a draw.</li>
<li><strong>50-move rule:</strong> 50 moves each with no capture and no pawn move.</li>
<li><strong>Insufficient material:</strong> K vs K, K+B vs K, K+N vs K, K+B vs K+B same colour.</li>
<li><strong>Stalemate:</strong> no legal move, not in check.</li></ul>
<p><strong>Why it matters:</strong> a losing player often plays for a draw — repeating moves, blocking everything, heading for a fortress. A winning player must avoid accidental repetition and keep pawns moving.</p>`,
  demo:{fen:'8/8/8/4k3/8/8/8/4K3 w - - 0 1',caption:'King against king: no possible mate, so the game is drawn — insufficient material.'}
},
]},

// ======================= SECTION 7 — ADVANCED IDEAS =======================
{icon:'🎓', title:'7 · Advanced ideas', blurb:'Prophylaxis, imbalances and thinking like a master',
 chapters:[
{
  icon:'🛡️', title:'Prophylaxis: stop their plan first',
  body:`<h3>Ask "what does my opponent want?"</h3>
<p><strong>Prophylaxis</strong> means preventing the opponent's idea before continuing your own. Great players spend half their thinking time on it.</p>
<p>A simple routine before every move:</p>
<ul><li>What is my opponent's <em>last</em> move threatening?</li>
<li>What would they play if it were their turn again?</li>
<li>Can I stop it with a useful move (one that also improves my position)?</li></ul>
<p>Good prophylactic moves: h3 to stop a pin or back-rank tricks, a rook to a defensive square, closing the position with a pawn, trading off their best attacker.</p>`,
  demo:{moves:['e2e4','e7e5','g1f3','b8c6','f1b5','g8f6','e1g1','f8c5','d2d3','h7h6'],caption:'…h6 is pure prophylaxis: it stops Bg5 ideas before they happen.'}
},
{
  icon:'🧩', title:'Imbalances: bishop pair, space, structure',
  body:`<h3>Every position is a trade-off</h3>
<p>Chess isn't just material count — it's <strong>imbalances</strong>. Learn to name the ones you have and play to them.</p>
<ul><li><strong>Bishop pair:</strong> two bishops beat two knights in open positions. Open the position.</li>
<li><strong>Space:</strong> more space = easier piece movement, but watch for overextension.</li>
<li><strong>Structure:</strong> better pawns win endgames; a broken structure needs piece activity.</li>
<li><strong>Development lead:</strong> strike before the opponent catches up.</li>
<li><strong>King safety:</strong> the attacked king is the most urgent imbalance of all.</li></ul>
<p>Ask after every trade: <em>which imbalance did I just create, and does it favour me?</em></p>`,
  demo:{moves:['d2d4','g8f6','c2c4','e7e6','g1f3','b7b6','g2g3','c8b7','f1g2','f8e7','e1g1','e8g8'],caption:'Black gives up the bishop pair for a solid, flexible setup — the sort of imbalance to judge on the middlegame plan.'}
},
{
  icon:'🧠', title:'Calculation: candidate moves & visualisation',
  body:`<h3>Think like a tree, not a line</h3>
<p>Strong calculation isn't brute force, it's good habits:</p>
<ul><li><strong>List 2–3 candidate moves</strong> instead of fixating on the first one.</li>
<li><strong>Start with forcing moves</strong> (checks, captures, threats) — they narrow the tree.</li>
<li><strong>Calculate to a quiet position</strong>, then evaluate: material, king safety, structure.</li>
<li><strong>Blunder-check your intended move</strong> from your opponent's point of view.</li>
<li><strong>Write down the move in your head</strong> ("bishop takes f7, king takes back") to keep track.</li></ul>
<p>Practice by solving puzzles slowly, without moving pieces.</p>`,
  demo:{moves:['e2e4','e7e5','g1f3','b8c6','f1c4','g8f6','f3g5','d7d5','e4d5','f6d5','g5f7','e8f7'],caption:'A forcing sequence: every move is a check or capture until the position calms down on f7.'}
},
{
  icon:'📊', title:'Converting an advantage',
  body:`<h3>Winning a won game</h3>
<p>Most games are not lost by blunders but by <strong>poor conversion</strong>. Rules for winning:</p>
<ul><li><strong>Trade pieces, not pawns</strong>, when ahead in material — fewer pieces means fewer counter-chances.</li>
<li><strong>Fix the pawn structure</strong> in your favour, then attack the weak pawn.</li>
<li><strong>Improve your king</strong> — activate it in the endgame.</li>
<li><strong>Create a second front</strong>: a passed pawn on each wing is usually decisive.</li>
<li><strong>Don't rush.</strong> There's no bonus for a fast win. Avoid unnecessary complications.</li></ul>
<p>And when you're worse: keep pieces on, complicate, look for perpetual check or a fortress.</p>`,
  demo:{moves:['e2e4','e7e5','g1f3','b8c6','f1c4','f8c5','c2c3','g8f6','d2d4','e5d4','c3d4','c5b4','b1c3'],caption:'A small space edge, a strong centre, and safe king — exactly the sort of advantage to build on slowly.'}
},
]},

// ======================= SECTION 8 — PRACTICE =======================
{icon:'🏆', title:'8 · Practice & study plan', blurb:'How to improve fastest',
 chapters:[
{
  icon:'🗓️', title:'A weekly training plan',
  body:`<h3>20 minutes a day beats 5 hours on Sunday</h3>
<ul><li><strong>10 min puzzles</strong> — tactics are the fastest rating gain. Do them slowly; find the whole line.</li>
<li><strong>2–3 games</strong> with long clock (10–15 min each side), then review each one without the engine first.</li>
<li><strong>5 min endgame study</strong>: king & pawn, rook endings, basic mates.</li>
<li><strong>1 short opening review</strong>: what went wrong in the first 10 moves of your games?</li></ul>
<p><strong>Review habit:</strong> after every game write down the move where you first felt unsure. That's your study topic.</p>
<p>In Knightfall, use <strong>Review</strong> after each game and let Coach Musty narrate — the mistakes marked are your training list.</p>`,
  demo:{moves:['e2e4','e7e5','g1f3','b8c6','f1c4'],caption:'Play a game, then review it. That loop is worth more than memorising openings.'}
},
{
  icon:'🔎', title:'Using Musty & this site',
  body:`<h3>Get the most from Knightfall</h3>
<ul><li><strong>Play vs Musty</strong> on Easy, then Medium. Your rating updates after every game.</li>
<li><strong>Use Hint</strong> when stuck, then ask yourself <em>why</em> that move is good.</li>
<li><strong>Pause</strong> any time; clocks stop with the game.</li>
<li><strong>Review</strong> every finished game: the move list, blunder marks, and Coach Musty's explanation in simple or advanced language (Settings → Explanations).</li>
<li><strong>History</strong> keeps every game forever — track your results and see patterns.</li>
<li><strong>Two-player mode</strong>: play a friend on one device; the far side's pieces rotate for them.</li></ul>
<p>Consistency and honest review beat talent. Enjoy the game.</p>`,
  demo:{moves:['d2d4','d7d5','c2c4','e7e6','b1c3','g8f6','c1g5'],caption:'Your board, your clock, your review — all here.'}
},
]},
];

// flat list of chapters with their section, used for progress + navigation
const CHAPTERS=[];
SECTIONS.forEach((s,si)=>s.chapters.forEach(ch=>CHAPTERS.push({...ch,sec:si})));
const SEC_START=[]; { let n=0; SECTIONS.forEach(s=>{SEC_START.push(n); n+=s.chapters.length;}); }

function loadLearnDone(){
  try{ const d=JSON.parse(localStorage.getItem(LEARN_KEY)||'{}'); return Array.isArray(d.done)?d.done:[]; }catch(e){ return []; }
}
function saveLearnDone(done){
  try{ localStorage.setItem(LEARN_KEY,JSON.stringify({done})); }catch(e){}
}
function selectChapter(i){ currentChapter=Math.max(0,Math.min(i,CHAPTERS.length-1)); refreshLearn(true); }

function refreshLearn(keepScroll){
  const listEl=document.getElementById('learnChapterList');
  const mainEl=document.getElementById('learnMain');
  const progEl=document.getElementById('learnProgress');
  if(!listEl||!mainEl) return;
  const done=loadLearnDone().filter(i=>i<CHAPTERS.length);
  const pct=Math.round(done.length/CHAPTERS.length*100);
  if(progEl) progEl.innerHTML=`<div class="learn-progress-bar"><div style="width:${pct}%"></div></div>
    <span>${done.length} of ${CHAPTERS.length} chapters complete ${done.length==CHAPTERS.length?'🎉':''}</span>`;

  listEl.innerHTML=SECTIONS.map((s,si)=>{
    const chs=s.chapters;
    const total=chs.length, got=chs.filter((c,ci)=>done.includes(SEC_START[si]+ci)).length;
    const open = currentChapter>=SEC_START[si] && currentChapter<SEC_START[si]+total;
    return `<div class="learn-sec ${open?'open':''}">
      <button class="learn-sec-head" data-sec="${si}">
        <span class="learn-sec-icon">${s.icon}</span>
        <span class="learn-sec-title">${s.title}</span>
        <span class="learn-sec-count">${got}/${total}</span>
      </button>
      <div class="learn-sec-chs">
        ${chs.map((c,ci)=>{const gi=SEC_START[si]+ci;return `<button class="learn-ch ${gi==currentChapter?'cur':''}" data-ch="${gi}">
          <span class="learn-ch-icon">${c.icon}</span>
          <span class="learn-ch-title">${c.title}</span>
          <span class="learn-ch-check">${done.includes(gi)?'✅':''}</span>
        </button>`;}).join('')}
      </div>
    </div>`;
  }).join('');
  listEl.querySelectorAll('[data-ch]').forEach(b=>{ b.onclick=()=>selectChapter(parseInt(b.dataset.ch,10)); });
  listEl.querySelectorAll('[data-sec]').forEach(b=>{ b.onclick=()=>selectChapter(SEC_START[parseInt(b.dataset.sec,10)]); });

  const c=CHAPTERS[currentChapter], sec=SECTIONS[c.sec], pos=currentChapter-SEC_START[c.sec];
  const isDone=done.includes(currentChapter);
  mainEl.innerHTML=`
    <div class="learn-crumb">${sec.icon} ${sec.title} · Chapter ${pos+1} of ${sec.chapters.length}</div>
    <div class="learn-head"><span class="learn-head-icon">${c.icon}</span><div>
      <h2>${c.title}</h2></div></div>
    <div class="learn-body">${c.body}</div>
    ${c.demo?`<div class="learn-demo"><div class="mini-board" id="learnDemoBoard"></div><p class="learn-caption">${c.demo.caption||''}</p>
      <p class="learn-demo-note">${c.demo.fen?'Diagram: a position to study.':(c.demo.moves&&c.demo.moves.length?'Diagram: the position after the moves in this lesson.':'Diagram: the starting position.')}</p></div>`:''}
    <div class="learn-actions">
      <button class="btn-gray" id="learnPrev" ${currentChapter==0?'disabled':''}>◀ Previous</button>
      <button class="btn-green" id="learnDoneBtn">${isDone?'✅ Completed':'✓ Mark chapter complete'}</button>
      <button class="btn-gray" id="learnNext" ${currentChapter==CHAPTERS.length-1?'disabled':''}>Next ▶</button>
      <button class="btn-gray" id="learnPractice">♞ Practice on the board</button>
    </div>`;
  const boardEl=document.getElementById('learnDemoBoard');
  if(c.demo&&boardEl) renderMiniBoard(boardEl,c.demo);
  document.getElementById('learnPrev').onclick=()=>selectChapter(currentChapter-1);
  document.getElementById('learnNext').onclick=()=>selectChapter(currentChapter+1);
  document.getElementById('learnDoneBtn').onclick=()=>{
    let d=loadLearnDone();
    if(d.includes(currentChapter)) d=d.filter(x=>x!=currentChapter); else d.push(currentChapter);
    saveLearnDone(d);
    // advance automatically when the chapter is completed, staying inside the section flow
    if(!isDone && currentChapter<CHAPTERS.length-1){ currentChapter++; refreshLearn(true); }
    else refreshLearn(true);
  };
  document.getElementById('learnPractice').onclick=()=>{ if(typeof showView=='function') showView('play'); };
  if(!keepScroll) window.scrollTo({top:0});
  // keep the active chapter visible in the sidebar without moving the page
  const cur=listEl.querySelector('.learn-ch.cur');
  if(cur&&cur.scrollIntoView) cur.scrollIntoView({block:'nearest'});
}
refreshLearn(true);
