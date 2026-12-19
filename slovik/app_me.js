/* ═══════════ Профиль: карта знаний, прогноз, план, лига, значки, настройки ═══════════ */

const KMAP=[
 ["Изложение","Задание 1",["izlozh","izlozh_full","t_compress"],()=>tCompress()],
 ["Синтаксис","Часть 2",["osnova","slovo","t_base","exam_2","exam_3","exam_9"],()=>startModule(0)],
 ["Пунктуация","Часть 2",["punkt","t_comma","exam_4","exam_5"],()=>tComma()],
 ["Орфография","Часть 2",["orfo","t_nn","t_ne","t_morph","t_dict","exam_6"],()=>tSwipe("nn")],
 ["Нормы","Часть 2",["t_err","exam_7","exam_8"],()=>tFindErr()],
 ["Анализ текста","Задание 10",["exam_10"],()=>startExam(freshIdx("exam",EXAMS.length),false,25)],
 ["Выразительность","Задание 11",["vyraz","exam_11"],()=>startModule(5)],
 ["Лексика","Задание 12",["leksika","exam_12"],()=>startModule(4)],
 ["Сочинение","Задание 13",["essay","soch"],()=>tEssay()],
 ["Словарные слова","Грамотность",["t_vocab"],()=>tVocab()],
 ["Ударения","Собеседование",["t_stress"],()=>tStress()],
 ["Чтение вслух","Собеседование",["o_read","t_pause"],()=>oralRun(ORAL_SETS[freshIdx("oral",ORAL_SETS.length)],"read")],
 ["Беседа","Собеседование",["o_talk"],()=>oralRun(ORAL_SETS[freshIdx("oral",ORAL_SETS.length)],"talk")],
 ["Монолог","Собеседование",["o_mono"],()=>oralRun(ORAL_SETS[freshIdx("oral",ORAL_SETS.length)],"mono")]
];
function topicMastery(keys){let n=0,s=0;keys.forEach(k=>{const m=mastery(k),c=S.st[k]?.n||0;if(m!=null){s+=m*Math.min(c,20);n+=Math.min(c,20);}});return n?s/n:null;}
const mColor=m=>m==null?"var(--muted)":m<.5?"var(--coral)":m<.75?"var(--honey)":"var(--green)";

/* прогноз балла ОГЭ (идея 27) */
function forecast(){
  const t=topicMastery(["osnova","punkt","slovo","orfo","leksika","vyraz","t_comma","t_base"].concat([2,3,4,5,6,7,8,9,10,11,12].map(n=>"exam_"+n)));
  const lastTests=S.exams.slice(-3).map(e=>e.full?e.test:e.s).filter(x=>x!=null);
  const testAcc=lastTests.length?(lastTests.reduce((a,b)=>a+b,0)/lastTests.length)/11*.6+(t??.5)*.4:(t??null);
  const izl=S.izlHist.slice(-2).map(x=>x.s),es=S.essayHist.slice(-2).map(x=>x.s);
  const g=topicMastery(["orfo","punkt","t_comma","t_dict","t_err","t_vocab","t_nn","t_ne"]);
  const avg=a=>a.reduce((x,y)=>x+y,0)/a.length;
  const parts=[
   ["Тест 2–12",testAcc==null?[3,8]:[Math.round(11*testAcc*.85),Math.round(11*Math.min(1,testAcc*1.1))],11,testAcc!=null],
   ["Изложение",izl.length?[Math.max(0,Math.round(avg(izl))-1),Math.min(6,Math.round(avg(izl))+1)]:[2,5],6,izl.length>0],
   ["Сочинение",es.length?[Math.max(0,Math.round(avg(es))-1),Math.min(8,Math.round(avg(es))+1)]:[3,7],8,es.length>0],
   ["Грамотность",g==null?[5,10]:[Math.round(13*g*.7),Math.round(13*Math.min(1,g*.95))],13,g!=null]];
  const lo=parts.reduce((s,p)=>s+p[1][0],0),hi=parts.reduce((s,p)=>s+p[1][1],0);
  return{parts,lo,hi,mid:Math.round((lo+hi)/2),known:parts.filter(p=>p[3]).length};
}

/* план до экзамена (идея 28): строится от сегодняшнего дня, пропуск не ломает план */
function buildPlan(){
  const weak=KMAP.map((k,i)=>({k,i,m:topicMastery(k[2])})).sort((a,b)=>(a.m??-.1)-(b.m??-.1));
  const dO=countdown(S.dates.oral),dE=countdown(S.dates.oge),days=[];
  for(let d=0;d<7;d++){
    const date=new Date();date.setDate(date.getDate()+d);const items=[];
    const w1=weak[(d*2)%weak.length],w2=weak[(d*2+1)%weak.length];
    items.push([w1.k[0],w1.k[1],w1.k[3]]);
    if(dO!=null&&dO-d>=0&&dO-d<=45)items.push(["Собеседование",d%3===2?"полный прогон":"чтение или монолог",d%3===2?()=>oralRun(ORAL_SETS[d%ORAL_SETS.length],"full"):()=>oralRun(ORAL_SETS[freshIdx("oral",ORAL_SETS.length)],d%2?"mono":"read")]);
    else items.push([w2.k[0],w2.k[1],w2.k[3]]);
    if(date.getDay()===6)items.push(["Пробник ОГЭ",dE!=null&&dE-d<=60?"полный, 235 минут":"тестовая часть",()=>go("exam")]);
    items.push(["Словарные слова","5 минут повтора",()=>tVocab()]);
    days.push({date,items,today:d===0});
  }
  return days;
}

SCREENS.me=function(){
  if(teacherView())return teacherMe();
  const f=forecast(),gLo=gradeOf(f.lo),gHi=gradeOf(f.hi),plan=buildPlan();
  const DOW=["вс","пн","вт","ср","чт","пт","сб"];
  $("#screen").innerHTML=`${accountCard()}
   <div class="hero" style="grid-template-columns:96px minmax(0,1fr);align-items:center">
    <img src="${IMG("main")}" alt="" class="bob" style="width:96px"><div><h1 style="margin:0">Профиль</h1><p class="lede" style="margin:0">${S.points} баллов · стрик ${S.streak} · ${S.badges.length} ${ruPlural(S.badges.length,"значок","значка","значков")}</p></div></div>

   <h2>Карта знаний</h2>
   <p class="mini">Цвет показывает точность по последним ответам. Нажми на тему, чтобы потренировать её.</p>
   <div class="kmap">${KMAP.map(([t,s,k],i)=>{const m=topicMastery(k);return `<button class="km ${m==null?"none":""}" data-i="${i}" style="background:${mColor(m)}"><span>${t}<br><span style="font-weight:700;opacity:.9">${s}</span></span><b>${m==null?"—":Math.round(m*100)+"%"}</b></button>`;}).join("")}</div>
   <div class="row" style="margin-top:8px">${[["var(--coral)","до 50%"],["var(--honey)","50–75%"],["var(--green)","от 75%"],["var(--muted)","нет данных"]].map(([c,t])=>`<span class="chip"><i style="width:10px;height:10px;border-radius:3px;background:${c}"></i>${t}</span>`).join("")}</div>

   <h2>Прогноз балла ОГЭ</h2>
   <div class="card"><div class="forecast"><div class="mark" style="background:${gHi[2]};width:96px;height:96px;font-size:46px;margin:0">${gLo[1]===gHi[1]?gHi[1]:gLo[1]+"–"+gHi[1]}</div>
    <div><b style="font-size:24px">${f.lo}–${f.hi} из 38</b><p class="mini" style="margin:2px 0 0">${f.known<2?"Пока мало данных: реши пробник, чтобы прогноз стал точнее.":"Прогноз по твоим ответам за последнее время, ориентировочно."}</p></div></div>
    <div class="score" style="margin-top:12px">${f.parts.map(([t,[a,b],m,known])=>`<div class="srow"><span>${t}${known?"":` <span class="chip">мало данных</span>`}</span><b>${a}–${b} / ${m}</b><div class="bar" style="position:relative"><i style="width:${b/m*100}%;opacity:.35;position:absolute"></i><i style="width:${a/m*100}%;position:absolute"></i></div></div>`).join("")}</div></div>

   <h2>План до экзамена</h2>
   <div class="grid2"><div><label class="f" for="dO">Дата собеседования</label><input type="date" id="dO" value="${esc(S.dates.oral)}"></div>
    <div><label class="f" for="dE">Дата ОГЭ по русскому</label><input type="date" id="dE" value="${esc(S.dates.oge)}"></div></div>
   <p class="mini">Основная дата собеседования в 2027 году стоит по умолчанию, уточни её в школе. План строится от сегодняшнего дня: пропустил день, и он просто перестроится.</p>
   <div class="card plan">${plan.map((d,di)=>`<div class="d"><div><b style="font-size:20px">${d.date.getDate()}</b><div class="mini">${d.today?"сегодня":DOW[d.date.getDay()]}</div></div>
     <div>${d.items.map((it,k)=>`<div class="row" style="flex-wrap:nowrap;margin-bottom:4px"><span class="spacer"><b>${esc(it[0])}</b> <span class="mini">${esc(it[1])}</span></span>${d.today?`<button class="btn sm ghost" data-pd="${di}" data-pk="${k}" style="min-height:36px">Начать</button>`:""}</div>`).join("")}</div></div>`).join("")}</div>

   <h2>Лига недели</h2><div id="league" class="card"><p class="mini">Загружаю…</p></div>

   <h2>Значки</h2>
   <div class="badges">${BADGES.map(b=>`<div class="bdg ${S.badges.includes(b.id)?"got":""}"><div class="b">${ico(b.i)}</div>${b.t}</div>`).join("")}</div>

   <h2>Настройки</h2>
   <div class="card">
    <div class="sw"><span>Звуки</span><button id="swS" aria-pressed="${S.sound}" aria-label="Звуки"></button></div>
    <div class="sw"><span>Вибрация на телефоне</span><button id="swH" aria-pressed="${S.haptic}" aria-label="Вибрация"></button></div>
    <div class="sw" style="border:0"><span>Проверка ИИ<br><span class="mini">${CAP.sample?"Работает через Claude":serverMode()&&SESSION?(SRV_LEFT.fastOn?`DeepSeek для объяснений${SRV_LEFT.gradeOn?`, Sonnet для баллов (осталось ${Math.max(0,SRV_LEFT.grade)} сегодня)`:""}`:"Учитель ещё не подключил ИИ на сервере"):inArtifact()?"Подключится при первой проверке, если разрешишь":apiKey()?(hasClaudeKey()?`DeepSeek для объяснений, Sonnet для баллов в пробнике (осталось ${Math.max(0,sonnetLeft())} из ${AI_CFG.sonnetPerDay} сегодня)`:"Работает через DeepSeek, добавь ключ Sonnet для строгой проверки"):(S.keyClaude?"Добавь ключ DeepSeek: без него ИИ не включится":"Добавь ключи API шлюза для своего сайта")}</span></span><span class="chip ${aiOn()?"g":""}">${aiOn()?"включена":"выключена"}</span></div>
    ${inArtifact()||serverMode()?"":`<p class="mini" style="margin:10px 0 0">Ключи шлюза aizona хранятся только в этом браузере.</p>
    <label class="f" for="kd">Ключ DeepSeek (объяснения и тренажёры)</label><input type="password" id="kd" value="${esc(S.keyDeepseek||S.apiKey||"")}" autocomplete="off" placeholder="sk-…">
    <label class="f" for="kc">Ключ Claude Sonnet (баллы в пробнике)</label><input type="password" id="kc" value="${esc(S.keyClaude||"")}" autocomplete="off" placeholder="sk-…">
    ${apiKey()&&!hasClaudeKey()?`<p class="mini">Без ключа Sonnet пробник тоже проверяет DeepSeek.</p>`:""}`}
    ${!inArtifact()&&!serverMode()&&S.aiUse&&Object.keys(AI_CFG.price).some(m=>S.aiUse[m])?`<div class="aiuse">${Object.keys(AI_CFG.price).map(m=>{const x=S.aiUse[m]||{in:0,out:0,calls:0};return `<div><b>${isClaude(m)?"Sonnet":"DeepSeek"}</b><span class="mini">${x.calls} ${ruPlural(x.calls,"вызов","вызова","вызовов")} · ${((x.in+x.out)/1000).toFixed(1)} тыс. токенов</span></div>`;}).join("")}<div><b>Всего</b><span class="mini">≈ $${aiCost().toFixed(4)}</span></div></div>`:""}
   </div>
   <button class="btn ghost" id="reset" style="margin-top:14px">Начать курс заново</button>`;
  accountWire();
  $$(".km").forEach(b=>b.onclick=()=>KMAP[+b.dataset.i][3]());
  $("#dO").onchange=e=>{S.dates.oral=e.target.value;save();SCREENS.me();};
  $("#dE").onchange=e=>{S.dates.oge=e.target.value;save();SCREENS.me();};
  $$("[data-pd]").forEach(b=>b.onclick=()=>plan[+b.dataset.pd].items[+b.dataset.pk][2]());
  $("#swS").onclick=e=>{S.sound=!S.sound;e.currentTarget.setAttribute("aria-pressed",S.sound);save();sOk();};
  $("#swH").onclick=e=>{S.haptic=!S.haptic;e.currentTarget.setAttribute("aria-pressed",S.haptic);save();buzz(20);};
  $("#kd")&&($("#kd").onchange=e=>{S.keyDeepseek=e.target.value.trim();S.apiKey="";S.lizhKey="";save();SCREENS.me();});
  $("#kc")&&($("#kc").onchange=e=>{S.keyClaude=e.target.value.trim();save();SCREENS.me();});
  $("#reset").onclick=async()=>{if(await ask("Сбросить весь прогресс?","Баллы, стрик, значки и история пробников удалятся.",[["Отмена","",false],["Сбросить","coral",true]])){
    S=Object.assign(JSON.parse(JSON.stringify(DEF)));save();render();toast("ArrowCounterClockwiseBold","Прогресс сброшен","");}};
  renderLeague($("#league"),false);
  VIEW.refreshOnCap=n=>{if(n==="db"||n==="user")renderLeague($("#league"),false);};
};

/* ── лига недели (идея 34) ── */
async function loadLeague(){
  const w=weekKey(),mine={id:UID||"me",xp:S.week[w]||0,me:true};
  if(!CAP.db)return{list:[mine],online:false};
  try{
    const snap=await CAP.db.collection("league").get();
    const rows=(snap.docs||[]).map(d=>({id:d.id,...d.data()})).filter(r=>r.w===w);
    const list=rows.map(r=>({id:r.id,xp:+r.xp||0,me:r.id===UID}));
    if(!list.some(r=>r.me))list.push(mine);else list.find(r=>r.me).xp=Math.max(mine.xp,list.find(r=>r.me).xp);
    list.sort((a,b)=>b.xp-a.xp);
    let names={};try{if(CAP.user?.profiles)names=await CAP.user.profiles(list.filter(r=>!r.me).map(r=>r.id));}catch(e){}
    list.forEach(r=>r.name=r.me?"Ты":(names[r.id]?.name||"Ученик"));
    return{list,online:true};
  }catch(e){return{list:[mine],online:false};}
}
async function renderLeague(box,mini){
  if(!box)return;const {list,online}=await loadLeague();if(!box.isConnected)return;
  const me=list.findIndex(r=>r.me),top=mini?list.slice(0,3):list.slice(0,15);
  const end=new Date(parseD(weekKey()));end.setDate(end.getDate()+7);const dl=Math.max(1,daysBetween(dkey(),dkey(end)));
  box.innerHTML=`${mini?`<div class="row"><h3 class="spacer">${ico("TrophyFill")} Лига недели</h3><button class="linkbtn" id="lgo">Все ${ico("CaretRightBold")}</button></div>`:""}
   <p class="mini">До конца недели ${dl} ${ruPlural(dl,"день","дня","дней")}. Тройка лучших получает корону.</p>
   ${top.map((r,k)=>`<div class="lrow ${r.me?"me":""}"><span class="n">${k<3?`<span style="color:${["#E9A800","#9AA3AE","#C77B3B"][k]}">${ico("CrownFill")}</span>`:k+1}</span><span class="a">${r.me?ico("SmileyFill"):esc((r.name||"У")[0])}</span><b class="nm"></b><b>${r.xp}</b></div>`).join("")}
   ${me>=top.length?`<div class="lrow me"><span class="n">${me+1}</span><span class="a">${ico("SmileyFill")}</span><b>Ты</b><b>${list[me].xp}</b></div>`:""}
   ${online?(list.length<2?`<p class="mini" style="margin-top:8px">Пока в лиге только ты. Поделись Словиком с одноклассниками, и они появятся здесь.</p>`:"")
     :`<p class="mini" style="margin-top:8px">Общая лига работает, когда Словик открыт в claude.ai под твоим аккаунтом.</p>`}`;
  $$(".lrow .nm",box).forEach((el,k)=>el.textContent=top[k]?.name||"Ты");
  $("#lgo",box)&&($("#lgo",box).onclick=()=>go("me"));
}
function leagueMini(){const b=$("#leagueMini");if(!b)return;b.className="card";b.style.marginTop="18px";renderLeague(b,true);VIEW.refreshOnCap=n=>{if(n==="db"||n==="user")renderLeague($("#leagueMini"),true);};}

boot();
