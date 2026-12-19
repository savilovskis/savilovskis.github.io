/* ═══════════ Словик: класс глазами ученика ═══════════
   Задания от учителя, выполнение с отчётом, отправка работ на проверку,
   сообщения и комментарии учителя, страница отчёта для родителей. */

let CLS=null;   // {hw,cq,inbox,subs,cls}
const fmtDate=t=>new Date(t).toLocaleDateString("ru-RU",{day:"numeric",month:"short"});
const fmtDT=t=>new Date(t).toLocaleString("ru-RU",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"});

const HW_TRAINERS=[["comma","Запятые",()=>tComma()],["base","Грамматическая основа",()=>tBase()],["morph","Состав слова",()=>tMorph()],
 ["nn","Н и НН",()=>tSwipe("nn")],["ne","НЕ слитно и раздельно",()=>tSwipe("ne")],["finderr","Найди ошибку",()=>tFindErr()],
 ["dict","Мини-диктант",()=>tDictation()],["vocab","Словарные слова",()=>tVocab()],["stress","Ударения",()=>tStress()],
 ["compress","Сжатие текста",()=>tCompress()],["pause","Паузы и логические ударения",()=>tPause()],["essay","Сочинение (конструктор)",()=>tEssay()]];
const HW_KIND={topic:["Урок","BookOpenFill","var(--green)"],trainer:["Тренажёр","PuzzlePieceFill","var(--sky)"],exam:["Пробник","ExamFill","var(--plum)"],
 oral:["Собеседование","MicrophoneFill","var(--coral)"],custom:["Вопросы учителя","ChatCircleTextFill","var(--honey)"]};
function hwTitle(h){
  if(h.title)return h.title;
  if(h.kind==="topic")return MODULES.find(m=>m.id===h.ref)?.title||"Урок";
  if(h.kind==="trainer")return HW_TRAINERS.find(t=>t[0]===h.ref)?.[1]||"Тренажёр";
  if(h.kind==="exam")return (h.ref!==""&&EXAMS[+h.ref]?EXAMS[+h.ref].title:"Пробник")+(h.full?", полный":", тест");
  if(h.kind==="oral")return h.ref!==""&&ORAL_SETS[+h.ref]?`Собеседование: ${ORAL_SETS[+h.ref].hero}`:"Собеседование";
  return "Вопросы учителя";
}

async function loadMine(){
  if(!serverMode()||!SESSION||teacherView())return;
  try{CLS=await api("mine");}catch(e){return;}
  if(TAB==="home")renderClassBox();
}

/* блок на главной */
function renderClassBox(){
  const box=$("#classBox");if(!box||!CLS||teacherView())return;
  const now=Date.now(),seenT=S.inboxSeen||0;
  const unread=(CLS.inbox||[]).filter(m=>m.t>seenT).reverse();
  const hw=(CLS.hw||[]).filter(h=>!h.due||h.due>now-3*864e5||!h.mine).sort((a,b)=>(a.due||9e15)-(b.due||9e15));
  const cqN=(CLS.cq||[]).length;
  if(!unread.length&&!hw.length&&!cqN){box.innerHTML="";return;}
  const msgIco={praise:["StarFill","var(--green)"],nudge:["BellFill","var(--honey)"],note:["ChatCircleTextFill","var(--sky)"],review:["NotebookFill","var(--plum)"]};
  box.innerHTML=`
   ${unread.length?`<div class="card inbox enter">${unread.slice(0,4).map(m=>{const [i,c]=msgIco[m.kind]||msgIco.note;
     return `<div class="msg"><span class="ti" style="background:${c}">${ico(i)}</span><div><b>${m.kind==="review"?`Учитель проверил: ${esc(m.title)} — ${m.total} из ${m.max}`:m.kind==="praise"?"Учитель тебя похвалил":m.kind==="nudge"?"Учитель напоминает":"Сообщение от учителя"}</b>
       ${m.text?`<p>${esc(m.text)}</p>`:""}${m.kind==="review"?`<button class="linkbtn" data-work="${esc(m.key)}">Открыть работу ${ico("CaretRightBold")}</button>`:""}<span class="mini">${esc(m.from||"")} · ${fmtDT(m.t)}</span></div></div>`;}).join("")}
     <button class="btn ghost sm" id="inboxOk">Понятно</button></div>`:""}
   ${hw.length||cqN?`<h2 style="margin-top:6px">${ico("ListChecksFill")} Задания от учителя</h2>`:""}
   ${hw.map(h=>{const [kn,i,c]=HW_KIND[h.kind]||HW_KIND.topic,late=h.due&&h.due<now,wait=h.start&&h.start>now,m=h.mine;
     return `<button class="hwc ${m?"done":""}" data-hw="${esc(h.id)}" ${wait?"disabled":""}>
       <span class="ti" style="background:${c}">${ico(m?"CheckBold":i)}</span>
       <span class="spacer"><b>${esc(hwTitle(h))}</b><small>${kn}${h.kind==="topic"||h.kind==="custom"?` · ${h.n} вопросов`:""}${h.kind==="exam"&&!h.full?` · ${h.minutes} мин`:""}</small>
        <small>${wait?`${ico("ClockCountdownFill")} начнётся ${fmtDT(h.start)}`:m?`Сделано: ${m.score} из ${m.max}${m.tries>1?` · попыток ${m.tries}`:""}`:h.due?`${late?"Срок прошёл":"Сдать до"} ${fmtDate(h.due)}`:"Без срока"}</small></span>
       ${m?`<span class="chip g">${Math.round(m.score/(m.max||1)*100)}%</span>`:late?`<span class="chip c">долг</span>`:ico("CaretRightBold")}</button>`;}).join("")}
   ${cqN&&!hw.some(h=>h.kind==="custom")?`<button class="hwc" id="cqAll"><span class="ti" style="background:var(--honey)">${ico("ChatCircleTextFill")}</span><span class="spacer"><b>Вопросы от учителя</b><small>${cqN} ${ruPlural(cqN,"вопрос","вопроса","вопросов")} для тренировки</small></span>${ico("CaretRightBold")}</button>`:""}`;
  $("#inboxOk")&&($("#inboxOk").onclick=()=>{S.inboxSeen=Math.max(...CLS.inbox.map(m=>m.t));save();renderClassBox();});
  $$("[data-work]",box).forEach(b=>b.onclick=()=>openWork(b.dataset.work));
  $$("[data-hw]",box).forEach(b=>b.onclick=()=>hwStart(CLS.hw.find(h=>h.id===b.dataset.hw)));
  $("#cqAll")&&($("#cqAll").onclick=()=>runCustom(CLS.cq.length,null));
}

/* запуск задания */
async function hwStart(h){
  if(!h)return;sTap();
  if(h.start&&h.start>Date.now())return toast("ClockCountdownFill","Ещё рано",`Начало ${fmtDT(h.start)}`,"var(--honey)");
  if(h.mine&&!await ask("Пройти ещё раз?",`Сейчас засчитано ${h.mine.score} из ${h.mine.max}. Учитель увидит лучшую попытку.`,[["Отмена","ghost",false],["Ещё раз","",true]]))return;
  const set=()=>{HW={id:h.id,kind:h.kind,ref:h.ref};};
  if(h.kind==="topic"){const m=MODULES.find(x=>x.id===h.ref);if(!m)return;
    runQuiz({title:hwTitle(h),items:fresh("mod_"+m.id,m.questions.map((q,qi)=>({q,mid:m.id,qi})),h.n,x=>String(x.qi)),module:m,onEnd:r=>hwFinish(r.right,r.n)});set();return;}
  if(h.kind==="custom"){runCustom(h.n,h);return;}
  if(h.kind==="trainer"){const t=HW_TRAINERS.find(x=>x[0]===h.ref);if(!t)return;t[2]();set();return;}
  if(h.kind==="exam"){const k=h.ref!==""&&EXAMS[+h.ref]?+h.ref:freshIdx("exam",EXAMS.length);
    await startExam(k,!!h.full,h.minutes||30);if(S.drafts.exam&&S.drafts.exam.id===EXAMS[k].id){S.drafts.exam.hw=h.id;save();}return;}
  if(h.kind==="oral"){const k=h.ref!==""&&ORAL_SETS[+h.ref]?+h.ref:freshIdx("oral",ORAL_SETS.length);oralRun(ORAL_SETS[k],"full");set();return;}
}
function runCustom(n,h){
  const qs=(CLS?.cq||[]).map(q=>({kind:"От учителя",q:q.q,...(q.stem?{stem:q.stem}:{}),opts:q.opts,a:q.a,hint:q.hint||"Подумай ещё раз.",rule:q.rule||"Правильный ответ отмечен зелёным."}));
  if(!qs.length)return toast("ChatCircleTextFill","Учитель ещё не добавил вопросы");
  runQuiz({title:h?hwTitle(h):"Вопросы от учителя",items:fresh("cq",qs,Math.min(n||10,qs.length),x=>x.q).map((q,qi)=>({q,mid:"cq",qi})),onEnd:r=>{if(h)hwReport(h.id,r.right,r.n);}});
}
function hwFinish(score,max){if(!HW)return;const id=HW.id;HW=null;hwReport(id,score,max);}
async function hwReport(id,score,max){
  if(!serverMode()||!SESSION)return;
  try{await api("hwDone",{id,score,max});toast("ListChecksFill","Задание сдано учителю",`${score} из ${max}`);loadMine();}
  catch(e){toast("XBold","Не удалось отправить результат","попробуй ещё раз позже","var(--coral)");}
}

/* работы на проверку учителю */
async function sendWork(w){
  if(!serverMode()||!SESSION||teacherView())return;
  try{await api("submit",w);toast("NotebookFill","Работа отправлена учителю","он сможет поставить свою оценку","var(--plum)");}catch(e){}
}
async function openWork(key){
  focusView(()=>{$("#screen").innerHTML=`<p class="mini" style="padding:30px;text-align:center">Загружаю работу…</p>`;});
  try{
    const {work:w}=await api("work",{key});
    const teacher=w.teacher;
    $("#screen").innerHTML=`<div class="lhead"><button class="x" id="x" aria-label="Закрыть">${ico("XBold")}</button><b>${esc(w.title)}</b></div>
     <div class="card"><div class="row"><h3 class="spacer">${teacher?`Оценка учителя: ${teacher.total} из ${w.max}`:`Оценка ИИ: ${w.total} из ${w.max}`}</h3>${teacher?`<span class="chip g">проверено</span>`:`<span class="chip">ждёт проверки</span>`}</div>
      ${teacher?.comment?`<div class="ai"><div class="h">${ico("ChatCircleTextFill")} ${esc(teacher.by||"Учитель")}</div><span>${esc(teacher.comment)}</span></div>`:""}
      ${critTable(w.crit,teacher?.crit)}</div>
     ${w.question?`<p class="mini" style="margin-top:12px"><b>Вопрос:</b> ${esc(w.question)}</p>`:""}
     ${w.izl?`<h3>Изложение</h3><div class="card wtext">${esc(w.izl)}</div>`:""}
     <h3>${w.kind==="exam"?"Сочинение":"Текст работы"}</h3><div class="card wtext">${esc(w.text||"(пусто)")}</div>`;
    $("#x").onclick=()=>backTo(TAB);
  }catch(e){toast("XBold","Работа не открылась",authErr(e),"var(--coral)");backTo(TAB);}
}
function critTable(ai,tc){
  if(!ai?.length)return "";
  return `<div class="score" style="margin-top:10px">${ai.map(([c,t,v,m],i)=>{const tv=tc?.[i]?.[2];
    return `<div class="srow"><span><b>${esc(c)}</b> ${esc(t)}</span><b>${tv!=null&&tv!==v?`<s class="mini">${v}</s> ${tv}`:v}/${m}</b></div>`;}).join("")}</div>`;
}

/* отчёт для родителей (по ссылке, без входа) */
async function showReport(rt){
  document.body.classList.add("focus");
  $("#screen").innerHTML=`<p class="mini" style="padding:40px;text-align:center">Загружаю отчёт…</p>`;
  try{
    const r=await api("report",{rt}),s=r.seen||{},today=dkey();
    const days=new Set(s.days||[]),cal=Array.from({length:28},(_,i)=>{const d=new Date();d.setDate(d.getDate()-27+i);return dkey(d);});
    const active=cal.filter(d=>days.has(d)).length;
    const tops=(s.topics||[]).filter(t=>t[1]!=null).sort((a,b)=>b[1]-a[1]);
    $("#screen").innerHTML=`<div class="report">
     <div class="row" style="flex-wrap:nowrap;gap:14px;margin-bottom:10px"><img src="${IMG("glasses")}" alt="" style="width:76px"><div><h1 style="margin:0">${esc(r.name)}</h1><p class="mini">Отчёт о подготовке к ОГЭ по русскому языку · ${new Date().toLocaleDateString("ru-RU")}</p></div></div>
     <div class="grid3">
      <div class="card stat"><span class="mini">Занимался за 4 недели</span><b>${active} ${ruPlural(active,"день","дня","дней")}</b></div>
      <div class="card stat"><span class="mini">Стрик сейчас</span><b>${s.streak||0}</b></div>
      <div class="card stat"><span class="mini">Прогноз оценки</span><b>${s.forecast?`${gradeOf(s.forecast[0])[1]}–${gradeOf(s.forecast[1])[1]}`:"—"}</b></div>
     </div>
     <h3>Активность</h3><div class="cal">${cal.map(d=>`<i class="${days.has(d)?"on":""} ${d===today?"now":""}" title="${d}"></i>`).join("")}</div>
     <h3>Пробные экзамены</h3>${(s.exams||[]).length?`<div class="card">${s.exams.slice(-6).reverse().map(e=>`<div class="srow"><span>${esc(e.d||"")} · ${e.full?"полный пробник":"тестовая часть"}</span><b>${e.s} из ${e.full?38:11}</b></div>`).join("")}</div>`:`<p class="mini">Пока не проходил.</p>`}
     ${tops.length?`<h3>Сильные и слабые темы</h3><div class="card">${tops.map(([t,m])=>`<div class="srow"><span>${esc(t)}</span><b style="color:${mColor(m)}">${Math.round(m*100)}%</b><div class="bar"><i style="width:${m*100}%;background:${mColor(m)}"></i></div></div>`).join("")}</div>`:""}
     <h3>Задания учителя</h3><p>Сделано ${r.hw.done} из ${r.hw.total}.</p>
     ${(r.subs||[]).length?`<h3>Сочинения и пробники</h3><div class="card">${r.subs.slice().reverse().map(w=>`<div class="srow"><span>${esc(w.title)} · ${fmtDate(w.t)}</span><b>${w.total} из ${w.max}${w.checked?" ✓":""}</b></div>`).join("")}</div><p class="mini">✓ — оценка проверена учителем.</p>`:""}
     <p class="mini" style="margin-top:20px">Ссылка действует до ${new Date(r.until).toLocaleDateString("ru-RU")}. Данные обновляются, когда ученик занимается в Словике.</p></div>`;
  }catch(e){$("#screen").innerHTML=`<div style="text-align:center;padding:40px"><img src="${IMG("confused")}" alt="" style="width:140px;margin:auto"><h2>Ссылка не работает</h2><p class="mini">Возможно, срок её действия закончился. Попросите учителя прислать новую.</p></div>`;}
}
