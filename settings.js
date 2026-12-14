'use strict';
// Settings: player name, website theme, board material, piece material.
// Saved on this device (localStorage). Applied via body[data-theme|data-board|data-pieces] + glyphFor().
const SETT_KEY='knightfall-settings-v1';
const SETT_DEFAULTS={name:'',theme:'green',board:'green',pieces:'classic',sound:true,voice:'man',explain:'simple'};

function loadSettings(){
  try{
    const raw=JSON.parse(localStorage.getItem(SETT_KEY)||'{}');
    return Object.assign({},SETT_DEFAULTS,raw);
  }catch(e){ return Object.assign({},SETT_DEFAULTS); }
}
function saveSettings(s){
  try{ localStorage.setItem(SETT_KEY,JSON.stringify(s)); }catch(e){}
}
function applySettings(){
  const s=loadSettings();
  document.body.dataset.theme=s.theme;
  document.body.dataset.board=s.board;
  document.body.dataset.pieces=s.pieces;
  // Sound effects on/off (during games) — also keeps the 🔊 top-bar button in sync.
  try{ soundOn = s.sound!==false; if(typeof syncSoundBtn=='function') syncSoundBtn(); }catch(e){}
}

const SETT_THEMES=[
  {id:'green',   label:'Classic Green', desc:'The Knightfall look', bg:'#312e2b', accent:'#81b64c'},
  {id:'midnight',label:'Midnight Blue', desc:'Cool & calm',        bg:'#1d2733', accent:'#5aa2e0'},
  {id:'royal',   label:'Royal Purple',  desc:'Fancy palace vibes', bg:'#2a2135', accent:'#a86fe0'},
  {id:'sunset',  label:'Warm Sunset',   desc:'Cozy evening glow',  bg:'#33231d', accent:'#e8863f'},
];
const SETT_BOARDS=[
  {id:'green', label:'Classic Green', desc:'Chess.com style', light:'#eeeed2', dark:'#769656'},
  {id:'ocean', label:'Ocean Blue',    desc:'Cool sea breeze', light:'#dfe6ee', dark:'#5d84ae'},
  {id:'wood',  label:'Old Wood',      desc:'Aged & worn boards', light:'#edd6b0', dark:'#a9713f'},
  {id:'marble',label:'Fancy Marble',  desc:'Polished stone',   light:'#f2ede4', dark:'#454b57'},
  {id:'gold',  label:'Shiny Gold',    desc:'Glossy & gleaming',light:'#ffedb0', dark:'#c99a2e'},
];
const SETT_PIECES=[
  {id:'classic',label:'Classic',    desc:'Solid black & white', wGlyph:'♟︎', bGlyph:'♞', wStyle:'color:#fff;text-shadow:0 0 3px #000', bStyle:'color:#111'},
  {id:'outline',label:'Outline',    desc:'Hollow white pieces', wGlyph:'♙',   bGlyph:'♟︎', wStyle:'color:#fff;text-shadow:0 0 3px #000', bStyle:'color:#111'},
  {id:'gold',   label:'Shiny Gold', desc:'Gold-trimmed shine',  wGlyph:'♟︎', bGlyph:'♞', wStyle:'color:#fff;-webkit-text-stroke:1px #b8860b', bStyle:'color:#171717;-webkit-text-stroke:1px #d4af37'},
  {id:'old',    label:'Old Wooden', desc:'Sepia, worn & warm',  wGlyph:'♟︎', bGlyph:'♞', wStyle:'color:#eadfc2', bStyle:'color:#54381f'},
  {id:'royal',  label:'Fancy Royal',desc:'Purple & gold trim',  wGlyph:'♟︎', bGlyph:'♞', wStyle:'color:#fff;-webkit-text-stroke:1px #8a4fc4', bStyle:'color:#241335;-webkit-text-stroke:1px #d4af37'},
];

function setSetting(key,val){
  const s=loadSettings(); s[key]=val; saveSettings(s);
  applySettings();
  if(typeof renderBoard=='function') renderBoard();
  if(typeof renderPlayers=='function') renderPlayers();
  refreshSettings();
  if(key=='sound' && val===true && typeof playSound=='function') setTimeout(()=>playSound('move'),30); // a little preview "click"
  if(key=='explain' && typeof inReview!='undefined' && inReview && typeof updateCoachForPly=='function' && typeof reviewState!='undefined' && reviewState) updateCoachForPly(reviewState.ply);
}

function refreshSettings(){
  const root=document.getElementById('settingsRoot');
  if(!root) return;
  const s=loadSettings();
  const themeBtn=t=>`<button class="opt-btn ${s.theme==t.id?'sel':''}" data-set-theme="${t.id}">
      <span class="theme-prev" style="background:${t.bg}"><i style="background:${t.accent}"></i></span>
      <b>${t.label}</b><small>${t.desc}</small></button>`;
  const boardBtn=b=>`<button class="opt-btn ${s.board==b.id?'sel':''}" data-set-board="${b.id}">
      <span class="board-prev"><i style="background:${b.light}"></i><i style="background:${b.dark}"></i><i style="background:${b.dark}"></i><i style="background:${b.light}"></i></span>
      <b>${b.label}</b><small>${b.desc}</small></button>`;
  const pieceBtn=p=>`<button class="opt-btn ${s.pieces==p.id?'sel':''}" data-set-pieces="${p.id}">
      <span class="piece-prev"><span style="${p.wStyle}">${p.wGlyph}</span><span style="${p.bStyle}">${p.bGlyph}</span></span>
      <b>${p.label}</b><small>${p.desc}</small></button>`;
  root.innerHTML=`
    <div class="set-card">
      <h2>👤 Your name</h2>
      <p class="set-hint">Shown in your player bar when you play vs Musty. Leave it blank to just be “You”.</p>
      <input id="setName" class="set-name" type="text" maxlength="24" placeholder="e.g. Alex the Great" value="${escHtml(s.name)}">
      <div class="set-preview">On the board you’ll appear as: <b>${s.name.trim()?escHtml(s.name.trim()):'You'}</b></div>
    </div>
    <div class="set-card">
      <h2>🎨 Website theme</h2>
      <p class="set-hint">The colours of the whole site and app.</p>
      <div class="opt-grid">${SETT_THEMES.map(themeBtn).join('')}</div>
    </div>
    <div class="set-card">
      <h2>♟️ Board material</h2>
      <p class="set-hint">What the board looks like — shiny, old, fancy, and more.</p>
      <div class="opt-grid">${SETT_BOARDS.map(boardBtn).join('')}</div>
    </div>
    <div class="set-card">
      <h2>♞ Piece material</h2>
      <p class="set-hint">How your chess pieces look and feel.</p>
      <div class="opt-grid">${SETT_PIECES.map(pieceBtn).join('')}</div>
    </div>
    <div class="set-card">
      <h2>🔊 Sound effects</h2>
      <p class="set-hint">The little sounds when pieces move, capture, check, and the game ends. Turn this off to play silently.</p>
      <div class="opt-grid">
        <button class="opt-btn ${s.sound!==false?'sel':''}" data-set-sound="on">
          <span class="theme-prev" style="background:#312e2b;font-size:22px;display:grid;place-items:center">🔊</span>
          <b>On</b><small>Moves, captures &amp; checks make sound</small></button>
        <button class="opt-btn ${s.sound===false?'sel':''}" data-set-sound="off">
          <span class="theme-prev" style="background:#312e2b;font-size:22px;display:grid;place-items:center">🔇</span>
          <b>Off</b><small>No sound during games</small></button>
      </div>
    </div>
    <div class="set-card">
      <h2>🎙 Coach Musty's voice</h2>
      <p class="set-hint">Who speaks the review out loud when you choose “Coach Musty narrates”. The speed of the voice is right in the review panel, under the Narrate button. Uses the voices built into your device.</p>
      <div class="opt-grid">
        <button class="opt-btn ${s.voice=='man'?'sel':''}" data-set-voice="man">
          <span class="theme-prev" style="background:#312e2b;font-size:22px;display:grid;place-items:center">👨</span>
          <b>Man's voice</b><small>Coach Musty speaks as a man (default)</small></button>
        <button class="opt-btn ${s.voice=='woman'?'sel':''}" data-set-voice="woman">
          <span class="theme-prev" style="background:#312e2b;font-size:22px;display:grid;place-items:center">👩</span>
          <b>Woman's voice</b><small>A woman's voice reads the review</small></button>
        <button class="opt-btn ${s.voice=='any'?'sel':''}" data-set-voice="any">
          <span class="theme-prev" style="background:#312e2b;font-size:22px;display:grid;place-items:center">🎙️</span>
          <b>Any voice</b><small>Your device's normal speaking voice</small></button>
      </div>
    </div>
    <div class="set-card">
      <h2>💬 Review explanations</h2>
      <p class="set-hint">How Coach Musty writes (and says) moves during a review.</p>
      <div class="opt-grid">
        <button class="opt-btn ${s.explain=='simple'?'sel':''}" data-set-explain="simple">
          <span class="theme-prev" style="background:#312e2b;font-size:15px;display:grid;place-items:center;font-weight:700">♞ c6</span>
          <b>Simple words</b><small>Says “knight at c6” and “king at c5”</small></button>
        <button class="opt-btn ${s.explain=='complicated'?'sel':''}" data-set-explain="complicated">
          <span class="theme-prev" style="background:#312e2b;font-size:15px;display:grid;place-items:center;font-weight:700">Nc6</span>
          <b>Chess notation</b><small>Says “Nc6” and “Kc5”, like chess books</small></button>
      </div>
    </div>
    <div class="set-card">
      <h2>↺ Start over</h2>
      <p class="set-hint">Back to Classic Green everywhere, sound on, a man's voice, simple words, with no name set.</p>
      <button class="btn-gray" id="setReset">Reset all settings</button>
    </div>`;
  const nameInput=document.getElementById('setName');
  nameInput.oninput=()=>{
    const st=loadSettings(); st.name=nameInput.value; saveSettings(st);
    if(typeof renderPlayers=='function') renderPlayers();
    const pv=root.querySelector('.set-preview b');
    if(pv) pv.textContent=nameInput.value.trim()||'You';
  };
  root.querySelectorAll('[data-set-theme]').forEach(b=>b.onclick=()=>setSetting('theme',b.dataset.setTheme));
  root.querySelectorAll('[data-set-board]').forEach(b=>b.onclick=()=>setSetting('board',b.dataset.setBoard));
  root.querySelectorAll('[data-set-pieces]').forEach(b=>b.onclick=()=>setSetting('pieces',b.dataset.setPieces));
  root.querySelectorAll('[data-set-sound]').forEach(b=>b.onclick=()=>setSetting('sound', b.dataset.setSound=='on'));
  root.querySelectorAll('[data-set-voice]').forEach(b=>b.onclick=()=>setSetting('voice', b.dataset.setVoice));
  root.querySelectorAll('[data-set-explain]').forEach(b=>b.onclick=()=>setSetting('explain', b.dataset.setExplain));
  document.getElementById('setReset').onclick=async ()=>{
    if(typeof askConfirm=='function' && !await askConfirm('Your name, website theme, board, pieces, sound, coach voice and explanations will go back to the defaults.',{title:'Reset all settings?',confirmLabel:'Reset',danger:true})) return;
    saveSettings(Object.assign({},SETT_DEFAULTS));
    applySettings();
    if(typeof renderBoard=='function') renderBoard();
    if(typeof renderPlayers=='function') renderPlayers();
    refreshSettings();
  };
}

// Apply saved settings as soon as this script loads (it's at the end of <body>).
applySettings();
