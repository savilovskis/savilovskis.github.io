/* ═══════════ Словик: режим учителя ═══════════
   Класс (пульс, тепловая карта, ученики), карточка ученика, задания и контрольные,
   проверка работ, свои вопросы, классы, выгрузка в Excel, ссылка для родителей. */

const TD={students:null,classes:[],cls:"all"};
const TOPIC_SHORT=["Изложение","Синтаксис","Пунктуация","Орфография","Нормы","Задание 10","Выразит.","Лексика","Сочинение","Словарные","Ударения","Чтение","Беседа","Монолог"];
const clsName=c=>TD.classes.find(x=>x.code===c)?.name||c||"—";
const inCls=s=>TD.cls==="all"||s.cls===TD.cls;
const daysAgo=s=>s.last?daysBetween(s.last,dkey()):null;
const agoText=s=>{if(!s.t)return "ещё не занимался";const d=Math.floor((Date.now()-s.t)/864e5);return d<1?"сегодня":d===1?"вчера":`${d} ${ruPlural(d,"день","дня","дней")} назад`;};
const pct=m=>m==null?"—":Math.round(m*100)+"%";

async function loadStudents(force){
  if(TD.students&&!force)return TD.students;
  const r=await api("students");TD.students=r.list;TD.classes=r.classes||[];
  return TD.students;
}
function clsChips(onPick){
  if(TD.classes.length<2)return "";
  return `<div class="chips" id="clsChips">${[["all","Все классы"],...TD.classes.map(c=>[c.code,c.name])].map(([k,n])=>`<button class="chip ${TD.cls===k?"p":""}" data-c="${esc(k)}">${esc(n)}</button>`).join("")}</div>`;
}
function wireChips(rerender){$$("#clsChips [data-c]").forEach(b=>b.onclick=()=>{TD.cls=b.dataset.c;sTap();rerender();});}
const tErr=(box,e)=>{if(box)box.innerHTML=`<div class="card"><p class="mini">${esc(authErr(e))}</p><button class="btn ghost sm" id="retry">Повторить</button></div>`;$("#retry")&&($("#retry").onclick=()=>SCREENS[TAB]());};

/* ── 1. Класс: пульс, тепловая карта, ученики ── */
SCREENS.class=async function(){
  $("#screen").innerHTML=`<div class="hero" style="grid-template-columns:96px minmax(0,1fr);align-items:center"><img class="slv" src="${IMG("glasses")}" alt=""><div><h1 style="margin:0">Класс</h1><p class="mini" id="clsSub">Загружаю…</p></div></div><div id="clsBody"></div>`;
  let list;try{list=await loadStudents(true);}catch(e){return tErr($("#clsBody"),e);}
  if(TAB!=="class")return;
  const draw=()=>{
    const L=list.filter(inCls),today=dkey();
    const todayN=L.filter(s=>(s.days||[]).includes(today)).length;
    const risk=L.filter(s=>s.streak>0&&s.last!==today);
    const gone=L.filter(s=>!s.t||daysAgo(s)==null||daysAgo(s)>=3);
    const avg=TOPIC_SHORT.map((_,i)=>{const v=L.map(s=>s.topics?.[i]?.[1]).filter(x=>x!=null);return v.length?v.reduce((a,b)=>a+b,0)/v.length:null;});
    const weak=avg.map((m,i)=>[i,m]).filter(x=>x[1]!=null).sort((a,b)=>a[1]-b[1]).slice(0,3);
    $("#clsSub").textContent=`${L.length} ${ruPlural(L.length,"ученик","ученика","учеников")}${TD.cls!=="all"?" · "+clsName(TD.cls):""}`;
    $("#clsBody").innerHTML=`${clsChips()}
     ${!L.length?`<div class="card"><h3>Пока никого нет</h3><p class="mini">Дайте ученикам ссылку на сайт и код класса. Коды классов — во вкладке «Профиль».</p></div>`:`
     <div class="grid3">
      <div class="card stat"><span class="mini">Сегодня занимались</span><b>${todayN} из ${L.length}</b></div>
      <div class="card stat"><span class="mini">Стрик под угрозой</span><b style="color:${risk.length?"var(--honey)":"inherit"}">${risk.length}</b></div>
      <div class="card stat"><span class="mini">Пропадают 3+ дня</span><b style="color:${gone.length?"var(--coral)":"inherit"}">${gone.length}</b></div>
     </div>
     ${risk.length||gone.length?`<div class="card pulse">
       ${risk.length?`<div class="row"><span class="spacer">${ico("FireFill")} <b>Сгорит стрик:</b> ${risk.map(s=>esc(s.name)).join(", ")}</span><button class="btn sm ghost" id="nRisk">Напомнить</button></div>`:""}
       ${gone.length?`<div class="row"><span class="spacer">${ico("BellFill")} <b>Давно не заходили:</b> ${gone.map(s=>esc(s.name)).join(", ")}</span><button class="btn sm ghost" id="nGone">Позвать</button></div>`:""}
     </div>`:""}
     ${weak.length?`<div class="card weak"><b>${ico("TargetBold")} Слабее всего у класса:</b> ${weak.map(([i,m])=>`${TOPIC_SHORT[i]} <span style="color:${mColor(m)}">${pct(m)}</span>`).join(" · ")}<p class="mini" style="margin:6px 0 0">Можно сразу задать тренировку по этим темам во вкладке «Задания».</p></div>`:""}
     <h2>Тепловая карта</h2>
     <div class="heat-wrap"><table class="heat"><thead><tr><th>Ученик</th>${TOPIC_SHORT.map(t=>`<th><span>${t}</span></th>`).join("")}</tr></thead><tbody>
      ${L.map((s,r)=>`<tr><th><button class="linkbtn" data-s="${r}">${esc(s.name)}</button></th>${TOPIC_SHORT.map((_,i)=>{const m=s.topics?.[i]?.[1];return `<td style="background:${m==null?"transparent":`color-mix(in srgb,${mColor(m)} ${25+Math.round(m*50)}%,transparent)`}">${pct(m)}</td>`;}).join("")}</tr>`).join("")}
      <tr class="avg"><th>Среднее</th>${avg.map(m=>`<td>${pct(m)}</td>`).join("")}</tr></tbody></table></div>
     <p class="mini">Процент — точность по последним ответам в теме. Пусто — ученик тему ещё не решал.</p>
     <h2>Ученики</h2>
     ${L.slice().sort((a,b)=>(b.t||0)-(a.t||0)).map(s=>{const r=L.indexOf(s);return `<div class="card stu-c">
       <button class="stu-h" data-s="${r}"><span class="acc-a">${esc((s.name||"У")[0].toUpperCase())}</span><span class="spacer"><b>${esc(s.name)}</b><span class="mini">${agoText(s)}${TD.classes.length>1?" · "+esc(clsName(s.cls)):""}</span></span>${ico("CaretRightBold")}</button>
       <div class="stu-m"><span>${ico("DiamondFill")} ${s.xp||0}</span><span>${ico("FireFill")} ${s.streak||0}</span>${(s.exams||[]).length?`<span>${ico("ExamFill")} ${s.exams.slice(-3).map(e=>e.s+"/"+(e.full?38:11)).join(", ")}</span>`:""}${s.forecast?`<span>${ico("ChartLineUpFill")} прогноз ${gradeOf(s.forecast[0])[1]}–${gradeOf(s.forecast[1])[1]}</span>`:""}</div>
       <div class="row" style="gap:8px;margin-top:8px"><button class="btn sm ghost" data-praise="${r}">${ico("StarFill")} Похвалить</button><button class="btn sm ghost" data-nudge="${r}">${ico("BellFill")} Напомнить</button></div>
     </div>`;}).join("")}`}`;
    wireChips(draw);
    $$("[data-s]").forEach(b=>b.onclick=()=>studentCard(L[+b.dataset.s].uid));
    $$("[data-praise]").forEach(b=>b.onclick=()=>quickMsg([L[+b.dataset.praise]],"praise"));
    $$("[data-nudge]").forEach(b=>b.onclick=()=>quickMsg([L[+b.dataset.nudge]],"nudge"));
    $("#nRisk")&&($("#nRisk").onclick=()=>quickMsg(risk,"nudge","Огонёк вот-вот погаснет! Реши сегодня хотя бы одно задание."));
    $("#nGone")&&($("#nGone").onclick=()=>quickMsg(gone,"nudge","Давно тебя не было. Загляни в Словик, там новые задания."));
  };
  draw();
};
const PRAISE=["Молодец, так держать!","Отличная работа на этой неделе!","Вижу твой прогресс, горжусь!"];
const NUDGE=["Не забудь позаниматься сегодня.","Загляни в Словик: тебя ждут задания.","Пара заданий в день — и ОГЭ не страшен."];
async function quickMsg(list,kind,text){
  if(!list.length)return;
  const who=list.length===1?list[0].name:`${list.length} ${ruPlural(list.length,"ученику","ученикам","ученикам")}`;
  const t=text||pick(kind==="praise"?PRAISE:NUDGE);
  const ok=await ask(kind==="praise"?`Похвалить: ${who}`:`Напомнить: ${who}`,`Сообщение: «${t}». Ученик увидит его на главной.`,[["Отмена","ghost",false],["Отправить","",true]]);
  if(!ok)return;
  try{await api("message",{uid:list.map(s=>s.uid),kind,text:t});toast(kind==="praise"?"StarFill":"BellFill","Отправлено",who);}catch(e){toast("XBold","Не отправилось",authErr(e),"var(--coral)");}
}

/* ── 2. Карточка ученика ── */
async function studentCard(uid){
  focusView(()=>{$("#screen").innerHTML=`<p class="mini" style="padding:30px;text-align:center">Загружаю…</p>`;});
  let c;try{c=await api("student",{uid});}catch(e){toast("XBold","Не открылось",authErr(e),"var(--coral)");return backTo("class");}
  const s=c.seen||{},today=dkey(),days=new Set(s.days||[]);
  const cal=Array.from({length:35},(_,i)=>{const d=new Date();d.setDate(d.getDate()-34+i);return dkey(d);});
  const ex=(s.exams||[]).slice(-10),mx=e=>e.full?38:11;
  $("#screen").innerHTML=`<div class="lhead"><button class="x" id="x" aria-label="Закрыть">${ico("XBold")}</button><b>${esc(c.name)}</b></div>
   <div class="row" style="gap:12px;flex-wrap:nowrap;margin-bottom:12px"><span class="acc-a" style="width:54px;height:54px;font-size:24px">${esc(c.name[0].toUpperCase())}</span><div class="spacer"><h2 style="margin:0">${esc(c.name)}</h2><p class="mini" style="margin:0;overflow-wrap:anywhere">${esc(c.email)} · ${esc(clsName(c.cls))}</p></div></div>
   <div class="grid3">
    <div class="card stat"><span class="mini">Баллы</span><b>${s.xp||0}</b></div>
    <div class="card stat"><span class="mini">Стрик</span><b>${s.streak||0}</b></div>
    <div class="card stat"><span class="mini">Прогноз</span><b>${s.forecast?`${gradeOf(s.forecast[0])[1]}–${gradeOf(s.forecast[1])[1]}`:"—"}</b></div>
   </div>
   <h3>Активность за 5 недель</h3><div class="cal">${cal.map(d=>`<i class="${days.has(d)?"on":""} ${d===today?"now":""}" title="${d}"></i>`).join("")}</div>
   <h3>Пробники</h3>${ex.length?`<div class="card"><div class="bars">${ex.map(e=>`<div class="b" title="${esc(e.d)}"><i style="height:${Math.max(6,e.s/mx(e)*100)}%;background:${e.full?"var(--plum)":"var(--sky)"}"></i><span>${e.s}</span></div>`).join("")}</div><p class="mini" style="margin:6px 0 0"><span style="color:var(--plum)">■</span> полный из 38 · <span style="color:var(--sky)">■</span> тестовая часть из 11</p></div>`:`<p class="mini">Ещё не проходил.</p>`}
   <h3>Темы</h3><div class="card">${(s.topics||[]).map(([t,m,n])=>`<div class="srow"><span>${esc(t)} <span class="mini">${n?`· ${n} отв.`:""}</span></span><b style="color:${mColor(m)}">${pct(m)}</b><div class="bar"><i style="width:${(m||0)*100}%;background:${mColor(m)}"></i></div></div>`).join("")||`<p class="mini">Данных пока нет.</p>`}</div>
   ${(s.errs||[]).length?`<h3>Последние ошибки</h3><div class="card">${s.errs.slice().reverse().map(e=>`<p class="mini" style="margin:4px 0">• ${esc(e.f)}</p>`).join("")}</div>`:""}
   <h3>Работы</h3>${c.subs.length?c.subs.map(w=>`<button class="hwc" data-w="${esc(w.key)}"><span class="ti" style="background:var(--plum)">${ico("NotebookFill")}</span><span class="spacer"><b>${esc(w.title)}</b><small>${fmtDT(w.t)} · ИИ: ${w.total}/${w.max}${w.teacher?` · учитель: ${w.teacher.total}/${w.max}`:" · ждёт проверки"}</small></span>${ico("CaretRightBold")}</button>`).join(""):`<p class="mini">Пока не отправлял.</p>`}
   <h3>Действия</h3>
   <div class="card">
    <label class="f" for="msgT">Написать ученику</label><textarea id="msgT" style="min-height:70px" maxlength="500" placeholder="Например: молодец за пробник, подтяни пунктуацию"></textarea>
    <div class="row" style="gap:8px;margin-top:8px"><button class="btn sm" id="msgGo">Отправить</button><button class="btn sm ghost" id="pr">${ico("StarFill")} Похвалить</button></div>
    <div class="row" style="gap:8px;margin-top:14px"><button class="btn sm ghost" id="plink">${ico("LinkBold")} Ссылка для родителей</button><button class="btn sm ghost" id="pw">${ico("LockSimpleFill")} Новый пароль</button></div>
    ${TD.classes.length>1?`<label class="f" for="mv">Класс</label><select id="mv">${TD.classes.map(k=>`<option value="${esc(k.code)}" ${k.code===c.cls?"selected":""}>${esc(k.name)}</option>`).join("")}</select>`:""}
   </div>`;
  $("#x").onclick=()=>backTo("class");
  $$("[data-w]").forEach(b=>b.onclick=()=>reviewWork(b.dataset.w,()=>studentCard(uid)));
  $("#msgGo").onclick=async()=>{const t=$("#msgT").value.trim();if(!t)return;try{await api("message",{uid,kind:"note",text:t});$("#msgT").value="";toast("CheckBold","Сообщение отправлено");}catch(e){toast("XBold","Не отправилось",authErr(e),"var(--coral)");}};
  $("#pr").onclick=()=>quickMsg([{uid,name:c.name}],"praise");
  $("#pw").onclick=async()=>{if(!await ask(`Сбросить пароль ${c.name}?`,"Старый пароль перестанет работать на всех устройствах."))return;
    try{const r=await api("reset",{email:c.email});await ask("Новый пароль",`${c.name}: ${r.password}\nПередайте его ученику, потом он сможет сменить его в профиле.`,[["Готово","",true]]);}catch(e){toast("XBold","Не получилось",authErr(e),"var(--coral)");}};
  $("#plink").onclick=async()=>{try{const {rt}=await api("parentLink",{uid});const url=location.origin+location.pathname+"#report="+rt;await shareLink(url,`Отчёт: ${c.name}`);}catch(e){toast("XBold","Не получилось",authErr(e),"var(--coral)");}};
  $("#mv")&&($("#mv").onchange=async e=>{try{await api("moveStudent",{uid,code:e.target.value});TD.students=null;toast("CheckBold","Ученик переведён",clsName(e.target.value));}catch(x){toast("XBold","Не получилось",authErr(x),"var(--coral)");}});
}
async function shareLink(url,title){
  if(navigator.share){try{await navigator.share({title,url});return;}catch(e){if(e?.name==="AbortError")return;}}
  try{await navigator.clipboard.writeText(url);toast("CopyFill","Ссылка скопирована","действует 60 дней");}
  catch(e){await ask("Ссылка для родителей",url,[["Готово","",true]]);}
}

/* ── 3. Задания: домашки, контрольные, свои вопросы ── */
SCREENS.tasks=async function(){
  $("#screen").innerHTML=`<div class="hero" style="grid-template-columns:96px minmax(0,1fr);align-items:center"><img class="slv" src="${IMG("pencil")}" alt=""><div><h1 style="margin:0">Задания</h1><p class="mini">Домашки, контрольные и свои вопросы</p></div></div>
   <button class="btn" id="newHw">${ico("ListChecksFill")} Новое задание</button><div id="hwBody"><p class="mini">Загружаю…</p></div>`;
  let r,stud;try{[r,stud]=await Promise.all([api("hwAll"),loadStudents()]);TD.classes=r.classes||TD.classes;}catch(e){return tErr($("#hwBody"),e);}
  if(TAB!=="tasks")return;
  $("#newHw").onclick=()=>hwForm();
  const draw=()=>{
    const L=r.list.filter(h=>TD.cls==="all"||h.cls===TD.cls),now=Date.now();
    $("#hwBody").innerHTML=`${clsChips()}
     ${L.length?L.map((h,i)=>{const n=stud.filter(s=>s.cls===h.cls).length,d=h.results.length,[kn,ic,c]=HW_KIND[h.kind]||HW_KIND.topic;
       const avgP=d?Math.round(h.results.reduce((a,x)=>a+x.score/(x.max||1),0)/d*100):null;
       return `<button class="hwc" data-h="${i}"><span class="ti" style="background:${c}">${ico(ic)}</span><span class="spacer"><b>${esc(hwTitle(h))}</b>
         <small>${kn}${TD.classes.length>1?" · "+esc(clsName(h.cls)):""}${h.start?` · старт ${fmtDT(h.start)}`:""}${h.due?` · до ${fmtDate(h.due)}`:""}${h.due&&h.due<now?" (срок прошёл)":""}</small>
         <span class="prog"><i style="width:${n?d/n*100:0}%"></i></span><small>Сделали ${d} из ${n}${avgP!=null?` · средний результат ${avgP}%`:""}</small></span>${ico("CaretRightBold")}</button>`;}).join(""):`<div class="card"><p class="mini">Заданий пока нет. Нажмите «Новое задание»: можно задать урок по теме, тренажёр, пробник, собеседование или свои вопросы.</p></div>`}
     <h2>Свои вопросы</h2><div id="cqBox"><p class="mini">Загружаю…</p></div>`;
    wireChips(draw);
    $$("[data-h]").forEach(b=>b.onclick=()=>hwResults(L[+b.dataset.h],stud));
    cqSection();
  };
  draw();
};
function hwForm(){
  focusView(()=>{
    const cls=TD.classes.length?TD.classes:[{code:"",name:"—"}],due=new Date(Date.now()+7*864e5).toISOString().slice(0,10);
    $("#screen").innerHTML=`<div class="lhead"><button class="x" id="x" aria-label="Закрыть">${ico("XBold")}</button><b>Новое задание</b></div>
     <label class="f" for="hc">Класс</label><select id="hc">${cls.map(c=>`<option value="${esc(c.code)}" ${TD.cls===c.code?"selected":""}>${esc(c.name)}</option>`).join("")}</select>
     <label class="f">Что задать</label><div class="kinds">${Object.entries(HW_KIND).map(([k,[n,i,c]],j)=>`<button class="kind" data-k="${k}" aria-pressed="${j===0}"><span class="ti" style="background:${c}">${ico(i)}</span>${n}</button>`).join("")}</div>
     <div id="hk"></div>
     <label class="f" for="ht">Название (необязательно)</label><input type="text" id="ht" maxlength="80" placeholder="Например: Повторяем запятые">
     <label class="f" for="hd">Сдать до</label><input type="date" id="hd" value="${due}">
     <p class="aerr" id="herr"></p>
     <div class="foot"><button class="btn" id="hgo">Задать классу</button></div>`;
    let kind="topic";
    const sub=()=>{const box=$("#hk");
      if(kind==="topic")box.innerHTML=`<label class="f" for="hr">Тема</label><select id="hr">${MODULES.map(m=>`<option value="${m.id}">${esc(m.title)} (${esc(m.task)})</option>`).join("")}</select>
        <label class="f" for="hn">Сколько вопросов</label><input type="number" id="hn" min="3" max="20" value="10">`;
      if(kind==="trainer")box.innerHTML=`<label class="f" for="hr">Тренажёр</label><select id="hr">${HW_TRAINERS.map(t=>`<option value="${t[0]}">${t[1]}</option>`).join("")}</select>`;
      if(kind==="exam")box.innerHTML=`<label class="f" for="hr">Вариант</label><select id="hr"><option value="">Любой, на выбор Словика</option>${EXAMS.map((e,i)=>`<option value="${i}">${esc(e.title)}: ${esc(e.topic)}</option>`).join("")}</select>
        <div class="sw"><span>Полный пробник (235 минут, изложение и сочинение)</span><button id="hf" aria-pressed="false" aria-label="Полный пробник"></button></div>
        <div id="hmin"><label class="f" for="hm">Время на тест, минут</label><input type="number" id="hm" min="5" max="120" value="30"></div>
        <div class="sw"><span>Контрольная: начать в назначенное время<br><span class="mini">До начала задание видно, но заблокировано</span></span><button id="hs" aria-pressed="false" aria-label="Контрольная"></button></div>
        <div id="hst" hidden><label class="f" for="hsd">Начало</label><input type="datetime-local" id="hsd"></div>`;
      if(kind==="oral")box.innerHTML=`<label class="f" for="hr">Вариант собеседования</label><select id="hr"><option value="">Любой</option>${ORAL_SETS.map((o,i)=>`<option value="${i}">${esc(o.title)}: ${esc(o.hero)}</option>`).join("")}</select><p class="mini">Ученик пройдёт полное собеседование: чтение, беседу и монолог.</p>`;
      if(kind==="custom")box.innerHTML=`<label class="f" for="hn">Сколько вопросов</label><input type="number" id="hn" min="1" max="40" value="10"><p class="mini">Вопросы берутся из раздела «Свои вопросы» этого класса.</p>`;
      $("#hf")&&($("#hf").onclick=e=>{const v=e.currentTarget.getAttribute("aria-pressed")!=="true";e.currentTarget.setAttribute("aria-pressed",v);$("#hmin").hidden=v;});
      $("#hs")&&($("#hs").onclick=e=>{const v=e.currentTarget.getAttribute("aria-pressed")!=="true";e.currentTarget.setAttribute("aria-pressed",v);$("#hst").hidden=!v;});
    };
    $$(".kind").forEach(b=>b.onclick=()=>{kind=b.dataset.k;$$(".kind").forEach(x=>x.setAttribute("aria-pressed",x===b));sub();});
    sub();
    $("#x").onclick=()=>backTo("tasks");
    $("#hgo").onclick=async()=>{
      const v=id=>$(id)?.value??"",on=id=>$(id)?.getAttribute("aria-pressed")==="true";
      const body={cls:v("#hc"),kind,ref:v("#hr"),n:+v("#hn")||10,title:v("#ht").trim(),full:on("#hf"),minutes:+v("#hm")||30,
        due:v("#hd")?new Date(v("#hd")+"T23:59").getTime():0,start:on("#hs")&&v("#hsd")?new Date(v("#hsd")).getTime():0};
      if(kind==="exam"&&on("#hs")&&!body.start){$("#herr").textContent="Укажите время начала контрольной.";return;}
      $("#hgo").disabled=true;
      try{await api("hwAdd",body);toast("ListChecksFill","Задание отправлено классу",clsName(body.cls));backTo("tasks");}
      catch(e){$("#herr").textContent=authErr(e);$("#hgo").disabled=false;}
    };
  });
}
function hwResults(h,stud){
  focusView(()=>{
    const L=stud.filter(s=>s.cls===h.cls),res=Object.fromEntries(h.results.map(x=>[x.uid,x])),not=L.filter(s=>!res[s.uid]);
    $("#screen").innerHTML=`<div class="lhead"><button class="x" id="x" aria-label="Закрыть">${ico("XBold")}</button><b>${esc(hwTitle(h))}</b></div>
     <p class="mini">${esc((HW_KIND[h.kind]||[])[0]||"")} · ${esc(clsName(h.cls))}${h.due?` · до ${fmtDate(h.due)}`:""}</p>
     <div class="card">${L.map(s=>{const x=res[s.uid];return `<div class="srow"><span>${esc(s.name)}</span>${x?`<b style="color:${mColor(x.score/(x.max||1))}">${x.score} из ${x.max}</b><span class="mini">${fmtDT(x.t)}${x.tries>1?` · попыток ${x.tries}`:""}</span>`:`<b class="mini">не сделал</b>`}</div>`;}).join("")||`<p class="mini">В классе пока нет учеников.</p>`}</div>
     <div class="row" style="gap:8px;margin-top:12px">${not.length?`<button class="btn sm" id="nn">${ico("BellFill")} Напомнить несделавшим (${not.length})</button>`:""}<button class="btn sm ghost" id="del">Удалить задание</button></div>`;
    $("#x").onclick=()=>backTo("tasks");
    $("#nn")&&($("#nn").onclick=()=>quickMsg(not,"nudge",`Не забудь сделать задание «${hwTitle(h)}»${h.due?` до ${fmtDate(h.due)}`:""}.`));
    $("#del").onclick=async()=>{if(!await ask("Удалить задание?","Оно пропадёт у учеников, результаты тоже перестанут показываться."))return;try{await api("hwDel",{key:h.key});backTo("tasks");}catch(e){toast("XBold","Не получилось",authErr(e),"var(--coral)");}};
  });
}
async function cqSection(){
  const box=$("#cqBox");if(!box)return;
  let list;try{list=(await api("cqAll")).list;}catch(e){box.innerHTML=`<p class="mini">${esc(authErr(e))}</p>`;return;}
  const L=list.filter(q=>TD.cls==="all"||q.cls===TD.cls);
  box.innerHTML=`<div class="card">${L.length?L.map((q,i)=>`<div class="cq"><div class="spacer"><b>${esc(q.q)}</b>${q.stem?`<p class="mini" style="margin:2px 0">${esc(q.stem)}</p>`:""}<p class="mini" style="margin:2px 0">${q.opts.map((o,k)=>k===q.a?`<b style="color:var(--green)">${esc(o)}</b>`:esc(o)).join(" · ")}${TD.classes.length>1?` · ${esc(clsName(q.cls))}`:""}</p></div><button class="x" data-del="${i}" aria-label="Удалить вопрос">${ico("XBold")}</button></div>`).join(""):`<p class="mini">Добавьте свои вопросы: например, по теме урока или с ошибками из диктанта. Ученики решат их как обычный урок.</p>`}
    <button class="btn sm ghost" id="cqNew" style="margin-top:10px">${ico("ChatCircleTextFill")} Добавить вопрос</button></div>`;
  $$("[data-del]",box).forEach(b=>b.onclick=async()=>{if(!await ask("Удалить вопрос?",L[+b.dataset.del].q))return;try{await api("cqDel",{key:L[+b.dataset.del].key});cqSection();}catch(e){}});
  $("#cqNew").onclick=()=>cqForm();
}
function cqForm(){
  focusView(()=>{
    const cls=TD.classes;
    $("#screen").innerHTML=`<div class="lhead"><button class="x" id="x" aria-label="Закрыть">${ico("XBold")}</button><b>Новый вопрос</b></div>
     <label class="f" for="qc">Класс</label><select id="qc">${cls.map(c=>`<option value="${esc(c.code)}" ${TD.cls===c.code?"selected":""}>${esc(c.name)}</option>`).join("")}</select>
     <label class="f" for="qq">Вопрос</label><input type="text" id="qq" maxlength="300" placeholder="Где нужна запятая?">
     <label class="f" for="qs">Предложение или слово к вопросу (необязательно)</label><input type="text" id="qs" maxlength="500">
     <label class="f">Варианты ответа (отметьте верный)</label>
     ${[0,1,2,3].map(k=>`<div class="row opt-row"><input type="radio" name="qa" value="${k}" ${k===0?"checked":""} aria-label="Верный ответ ${k+1}"><input type="text" class="qo" maxlength="200" placeholder="Вариант ${k+1}${k>1?" (необязательно)":""}"></div>`).join("")}
     <label class="f" for="qr">Объяснение после ответа</label><textarea id="qr" maxlength="500" style="min-height:70px" placeholder="Почему этот ответ верный"></textarea>
     <p class="aerr" id="qerr"></p><div class="foot"><button class="btn" id="qgo">Сохранить вопрос</button></div>`;
    $("#x").onclick=()=>backTo("tasks");
    $("#qgo").onclick=async()=>{
      const raw=$$(".qo").map(i=>i.value.trim()),ans=+$('input[name=qa]:checked').value;
      const keep=raw.map((o,k)=>[o,k]).filter(x=>x[0]);const a=keep.findIndex(x=>x[1]===ans);
      if(!$("#qq").value.trim())return $("#qerr").textContent="Напишите вопрос.";
      if(keep.length<2)return $("#qerr").textContent="Нужно хотя бы два варианта ответа.";
      if(a<0)return $("#qerr").textContent="Отмеченный верный вариант пустой.";
      try{await api("cqAdd",{cls:$("#qc").value,q:$("#qq").value.trim(),stem:$("#qs").value.trim(),opts:keep.map(x=>x[0]),ans:a,rule:$("#qr").value.trim()});toast("CheckBold","Вопрос добавлен");backTo("tasks");}
      catch(e){$("#qerr").textContent=authErr(e);}
    };
  });
}

/* ── 4. Работы: проверка сочинений и пробников ── */
SCREENS.works=async function(){
  $("#screen").innerHTML=`<div class="hero" style="grid-template-columns:96px minmax(0,1fr);align-items:center"><img class="slv" src="${IMG("think")}" alt=""><div><h1 style="margin:0">Работы</h1><p class="mini">ИИ проверяет первым, последнее слово за вами</p></div></div><div id="wBody"><p class="mini">Загружаю…</p></div>`;
  let list;try{[list]=await Promise.all([api("works").then(r=>r.list),loadStudents()]);}catch(e){return tErr($("#wBody"),e);}
  if(TAB!=="works")return;
  TD.wf=TD.wf||"wait";
  const draw=()=>{
    const L=list.filter(w=>(TD.cls==="all"||w.cls===TD.cls)&&(TD.wf==="all"||!w.teacher));
    const waitN=list.filter(w=>!w.teacher&&(TD.cls==="all"||w.cls===TD.cls)).length;
    $("#wBody").innerHTML=`${clsChips()}<div class="chips"><button class="chip ${TD.wf==="wait"?"p":""}" data-f="wait">Ждут проверки · ${waitN}</button><button class="chip ${TD.wf==="all"?"p":""}" data-f="all">Все</button></div>
     ${L.length?L.map((w,i)=>`<button class="hwc" data-w="${i}"><span class="ti" style="background:${w.kind==="exam"?"var(--plum)":"var(--sky)"}">${ico(w.kind==="exam"?"ExamFill":"NotebookFill")}</span>
       <span class="spacer"><b>${esc(w.name)}</b><small>${esc(w.title)} · ${fmtDT(w.t)}</small><small>ИИ: ${w.total} из ${w.max}${w.teacher?` · ваша оценка: ${w.teacher.total}`:""}</small></span>${w.teacher?`<span class="chip g">✓</span>`:ico("CaretRightBold")}</button>`).join("")
       :`<div class="card"><p class="mini">${TD.wf==="wait"?"Всё проверено.":"Работ пока нет."} Сюда попадают сочинения из конструктора и полные пробники учеников.</p></div>`}`;
    wireChips(draw);
    $$("[data-f]").forEach(b=>b.onclick=()=>{TD.wf=b.dataset.f;draw();});
    $$("[data-w]").forEach(b=>b.onclick=()=>reviewWork(L[+b.dataset.w].key,()=>go("works")));
  };
  draw();
};
async function reviewWork(key,back){
  focusView(()=>{$("#screen").innerHTML=`<p class="mini" style="padding:30px;text-align:center">Загружаю работу…</p>`;});
  let w;try{w=(await api("work",{key})).work;}catch(e){toast("XBold","Не открылось",authErr(e),"var(--coral)");return back();}
  const base=w.teacher?.crit?.length?w.teacher.crit:w.crit||[],V=base.map(c=>+c[2]||0),test=+w.test||0;
  const total=()=>test+V.reduce((a,b)=>a+b,0);
  $("#screen").innerHTML=`<div class="lhead"><button class="x" id="x" aria-label="Закрыть">${ico("XBold")}</button><b>${esc(w.name)}: ${esc(w.title)}</b></div>
   <p class="mini">${fmtDT(w.t)}${w.question?` · ${esc(w.question)}`:""}</p>
   ${w.izl?`<h3>Изложение · ${words(w.izl).length} сл.</h3><div class="card wtext">${esc(w.izl)}</div>`:""}
   <h3>${w.kind==="exam"?"Сочинение":"Текст"} · ${words(w.text).length} сл.</h3><div class="card wtext">${esc(w.text||"(пусто)")}</div>
   <h3>Оценка по критериям</h3>
   <div class="card"><p class="mini" style="margin:0 0 8px">Сначала стоят баллы ИИ, их можно поправить.${w.kind==="exam"?` Тестовая часть: ${test} из 11.`:""}</p>
    ${base.map(([c,t,v,m],i)=>`<div class="srow"><span><b>${esc(c)}</b> ${esc(t)} <span class="mini">ИИ: ${w.crit?.[i]?.[2]??"—"}</span></span><select data-i="${i}" style="width:auto" aria-label="${esc(c)}">${Array.from({length:m+1},(_,k)=>`<option ${k===V[i]?"selected":""}>${k}</option>`).join("")}</select></div>`).join("")}
    <div class="row" style="margin-top:10px"><h3 class="spacer" style="margin:0">Итого: <span id="rt">${total()}</span> из ${w.max}</h3></div>
    <label class="f" for="rc">Комментарий ученику</label><textarea id="rc" maxlength="2000" style="min-height:90px" placeholder="Что получилось и что исправить">${esc(w.teacher?.comment||"")}</textarea>
    <p class="aerr" id="rerr"></p><button class="btn" id="rgo" style="width:100%">${w.teacher?"Обновить оценку":"Поставить оценку"}</button></div>`;
  $$("select[data-i]").forEach(s=>s.onchange=()=>{V[+s.dataset.i]=+s.value;$("#rt").textContent=total();});
  $("#x").onclick=back;
  $("#rgo").onclick=async()=>{
    $("#rgo").disabled=true;
    try{await api("review",{key,total:total(),crit:base.map((c,i)=>[c[0],c[1],V[i],c[3]]),comment:$("#rc").value.trim()});toast("CheckBold","Оценка отправлена ученику");back();}
    catch(e){$("#rerr").textContent=authErr(e);$("#rgo").disabled=false;}
  };
}

/* ── 5. Профиль учителя: классы, выгрузка, режим ученика ── */
async function teacherMe(){
  $("#screen").innerHTML=`${accountCard()}
   <h2>Классы и коды</h2><div class="card" id="clsBox"><p class="mini">Загружаю…</p></div>
   <h2>Выгрузка</h2><div class="card"><p class="mini" style="margin-top:0">Красиво оформленная таблица Excel: ученики, баллы, активность, пробники и точность по темам.</p><button class="btn sm" id="csv">${ico("ListChecksFill")} Скачать Excel</button></div>
   <h2>Режим ученика</h2><div class="card"><p class="mini" style="margin-top:0">Пройдите задания так, как их видят ученики. Ваш прогресс не попадает в списки класса.</p><button class="btn sm ghost" id="asStu">${ico("SmileyFill")} Пройти как ученик</button></div>`;
  accountWire();
  let list;try{list=await loadStudents(true);}catch(e){$("#clsBox").innerHTML=`<p class="mini">${esc(authErr(e))}</p>`;return;}
  if(TAB!=="me")return;
  const counts=c=>list.filter(s=>s.cls===c).length;
  const drawCls=()=>{$("#clsBox").innerHTML=`${TD.classes.map(c=>`<div class="cls-row"><div class="spacer"><b>${esc(c.name)}</b><span class="mini">${counts(c.code)} ${ruPlural(counts(c.code),"ученик","ученика","учеников")}</span></div><button class="codebtn" data-code="${esc(c.code)}" aria-label="Скопировать код ${esc(c.code)}">${esc(c.code)} ${ico("CopyFill")}</button><button class="x" data-ren="${esc(c.code)}" aria-label="Переименовать">${ico("PencilSimpleFill")}</button></div>`).join("")}
    <div class="row" style="gap:8px;margin-top:10px;flex-wrap:nowrap"><input type="text" id="ncls" maxlength="40" placeholder="Название, например 9Б"><button class="btn sm" id="addCls" style="flex:none;white-space:nowrap">Создать</button></div>
    <p class="mini" style="margin:8px 0 0">Ученик вводит код при регистрации и попадает в этот класс.</p>`;
    $$("[data-code]").forEach(b=>b.onclick=async()=>{try{await navigator.clipboard.writeText(b.dataset.code);toast("CopyFill","Код скопирован",b.dataset.code);}catch(e){toast("CopyFill",b.dataset.code,"запишите код");}});
    $$("[data-ren]").forEach(b=>b.onclick=async()=>{const c=TD.classes.find(x=>x.code===b.dataset.ren);
      const inp=$("#ncls");inp.value=c.name;inp.focus();$("#addCls").textContent="Переименовать";$("#addCls").dataset.ren=c.code;});
    $("#addCls").onclick=async()=>{const name=$("#ncls").value.trim();if(!name)return;
      try{const ren=$("#addCls").dataset.ren;const r=ren?await api("classRename",{code:ren,name}):await api("classAdd",{name});TD.classes=r.classes;toast("CheckBold",ren?"Класс переименован":`Класс создан, код ${r.class.code}`);drawCls();}
      catch(e){toast("XBold","Не получилось",authErr(e),"var(--coral)");}};
  };
  drawCls();
  $("#csv").onclick=async e=>{const b=e.currentTarget;b.disabled=true;try{await exportXlsx(list);}finally{b.disabled=false;}};
  $("#asStu").onclick=()=>{S.asStudent=true;save();go("home");toast("SmileyFill","Режим ученика","вернуться можно в профиле");};
}

/* ── выгрузка в Excel: шапка с логотипом, плитки-итоги, таблица с цветовой шкалой ── */
async function exportXlsx(list){
  const L=list.filter(inCls).slice().sort((a,b)=>String(a.name).localeCompare(String(b.name),"ru"));
  const now=new Date(),dateTxt=now.toLocaleDateString("ru-RU",{day:"numeric",month:"long",year:"numeric"}),timeTxt=now.toLocaleTimeString("ru-RU",{hour:"2-digit",minute:"2-digit"});
  const clsLabel=TD.cls==="all"?(TD.classes.length>1?"Все классы":clsName(TD.classes[0]?.code)):clsName(TD.cls);
  const teacher=SESSION?.user?.name||"";
  let logo=null;try{const r=await fetch("img/icon.png",{cache:"force-cache"});if(r.ok)logo=new Uint8Array(await r.arrayBuffer());}catch(e){}
  const G="4FA83B",GD="3A8429",GS="E8F3DF",ZEB="F4F9F0",LINE="D5E3CB",HON="EFAE1E",INK="2B2B2B",MUT="6B7A63";
  const bk=XL.book({title:"Словик: отчёт по классу"});
  const NC=24;  // колонок в таблице класса

  const banner=(sh,lastCol,title,sub)=>{
    sh.rowH[0]=42;sh.rowH[1]=24;sh.rowH[2]=5;sh.rowH[3]=12;
    sh.set(0,0,null,{bg:G});sh.set(1,0,null,{bg:G});
    sh.band(0,1,lastCol,title,{b:1,sz:22,c:"FFFFFF",bg:G,ind:1});
    sh.band(1,1,lastCol,sub,{sz:11,c:"E8F3DF",bg:G,ind:1});
    sh.band(2,0,lastCol,null,{bg:HON});
    sh.logo={col:0,row:0,dx:Math.round((sh.cols[0]*7+5-66)/2),dy:9,w:66,h:66};
  };
  const head={b:1,c:"FFFFFF",bg:GD,h:"center",wrap:1,bl:["thin","FFFFFF"],br:["thin","FFFFFF"]};

  /* лист 1: класс */
  const s1=bk.sheet("Класс");
  s1.cols=[30,38,17,9,9,14,18,12,12,24,...TOPIC_SHORT.map(()=>13)];
  banner(s1,NC-1,"Словик · отчёт по классу",`${clsLabel}  ·  учеников: ${L.length}${teacher?`  ·  учитель: ${teacher}`:""}  ·  выгружено ${dateTxt}, ${timeTxt}`);

  const topAvg=TOPIC_SHORT.map((_,i)=>{const v=L.map(s=>s.topics?.[i]?.[1]).filter(x=>x!=null);return v.length?v.reduce((a,b)=>a+b,0)/v.length:null;});
  const known=topAvg.map((m,i)=>[i,m]).filter(x=>x[1]!=null).sort((a,b)=>a[1]-b[1]);
  const allAvg=known.length?known.reduce((a,x)=>a+x[1],0)/known.length:null;
  const act7=L.filter(s=>s.t&&Date.now()-s.t<7*864e5).length;
  const fcs=L.filter(s=>s.forecast).map(s=>(s.forecast[0]+s.forecast[1])/2),fcAvg=fcs.length?fcs.reduce((a,b)=>a+b,0)/fcs.length:null;
  const tiles=[[0,1,"Учеников",L.length],[2,6,"Занимались за 7 дней",`${act7} из ${L.length}`],[7,9,"Средняя точность по темам",allAvg==null?"—":Math.round(allAvg*100)+"%"],
    [10,13,"Слабее всего",known.length?`${TOPIC_SHORT[known[0][0]]} · ${Math.round(known[0][1]*100)}%`:"—"],[14,17,"Сильнее всего",known.length?`${TOPIC_SHORT[known[known.length-1][0]]} · ${Math.round(known[known.length-1][1]*100)}%`:"—"],
    [18,NC-1,"Ожидаемая оценка на ОГЭ",fcAvg==null?"—":String(gradeOf(Math.round(fcAvg))[1])]];
  s1.rowH[4]=18;s1.rowH[5]=36;s1.rowH[6]=12;
  tiles.forEach(([a,b,lab,val])=>{
    s1.band(4,a,b,lab,{sz:9,c:MUT,bg:GS,h:"center",v:"bottom",bl:["thick","FFFFFF"],br:["thick","FFFFFF"]});
    s1.band(5,a,b,val,{b:1,sz:18,c:GD,bg:GS,h:"center",bl:["thick","FFFFFF"],br:["thick","FFFFFF"],bb:["medium",G]});
  });

  const HR=7;s1.rowH[HR]=40;
  ["Ученик","Почта","Класс","Баллы","Стрик","Последнее занятие","Статус","Активных дней за 30","Прогноз оценки","Последние пробники",...TOPIC_SHORT].forEach((t,c)=>s1.set(HR,c,t,head));
  const d30=new Date();d30.setDate(d30.getDate()-30);const from=dkey(d30);
  L.forEach((s,i)=>{
    const r=HR+1+i,bg=i%2?ZEB:"FFFFFF",bb=["thin",LINE],base={bg,bb,v:"center"},ctr={...base,h:"center"};
    s1.rowH[r]=24;
    const days=s.t?Math.floor((Date.now()-s.t)/864e5):null;
    const [stTxt,stBg,stC]=days==null?["Не заходил","FCE6DD","B53E1A"]:days<=1?["Занимается","DCEFD0",GD]:days<=6?["Был на неделе","FDF2D3","9A6B05"]:["Давно не заходил","FCE6DD","B53E1A"];
    s1.set(r,0,s.name,{...base,b:1,ind:1});s1.set(r,1,s.email,{...base,c:MUT,sz:10});s1.set(r,2,clsName(s.cls),ctr);
    s1.set(r,3,s.xp||0,{...ctr,b:1,fmt:"0"});s1.set(r,4,s.streak||0,{...ctr,fmt:"0"});
    s1.set(r,5,s.t?new Date(s.t).toLocaleDateString("ru-RU"):"—",ctr);
    s1.set(r,6,stTxt,{...ctr,b:1,c:stC,bg:stBg,bb});
    s1.set(r,7,(s.days||[]).filter(x=>x>=from).length,{...ctr,fmt:"0"});
    s1.set(r,8,s.forecast?`${gradeOf(s.forecast[0])[1]}–${gradeOf(s.forecast[1])[1]}`:"—",ctr);
    s1.set(r,9,(s.exams||[]).slice(-5).map(e=>`${e.s}/${e.full?38:11}`).join("  ")||"—",{...ctr,sz:10});
    TOPIC_SHORT.forEach((_,k)=>{const m=s.topics?.[k]?.[1];m==null?s1.set(r,10+k,"—",{...ctr,c:"A5B09D"}):s1.set(r,10+k,m,{...ctr,fmt:"0%",b:1});});
  });
  const last=HR+L.length;
  if(!L.length){s1.band(HR+1,0,NC-1,"Пока нет учеников. Раздайте им код класса из профиля.",{c:MUT,h:"center",i:1});s1.rowH[HR+1]=34;}
  else s1.cf.push({ref:`${XL.ref(HR+1,10)}:${XL.ref(last,NC-1)}`});
  s1.band(last+2,0,NC-1,"Цвет точности по темам: от красного (слабо) через жёлтый к зелёному (уверенно). Прогноз считается по тренировкам и пробникам ученика.",{i:1,sz:9,c:MUT});
  s1.freeze={x:1,y:HR+1};

  /* лист 2: пробники */
  const s2=bk.sheet("Пробники");s2.tab=HON;s2.landscape=false;
  s2.cols=[30,17,14,22,10,12,14];
  banner(s2,6,"Словик · пробники",`${clsLabel}  ·  выгружено ${dateTxt}`);
  s2.rowH[4]=40;
  ["Ученик","Класс","Дата","Вид","Баллы","Максимум","Результат"].forEach((t,c)=>s2.set(4,c,t,head));
  let r2=5,i2=0;
  L.forEach(s=>(s.exams||[]).forEach(e=>{
    const mx=e.full?38:11,bg=i2++%2?ZEB:"FFFFFF",bb=["thin",LINE],base={bg,bb,v:"center"},ctr={...base,h:"center"};
    s2.rowH[r2]=22;
    s2.set(r2,0,s.name,{...base,b:1,ind:1});s2.set(r2,1,clsName(s.cls),ctr);s2.set(r2,2,e.d||"—",ctr);s2.set(r2,3,e.full?"Полный вариант":"Тестовая часть",ctr);
    s2.set(r2,4,e.s,{...ctr,b:1,fmt:"0"});s2.set(r2,5,mx,{...ctr,fmt:"0"});s2.set(r2,6,e.s/mx,{...ctr,fmt:"0%",b:1});r2++;
  }));
  if(r2===5){s2.band(5,0,6,"Пробники пока никто не проходил.",{c:MUT,h:"center",i:1});s2.rowH[5]=34;}
  else{s2.cf.push({ref:`G6:G${r2}`});s2.freeze={y:5};}

  const blob=await bk.build(logo);
  const safe=String(clsLabel).replace(/[^\p{L}\p{N} .-]/gu,"").trim()||"класс";
  XL.download(blob,`Словик - ${safe} - ${dkey()}.xlsx`);
  toast("CheckBold","Таблица скачана","откройте в Excel, Numbers или Google Таблицах");
}
