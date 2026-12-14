'use strict';
// ---------- game history, stored only on this device (localStorage) ----------
const HIST_KEY='knightfall-history-v1';
let currentSavedId=null; // id of the record saved for the game currently on screen

function loadHistory(){
  try{ const raw=localStorage.getItem(HIST_KEY); const arr=raw?JSON.parse(raw):[]; return Array.isArray(arr)?arr:[]; }
  catch(e){ return []; }
}
function storeHistory(arr){
  try{ localStorage.setItem(HIST_KEY,JSON.stringify(arr)); }catch(e){}
}
// ---------- your Elo rating vs Musty (estimated, stored on this device) ----------
const RATING_KEY='knightfall-rating-v1';
const MUSTY_RATING={easy:600,medium:1100,hard:1600};
let lastRatingChange=null; // {before,after,delta,opp,difficulty} of the just-finished game
function loadRating(){
  try{ const r=JSON.parse(localStorage.getItem(RATING_KEY)); if(r && typeof r.rating=='number') return {rating:r.rating,games:r.games||0}; }catch(e){}
  return {rating:800,games:0};
}
function storeRating(r){ try{ localStorage.setItem(RATING_KEY,JSON.stringify(r)); }catch(e){} }
function expectedScore(me,opp){ return 1/(1+Math.pow(10,(opp-me)/400)); }
function applyRating(rec){
  lastRatingChange=null;
  if(!rec || rec.mode!='ai') return null;
  const opp=MUSTY_RATING[rec.difficulty]||1100;
  const st=loadRating(), before=st.rating;
  const x=resultOf(rec), score= x=='win'?1 : x=='draw'?0.5 : 0;
  const K= st.games<30?40:20;
  const after=Math.max(100, Math.round(before + K*(score-expectedScore(before,opp))));
  rec.ratingBefore=before; rec.ratingAfter=after; rec.ratingDelta=after-before; rec.mustyRating=opp;
  storeRating({rating:after,games:st.games+1});
  lastRatingChange={before,after,delta:after-before,opp,difficulty:rec.difficulty};
  return lastRatingChange;
}
function recordFinishedGame(rec){
  rec.id='g'+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
  rec.date=new Date().toISOString();
  applyRating(rec);
  const arr=loadHistory(); arr.unshift(rec); storeHistory(arr);
  currentSavedId=rec.id;
  return rec.id;
}
function unsaveCurrentGame(){
  if(!currentSavedId) return;
  const rec=loadHistory().find(r=>r.id==currentSavedId);
  storeHistory(loadHistory().filter(r=>r.id!=currentSavedId));
  if(rec && typeof rec.ratingBefore=='number'){
    const st=loadRating();
    storeRating({rating:rec.ratingBefore,games:Math.max(0,st.games-1)});
    lastRatingChange=null;
  }
  currentSavedId=null;
}
function deleteRecord(id){
  storeHistory(loadHistory().filter(r=>r.id!=id));
  if(currentSavedId==id) currentSavedId=null;
}
function resultOf(rec){
  if(rec.winner==null) return 'draw';
  if(rec.mode=='2p') return rec.winner=='w'?'white':'black';
  return rec.winner==rec.playerColor?'win':'loss';
}
function resultLabel(rec){
  const r=resultOf(rec);
  if(r=='draw') return '½–½ Draw';
  if(rec.mode=='2p') return r=='white'?'White won':'Black won';
  return r=='win'?'🏆 You won':'💔 You lost';
}
function openingName(sanList){
  const s=sanList.map(x=>x.replace(/[+#]/g,'')).join(' ');
  const openings=[
    [['e4','e5','Nf3','Nc6','Bc4'],'Italian Game'],
    [['e4','e5','Nf3','Nc6','Bb5'],'Ruy López'],
    [['e4','e5','Nf3','d6'],'Philidor Defense'],
    [['e4','e5','f4'],'King\'s Gambit'],
    [['e4','e5'],'Open Game (1.e4 e5)'],
    [['e4','c5'],'Sicilian Defense'],
    [['e4','e6'],'French Defense'],
    [['e4','c6'],'Caro-Kann Defense'],
    [['e4','d6'],'Pirc Defense'],
    [['e4','g6'],'Modern Defense'],
    [['d4','d5','c4'],'Queen\'s Gambit'],
    [['d4','Nf6','c4','e6'],'Queen\'s Indian / Nimzo lines'],
    [['d4','Nf6'],'Indian Defense'],
    [['d4','d5'],'Closed Game (1.d4 d5)'],
    [['c4'],'English Opening'],
    [['Nf3'],'Réti Opening'],
    [['e4'],'King\'s Pawn Opening'],
    [['d4'],'Queen\'s Pawn Opening'],
  ];
  for(const [seq,name] of openings){
    if(s.startsWith(seq.join(' '))) return name;
  }
  return 'Custom opening';
}
function fmtDate(iso){
  const d=new Date(iso); if(isNaN(d)) return '';
  return d.toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
}
function fmtTimeName(t){
  return t==0?'∞':(t/60)+' min';
}
function historyStatsHTML(records){
  const ai=records.filter(r=>r.mode=='ai');
  const tp=records.filter(r=>r.mode=='2p');
  let w=0,l=0,d=0;
  for(const r of ai){ const x=resultOf(r); if(x=='win')w++; else if(x=='loss')l++; else d++; }
  const pct= ai.length? Math.round(w/ai.length*100):0;
  // current streak vs AI (from most recent)
  let streak='—';
  if(ai.length){ const first=resultOf(ai[0]); let n=0; for(const r of ai){ if(resultOf(r)==first) n++; else break; } streak= first=='win'? `W${n}` : first=='loss'? `L${n}` : `D${n}`; }
  const byDiff=['easy','medium','hard'].map(dif=>{
    const rs=ai.filter(r=>r.difficulty==dif); let dw=0,dl=0,dd=0;
    for(const r of rs){ const x=resultOf(r); if(x=='win')dw++; else if(x=='loss')dl++; else dd++; }
    const name=dif=='easy'?'😊 Easy':dif=='medium'?'🧠 Medium':'🔥 Hard';
    return `<div class="stat-row"><span>${name} <span class="muted">(Musty ~${MUSTY_RATING[dif]})</span></span><span>${rs.length} game${rs.length==1?'':'s'} · ${dw}W ${dl}L ${dd}D</span></div>`;
  }).join('');
  let tw=0,tb=0,td=0;
  for(const r of tp){ const x=resultOf(r); if(x=='white')tw++; else if(x=='black')tb++; else td++; }
  const myRating=loadRating();
  const ratingHelp=`<div class="rating-help">⭐ <b>About your rating:</b> everyone starts at <b>800</b>. After each finished game vs Musty it updates using the standard Elo formula — beat a stronger Musty (Hard ~1600) to gain the most points, a draw against him gains a little, and losing to Easy Musty (~600) costs the most. Your rating also shows in your player bar on the Play screen and on the game-over screen ("⭐ 800 → 770 (−30)"). It's saved on this device only — an estimate for tracking your progress vs Musty, not an official FIDE/USCF rating. Clearing all history resets it to 800.</div>`;
  return ratingHelp+`<div class="stat-cards">
    <div class="stat-card"><div class="stat-num">⭐ ${myRating.rating}</div><div class="stat-label">Your rating vs Musty<br><span class="muted">${myRating.games} rated game${myRating.games==1?'':'s'}</span></div></div>
    <div class="stat-card"><div class="stat-num">${w}</div><div class="stat-label">✅ Wins vs Musty</div></div>
    <div class="stat-card"><div class="stat-num">${l}</div><div class="stat-label">❌ Losses vs Musty</div></div>
    <div class="stat-card"><div class="stat-num">${d}</div><div class="stat-label">½ Draws vs Musty</div></div>
    <div class="stat-card"><div class="stat-num">${ai.length}</div><div class="stat-label">♞ Games vs Musty</div></div>
    <div class="stat-card"><div class="stat-num">${pct}%</div><div class="stat-label">🏆 Win rate</div></div>
    <div class="stat-card"><div class="stat-num">${streak}</div><div class="stat-label">🔥 Current streak</div></div>
  </div>
  <div class="stat-box">
    <h3>By difficulty</h3>${ai.length?byDiff:'<p class="muted">No games vs Musty yet. Play one from the Play tab!</p>'}
    <h3>2-player games (same device)</h3>
    <div class="stat-row"><span>👥 Total</span><span>${tp.length} game${tp.length==1?'':'s'} · White ${tw}W · Black ${tb}W · ${td} draws</span></div>
  </div>`;
}
function refreshHistory(){
  const records=loadHistory();
  const statsEl=document.getElementById('historyStats');
  const listEl=document.getElementById('historyList');
  const clearBtn=document.getElementById('clearHistoryBtn');
  if(!statsEl||!listEl) return;
  statsEl.innerHTML=historyStatsHTML(records);
  clearBtn.style.display= records.length? '' : 'none';
  if(!records.length){
    listEl.innerHTML=`<div class="empty-history">♞<br>No finished games yet.<br><span>Play a game, and it will be saved here automatically — wins, losses, draws and all.</span><br><button class="btn-green" onclick="showView('play')">▶ Play a game</button></div>`;
    return;
  }
  listEl.innerHTML=records.map(rec=>{
    const r=resultOf(rec);
    const badgeCls= r=='win'||r=='white'?'badge-win': r=='loss'||r=='black'?'badge-loss':'badge-draw';
    const modeTxt= rec.mode=='2p' ? '👥 2 Players' : `♞ vs Musty · ${rec.difficulty||'medium'} · you were ${rec.playerColor=='w'?'White ♔':'Black ♚'}`;
    const reasonTxt= rec.reason=='checkmate'?'checkmate': rec.reason=='timeout'?'on time': rec.reason=='resign'?'resignation': rec.reason;
    return `<div class="hist-row">
      <span class="hist-badge ${badgeCls}">${resultLabel(rec)}</span>
      <div class="hist-info">
        <div class="hist-title">${openingName(rec.sanList||[])} · ${Math.ceil((rec.sanList||[]).length/2)} moves</div>
        <div class="hist-sub">${modeTxt} · ${fmtTimeName(rec.timeCtrl)} · ${reasonTxt}${typeof rec.ratingAfter=='number'?` · ⭐ ${rec.ratingAfter} (${rec.ratingDelta>=0?'+':''}${rec.ratingDelta})`:''} · ${fmtDate(rec.date)}</div>
      </div>
      <button class="btn-green small" data-review="${rec.id}">🔍 Review</button>
      <button class="btn-gray small" data-delete="${rec.id}" title="Delete this record">🗑</button>
    </div>`;
  }).join('');
  listEl.querySelectorAll('[data-review]').forEach(b=>{ b.onclick=()=>{
    const rec=loadHistory().find(r=>r.id==b.dataset.review);
    if(rec && typeof enterReviewRecord=='function'){ showView('play'); enterReviewRecord(rec); }
  };});
  listEl.querySelectorAll('[data-delete]').forEach(b=>{ b.onclick=async ()=>{
    if(typeof askConfirm=='function' && await askConfirm('This game will be removed from your history. This cannot be undone.',{title:'Delete this game?',confirmLabel:'Delete',danger:true})){ deleteRecord(b.dataset.delete); refreshHistory(); }
  };});
}
function wireHistory(){
  const btn=document.getElementById('clearHistoryBtn');
  if(btn) btn.onclick=async ()=>{ if(typeof askConfirm=='function' && await askConfirm('Delete ALL games from your history and reset your rating to 800? This cannot be undone.',{title:'Delete everything?',confirmLabel:'Delete all',danger:true})){ storeHistory([]); currentSavedId=null; try{localStorage.removeItem(RATING_KEY);}catch(e){} lastRatingChange=null; refreshHistory(); } };
}
wireHistory();
