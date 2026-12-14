'use strict';
// ---------- game review: step through a finished game with coach comments ----------
let reviewState=null; // {record, ply, posList, cache:{}, savedLive}

const PIECE_NAME={p:'pawn',n:'knight',b:'bishop',r:'rook',q:'queen',k:'king'};
const LABEL_BADGE={
  best:['Best move','badge-best'],
  good:['Good move','badge-good'],
  inaccuracy:['Inaccuracy','badge-inaccuracy'],
  mistake:['Mistake','badge-mistake'],
  blunder:['Blunder','badge-blunder'],
};

function buildPositions(rec){
  const pos=[new Chess()];
  const g=new Chess();
  for(const mv of (rec.moves||[])){
    const m=g.allLegal(g.turn).find(x=>x.from==mv.from&&x.to==mv.to&&(x.promotion||null)==(mv.promotion||null));
    if(!m) break;
    g.make(m);
    pos.push(g.clone());
  }
  return pos;
}
function reviewMover(rec,i){ return i%2==0?'w':'b'; }
function reviewWho(rec,i){
  const mover=reviewMover(rec,i);
  if(rec.mode=='ai') return mover==rec.playerColor?'You':'Musty';
  return mover=='w'?'White':'Black';
}
function analyzePly(i){
  const rs=reviewState; if(!rs) return null;
  if(rs.cache[i]) return rs.cache[i];
  const rec=rs.record;
  const gBefore=rs.posList[i];
  const mv=rec.moves[i];
  const played=gBefore.allLegal(gBefore.turn).find(x=>x.from==mv.from&&x.to==mv.to&&(x.promotion||null)==(mv.promotion||null));
  if(!played) return null;
  const t0=Date.now();
  const res=analyzeMove(gBefore,played,2);
  res.san=rec.sanList[i]||'';
  res.moveNumber=Math.floor(i/2)+1;
  res.mover=reviewMover(rec,i);
  res.who=reviewWho(rec,i);
  res.pieceType=(gBefore.board[played.from]||{}).t||'p';
  res.capturedType=played.captured?played.captured.t:null;
  res.isCastle=!!played.castle;
  res.isCheck=res.san.includes('+');
  res.isMate=res.san.includes('#');
  res.bestSan=gBefore.moveSAN(res.bestMove);
  // What does the opponent get to grab after this move? (first move of the reply)
  res.reply=null;
  try{
    const gAfter=rs.posList[i+1];
    if(gAfter && !gAfter.status().over){
      const replyScores=moveScores(gAfter,1);
      if(replyScores.length) res.reply=replyScores[0];
    }
  }catch(e){}
  res.ms=Date.now()-t0;
  rs.cache[i]=res;
  return res;
}
function coachTextFor(res){
  // Very simple words. Always say WHO moved, WHAT piece, and WHAT the mistake was.
  // Moves are written as the user chose in Settings: "knight at c6" (simple) or "Nc6" (chess notation).
  const who=res.who;
  const san=moveWords(res.san), best=moveWords(res.bestSan);
  const piece=PIECE_NAME[res.pieceType]||'piece';
  const your = who=='You' ? 'your' : who+"'s";
  const byWho = who=='You' ? 'you' : who;
  const opp = who=='You' ? 'Musty' : who=='Musty' ? 'You' : (res.mover=='w' ? 'Black' : 'White');
  const pawns = res.cpLoss>=90000 ? 'the game'
    : res.cpLoss<100 ? 'a little'
    : Math.round(res.cpLoss/100)==1 ? 'about 1 pawn'
    : `about ${Math.round(res.cpLoss/100)} pawns`;
  let why='';
  if(res.reply && res.reply.m && res.reply.m.captured && VAL[res.reply.m.captured.t]>=VAL.r && res.cpLoss>80){
    why=` After that, ${opp} can take the ${PIECE_NAME[res.reply.m.captured.t]} for free.`;
  } else if(res.isCastle){
    why=' Castling keeps the king safe.';
  } else if(res.capturedType && (res.label=='best'||res.label=='good')){
    why=` It takes ${opp}'s ${PIECE_NAME[res.capturedType]}.`;
  } else if(res.pieceType=='p' && res.cpLoss>80){
    why=' Pawn moves cannot be taken back.'; // only when genuinely costly
  }
  if(res.isMate) return who=='You' ? `You win by checkmate with ${san}.` : `${who} wins by checkmate with ${san}.`;
  switch(res.label){
    case 'best': return `${who} played ${san} with ${your} ${piece}. That was the best move.${why}`;
    case 'good': return `${who} played ${san} with ${your} ${piece}. Good move. ${best} was only a tiny bit better.${why}`;
    case 'inaccuracy': return `Small mistake by ${byWho}. ${who} played ${san} with ${your} ${piece}. The better move was ${best}. It lost ${pawns}.${why}`;
    case 'mistake': return `Mistake by ${byWho}. ${who} played ${san} with ${your} ${piece}. The better move was ${best}. It lost ${pawns}.${why}`;
    case 'blunder': return res.cpLoss>=90000
      ? `Big mistake by ${byWho}. ${who} played ${san} with ${your} ${piece}. That lost the game. The right move was ${best}.${why}`
      : `Big mistake by ${byWho}. ${who} played ${san} with ${your} ${piece}. The right move was ${best}. It lost ${pawns}.${why}`;
  }
  return '';
}
function reviewWhoFrom(res){ return res.mover=='w'?'Black':'White'; }
// Simple words vs chess notation, from Settings → Review explanations.
function explainMode(){ try{ return loadSettings().explain=='complicated' ? 'complicated' : 'simple'; }catch(e){ return 'simple'; } }
function sanToWords(san){
  // "Nc6" -> "knight at c6", "Kc5" -> "king at c5", "exd5" -> "pawn takes at d5", "e8=Q" -> "pawn at e8 and becomes a queen"
  let s=String(san||'').replace(/[+#]$/,'');
  if(/^O-O-O/.test(s)) return 'castling queenside';
  if(/^O-O/.test(s)) return 'castling kingside';
  let promo='';
  const pi=s.indexOf('='); if(pi>=0){ promo=' and becomes a '+PIECE_NAME[String(s[pi+1]).toLowerCase()]; s=s.slice(0,pi); }
  const dest=s.slice(-2);
  const capture=s.indexOf('x')>=0;
  const first=s[0];
  const pieceName= first=='K'?'king' : first=='Q'?'queen' : first=='R'?'rook' : first=='B'?'bishop' : first=='N'?'knight' : 'pawn';
  return pieceName+(capture?' takes at ':' at ')+dest+promo;
}
function moveWords(san){ return explainMode()=='complicated' ? san : sanToWords(san); }

// ---------- Coach Musty narration: speaks each move + auto-advances the slideshow ----------
const narrate={on:false,token:0,timer:null,speed:1,ply:0};
function cleanForSpeech(t){
  return (t||'').replace(/[\u{1F300}-\u{1FAFF}\u2600-\u27BF\uFE0F\u2728\u2699]/gu,'')
    .replace(/≈/g,'about ').replace(/#/g,' checkmate').replace(/\+/g,' check')
    .replace(/…|\.\.\./g,' ').replace(/\s+/g,' ').trim();
}
function pickReviewVoice(){
  // Settings → Coach Musty's voice: a man (default), a woman, or any device voice.
  let pref='man'; try{ pref=loadSettings().voice||'man'; }catch(e){}
  const voices=speechSynthesis.getVoices().filter(v=>/^en[-_]/i.test(v.lang||''));
  if(!voices.length) return null;
  if(pref=='any') return voices[0];
  const maleHints=['david','daniel','fred','alex','thomas','arthur','brian','christopher','eric','guy','ryan','davis','mark','james','george','male','man'];
  const femaleHints=['sara','samantha','zira','kate','serena','fiona','veena','karen','moira','tessa','allison','ava','jenny','aria','female','woman','lady'];
  const name=v=>(v.name||'').toLowerCase();
  if(pref=='man'){
    return voices.find(v=>maleHints.some(h=>name(v).includes(h)))
        || voices.find(v=>!femaleHints.some(h=>name(v).includes(h)))
        || voices[0];
  }
  return voices.find(v=>femaleHints.some(h=>name(v).includes(h))) || voices[0];
}
function speakText(text,done){
  if(!text){ done(); return; }
  if(!('speechSynthesis' in window)){ setTimeout(done,1400/narrate.speed); return; } // no voice available: slideshow still advances
  try{
    const u=new SpeechSynthesisUtterance(text);
    const v=pickReviewVoice();
    if(v) u.voice=v;
    u.rate=narrate.speed; // 0.5×–3× from the review-panel speed buttons
    u.pitch=0.85;
    let fired=false; const fin=()=>{ if(fired) return; fired=true; done(); };
    u.onend=fin; u.onerror=fin;
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
    setTimeout(fin,20000/narrate.speed); // safety: never stall the slideshow if onend never fires
  }catch(e){ setTimeout(done,1000/narrate.speed); }
}
function setNarrateSpeed(sp,btn){
  narrate.speed=sp;
  document.querySelectorAll('[data-rv-speed]').forEach(b=>b.classList.toggle('on', parseFloat(b.dataset.rvSpeed)==sp));
  if(narrate.on){ // restart the current sentence at the new speed so it takes effect right away
    const token=narrate.token; narrate.token++;
    clearTimeout(narrate.timer);
    try{ speechSynthesis.cancel(); }catch(e){}
    narrateStep(narrate.token, narrate.ply);
  }
}
function updateNarrateBtn(){
  const b=$('rvNarrateBtn'); if(!b) return;
  b.textContent=narrate.on?'⏹ Stop narration':'🎙 Narrate with Coach Musty';
  b.classList.toggle('playing',narrate.on);
}
function stopNarration(){
  narrate.on=false; narrate.token++;
  clearTimeout(narrate.timer);
  try{ if('speechSynthesis' in window) speechSynthesis.cancel(); }catch(e){}
  updateNarrateBtn();
}
function userGoToPly(n){ if(narrate.on) stopNarration(); goToPly(n); } // stepping yourself takes over from the slideshow
function narrateStep(token,n){
  const rs=reviewState; if(!rs||!narrate.on||token!==narrate.token) return;
  const total=rs.record.moves.length;
  narrate.ply=n;
  goToPly(n);
  narrate.timer=setTimeout(()=>{
    if(!reviewState||!narrate.on||token!==narrate.token) return;
    speakText(cleanForSpeech(($('coachText')||{}).textContent||''),()=>{
      if(!reviewState||!narrate.on||token!==narrate.token) return;
      narrate.timer=setTimeout(()=>{
        if(!narrate.on||token!==narrate.token) return;
        if(n>=total){ stopNarration(); toast('🎉 Review finished — tap ▶ to go through it again yourself'); return; }
        narrateStep(token,n+1);
      },650/narrate.speed);
    });
  },380/narrate.speed); // give updateCoachForPly a moment to fill in the coach card
}
function startNarration(){
  if(!reviewState) return;
  stopNarration();
  narrate.on=true; narrate.token++; updateNarrateBtn();
  const rb=$('reviewBox'); if(rb) rb.scrollIntoView({block:'start'});
  narrateStep(narrate.token,0);
}
function maybeAskReviewMode(rs){
  if(!rs || reviewState!==rs || rs.askedMode) return;
  rs.askedMode=true;
  $('reviewModeModal').classList.remove('hidden');
}


function enterReviewRecord(rec){
  if(!rec || !rec.moves || !rec.moves.length){ toast('This game has no moves to review'); return; }
  if(inReview && typeof exitReviewMode=='function') exitReviewMode(true);
  stopNarration();
  const savedLive={
    snap: snapshot(), sanList: sanList.slice(),
    moveCoords: moveCoords.map(m=>({...m})),
    gameOver, orientation,
  };
  inReview=true;
  document.body.classList.add('reviewing');
  $('setupBox').classList.add('hidden');
  $('reviewBox').classList.remove('hidden');
  $('gameOver').classList.add('hidden');
  $('thinking').classList.add('hidden');
  thinking=false;
  orientation = rec.mode=='ai' ? (rec.playerColor||'w') : 'w';
  reviewState={record:rec, ply:rec.moves.length, posList:buildPositions(rec), cache:{}, savedLive};
  $('coachBadge').textContent='';
  $('coachBadge').className='coach-badge';
  $('coachMoveLabel').textContent='Game Review';
  $('coachBestBtn').disabled=false;
  updateReviewSummary(true);
  renderReviewMistakes();
  goToPly(rec.moves.length);
  scheduleFullAnalysis();
  setTimeout(()=>{ const rb=$('reviewBox'); if(rb) rb.scrollIntoView({block:'start'}); },50);
}
function enterLiveReview(){
  let rec=null;
  if(typeof currentSavedId!='undefined' && currentSavedId && typeof loadHistory=='function'){
    rec=loadHistory().find(r=>r.id==currentSavedId);
  }
  if(!rec){
    const st=game.status();
    rec={sanList:sanList.slice(),moves:moveCoords.map(m=>({...m})),mode,playerColor:mode=='ai'?playerColor:null,
      difficulty:mode=='ai'?difficulty:null,timeCtrl,winner:st.over?st.winner:null,reason:st.reason||'draw'};
  }
  enterReviewRecord(rec);
}
function exitReviewMode(skipRestore){
  if(!inReview) return;
  stopNarration();
  inReview=false;
  document.body.classList.remove('reviewing');
  $('reviewBox').classList.add('hidden');
  $('setupBox').classList.remove('hidden');
  const sv=reviewState?reviewState.savedLive:null;
  reviewState=null;
  if(sv && !skipRestore){
    game=new Chess(); restore(sv.snap);
    sanList=sv.sanList; moveCoords=sv.moveCoords;
    gameOver=sv.gameOver; orientation=sv.orientation;
    selected=-1; legalForSel=[]; hintMove=null; lastMove=null;
    renderAll();
  }
}
function goToPly(n){
  const rs=reviewState; if(!rs) return;
  n=Math.max(0,Math.min(n,rs.posList.length-1));
  rs.ply=n;
  game=rs.posList[n];
  lastMove= n>0? {from:rs.record.moves[n-1].from,to:rs.record.moves[n-1].to} : null;
  selected=-1; legalForSel=[]; hintMove=null;
  renderAll();
  renderReviewMoveList();
  updateCoachForPly(n);
}
// analyse plies in the background (one per tick) so the whole game gets graded
function scheduleFullAnalysis(){
  const rs=reviewState; if(!rs) return;
  const total=rs.record.moves.length;
  let i=0;
  (function step(){
    if(!reviewState||reviewState!==rs) return;
    while(i<total && rs.cache[i]) i++;
    if(i>=total){
      updateReviewSummary(false);
      renderReviewMistakes();
      renderReviewMoveList();
      const cur=rs.ply; // refresh current coach card now that data is ready
      updateCoachForPly(cur);
      maybeAskReviewMode(rs); // analysis done → ask: narrated slideshow, or manual control?
      return;
    }
    analyzePly(i); i++;
    const done=Object.keys(rs.cache).length;
    $('coachBadge').textContent=`Analysing… ${done}/${total}`;
    setTimeout(step,0);
  })();
}
function focusColor(rec){ return rec.mode=='ai' ? rec.playerColor : null; }
function updateReviewSummary(){
  const rs=reviewState; if(!rs) return;
  const rec=rs.record;
  const total=rec.moves.length;
  const done=Object.keys(rs.cache).length;
  const title = typeof resultLabel=='function' ? resultLabel(rec) : 'Game review';
  const opening = typeof openingName=='function' ? openingName(rec.sanList||[]) : '';
  let html=`<strong>${title}</strong> · ${opening} · ${Math.ceil(total/2)} moves`;
  if(typeof fmtTimeName=='function') html+=` · ${fmtTimeName(rec.timeCtrl)}`;
  if(done<total){ $('reviewSummary').innerHTML=html+`<br><span class="muted">Coach is analysing every move… ${done}/${total}</span>`; return; }
  const focus=focusColor(rec);
  const sides = focus? [[focus,'You']] : [['w','White'],['b','Black']];
  const parts=sides.map(([col,name])=>{
    const counts={best:0,good:0,inaccuracy:0,mistake:0,blunder:0};
    let loss=0,n=0;
    for(let i=0;i<total;i++){ const r=rs.cache[i]; if(r&&r.mover==col){ counts[r.label]++; loss+=Math.min(r.cpLoss,900); n++; } }
    const avg= n? Math.round(loss/n) : 0;
    return `${name}: 🟢${counts.best} 👍${counts.good} 🤔${counts.inaccuracy} 😬${counts.mistake} 💥${counts.blunder} <span class="muted">(avg ${avg}cp lost/move)</span>`;
  });
  $('reviewSummary').innerHTML=html+'<br>'+parts.join('<br>');
}
function renderReviewMistakes(){
  const el=$('reviewMistakes'); if(!el) return;
  const rs=reviewState;
  if(!rs){ el.innerHTML=''; return; }
  const rec=rs.record, focus=focusColor(rec);
  const items=[];
  for(let i=0;i<rec.moves.length;i++){
    const r=rs.cache[i]; if(!r) continue;
    if(focus && r.mover!=focus) continue;
    if(r.label=='mistake'||r.label=='blunder') items.push({i,r});
  }
  items.sort((a,b)=>b.r.cpLoss-a.r.cpLoss);
  if(!items.length){
    el.innerHTML= Object.keys(rs.cache).length>=rec.moves.length
      ? `<div class="mistakes-ok">🎉 ${focus?'You played':'Both sides played'} a clean game — no mistakes over ~1 pawn!</div>` : '';
    return;
  }
  const top=items.slice(0,3);
  el.innerHTML=`<div class="mistakes-head">🔍 Biggest ${focus?'your ':''}mistakes (tap to jump):</div>`+top.map(({i,r})=>{
    const what = r.cpLoss>=90000?'loses by force':('costs ≈'+(r.cpLoss/100).toFixed(1)+' pawns');
    return `<button class="mistake-chip" data-ply="${i+1}"><i class="dot dot-${r.label}"></i>Move ${r.moveNumber}${r.mover=='b'?'…':'.'} <strong>${r.san}</strong> — ${what}, wanted ${r.bestSan}</button>`;
  }).join('');
  el.querySelectorAll('[data-ply]').forEach(b=>{ b.onclick=()=>userGoToPly(parseInt(b.dataset.ply)); });
}
function renderReviewMoveList(){
  const el=$('reviewMoveList'); if(!el) return;
  const rs=reviewState; if(!rs){ el.innerHTML=''; return; }
  const rec=rs.record;
  let html='';
  for(let n=1;n<=Math.ceil(rec.moves.length/2);n++){
    html+=`<div class="rv-row"><span class="rv-num">${n}.</span>`;
    for(const off of [0,1]){
      const i=(n-1)*2+off;
      if(i>=rec.moves.length){ html+='<span class="rv-san empty"></span>'; continue; }
      const r=rs.cache[i];
      const dot=r?`<i class="dot dot-${r.label}"></i>`:'';
      html+=`<button class="rv-san ${rs.ply==i+1?'cur':''}" data-ply="${i+1}">${dot}${rec.sanList[i]||''}</button>`;
    }
    html+='</div>';
  }
  el.innerHTML=html;
  el.querySelectorAll('[data-ply]').forEach(b=>{ b.onclick=()=>userGoToPly(parseInt(b.dataset.ply)); });
  const cur=el.querySelector('.cur'); if(cur) cur.scrollIntoView({block:'nearest'});
}
function updateCoachForPly(n){
  const rs=reviewState; if(!rs) return;
  const rec=rs.record;
  $('rvPos').textContent=`${n} / ${rec.moves.length}`;
  if(n==0){
    $('coachMoveLabel').textContent='Starting position';
    $('coachBadge').textContent=''; $('coachBadge').className='coach-badge';
    $('coachText').textContent= typeof openingName=='function'
      ? `Start of the game. It opened as the ${openingName(rec.sanList||[])}. Press play and I will go through every move. For each one I will tell you who played it, what piece moved, and if it was a mistake.`
      : 'Start of the game. Press play and I will explain every move simply.';
    $('coachBestBtn').disabled=true;
    return;
  }
  $('coachBestBtn').disabled=false;
  const i=n-1;
  $('coachMoveLabel').textContent=`Move ${Math.floor(i/2)+1}${i%2?'…':'...'} — ${reviewWho(rec,i)} played ${(rec.sanList||[])[i]||''}`;
  $('coachText').textContent='Coach is looking at this move…';
  setTimeout(()=>{
    if(!reviewState||reviewState!==rs||rs.ply!==n) return;
    const res=analyzePly(i); if(!res) return;
    const [txt,cls]=LABEL_BADGE[res.label]||['',''];
    $('coachBadge').textContent=txt; $('coachBadge').className='coach-badge '+cls;
    $('coachText').textContent=coachTextFor(res);
    renderReviewMoveList();
  },30);
}
// wire buttons (app.js has already loaded, so $ is available)
$('rvFirst').onclick=()=>userGoToPly(0);
$('rvLast').onclick=()=>{ if(reviewState) userGoToPly(reviewState.record.moves.length); };
$('rvPrev').onclick=()=>{ if(reviewState) userGoToPly(reviewState.ply-1); };
$('rvNext').onclick=()=>{ if(reviewState) userGoToPly(reviewState.ply+1); };
  $('rvNarrateBtn').onclick=()=>{ narrate.on ? stopNarration() : startNarration(); };
  document.querySelectorAll('[data-rv-speed]').forEach(b=>{ b.onclick=()=>setNarrateSpeed(parseFloat(b.dataset.rvSpeed),b); });
$('rvModeNarrate').onclick=()=>{ $('reviewModeModal').classList.add('hidden'); startNarration(); };
$('rvModeManual').onclick=()=>{ $('reviewModeModal').classList.add('hidden'); };
$('reviewModeModal').addEventListener('click',e=>{ if(e.target==$('reviewModeModal')) $('reviewModeModal').classList.add('hidden'); }); // backdrop tap = manual, no voice
$('reviewExit').onclick=()=>exitReviewMode();
$('coachBestBtn').onclick=()=>{
  if(narrate.on) stopNarration();
  const rs=reviewState; if(!rs||rs.ply==0) return;
  const i=rs.ply-1;
  const res=analyzePly(i); if(!res) return;
  game=rs.posList[i];
  lastMove=null; selected=-1; legalForSel=[];
  hintMove=res.bestMove;
  renderBoard();
  const base=coachTextFor(res);
  $('coachText').textContent=base+`  The best move was ${moveWords(res.bestSan)}. The arrow shows it.`;
};
document.addEventListener('keydown',e=>{
  if(!inReview) return;
  if(e.key=='ArrowRight'){ userGoToPly(reviewState.ply+1); e.preventDefault(); }
  else if(e.key=='ArrowLeft'){ userGoToPly(reviewState.ply-1); e.preventDefault(); }
  else if(e.key=='Home'){ userGoToPly(0); }
  else if(e.key=='End'){ userGoToPly(reviewState.record.moves.length); }
  else if(e.key=='Escape'){ exitReviewMode(); }
});
