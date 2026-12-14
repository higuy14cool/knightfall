// Chess engine: full rules + AI (alpha-beta minimax with PST)
'use strict';
// Pawn glyph + U+FE0E (text presentation) so iPad/iOS doesn't use its colour emoji font for ♟.
const PIECES={k:'♚',q:'♛',r:'♜',b:'♝',n:'♞',p:'♟︎'};
const VAL={p:100,n:320,b:330,r:500,q:900,k:20000};
// PST from white perspective, a8..h1 row-major tables (simplified standard)
const PST={
p:[0,0,0,0,0,0,0,0,50,50,50,50,50,50,50,50,10,10,20,30,30,20,10,10,5,5,10,25,25,10,5,5,0,0,0,20,20,0,0,0,5,-5,-10,0,0,-10,-5,5,5,10,10,-20,-20,10,10,5,0,0,0,0,0,0,0,0],
n:[-50,-40,-30,-30,-30,-30,-40,-50,-40,-20,0,0,0,0,-20,-40,-30,0,10,15,15,10,0,-30,-30,5,15,20,20,15,5,-30,-30,0,15,20,20,15,0,-30,-30,5,10,15,15,10,5,-30,-40,-20,0,5,5,0,-20,-40,-50,-40,-30,-30,-30,-30,-40,-50],
b:[-20,-10,-10,-10,-10,-10,-10,-20,-10,0,0,0,0,0,0,-10,-10,0,5,10,10,5,0,-10,-10,5,5,10,10,5,5,-10,-10,0,10,10,10,10,0,-10,-10,10,10,10,10,10,10,-10,-10,5,0,0,0,0,5,-10,-20,-10,-10,-10,-10,-10,-10,-20],
r:[0,0,0,0,0,0,0,0,5,10,10,10,10,10,10,5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,0,0,0,5,5,0,0,0],
q:[-20,-10,-10,-5,-5,-10,-10,-20,-10,0,0,0,0,0,0,-10,-10,0,5,5,5,5,0,-10,-5,0,5,5,5,5,0,-5,0,0,5,5,5,5,0,-5,-10,5,5,5,5,5,0,-10,-10,0,5,0,0,0,0,-10,-20,-10,-10,-5,-5,-10,-10,-20],
k:[-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,-20,-30,-30,-40,-40,-30,-30,-20,-10,-20,-20,-20,-20,-20,-20,-10,20,20,0,0,0,0,20,20,20,30,10,0,0,10,30,20]
};
function idx(r,c){return r*8+c}
function inside(r,c){return r>=0&&r<8&&c>=0&&c<8}
class Chess{
 constructor(){this.reset()}
 reset(){
  this.board=new Array(64).fill(null);
  const back=['r','n','b','q','k','b','n','r'];
  for(let c=0;c<8;c++){
   this.board[idx(0,c)]={t:back[c],col:'b'};
   this.board[idx(1,c)]={t:'p',col:'b'};
   this.board[idx(6,c)]={t:'p',col:'w'};
   this.board[idx(7,c)]={t:back[c],col:'w'};
  }
  this.turn='w'; this.castling={wK:true,wQ:true,bK:true,bQ:true};
  this.ep=null; this.half=0; this.full=1; this.history=[]; this.posHistory=[];
 }
 clone(){const g=new Chess(); g.board=this.board.map(p=>p?{...p}:null); g.turn=this.turn; g.castling={...this.castling}; g.ep=this.ep; g.half=this.half; g.full=this.full; g.history=[...this.history]; return g}
 kingPos(col){for(let i=0;i<64;i++){const p=this.board[i]; if(p&&p.t=='k'&&p.col==col) return i} return -1}
 isAttacked(sq,by){
  const r=Math.floor(sq/8),c=sq%8;
  // pawns: attacker pawn sits ... white pawns move -1 row, so attacking white pawn is at r+1
  const pr = by=='w'? r+1 : r-1;
  for(const dc of [-1,1]){ if(!inside(pr,c+dc)) continue; const p=this.board[idx(pr,c+dc)]; if(p&&p.col==by&&p.t=='p') return true; }
  for(const [dr,dc] of [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]]){ if(!inside(r+dr,c+dc)) continue; const p=this.board[idx(r+dr,c+dc)]; if(p&&p.col==by&&p.t=='n') return true; }
  for(let dr=-1;dr<=1;dr++) for(let dc=-1;dc<=1;dc++){ if(!dr&&!dc) continue; if(!inside(r+dr,c+dc)) continue; const p=this.board[idx(r+dr,c+dc)]; if(p&&p.col==by&&p.t=='k') return true; }
  // straight
  for(const [dr,dc] of [[-1,0],[1,0],[0,-1],[0,1]]){let rr=r+dr,cc=c+dc; while(inside(rr,cc)){const p=this.board[idx(rr,cc)]; if(p){ if(p.col==by&&(p.t=='r'||p.t=='q')) return true; break;} rr+=dr;cc+=dc;}}
  for(const [dr,dc] of [[-1,-1],[-1,1],[1,-1],[1,1]]){let rr=r+dr,cc=c+dc; while(inside(rr,cc)){const p=this.board[idx(rr,cc)]; if(p){ if(p.col==by&&(p.t=='b'||p.t=='q')) return true; break;} rr+=dr;cc+=dc;}}
  return false;
 }
 inCheck(col){return this.isAttacked(this.kingPos(col), col=='w'?'b':'w')}
 pseudoMoves(sq){
  const p=this.board[sq]; if(!p) return [];
  const r=Math.floor(sq/8),c=sq%8, moves=[];
  const add=(to,extra={})=>moves.push({from:sq,to,captured:this.board[to]?this.board[to].t:null,...extra});
  if(p.t=='p'){
   const dir=p.col=='w'?-1:1, start=p.col=='w'?6:1, promoRow=p.col=='w'?0:7;
   const one=idx(r+dir,c);
   if(inside(r+dir,c)&&!this.board[one]){
     if(r+dir==promoRow) for(const pr of ['q','r','b','n']) add(one,{promotion:pr}); else add(one);
     const two=idx(r+2*dir,c);
     if(r==start&&!this.board[two]) add(two);
   }
   for(const dc of [-1,1]){
     const rr=r+dir,cc=c+dc; if(!inside(rr,cc))continue;
     const to=idx(rr,cc), tp=this.board[to];
     if(tp&&tp.col!=p.col){ if(rr==promoRow) for(const pr of ['q','r','b','n']) add(to,{promotion:pr,captured:tp.t}); else add(to,{captured:tp.t}); }
     else if(this.ep==to) add(to,{enPassant:true,captured:'p'});
   }
  } else if(p.t=='n'||p.t=='k'){
   const offs=p.t=='n'?[[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]]:[[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];
   for(const [dr,dc] of offs){const rr=r+dr,cc=c+dc; if(!inside(rr,cc))continue; const to=idx(rr,cc),tp=this.board[to]; if(!tp||tp.col!=p.col) add(to,tp?{captured:tp.t}:{});}
   if(p.t=='k'){
     const enemy=p.col=='w'?'b':'w', home=p.col=='w'?7:0;
     if(r==home&&c==4&&!this.inCheck(p.col)){
       const canK = p.col=='w'?this.castling.wK:this.castling.bK;
       const canQ = p.col=='w'?this.castling.wQ:this.castling.bQ;
       if(canK&&!this.board[idx(home,5)]&&!this.board[idx(home,6)]&&this.board[idx(home,7)]?.t=='r'&&!this.isAttacked(idx(home,5),enemy)&&!this.isAttacked(idx(home,6),enemy)) add(idx(home,6),{castle:'K'});
       if(canQ&&!this.board[idx(home,3)]&&!this.board[idx(home,2)]&&!this.board[idx(home,1)]&&this.board[idx(home,0)]?.t=='r'&&!this.isAttacked(idx(home,3),enemy)&&!this.isAttacked(idx(home,2),enemy)) add(idx(home,2),{castle:'Q'});
     }
   }
  } else {
   let dirs=[];
   if(p.t=='b'||p.t=='q') dirs.push([-1,-1],[-1,1],[1,-1],[1,1]);
   if(p.t=='r'||p.t=='q') dirs.push([-1,0],[1,0],[0,-1],[0,1]);
   for(const [dr,dc] of dirs){let rr=r+dr,cc=c+dc; while(inside(rr,cc)){const to=idx(rr,cc),tp=this.board[to]; if(!tp) add(to); else { if(tp.col!=p.col) add(to,{captured:tp.t}); break;} rr+=dr;cc+=dc;}}
  }
  return moves;
 }
 make(m){
  const piece=this.board[m.from]; if(!piece) return null;
  const undo={m,prevEp:this.ep,prevCastling:{...this.castling},prevHalf:this.half,capturedPiece:null,epCapturedSq:null};
  // save state for UI undo via history snapshots instead (simpler in app)
  if(m.enPassant){const capSq=idx(Math.floor(m.from/8), m.to%8); undo.capturedPiece=this.board[capSq]; undo.epCapturedSq=capSq; this.board[capSq]=null;}
  else if(this.board[m.to]) undo.capturedPiece=this.board[m.to];
  this.board[m.to]={t:m.promotion||piece.t,col:piece.col};
  this.board[m.from]=null;
  if(m.castle=='K'){const home=Math.floor(m.from/8); this.board[idx(home,5)]=this.board[idx(home,7)]; this.board[idx(home,7)]=null;}
  if(m.castle=='Q'){const home=Math.floor(m.from/8); this.board[idx(home,3)]=this.board[idx(home,0)]; this.board[idx(home,0)]=null;}
  // castling rights
  if(piece.t=='k'){ if(piece.col=='w'){this.castling.wK=false;this.castling.wQ=false}else{this.castling.bK=false;this.castling.bQ=false}}
  if(piece.t=='r'){ if(m.from==56) this.castling.wQ=false; if(m.from==63) this.castling.wK=false; if(m.from==0) this.castling.bQ=false; if(m.from==7) this.castling.bK=false; }
  if(m.to==56) this.castling.wQ=false; if(m.to==63) this.castling.wK=false; if(m.to==0) this.castling.bQ=false; if(m.to==7) this.castling.bK=false;
  this.ep=null;
  if(piece.t=='p'&&Math.abs(m.to-m.from)==16) this.ep=(m.to+m.from)/2;
  this.half=(piece.t=='p'||undo.capturedPiece)?0:this.half+1;
  if(this.turn=='b') this.full++;
  this.turn=this.turn=='w'?'b':'w';
  return undo;
 }
 legalMovesFor(sq){
  const p=this.board[sq]; if(!p||p.col!=this.turn) return [];
  return this.pseudoMoves(sq).filter(m=>{
    const g=this.clone(); const col=p.col; g.make(m); return !g.inCheck(col);
  });
 }
 allLegal(col=this.turn){
  let res=[]; for(let i=0;i<64;i++){const p=this.board[i]; if(p&&p.col==col){ // need turn handling for opponent search
   const saved=this.turn; this.turn=col; res=res.concat(this.legalMovesFor(i)); this.turn=saved; }} return res;
 }
 // legal moves for side to move in a clone where turn set correctly handled by make()
 moveSAN(m){
   const piece=this.board[m.from]; if(!piece) return '';
   if(m.castle=='K') return 'O-O'; if(m.castle=='Q') return 'O-O-O';
   const files='abcdefgh';
   let s='';
   if(piece.t=='p'){ if(m.captured||m.enPassant) s+=files[m.from%8]+'x'; s+=files[m.to%8]+(8-Math.floor(m.to/8)); if(m.promotion) s+='='+m.promotion.toUpperCase(); }
   else { s+=piece.t=='n'?'N':piece.t.toUpperCase();
     // disambiguation simplified: check other same pieces that can move there
     const rivals=[]; for(let i=0;i<64;i++){const q=this.board[i]; if(q&&q.t==piece.t&&q.col==piece.col&&i!=m.from){ if(this.legalMovesFor(i).some(x=>x.to==m.to)) rivals.push(i)}}
     if(rivals.length){ const sameFile=rivals.some(i=>i%8==m.from%8), sameRank=rivals.some(i=>Math.floor(i/8)==Math.floor(m.from/8)); if(!sameFile) s+=files[m.from%8]; else if(!sameRank) s+=(8-Math.floor(m.from/8)); else s+=files[m.from%8]+(8-Math.floor(m.from/8)); }
     if(m.captured) s+='x'; s+=files[m.to%8]+(8-Math.floor(m.to/8));
   }
   const g=this.clone(); g.make(m);
   const opp=g.turn; const oppMoves=g.allLegal(opp);
   if(g.inCheck(opp)) s+= oppMoves.length==0?'#':'+';
   return s;
 }
 status(){
   const moves=this.allLegal(this.turn);
   const check=this.inCheck(this.turn);
   if(moves.length==0) return check?{over:true,winner:this.turn=='w'?'b':'w',reason:'checkmate'}:{over:true,winner:null,reason:'stalemate'};
   if(this.half>=100) return {over:true,winner:null,reason:'50-move rule'};
   return {over:false,check};
 }
 evaluate(){ // from white perspective centipawns
   let score=0;
   for(let i=0;i<64;i++){const p=this.board[i]; if(!p)continue;
     const r=Math.floor(i/8),c=i%8;
     const pstIdx = p.col=='w'? idx(r,c) : idx(7-r,c);
     const v=VAL[p.t]+PST[p.t][pstIdx];
     score+= p.col=='w'? v : -v;
   }
   return score;
 }
}
function orderMoves(g,moves){
  moves.sort((a,b)=>{
    const sc=m=>{let s=0; if(m.captured) s+=10*VAL[m.captured]-VAL[g.board[m.from]?.t||'p']/10; if(m.promotion) s+=900; return s};
    return sc(b)-sc(a);
  }); return moves;
}
function search(g,depth,alpha,beta){
  const st=g.status();
  if(st.over){ if(st.reason=='checkmate') return g.turn=='w'? -100000-depth : 100000+depth; return 0;}
  if(depth==0) return g.evaluate();
  const moves=orderMoves(g,g.allLegal(g.turn));
  if(g.turn=='w'){
    let best=-Infinity;
    for(const m of moves){const ng=g.clone(); ng.make(m); best=Math.max(best,search(ng,depth-1,alpha,beta)); alpha=Math.max(alpha,best); if(beta<=alpha) break;}
    return best;
  } else {
    let best=Infinity;
    for(const m of moves){const ng=g.clone(); ng.make(m); best=Math.min(best,search(ng,depth-1,alpha,beta)); beta=Math.min(beta,best); if(beta<=alpha) break;}
    return best;
  }
}
function findBestMove(game,level,opts){
  const deterministic = !!(opts&&opts.deterministic);
  const depth= level=='easy'?1: level=='medium'?2:3;
  const moves=orderMoves(game,game.allLegal(game.turn));
  if(!moves.length) return null;
  const scored=[];
  for(const m of moves){
    const ng=game.clone(); ng.make(m);
    scored.push({m,sc:search(ng,depth-1,-Infinity,Infinity)});
  }
  scored.sort((a,b)=> game.turn=='w'? b.sc-a.sc : a.sc-b.sc);
  if(deterministic) return scored[0].m;
  // Variety: pick randomly among moves that are near-best, instead of always
  // playing the single engine favourite. The pool is much wider in the
  // opening (many pieces left) so games branch out early, and tighter later
  // when only one move keeps the position.
  const pieceCount=game.board.filter(Boolean).length;
  const opening=pieceCount>=29; // first couple of moves only
  const windowCp= level=='easy' ? (opening?220:120)
               : level=='medium' ? (opening?90:50)
               : (opening?65:22);
  const sign= game.turn=='w'?1:-1;
  const best=scored[0].sc;
  const pool=scored.filter(s=> sign*(best-s.sc)<=windowCp);
  // Weighted pick: the best move is the most likely, near-best moves are
  // common, and the fringe of the pool is rare.
  const temp= level=='easy'?60 : level=='medium'?25 : 22;
  const weights=pool.map(s=>Math.exp(-sign*(best-s.sc)/temp));
  let r=Math.random()*weights.reduce((a,b)=>a+b,0);
  for(let i=0;i<pool.length;i++){ r-=weights[i]; if(r<=0) return pool[i].m; }
  return pool[0].m;
}
// --- Post-game analysis (used by the review coach) ---
// Score every legal move for the side to move, from that side's perspective.
function moveScores(g,depth){
  const sign=g.turn=='w'?1:-1, out=[];
  for(const m of orderMoves(g,g.allLegal(g.turn))){
    const child=g.clone(); child.make(m);
    let sc;
    if(child.status().over) sc= child.status().winner==g.turn? 100000 : child.status().winner? -100000 : 0;
    else if(depth<=1) sc=sign*child.evaluate();
    else sc=sign*search(child,depth-1,-Infinity,Infinity);
    out.push({m,score:Math.round(sc)});
  }
  out.sort((a,b)=>b.score-a.score);
  return out;
}
function sameMove(a,b){ return a&&b&&a.from==b.from&&a.to==b.to&&(a.promotion||null)==(b.promotion||null); }
// Compare the move actually played with the engine's best move.
function analyzeMove(g,played,depth){
  depth=depth||2;
  const scores=moveScores(g,depth);
  const best=scores[0];
  const mine=scores.find(s=>sameMove(s.m,played));
  const playedScore=mine?mine.score:best.score;
  let cpLoss=Math.max(0,best.score-playedScore);
  const mateMissed=best.score>90000&&playedScore<90000;
  if(mateMissed) cpLoss=Math.max(cpLoss,600);
  let label;
  if(sameMove(best.m,played)) label='best';
  else if(cpLoss<=25) label='good';
  else if(cpLoss<=80) label='inaccuracy';
  else if(cpLoss<=220) label='mistake';
  else label='blunder';
  return {bestMove:best.m,bestScore:best.score,playedScore,cpLoss,label,scores};
}
if(typeof module!=='undefined') module.exports={Chess,findBestMove,PIECES,search,moveScores,analyzeMove};
