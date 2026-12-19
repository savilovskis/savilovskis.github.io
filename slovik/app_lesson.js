/* ═══════════ Главная, карта пути и движок уроков ═══════════ */

const PATH_COLORS=["var(--green)","var(--honey)","var(--coral)","var(--sky)","var(--plum)","var(--green)","var(--honey)","var(--plum)"];
const doneOf=id=>S.best[id]||0;
const totalOf=id=>MODULES.find(m=>m.id===id).questions.length;
const unlocked=i=>i===0||doneOf(MODULES[i-1].id)>=Math.ceil(totalOf(MODULES[i-1].id)*.6);
const nextIdx=()=>MODULES.findIndex((m,i)=>unlocked(i)&&doneOf(m.id)<totalOf(m.id));
const allQ=()=>MODULES.flatMap(m=>m.questions.map((q,qi)=>({q,mid:m.id,qi})));
const PHRASES=["Повторение — мать учения!","Маленькими шагами к большим словам.","Ошибаться нормально. Главное — учиться!","Не што, а что!","Пять минут в день лучше часа раз в месяц."];

function countdown(dateStr){if(!dateStr)return null;return daysBetween(dkey(),dateStr);}

SCREENS.home=function(){
  const t=dkey(),ni=nextIdx(),evening=new Date().getHours()>=18&&S.last!==t&&S.streak>0;
  const dO=countdown(S.dates.oral),dE=countdown(S.dates.oge);
  const dt=dayTask();
  $("#screen").innerHTML=`
   <div class="hero">
     <img class="slv bob" data-pose="home" src="${IMG("home")}" alt="Словик">
     <button class="bubble" id="bub">${evening?"Огонёк гаснет! Позанимайся сегодня, чтобы сохранить стрик.":`Цель дня: ${GOAL} баллов, уже ${S.goal[t]||0}. Нажми на меня!`}</button>
   </div>
   ${evening?`<div class="warn">${ico("BellFill")}<div><b>Стрик под угрозой</b><br>До полуночи нужно решить хотя бы одно задание${S.freezes?`, иначе сработает заморозка (их ${S.freezes})`:""}.</div></div>`:""}
   <div id="classBox"></div>
   <div class="count">
     <button class="card" data-go="oral" style="border:0;text-align:left">${dO==null?`<span class="mini">Собеседование</span><b>—</b><span class="mini">укажи дату</span>`:
       `<span class="mini">До собеседования</span><b>${Math.max(0,dO)}</b><span class="mini">${ruPlural(dO,"день","дня","дней")}</span>`}</button>
     <button class="card" data-go="me" style="border:0;text-align:left">${dE==null?`<span class="mini">До ОГЭ</span><b>—</b><span class="mini">укажи дату в профиле</span>`:
       `<span class="mini">До ОГЭ</span><b>${Math.max(0,dE)}</b><span class="mini">${ruPlural(dE,"день","дня","дней")}</span>`}</button>
   </div>
   <div class="q">
     <button class="qc wide" id="qDay" style="background:${S.dayTask[t]?"var(--muted)":"var(--honey)"};color:#2B2208">${ico("LightningFill")}<span>Задача дня<small>${S.dayTask[t]?"решена, приходи завтра":"+20 баллов, одно задание"}</small></span>${ico("CaretRightBold")}</button>
     <button class="qc" id="qWarm" style="background:var(--sky)">${ico("TargetBold")}<span>Умная разминка<small>5 заданий по слабым темам</small></span></button>
     <button class="qc" id="qFix" style="background:var(--coral)" ${S.wrongQ.length?"":"disabled"}>${ico("ArrowCounterClockwiseBold")}<span>Работа над ошибками<small>${S.wrongQ.length?S.wrongQ.length+" на повтор":"пока пусто"}</small></span></button>
     <button class="qc" id="qDuel" style="background:var(--plum)">${ico("SwordFill")}<span>Дуэль 60 секунд<small>кто больше решит</small></span></button>
     <button class="qc" id="qExam" style="background:var(--green)">${ico("ExamFill")}<span>Пробный ОГЭ<small>все три части, 235 мин</small></span></button>
   </div>
   <h2>Твой путь к ОГЭ</h2>
   <div class="path" id="path"><svg aria-hidden="true"><path class="road"/><path class="road2"/></svg>
    ${MODULES.map((m,i)=>{const d=doneOf(m.id),n=totalOf(m.id),lock=!unlocked(i),C=2*Math.PI*41,pc=d/n;
      return `<div class="prow ${["","r","c"][i%3]}"><button class="node ${lock?"locked":""} ${i===ni?"next":""}" data-i="${i}" ${lock?'aria-disabled="true"':""}>
        <span class="disc" style="background:${PATH_COLORS[i]}">${ico(lock?"LockSimpleFill":d>=n?"CheckBold":m.icon)}
         ${lock?"":`<svg class="ring" viewBox="0 0 90 90"><circle cx="45" cy="45" r="41" stroke="color-mix(in srgb,var(--ink) 8%,transparent)"/><circle cx="45" cy="45" r="41" stroke="var(--honey)" stroke-dasharray="${C}" stroke-dashoffset="${C}" data-off="${C*(1-pc)}" style="transition:stroke-dashoffset .9s cubic-bezier(.3,1.2,.4,1)"/></svg>`}</span>
        <span class="lb">${m.n}. ${esc(m.title)}</span><span class="sb">${lock?"Откроется после 60% прошлого":`${d} / ${n} · ${esc(m.task)}`}</span></button></div>`;}).join("")}
   </div>
   <div id="leagueMini"></div>`;
  $("#bub").onclick=e=>{e.currentTarget.textContent=pick(PHRASES);sTap();};
  $$("[data-go]").forEach(b=>b.onclick=()=>go(b.dataset.go));
  $$("#path .node").forEach(b=>b.onclick=()=>{const i=+b.dataset.i;if(!unlocked(i)){b.classList.add("shake");sBad();setTimeout(()=>b.classList.remove("shake"),450);return;}startModule(i);});
  $("#qDay").onclick=()=>{if(S.dayTask[t])return toast("CheckBold","Задача дня уже решена","новая появится завтра");runQuiz({title:"Задача дня",items:[dt],xp:20,onEnd:r=>{S.dayTask[t]=r.right?1:2;save();}});};
  $("#qWarm").onclick=startWarmup;
  $("#qFix").onclick=startFix;
  $("#qDuel").onclick=()=>openDuel();
  $("#qExam").onclick=()=>go("exam");
  drawRoad();requestAnimationFrame(()=>$$("#path .ring circle[data-off]").forEach(c=>c.setAttribute("stroke-dashoffset",c.dataset.off)));
  VIEW.onResize=drawRoad;
  leagueMini();renderClassBox();
};
function drawRoad(){
  const w=$("#path");if(!w)return;const svg=w.querySelector("svg"),r=w.getBoundingClientRect();
  const p=$$(".disc",w).map(d=>{const b=d.getBoundingClientRect();return{x:b.left-r.left+b.width/2,y:b.top-r.top+b.height/2};});
  let d=`M ${p[0].x} ${p[0].y}`;for(let i=1;i<p.length;i++){const a=p[i-1],c=p[i],m=(a.y+c.y)/2;d+=` C ${a.x} ${m}, ${c.x} ${m}, ${c.x} ${c.y}`;}
  svg.setAttribute("viewBox",`0 0 ${r.width} ${r.height}`);svg.setAttribute("width",r.width);svg.setAttribute("height",r.height);
  svg.querySelectorAll("path").forEach(x=>x.setAttribute("d",d));
}

/* задача дня: детерминированно по дате */
function dayTask(){const all=allQ();let h=0;for(const c of dkey())h=(h*31+c.charCodeAt(0))>>>0;return all[h%all.length];}

/* умная разминка: чем слабее тема, тем чаще её задания (идея 26) */
function startWarmup(){
  const pool=[];
  MODULES.forEach((m,i)=>{if(!unlocked(i))return;const mm=mastery(m.id);const w=mm==null?2:Math.round(1+(1-mm)*6);
    m.questions.forEach((q,qi)=>{for(let k=0;k<w;k++)pool.push({q,mid:m.id,qi});});});
  const seen=new Set(),items=[];
  for(const it of shuffle(pool)){const k=it.mid+it.qi;if(seen.has(k))continue;seen.add(k);items.push(it);if(items.length===5)break;}
  runQuiz({title:"Умная разминка",items});
}
function startFix(){
  if(!S.wrongQ.length)return;
  const items=S.wrongQ.map(w=>({q:MODULES.find(m=>m.id===w.mid)?.questions[w.qi],mid:w.mid,qi:w.qi})).filter(x=>x.q);
  runQuiz({title:"Работа над ошибками",items:shuffle(items),fix:true});
}
function startModule(i){
  const m=MODULES[i];
  runQuiz({title:`${m.n}. ${m.title}`,items:fresh("mod_"+m.id,m.questions.map((q,qi)=>({q,mid:m.id,qi})),10,x=>String(x.qi)),module:m});
}

/* ── движок урока ── */
function runQuiz(o){
  focusView(()=>{
    const L={i:0,right:0,combo:0,gained:0,o};
    const step=()=>drawQ(L);
    L.next=()=>{L.i++;if(L.i<o.items.length){step();scrollTo(0,0);}else finishQuiz(L);};
    step();
  });
}
function drawQ(L){
  const it=L.o.items[L.i],q=it.q;
  L.order=q.fixed?q.opts.map((_,k)=>k):shuffle(q.opts.map((_,k)=>k));
  L.pick=null;L.checked=false;L.hint=0;
  const stem=q.type==="gap"?`<div class="stem">${esc(q.before)}<span class="gap" id="gap">&nbsp;</span>${esc(q.after)}</div>`:(q.stem?`<div class="stem"><em>${esc(q.stem)}</em></div>`:"");
  $("#screen").innerHTML=`
   <div class="lhead"><button class="x" id="x" aria-label="Выйти">${ico("XBold")}</button>
    <div class="bar" role="progressbar" aria-valuenow="${L.i}" aria-valuemax="${L.o.items.length}"><i style="width:${L.i/L.o.items.length*100}%"></i></div>
    <span class="mini" style="font-weight:900">${L.i+1}/${L.o.items.length}</span></div>
   <div class="enter">
    <p class="qk"><span>${esc(L.o.title)} · ${esc(q.kind||"")}</span>${L.combo>=2?`<span style="color:var(--coral)">${ico("FireFill")} ${L.combo} подряд</span>`:""}</p>
    <p class="qt">${esc(q.q)}</p>${stem}
    <div class="opts" id="opts">${L.order.map((oi,k)=>`<button class="opt" data-k="${k}">${esc(q.opts[oi])}</button>`).join("")}</div>
    <div class="hints" id="hints">
     <button class="btn ghost sm" data-h="1">${ico("LightbulbFill")} Намёк</button>
     <button class="btn ghost sm" data-h="2">${ico("BookOpenFill")} Правило</button>
     <button class="btn ghost sm" data-h="3">${ico("QuestionFill")} Показать ответ</button>
    </div><div id="hbox"></div>
    <div class="foot" id="foot"><button class="btn" id="check" disabled>Проверить</button></div>
   </div>`;
  $("#x").onclick=async()=>{if(L.i===0||await ask("Выйти из урока?","Прогресс этого урока не сохранится.",[["Остаться","",false],["Выйти","ghost",true]]))backTo();};
  $$("#opts .opt").forEach(b=>b.onclick=()=>{if(L.checked)return;L.pick=+b.dataset.k;sTap();
    $$("#opts .opt").forEach(x=>x.classList.toggle("sel",x===b));const g=$("#gap");if(g)g.textContent=q.opts[L.order[L.pick]];
    const c=$("#check");c.disabled=false;c.classList.add("pulse");});
  /* три уровня подсказок (идея 22): каждая снижает награду */
  $$("#hints button").forEach(b=>b.onclick=()=>{const h=+b.dataset.h;if(L.checked)return;L.hint=Math.max(L.hint,h);
    const txt=h===1?(q.hint||"Подумай, что проверяет это задание."):h===2?q.rule:`Ответ: «${q.opts[q.a]}». За такой ответ баллов не будет.`;
    $("#hbox").innerHTML=`<div class="hbox pop">${h===1?ico("LightbulbFill"):h===2?ico("BookOpenFill"):ico("QuestionFill")} ${esc(txt)}</div>`;
    if(h===3){const k=L.order.indexOf(q.a);$$("#opts .opt")[k].click();}});
  $("#check").onclick=()=>checkQ(L);
}
function checkQ(L){
  const it=L.o.items[L.i],q=it.q,ok=L.order[L.pick]===q.a,chosen=L.order[L.pick];
  L.checked=true;$("#hints").style.display="none";
  $$("#opts .opt").forEach((b,k)=>{b.disabled=true;b.classList.remove("sel");if(L.order[k]===q.a)b.classList.add("ok");else if(k===L.pick)b.classList.add("bad");});
  rec(it.mid,ok);
  let xp=0;
  if(ok){L.right++;L.combo++;xp=L.hint>=3?0:L.hint===2?4:L.hint===1?7:10;if(L.combo>=3&&xp)xp+=5;
    if(L.o.xp&&L.hint<3)xp=L.o.xp;L.gained+=xp;sOk();buzz(15);
    if(L.combo===5)award("combo5");
    if(L.o.fix){S.wrongQ=S.wrongQ.filter(w=>!(w.mid===it.mid&&w.qi===it.qi));S.fixed=(S.fixed||0)+1;if(S.fixed>=10)award("fix10");}
  }else{L.combo=0;sBad();buzz([30,40,30]);$(".stem")?.classList.add("shake");
    if(!S.wrongQ.some(w=>w.mid===it.mid&&w.qi===it.qi))S.wrongQ.push({mid:it.mid,qi:it.qi});
    addErr("quiz",q.q+(q.stem?" · "+q.stem:""),q.opts[q.a],q.rule);}
  save();
  const why=!ok&&WHY[it.mid+":"+it.qi]?.[chosen];
  $("#foot").innerHTML=`
   <div class="verdict ${ok?"good":"bad"} enter">
    <img class="slv" src="${IMG(ok?"wink":"confused")}" alt="">
    <div><h3>${ok?pick(["Отлично!","Верно!","Точно в цель!","Молодец!"]):"Пока нет"}</h3>
     <p style="font-size:15px">Правильный ответ: <b>${esc(q.opts[q.a])}</b></p>
     ${why?`<div class="rule">${ico("XBold")}<span>${esc(why)}</span></div>`:""}
     <div class="rule">${ico("GraduationCapFill")}<span>${esc(q.rule)}</span></div>
     <div id="aiBox"></div>
     <div class="row">${aiOn()?`${ok?"":`<button class="linkbtn" id="aiWhy">${ico("RobotFill")} Почему мой ответ не подходит?</button>`}<button class="linkbtn" id="aiFriend">${ico("ChatCircleTextFill")} Объясни как другу</button>`:""}</div>
    </div></div>
   <button class="btn ${ok?"":"coral"}" id="next">${L.i+1<L.o.items.length?"Продолжить":"Завершить"}</button>`;
  if(xp)addXP(xp,$("#next"));else touchStreak();
  $("#next").onclick=L.next;
  $("#aiWhy")&&($("#aiWhy").onclick=()=>aiExplain(q,chosen,"why"));
  $("#aiFriend")&&($("#aiFriend").onclick=()=>aiExplain(q,chosen,"friend"));
}
/* объяснение правила через ИИ (идеи 21 и 30) */
async function aiExplain(q,chosen,mode){
  const box=$("#aiBox");box.innerHTML=`<div class="ai"><div class="h">${ico("RobotFill")} Словик думает…</div></div>`;
  const ask=mode==="why"
    ?`Ученик выбрал неверный вариант «${q.opts[chosen]}». Объясни в 2–3 предложениях, почему он не подходит, и чем отличается верный «${q.opts[q.a]}».`
    :`Объясни правило как другу-девятикласснику, в 3–4 предложениях, и дай ещё 2 коротких примера.`;
  try{
    const t=await aiText(`${AI_TONE}\nЗадание: ${q.q}${q.stem?"\nМатериал: "+q.stem:""}\nВарианты: ${q.opts.join("; ")}\nВерный ответ: ${q.opts[q.a]}\nПравило: ${q.rule}\n${ask}`);
    box.innerHTML=`<div class="ai"><div class="h">${ico("RobotFill")} Словик объясняет</div><span id="aiT"></span></div>`;$("#aiT").textContent=t;
  }catch(e){box.innerHTML=`<div class="ai">${e?.code==="rate_limited"?"Словик устал, попробуй через минуту.":"Сейчас объяснение недоступно."}</div>`;}
}
function finishQuiz(L){
  const o=L.o,n=o.items.length,perfect=L.right===n;
  if(o.module){const id=o.module.id;if(L.right>doneOf(id))S.best[id]=L.right;award("first");if(perfect&&n>3)award("perfect");}
  if(MODULES.every(m=>doneOf(m.id)>=totalOf(m.id)))award("all");
  o.onEnd?.({right:L.right,n});save();
  $("#screen").innerHTML=`
   <div style="text-align:center;padding:30px 0">
    <img class="pop" src="${IMG(perfect?"glasses":"tea")}" alt="" style="width:180px;margin:0 auto">
    <h1>${perfect?"Идеально!":"Готово"}</h1><p class="lede">${esc(o.title)}</p>
    <div class="grid2" style="margin:18px 0">
     <div class="card pop" style="background:var(--green);color:#fff"><span class="mini" style="color:#fff">Верных ответов</span><div style="font-size:28px;font-weight:900">${L.right} из ${n}</div></div>
     <div class="card pop" style="background:var(--honey);color:#2B2208;animation-delay:.08s"><span class="mini" style="color:#2B2208">Баллов</span><div style="font-size:28px;font-weight:900">+${L.gained}</div></div>
    </div>
    <p class="mini">${(S.goal[dkey()]||0)>=GOAL?"Цель дня выполнена":`До цели дня: ${Math.max(0,GOAL-(S.goal[dkey()]||0))} баллов`}</p>
    <button class="btn" id="back" style="margin-top:14px">Вернуться</button>
   </div>`;
  if(perfect){confetti();sWin();}else beep(600,.12,"triangle");
  $("#back").onclick=()=>backTo();
}
