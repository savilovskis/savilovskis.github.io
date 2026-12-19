/* ═══════════ Словик: ядро ═══════════
   Состояние, возможности страницы (ИИ, голос, база), звук, навигация. */

const $=(s,r=document)=>r.querySelector(s);
const $$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const ico=(n,c="")=>`<span class="ico ${c}" aria-hidden="true"><svg viewBox="0 0 256 256" fill="currentColor">${ICONS[n]||""}</svg></span>`;
const shuffle=a=>a.map(v=>[Math.random(),v]).sort((x,y)=>x[0]-y[0]).map(v=>v[1]);
const pick=a=>a[Math.floor(Math.random()*a.length)];
/* выдаёт n элементов, которых ученик ещё не видел; когда всё пройдено, круг начинается заново */
function fresh(name,arr,n,key=x=>JSON.stringify(x)){
  S.seen=S.seen||{};const seen=new Set(S.seen[name]||[]);const id=x=>hash(key(x));
  let unseen=shuffle(arr.filter(x=>!seen.has(id(x))));
  if(unseen.length<n){S.seen[name]=[];unseen=unseen.concat(shuffle(arr.filter(x=>!unseen.includes(x))));}
  const out=unseen.slice(0,n);
  S.seen[name]=(S.seen[name]||[]).concat(out.map(id)).slice(-600);save();
  return out;
}
const freshIdx=(name,len)=>fresh(name,Array.from({length:len},(_,i)=>i),1,String)[0];
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const norm=s=>String(s||"").toLowerCase().replace(/ё/g,"е").replace(/[^а-яa-z0-9 -]/g," ").replace(/\s+/g," ").trim();
const words=s=>norm(s).split(" ").filter(Boolean);
const sentences=s=>String(s||"").split(/[.!?…]+/).map(x=>x.trim()).filter(x=>words(x).length>=2);
const IMG=n=>`img/${n}.webp`;
const POSE={hi:"hi",think:"think",confused:"confused",glasses:"glasses",tea:"tea",home:"home",pencil:"pencil",wink:"wink",main:"main"};

/* ── даты (локальные, не UTC) ── */
const dkey=(d=new Date())=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
const parseD=k=>{const [y,m,d]=k.split("-").map(Number);return new Date(y,m-1,d);};
const daysBetween=(a,b)=>Math.round((parseD(b)-parseD(a))/864e5);
const weekKey=(d=new Date())=>{const x=new Date(d);x.setHours(0,0,0,0);x.setDate(x.getDate()-((x.getDay()+6)%7));return dkey(x);};
const ruPlural=(n,a,b,c)=>{n=Math.abs(n)%100;const n1=n%10;if(n>10&&n<20)return c;if(n1>1&&n1<5)return b;if(n1===1)return a;return c;};

/* ── состояние ── */
const GOAL=50;
const DEF={v:3,points:0,streak:0,last:null,freezes:1,goal:{},week:{},st:{},best:{},wrongQ:[],errs:[],badges:[],
 srs:{},exams:[],orals:[],sound:true,haptic:true,dates:{oral:"2027-02-10",oge:""},apiKey:"",lizhKey:"",keyClaude:"",keyDeepseek:"",aiUse:{},dayTask:{},drafts:{},
 essayHist:[],izlHist:[],duels:{w:0,l:0}};
let S=JSON.parse(JSON.stringify(DEF));
/* ── свой сервер (Yandex Cloud Function): вход, кабинет, прогресс, ИИ ── */
const API=(window.SLOVIK_API||"").trim();
let SESSION=null;try{SESSION=JSON.parse(localStorage.getItem("slovik:session")||"null");}catch(e){}
const serverMode=()=>!!API&&!window.claude?.use;
let SRV_LEFT={fast:1,grade:1};   // с сервера: gradeOn/fastOn; пока неизвестно — пробуем
async function api(a,body={},opt={}){
  let r,j={};
  try{r=await fetch(API,{method:"POST",headers:{"Content-Type":"text/plain"},keepalive:!!opt.keepalive,
    body:JSON.stringify({a,token:SESSION?.token,...body})});j=await r.json();}catch(e){j={ok:false,error:"network"};}
  if(!j.ok){if(j.error==="auth"&&a!=="login")logout(true);throw {code:j.error||"server_"+r?.status};}
  return j;
}
function setSession(s){SESSION=s;try{s?localStorage.setItem("slovik:session",JSON.stringify(s)):localStorage.removeItem("slovik:session");}catch(e){}}
let LS="slovik:v3";
const PRIVATE_KEYS=["apiKey","lizhKey","keyClaude","keyDeepseek"];
function loadLocal(){
  LS=serverMode()&&SESSION?.user?"slovik:v3:"+SESSION.user.uid:"slovik:v3";
  S=JSON.parse(JSON.stringify(DEF));
  try{const r=localStorage.getItem(LS);if(r)S=Object.assign(JSON.parse(JSON.stringify(DEF)),JSON.parse(r));}catch(e){}
}
let saveT=null;
function save(){
  S._t=Date.now();
  try{localStorage.setItem(LS,JSON.stringify(S));}catch(e){}
  clearTimeout(saveT);saveT=setTimeout(syncUp,1500);
}
/* сводка для учителя: активность, точность по темам, пробники (без текстов) */
function buildSummary(){
  const days=Object.keys(S.goal||{}).filter(k=>S.goal[k]>0).sort().slice(-60);
  const topics=typeof KMAP!=="undefined"?KMAP.map(([t,,keys])=>{const m=topicMastery(keys);return [t,m==null?null:Math.round(m*100)/100,keys.reduce((a,k)=>a+(S.st[k]?.n||0),0)];}):[];
  let fc=null;try{if(typeof forecast==="function"){const f=forecast();fc=[f.lo,f.hi];}}catch(e){}
  return {last:S.last,days,topics,forecast:fc,orals:(S.orals||[]).slice(-5).map(o=>({t:o.t,s:o.s})),essays:(S.essayHist||[]).slice(-10),
    errs:(S.errs||[]).slice(-10).map(e=>({k:e.kind,f:String(e.front).slice(0,90)})),badges:(S.badges||[]).length};
}
function serverData(){const d={...S};PRIVATE_KEYS.forEach(k=>delete d[k]);return d;}
async function serverPull(){
  try{
    const r=await api("load");
    if(r.data&&(!S._t||r.t>S._t)){S=Object.assign(JSON.parse(JSON.stringify(DEF)),r.data,{_t:r.t});try{localStorage.setItem(LS,JSON.stringify(S));}catch(e){}return true;}
    if(S._t&&(!r.data||r.t<S._t))syncUp();
  }catch(e){}
  return false;
}
addEventListener("visibilitychange",()=>{if(document.visibilityState==="hidden"&&saveT){clearTimeout(saveT);syncUp(true);}});

/* ── возможности страницы: всё необязательно, страница работает и без них ── */
const CAP={};
const capReady={};
function loadCaps(){
  const use=window.claude?.use; if(!use)return;
  for(const n of["sample","tts","dictation","db","user","room"]){
    capReady[n]=use(n).then(v=>{CAP[n]=v||null;onCap(n);return v;}).catch(()=>{CAP[n]=null;});
  }
}
let UID=null;
async function onCap(n){
  if(n==="user"&&CAP.user){try{UID=await CAP.user.id();}catch(e){}syncDown();}
  if(n==="db")syncDown();
  if(n==="room")initRoom();
  renderTop();
  if(VIEW.refreshOnCap)VIEW.refreshOnCap(n);
}
/* синхронизация прогресса в личный документ пользователя (виден только ему) */
let synced=false;
async function syncDown(){
  if(synced||!CAP.db||!UID)return;synced=true;
  try{
    const snap=await CAP.db.doc(`data/users/${UID}/progress`).get();
    if(snap.exists&&!snap.metadata?.fromCache){
      const remote=snap.data().s;
      if(remote&&(remote.points||0)>(S.points||0)){S=Object.assign(JSON.parse(JSON.stringify(DEF)),JSON.parse(remote));save();render();toast("ArrowsClockwiseBold","Прогресс подтянут","с другого устройства","var(--sky)");}
    }
  }catch(e){}
  leaguePush();
}
async function syncUp(leaving){
  saveT=null;
  if(serverMode()&&SESSION){try{await api("save",{data:serverData(),summary:buildSummary()},{keepalive:!!leaving});}catch(e){}return;}
  if(!CAP.db||!UID)return;
  try{await CAP.db.doc(`data/users/${UID}/progress`).set({s:JSON.stringify(S),t:Date.now()});}catch(e){}
  leaguePush();
}
async function leaguePush(){
  if(!CAP.db||!UID)return;
  const w=weekKey(),xp=S.week[w]||0;
  if(xp===leaguePush.last)return;leaguePush.last=xp;
  try{await CAP.db.doc(`league/${UID}`).set({w,xp,t:Date.now()});}catch(e){}
}

/* ── ИИ: Claude внутри claude.ai, шлюз aizona на своём сайте, иначе правила ──
   Связка: DeepSeek делает всё массовое и пишет тексты для ученика,
   Sonnet только выставляет баллы в пробнике и по кнопке «Проверить строже». */
const AI_CFG={
  base:"https://api.aizona.club/v1",
  fast:"deepseek-v4.1-flash",   // объяснения, тренажёры, собеседование, тексты комментариев
  grade:"claude-sonnet-5-5",    // судья: только баллы и короткие пометки
  sonnetPerDay:6,               // дальше в этот день проверяет DeepSeek
  price:{"deepseek-v4.1-flash":[0.03,0.13],"claude-sonnet-5-5":[0.45,2.24]} // $ за 1M токенов: вход, выход
};
const isClaude=m=>/^claude/.test(m);
const inArtifact=()=>!!window.claude?.use;
const keyFor=m=>(isClaude(m)?S.keyClaude:S.keyDeepseek)||S.apiKey||"";
const apiKey=()=>keyFor(AI_CFG.fast);   // DeepSeek нужен для любой работы ИИ
const hasClaudeKey=()=>serverMode()&&SESSION?SRV_LEFT.gradeOn!==false:!!keyFor(AI_CFG.grade);
function aiOn(){return !!CAP.sample||(serverMode()&&!!SESSION&&SRV_LEFT.fastOn!==false)||(!inArtifact()&&!!apiKey());}
function aiTrack(model,inp,out){
  const u=S.aiUse||(S.aiUse={});const d=new Date().toISOString().slice(0,10);
  const m=u[model]||(u[model]={in:0,out:0,calls:0});m.in+=inp||0;m.out+=out||0;m.calls++;
  if(isClaude(model)){u.day===d?u.sonnet++:(u.day=d,u.sonnet=1);}save();
}
function sonnetLeft(){if(serverMode()&&SESSION)return 1;const u=S.aiUse||{};const d=new Date().toISOString().slice(0,10);return AI_CFG.sonnetPerDay-(u.day===d?u.sonnet:0);}
function aiCost(){const u=S.aiUse||{};let c=0;for(const [m,[pi,po]] of Object.entries(AI_CFG.price)){const x=u[m];if(x)c+=(x.in*pi+x.out*po)/1e6;}return c;}
/* кэш: одинаковый запрос второй раз не тратит токены */
function hash(t){let h=5381;for(let i=0;i<t.length;i++)h=(h*33^t.charCodeAt(i))>>>0;return h.toString(36)+t.length;}
const aiCache={get(k){try{return JSON.parse(localStorage.getItem("slovik:ai")||"{}")[k];}catch(e){return undefined;}},
  set(k,v){try{const c=JSON.parse(localStorage.getItem("slovik:ai")||"{}");c[k]=v;const ks=Object.keys(c);if(ks.length>80)delete c[ks[0]];localStorage.setItem("slovik:ai",JSON.stringify(c));}catch(e){}}};
/* один вызов модели: Sonnet через /messages (формат Anthropic), DeepSeek через /chat/completions */
async function gateway(model,prompt,{json=false,max=500,temp=0.7}={}){
  const sys=json?"Отвечай только валидным JSON без пояснений вокруг.":"";
  const key="m:"+hash(model+"|"+sys+"|"+prompt);const hit=aiCache.get(key);if(hit!=null)return hit;
  if(serverMode()&&SESSION){
    const j=await api("ai",{kind:isClaude(model)?"grade":"fast",prompt,json,max,temp});
    SRV_LEFT={...SRV_LEFT,...j.left};aiTrack(model,j.usage?.in,j.usage?.out);aiCache.set(key,j.text);return j.text;
  }
  let r,text,inp,out;
  if(isClaude(model)){
    r=await fetch(AI_CFG.base+"/messages",{method:"POST",headers:{"Content-Type":"application/json","x-api-key":keyFor(model),"anthropic-version":"2023-06-01"},
      body:JSON.stringify({model,max_tokens:max,...(sys?{system:sys}:{}),messages:[{role:"user",content:prompt}]})});
  }else{
    r=await fetch(AI_CFG.base+"/chat/completions",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+keyFor(model)},
      body:JSON.stringify({model,max_tokens:max,temperature:temp,messages:(sys?[{role:"system",content:sys}]:[]).concat({role:"user",content:prompt})})});
  }
  if(r.status===429)throw {code:"rate_limited"};
  if(!r.ok)throw {code:"gateway_"+r.status};
  const j=await r.json();
  if(isClaude(model)){text=(j.content||[]).map(c=>c.text||"").join("");inp=j.usage?.input_tokens;out=j.usage?.output_tokens;}
  else{text=j.choices?.[0]?.message?.content||"";inp=j.usage?.prompt_tokens;out=j.usage?.completion_tokens;}
  aiTrack(model,inp,out);aiCache.set(key,text);return text;
}
function parseJSON(t){
  const body=String(t||"").replace(/^[\s\S]*?```(json)?/,m=>m.includes("```")?"":m).replace(/```[\s\S]*$/,"").replace(/^[^{\[]*/,"").trim();
  try{return JSON.parse(body);}catch(e){}
  /* ответ обрезан по длине: забираем все целые пары «ключ: значение» */
  const o={};let n=0;
  for(const m of body.matchAll(/"([A-Za-z_0-9]+)"\s*:\s*(-?\d+(?:\.\d+)?|"(?:[^"\\]|\\.)*")/g)){try{o[m[1]]=JSON.parse(m[2]);n++;}catch(e){}}
  const arr=body.match(/"n"\s*:\s*\[([\s\S]*)/);if(arr)o.n=[...arr[1].matchAll(/"((?:[^"\\]|\\.)*)"/g)].map(x=>{try{return JSON.parse('"'+x[1]+'"');}catch(e){return x[1];}});
  if(!n)throw {code:"bad_json"};
  return o;
}
/* Проверка в две ступени. Судья (Sonnet) возвращает только баллы и пометки:
   короткий выход — самая дорогая часть у Sonnet. Тексты для ученика пишет DeepSeek. */
async function gradeTwoStage(prompt){
  const schema=(prompt.match(/Верни JSON (\{[\s\S]*\})\s*$/)||[])[1]||"";
  const judge=prompt.replace(AI_TONE+"\n","").replace(/Верни JSON \{[\s\S]*\}\s*$/,"")+
    `\nТы только эксперт-судья. Верни JSON с теми же полями-баллами, что в образце: ${schema.replace(/"[a-z_]*comment":"[^"]*"/g,"").replace(/,\s*}/,"}")}`+
    `, и полем "n": до 5 пометок по 4-10 слов (конкретная ошибка с короткой цитатой или удача). Сначала все баллы, потом "n". Никакого текста для ученика, без пробелов и переносов в JSON.`;
  const j=parseJSON(await gateway(AI_CFG.grade,judge,{json:true,max:700,temp:0.2}));
  const keys=[...schema.matchAll(/"([a-z_]*comment)":"([^"]*)"/g)];
  if(keys.length){
    const scores=Object.fromEntries(Object.entries(j).filter(([k])=>k!=="n"));
    try{
      const c=parseJSON(await gateway(AI_CFG.fast,`${AI_TONE}\nЭксперт проверил работу ученика по критериям ОГЭ. Баллы: ${JSON.stringify(scores)}.\nПометки эксперта: ${(j.n||[]).join("; ")||"нет"}.\nНапиши ученику отзыв только на основе баллов и пометок, ничего не придумывай. Поля: ${keys.map(k=>`${k[1]} (${k[2]})`).join("; ")}.\nВерни JSON {${keys.map(k=>`"${k[1]}":"..."`).join(",")}}`,{json:true,max:1500}));
      keys.forEach(([,k])=>j[k]=c[k]||"");
    }catch(e){keys.forEach(([,k])=>j[k]=(j.n||[]).join(". "));}
  }
  return j;
}
/* kind: "fast" — только DeepSeek; "grade" — Sonnet-судья + DeepSeek-рассказчик (если лимит дня не исчерпан) */
let SONNET_ERR="";
async function aiJSON(prompt,kind="fast"){
  if(CAP.sample){
    try{return await CAP.sample.json(prompt,{modelTier:"default"});}
    catch(e){if(e?.code==="not_granted")CAP.sample=null;throw e;}
  }
  if((serverMode()&&SESSION)||(apiKey()&&!inArtifact())){
    SONNET_ERR="";if(kind==="grade"&&hasClaudeKey()&&sonnetLeft()>0){try{return await gradeTwoStage(prompt);}catch(e){if(e?.code==="rate_limited")throw e;console.warn("Sonnet недоступен",e);SONNET_ERR=e?.code||e?.message||"ошибка";if(e?.code==="grade_off")SRV_LEFT.gradeOn=false;try{toast("ShieldCheckFill","Проверил DeepSeek","Sonnet не ответил: "+(e?.code||e?.message||"ошибка"));}catch(x){}}}
    try{return parseJSON(await gateway(AI_CFG.fast,prompt,{json:true,max:2500,temp:0.3}));}catch(e){throw {code:(kind==="grade"&&SONNET_ERR?"Sonnet: "+SONNET_ERR+"; ":"")+"DeepSeek: "+(e?.code||e?.message||"ошибка")};}
  }
  throw {code:"no_ai"};
}
async function aiText(prompt){
  if(CAP.sample){const r=await CAP.sample(prompt,{modelTier:"default"});return r.text;}
  if((serverMode()&&SESSION)||(apiKey()&&!inArtifact()))return await gateway(AI_CFG.fast,prompt,{max:1500});
  throw {code:"no_ai"};
}
const AI_TONE="Ты Словик, добрый пушистый помощник-хомяк, который готовит девятиклассника к ОГЭ и итоговому собеседованию по русскому языку. Пиши по-русски, просто, тепло и по делу, без длинного тире.";

/* ── голос: озвучка. Сначала готовые mp3 голосом SpeechKit (audio/), потом голос браузера ── */
let ttsState="idle";
let AUDIO_MAP=null;
fetch("audio/manifest.json",{cache:"no-cache"}).then(r=>r.ok?r.json():{}).then(j=>{AUDIO_MAP=j||{};}).catch(()=>{AUDIO_MAP={};});
const audioFor=t=>AUDIO_MAP&&AUDIO_MAP[hash(String(t).trim())];
const PLAYER=typeof Audio!=="undefined"?new Audio():null;let playTok=0;
function playFiles(list){
  const tok=++playTok;
  return new Promise((res,rej)=>{
    let i=0;
    const next=()=>{
      if(tok!==playTok||i>=list.length)return res();
      PLAYER.src="audio/"+list[i++];PLAYER.onended=next;PLAYER.onerror=()=>rej({code:"audio_error"});
      PLAYER.play().catch(e=>rej({code:e?.name==="NotAllowedError"?"not_allowed":"audio_error"}));
    };
    next();
  });
}
async function say(text,opt={}){
  const parts=(Array.isArray(text)?text:[text]).map(t=>String(t).trim()).filter(Boolean);
  if(PLAYER&&AUDIO_MAP&&parts.length&&parts.every(audioFor)){
    try{return await playFiles(parts.map(audioFor));}catch(e){if(e.code==="not_allowed")throw e;}
  }
  await capReady.tts;
  if(CAP.tts){
    try{return await CAP.tts.speak(Array.isArray(text)?text.map(t=>({text:t,language:"ru"})):text,Object.assign({language:"ru",rate:opt.rate||.95},opt.voice?{voice:opt.voice}:{}));}
    catch(e){if(e?.code==="not_granted")CAP.tts=null;else throw e;}
  }
  if(("speechSynthesis" in window)&&ruVoice){
    return new Promise(res=>{
      const all=parts.join(" ");setTimeout(res,all.length*90+3000); // страховка, если onend не придёт
      let i=0;
      const next=()=>{if(i>=parts.length)return res();const u=new SpeechSynthesisUtterance(parts[i++]);u.lang="ru-RU";if(ruVoice!==true)u.voice=ruVoice;u.rate=opt.rate||.95;u.onend=next;u.onerror=next;speechSynthesis.speak(u);};
      speechSynthesis.cancel();next();
    });
  }
  throw {code:"no_tts"};
}
function stopSay(){playTok++;try{PLAYER&&PLAYER.pause();}catch(e){}try{CAP.tts?.stop();}catch(e){}try{speechSynthesis.cancel();}catch(e){}}
let ruVoice=false;
/* если mp3 нет, берём самый естественный русский голос системы: Enhanced/Premium на iPhone, Google в Chrome */
const checkVoices=()=>{try{const v=speechSynthesis.getVoices().filter(v=>/^ru/i.test(v.lang));
  ruVoice=v.length?(v.find(x=>/premium|enhanced|улучш|natural|neural/i.test(x.name))||v.find(x=>/google/i.test(x.name))||v.find(x=>/milena|милена/i.test(x.name))||v[0]):false;}catch(e){}};
if("speechSynthesis" in window){checkVoices();speechSynthesis.onvoiceschanged=checkVoices;}
const canSay=()=>!!(AUDIO_MAP&&Object.keys(AUDIO_MAP).length)||!!CAP.tts||(("speechSynthesis" in window)&&!!ruVoice);

/* ── голос: распознавание. start() вызывается прямо из клика ── */
function canListen(){return !!CAP.dictation||(!inArtifact()&&!!(window.SpeechRecognition||window.webkitSpeechRecognition));}
function listen(h){
  if(CAP.dictation){
    const d=CAP.dictation,offs=[];
    offs.push(d.onPartial?.(e=>h.partial?.(e.text)));
    offs.push(d.onFinal?.(e=>h.final?.(e.text)));
    offs.push(d.onState?.(e=>h.state?.(e.state,e.reason)));
    d.start().catch(e=>h.error?.(e?.code||"error"));
    return async()=>{try{await d.stop();}catch(e){}offs.forEach(f=>typeof f==="function"&&f());};
  }
  const R=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(R&&!inArtifact()){
    const r=new R();r.lang="ru-RU";r.continuous=true;r.interimResults=true;let stopped=false;
    r.onresult=e=>{let p="";for(let i=e.resultIndex;i<e.results.length;i++){const x=e.results[i];if(x.isFinal)h.final?.(x[0].transcript);else p+=x[0].transcript;}h.partial?.(p);};
    r.onstart=()=>h.state?.("listening");r.onend=()=>{if(!stopped){try{r.start();}catch(e){}}else h.state?.("idle","stopped");};
    r.onerror=e=>h.error?.(e.error);
    try{r.start();}catch(e){h.error?.("error");}
    return async()=>{stopped=true;try{r.stop();}catch(e){}};
  }
  h.error?.("unavailable");return async()=>{};
}

/* ── звук и отклик ── */
let AC=null;
function beep(f,d=.12,type="sine",vol=.06,delay=0){
  if(!S.sound)return;
  try{AC=AC||new (window.AudioContext||window.webkitAudioContext)();const o=AC.createOscillator(),g=AC.createGain(),t=AC.currentTime+delay;
    o.type=type;o.frequency.value=f;g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g);g.connect(AC.destination);o.start(t);o.stop(t+d);}catch(e){}
}
const sOk=()=>{beep(660,.09,"triangle");beep(990,.15,"triangle",.06,.08);};
const sBad=()=>beep(190,.22,"sawtooth",.045);
const sTap=()=>beep(520,.05,"triangle",.035);
const sWin=()=>[523,659,784,1047].forEach((f,i)=>beep(f,.18,"triangle",.06,i*.11));
const buzz=p=>{if(S.haptic)try{navigator.vibrate?.(p);}catch(e){}};

/* ── всплывашки, конфетти, диалог ── */
function toast(i,title,sub="",color="var(--green)"){
  const el=document.createElement("div");el.className="toast";el.setAttribute("role","status");
  el.innerHTML=`<span class="ti" style="background:${color}">${ico(i)}</span><span>${esc(title)}<small>${esc(sub)}</small></span>`;
  document.body.appendChild(el);setTimeout(()=>{el.style.transition="opacity .3s,transform .3s";el.style.opacity=0;el.style.transform="translate(-50%,-20px)";setTimeout(()=>el.remove(),300);},2600);
}
function floatUp(t,el){const b=(el||document.body).getBoundingClientRect(),f=document.createElement("div");f.className="float";f.textContent=t;
  f.style.left=(b.left+b.width/2-26)+"px";f.style.top=(b.top-4)+"px";document.body.appendChild(f);setTimeout(()=>f.remove(),1000);}
function confetti(n=90){
  if(matchMedia("(prefers-reduced-motion: reduce)").matches)return;
  const c=$("#confetti"),x=c.getContext("2d");c.width=innerWidth;c.height=innerHeight;
  const cols=["#4FA83B","#EFAE1E","#E2552C","#3592D6","#7656D2"];
  const P=Array.from({length:n},()=>({x:innerWidth/2+(Math.random()-.5)*160,y:innerHeight*.4,vx:(Math.random()-.5)*10,vy:-7-Math.random()*9,r:4+Math.random()*5,c:pick(cols),a:Math.random()*6,s:(Math.random()-.5)*.3}));
  let t=0;(function loop(){x.clearRect(0,0,c.width,c.height);t++;
    P.forEach(p=>{p.vy+=.3;p.x+=p.vx;p.y+=p.vy;p.a+=p.s;x.save();x.translate(p.x,p.y);x.rotate(p.a);x.fillStyle=p.c;x.fillRect(-p.r,-p.r/2,p.r*2,p.r);x.restore();});
    if(t<150)requestAnimationFrame(loop);else x.clearRect(0,0,c.width,c.height);})();
}
function ask(title,text,btns=[["Отмена","ghost",false],["Да","",true]]){
  const d=$("#dlg");
  d.innerHTML=`<h3 style="font-size:20px">${esc(title)}</h3><p class="mini" style="font-size:15px">${esc(text)}</p>
   <div class="row" style="margin-top:14px;flex-wrap:nowrap">${btns.map((b,i)=>`<button class="btn sm ${b[1]}" data-i="${i}" style="flex:1">${esc(b[0])}</button>`).join("")}</div>`;
  return new Promise(res=>{
    d.querySelectorAll("button").forEach(b=>b.onclick=()=>{d.close();res(btns[+b.dataset.i][2]);});
    d.onclose=()=>res(undefined);d.showModal();
  });
}

/* ── прогресс: баллы, стрик, заморозка, статистика ── */
function touchStreak(){
  const t=dkey();if(S.last===t)return;
  const gap=S.last?daysBetween(S.last,t):99;
  if(gap===1)S.streak++;
  else if(gap===2&&S.freezes>0){S.freezes--;S.streak++;toast("SnowflakeFill","Заморозка спасла стрик","вчерашний пропуск не считается","var(--sky)");}
  else S.streak=1;
  S.last=t;
  if(S.streak>=7)award("week");
}
function streakAlive(){if(!S.last)return false;const g=daysBetween(S.last,dkey());return g<=1||(g===2&&S.freezes>0);}
function addXP(n,el){
  touchStreak();
  S.points+=n;const t=dkey(),w=weekKey();
  const before=S.goal[t]||0;S.goal[t]=before+n;S.week[w]=(S.week[w]||0)+n;
  if(before<GOAL&&S.goal[t]>=GOAL){award("goal");setTimeout(()=>toast("TargetBold","Цель дня выполнена",`${GOAL} баллов сегодня`,"var(--honey)"),900);}
  if(S.points>=500)award("p500");
  if(el)floatUp("+"+n,el);
  save();renderTop(true);
}
function rec(topic,ok){const s=S.st[topic]||(S.st[topic]={n:0,ok:0,h:[]});s.n++;if(ok)s.ok++;s.h=(s.h||[]).concat(ok?1:0).slice(-20);save();}
function mastery(topic){const s=S.st[topic];if(!s||!s.n)return null;const h=s.h||[];const r=h.length?h.reduce((a,b)=>a+b,0)/h.length:s.ok/s.n;return r;}
function addErr(kind,front,back,rule){
  const k=kind+"|"+front;if(S.errs.some(e=>e.k===k))return;
  S.errs.push({k,kind,front,back,rule,t:Date.now()});S.errs=S.errs.slice(-200);save();
}
function award(id){
  if(S.badges.includes(id))return;const b=BADGES.find(x=>x.id===id);if(!b)return;
  S.badges.push(id);save();setTimeout(()=>{toast(b.i,"Новый значок","«"+b.t+"»","var(--honey)");beep(880,.1,"triangle");},500);
}

/* ── навигация ── */
const STUDENT_TABS=[["home","HouseFill","Путь"],["train","PuzzlePieceFill","Практика"],["oral","MicrophoneFill","Устный"],["exam","ExamFill","Экзамен"],["me","UserFill","Профиль"]];
const TEACHER_TABS=[["class","UsersThreeFill","Класс"],["tasks","ListChecksFill","Задания"],["works","NotebookFill","Работы"],["me","UserFill","Профиль"]];
const teacherView=()=>serverMode()&&!!SESSION?.user?.admin&&!S.asStudent;
let TABS=STUDENT_TABS;
function applyMode(){TABS=teacherView()?TEACHER_TABS:STUDENT_TABS;}
let TAB="home";
let HW=null;               // активное домашнее задание ученика
let VIEW={};               // текущий экран: {cleanup,refreshOnCap}
function cleanup(){try{VIEW.cleanup?.();}catch(e){}VIEW={};stopSay();}
function go(tab,push=true){
  cleanup();applyMode();HW=null;TAB=TABS.some(t=>t[0]===tab)?tab:TABS[0][0];
  document.body.classList.remove("focus");
  if(push&&location.hash!=="#"+TAB)history.replaceState(null,"","#"+TAB);
  render();scrollTo(0,0);
}
function render(){applyMode();if(!TABS.some(t=>t[0]===TAB))TAB=TABS[0][0];renderTabs();renderTop();(SCREENS[TAB]||SCREENS.home)();}
/* полноэкранный режим для уроков и тренажёров */
function focusView(fn){cleanup();document.body.classList.add("focus");scrollTo(0,0);fn();}
function backTo(tab=TAB){go(tab);}
const SCREENS={};

function renderTabs(){
  const dot=S.errs.length>0||S.wrongQ.length>0;
  $("#tabs").style.setProperty("--n",TABS.length);
  $("#tabs").innerHTML=`<div class="brand"><img src="img/icon.png" alt="">Словик</div>`+TABS.map(([k,i,l])=>
    `<button data-t="${k}" ${TAB===k?'aria-current="page"':""}>${ico(i)}<span>${l}</span>${k==="train"&&dot?'<span class="dot" aria-label="есть ошибки на повтор"></span>':""}</button>`).join("");
  $$("#tabs button").forEach(b=>b.onclick=()=>{sTap();go(b.dataset.t);});
}
function renderTop(bump){
  const t=dkey(),g=Math.min(1,(S.goal[t]||0)/GOAL),C=2*Math.PI*22,alive=streakAlive();
  const evening=new Date().getHours()>=18&&S.last!==t&&S.streak>0;
  $("#top").innerHTML=`
   <button class="ava" id="avaBtn" aria-label="Цель дня: ${S.goal[t]||0} из ${GOAL} баллов">
     <img src="${IMG("home")}" alt="">
     <svg viewBox="0 0 50 50"><circle cx="25" cy="25" r="22" fill="none" stroke="var(--line)" stroke-width="3.5"/>
      <circle cx="25" cy="25" r="22" fill="none" stroke="var(--honey)" stroke-width="3.5" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C*(1-g)}" style="transition:stroke-dashoffset .8s"/></svg>
   </button>
   <div class="stats">
    ${serverMode()&&SESSION?.user?.admin?`<button class="pill modeSw ${teacherView()?"":"on"}" id="modeSw" aria-pressed="${!teacherView()}" aria-label="${teacherView()?"Показать, как видит ученик":"Вернуться в режим учителя"}">${ico(teacherView()?"SmileyFill":"UsersThreeFill")}<span>${teacherView()?"Как ученик":"Учитель"}</span></button>`:""}
    ${teacherView()?"":`<button class="pill" id="streakBtn" aria-label="Стрик ${S.streak} ${ruPlural(S.streak,"день","дня","дней")}" style="${evening?"opacity:.55":""}">
      <span class="${bump?"bump":""}" style="color:${alive?"#F07A1A":"var(--muted)"}">${ico("FireFill")}</span>${S.streak}</button>
    <span class="pill" aria-label="Заморозки стрика">${ico("SnowflakeFill")}<span style="color:var(--sky-d)">${S.freezes}</span></span>
    <span class="pill" aria-label="Баллы"><span class="${bump?"bump":""}" style="color:var(--sky)">${ico("DiamondFill")}</span>${S.points}</span>`}
    <claude-share></claude-share>
   </div>`;
  $("#streakBtn")&&($("#streakBtn").onclick=streakDialog);$("#avaBtn").onclick=()=>go("me");
  $("#modeSw")&&($("#modeSw").onclick=()=>{sTap();const toStudent=teacherView();S.asStudent=toStudent;save();go(toStudent?"home":"class");
    toast(toStudent?"SmileyFill":"UsersThreeFill",toStudent?"Режим ученика":"Режим учителя",toStudent?"так задания видят ученики":"класс, задания и работы");});
}
async function streakDialog(){
  const ok=await ask(`Стрик: ${S.streak} ${ruPlural(S.streak,"день","дня","дней")}`,
    `Заниматься нужно каждый день. Заморозка спасает стрик, если пропустить один день. Сейчас у тебя ${S.freezes} из 2. Купить ещё одну за 100 баллов?`,
    [["Позже","ghost",false],["Купить","sky",true]]);
  if(!ok)return;
  if(S.freezes>=2)return toast("SnowflakeFill","Уже 2 заморозки","это максимум","var(--sky)");
  if(S.points<100)return toast("DiamondFill","Не хватает баллов",`нужно 100, у тебя ${S.points}`,"var(--coral)");
  S.points-=100;S.freezes++;save();renderTop();toast("SnowflakeFill","Заморозка куплена","стрик под защитой","var(--sky)");
}

/* ── живой Словик: засыпает при бездействии ── */
let idleT=null;
function wakeSlovik(){clearTimeout(idleT);$$(".slv").forEach(i=>{if(i.dataset.pose&&i.dataset.sleep)i.src=IMG(i.dataset.pose),delete i.dataset.sleep;});
  idleT=setTimeout(()=>$$(".slv").forEach(i=>{i.dataset.sleep=1;i.src=IMG("tea");}),45000);}
["pointerdown","keydown"].forEach(e=>addEventListener(e,wakeSlovik,{passive:true}));

/* ── живые дуэли через room (если доступно) ── */
let ROOM=null;const PEERS=new Map();
function initRoom(){
  if(!CAP.room||ROOM)return;ROOM=CAP.room;
  try{
    ROOM.presence({ready:true,mid:MYID,t:Date.now()});
    ROOM.onPeers(list=>{PEERS.clear();(list||[]).forEach(p=>{if(!p.you&&!p.self)PEERS.set(p.id||p.peerId||p.uid,p);});VIEW.onPeers?.();});
    ROOM.on("duel",m=>VIEW.onDuel?VIEW.onDuel(m):duelInvite(m));
    ROOM.on("score",m=>VIEW.onScore?.(m));
  }catch(e){ROOM=null;}
}

/* ── запуск ── */
async function boot(){
  if(location.hash.startsWith("#report="))return showReport(location.hash.slice(8));
  if(serverMode()&&!SESSION)return showAuth();
  loadLocal();
  const h=location.hash.slice(1);TAB=TABS.some(t=>t[0]===h)?h:"home";
  render();
  if(serverMode()){
    try{const m=await api("me");setSession({token:m.token,user:m.user});SRV_LEFT=m.left;}catch(e){if(!SESSION)return;}
    if(await serverPull())render();
    loadMine();
  }
  loadCaps();wakeSlovik();
  if(boot.done)return;boot.done=true;
  addEventListener("hashchange",()=>{const k=location.hash.slice(1);if(k&&k!==TAB&&TABS.some(t=>t[0]===k))go(k,false);});
  addEventListener("resize",()=>VIEW.onResize?.());
  window.claude?.hot?.snapshot?.(()=>({tab:TAB}));
}
