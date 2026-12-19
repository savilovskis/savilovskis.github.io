/* ═══════════ Пробный ОГЭ 2027: 3 части, 235 минут, 38 баллов ═══════════ */

const SCALE=[[33,5,"var(--green)","Отлично"],[26,4,"var(--sky)","Хорошо"],[15,3,"var(--honey)","Удовлетворительно"],[0,2,"var(--coral)","Нужно подтянуть"]];
const gradeOf=s=>SCALE.find(x=>s>=x[0]);
const normA=s=>String(s||"").toLowerCase().replace(/ё/g,"е").replace(/[^а-я0-9 ]/g,"").replace(/\s+/g," ").trim();
function taskOk(t,a){
  if(a==null)return false;
  if(t.type==="multi"){return a.length>0&&[...a].sort().join()===[...t.a].sort().join();}
  if(t.type==="single")return a===t.a;
  if(t.digits)return normA(a).replace(/\D/g,"").split("").sort().join("")===t.a[0].split("").sort().join("");
  return t.a.some(v=>normA(v)===normA(a));
}

SCREENS.exam=function(){
  const hist=S.exams.slice(-5).reverse(),dr=S.drafts.exam;
  $("#screen").innerHTML=`
   <h1>Пробный ОГЭ</h1>
   <p class="lede">Формат 2027 года: изложение, 11 заданий с кратким ответом и сочинение. Максимум 38 баллов.</p>
   ${dr?`<div class="warn">${ico("ClockCountdownFill")}<div class="spacer"><b>Пробник не закончен</b><br>${esc(EXAMS.find(e=>e.id===dr.id)?.title||"")}, осталось ${Math.max(0,Math.round((dr.end-Date.now())/60000))} мин</div><button class="btn sm honey" id="resume">Продолжить</button></div>`:""}
   <div class="card" style="background:var(--green);color:#fff;display:grid;grid-template-columns:minmax(0,1fr) 110px;gap:10px;align-items:center">
     <div><h3 style="font-size:20px">Полный пробник</h3><p style="font-size:14.5px">235 минут, как на экзамене. Изложение Словик читает вслух дважды, тест проверяется сразу, изложение и сочинение оценивает ИИ по критериям ФИПИ.</p>
      <button class="btn honey sm" id="full">${ico("PlayFill")} Начать</button></div>
     <img src="${IMG("pencil")}" alt="" class="bob" style="width:110px">
   </div>
   <div class="grid3" style="margin:14px 0">${[["Изложение","6"],["Тест 2–12","11"],["Сочинение","8"]].map(([t,p])=>`<div class="card" style="padding:12px;text-align:center"><b style="font-size:24px">${p}</b><div class="mini">${t}</div></div>`).join("")}</div>
   <p class="mini">Ещё 13 баллов дают за грамотность изложения и сочинения.</p>
   <h2>Только тестовая часть</h2>
   <div class="row"><select id="tmin" style="width:auto">${[[25,"25 минут"],[40,"40 минут"],[60,"60 минут"]].map(([v,l])=>`<option value="${v}">${l}</option>`).join("")}</select><button class="btn sky sm" id="quick">${ico("TimerFill")} Начать тест</button></div>
   <h2>Варианты</h2>
   ${EXAMS.map((e,k)=>{const p=S.exams.filter(r=>r.id===e.id).pop();return `<button class="tile" data-v="${k}" style="width:100%;margin-bottom:10px;grid-template-columns:minmax(0,1fr) auto;align-items:center">
     <span><b>${e.title}</b><br><small>Текст про ${esc(e.topic)} · изложение «${esc(e.izl.title)}»</small></span>${p?`<span class="chip ${p.full?"g":"s"}">${p.full?`${p.s}/38`:`${p.s}/11`}</span>`:ico("CaretRightBold")}</button>`;}).join("")}
   ${hist.length?`<h2>История</h2>${hist.map(r=>`<div class="card row" style="margin-bottom:8px;flex-wrap:nowrap"><span class="chip ${r.full?"g":"s"}">${r.full?"полный":"тест"}</span><b class="spacer">${esc(EXAMS.find(e=>e.id===r.id)?.title||"")}</b><span class="mini">${esc(r.d)}</span><b>${r.s}/${r.full?38:11}</b></div>`).join("")}`:""}
   <h2>Как считается отметка</h2>
   <div class="card">${SCALE.map(([min,g,c],k)=>`<div class="srow" style="padding:6px 0"><span><b style="display:inline-grid;place-items:center;width:30px;height:30px;border-radius:9px;background:${c};color:#fff;margin-right:8px">${g}</b>${k===0?"33–38":k===1?"26–32":k===2?"15–25":"0–14"} баллов</span></div>`).join("")}
   <p class="mini" style="margin-top:8px">Это шкала 2026 года. Шкалу на 38 баллов опубликуют перед экзаменом 2027 года. Для «4» и «5» на экзамене ещё нужны баллы за грамотность.</p></div>`;
  $("#full").onclick=()=>startExam(freshIdx("exam",EXAMS.length),true);
  $("#quick").onclick=()=>startExam(freshIdx("exam",EXAMS.length),false,+$("#tmin").value);
  $("#resume")&&($("#resume").onclick=()=>examRun());
  $$(".tile[data-v]").forEach(b=>b.onclick=async()=>{const full=await ask("Какой формат?","Полный пробник идёт 235 минут. Тестовая часть занимает 25 минут.",[["Только тест","sky",false],["Полный","",true]]);if(full===undefined)return;startExam(+b.dataset.v,full,25);});
};
async function startExam(k,full,min=25){
  if(S.drafts.exam&&!await ask("Начать заново?","Незаконченный пробник будет удалён.",[["Отмена","ghost",false],["Начать","",true]]))return;
  const ex=EXAMS[k];
  S.drafts.exam={id:ex.id,full,start:Date.now(),end:Date.now()+(full?235:min)*60000,ans:ex.tasks.map(t=>t.type==="multi"?[]:null),izl:"",notes:"",essay:"",part:full?"izl":"test",listen:0};
  save();examRun();
}

function examRun(){focusView(()=>{
  const D=S.drafts.exam,ex=EXAMS.find(e=>e.id===D.id);let timer=null;
  VIEW.cleanup=()=>{clearInterval(timer);stopSay();};
  const clock=()=>{const left=Math.max(0,Math.round((D.end-Date.now())/1000)),h=Math.floor(left/3600),m=Math.floor(left%3600/60),s=left%60;
    const c=$("#clk");if(c){c.textContent=(h?h+":":"")+String(m).padStart(h?2:1,"0")+":"+String(s).padStart(2,"0");c.classList.toggle("hot",left<=300);}
    if(left===300)toast("ClockCountdownFill","Осталось 5 минут","проверь пустые задания","var(--honey)");
    if(left<=0){clearInterval(timer);submit(true);}};
  const partsNav=()=>D.full?`<div class="parts">${[["izl","Изложение"],["test","Тест"],["essay","Сочинение"]].map(([k,t])=>`<button data-p="${k}" aria-current="${D.part===k}">${t}</button>`).join("")}</div>`:"";
  const shell=body=>{
    $("#screen").innerHTML=`<div class="lhead"><button class="x" id="x" aria-label="Выйти">${ico("XBold")}</button><b class="spacer">${esc(ex.title)}${D.full?" · полный пробник":" · тест"}</b><span class="clock" id="clk"></span></div>${partsNav()}${body}
     <div class="foot"><button class="btn" id="sub">Завершить и сдать</button></div>`;
    $("#x").onclick=async()=>{const r=await ask("Выйти из пробника?","Ответы сохранятся, время продолжит идти. Вернуться можно из раздела «Экзамен».",[["Остаться","",false],["Выйти","ghost",true]]);if(r)backTo("exam");};
    $$(".parts button").forEach(b=>b.onclick=()=>{D.part=b.dataset.p;save();stopSay();draw();scrollTo(0,0);});
    $("#sub").onclick=async()=>{const empty=D.ans.filter(a=>Array.isArray(a)?!a.length:!String(a??"").trim()).length;
      if(await ask("Сдать работу?",`${empty?`Пустых заданий: ${empty}. `:""}${D.full&&words(D.essay).length<70?"В сочинении меньше 70 слов. ":""}После сдачи изменить ответы нельзя.`,[["Вернуться","ghost",false],["Сдать","",true]]))submit(false);};
    clock();
  };
  const draw=()=>{({izl:drawIzl,test:drawTest,essay:drawEssay})[D.part]();};

  /* часть 1: изложение с озвучкой, два прослушивания (идея 14) */
  function drawIzl(){
    const I=ex.izl,n=words(D.izl).length;
    const phase=D.listen;   // 0 — не слушали, 1 — после первого, 2 — после второго
    shell(`<p class="qt">Часть 1. Сжатое изложение</p>
     <p class="mini">Прослушай текст два раза. Передай главное содержание каждой микротемы и всего текста в целом. Объём не менее 70 слов.</p>
     <div class="card" style="text-align:center;margin:12px 0">
      <button class="mic" id="play" style="background:var(--sky);box-shadow:0 6px 0 var(--sky-d)" aria-label="Слушать текст">${ico(phase>=2?"CheckBold":"HeadphonesFill")}</button>
      <b id="pst">${phase===0?"Первое прослушивание":phase===1?"Перерыв, потом второе прослушивание":"Текст прослушан дважды"}</b>
      <p class="mini" id="pmini">${canSay()?"Словик прочитает текст вслух":"Озвучка недоступна: текст покажется на 90 секунд"}</p><div id="shown"></div></div>
     <label class="f" for="notes">Черновик</label><textarea id="notes" style="min-height:90px" placeholder="Ключевые слова по абзацам">${esc(D.notes)}</textarea>
     <label class="f" for="izl">Изложение</label><textarea id="izl" style="min-height:220px">${esc(D.izl)}</textarea>
     <p class="mini" id="wc">${n} ${ruPlural(n,"слово","слова","слов")}${n<70?` · нужно не меньше 70`:""}</p>`);
    $("#notes").oninput=e=>{D.notes=e.target.value;save();};
    $("#izl").oninput=e=>{D.izl=e.target.value;save();const k=words(D.izl).length;$("#wc").textContent=`${k} ${ruPlural(k,"слово","слова","слов")}${k<70?" · нужно не меньше 70":""}`;};
    let pauseT=null;VIEW.cleanup=()=>{clearInterval(timer);clearInterval(pauseT);stopSay();};
    $("#play").onclick=async()=>{
      if(D.listen>=2)return toast("HeadphonesFill","Текст звучит только дважды","как на экзамене","var(--sky)");
      const b=$("#play");b.disabled=true;$("#pst").textContent=D.listen===0?"Слушай внимательно…":"Второе прослушивание…";
      if(canSay()){try{await say([I.title+"."].concat(I.text),{rate:.92});}catch(e){}}
      else{$("#shown").innerHTML=`<div class="etext" style="text-align:left">${I.text.map(p=>`<p>${esc(p)}</p>`).join("")}</div>`;await new Promise(r=>setTimeout(r,90000));$("#shown").innerHTML="";}
      D.listen++;save();b.disabled=false;
      if(D.listen===1){let left=300;$("#pst").textContent="Перерыв 5 минут: запиши ключевые слова";
        const tk=()=>{$("#pmini").textContent=`До второго прослушивания ${Math.floor(left/60)}:${String(left%60).padStart(2,"0")} · можно начать раньше`;};tk();
        pauseT=setInterval(()=>{left--;tk();if(left<=0){clearInterval(pauseT);$("#play").click();}},1000);
        b.onclick=()=>{clearInterval(pauseT);b.onclick=null;drawIzl();$("#play").click();};}
      else{$("#pst").textContent="Текст прослушан дважды";$("#pmini").textContent="Пиши изложение";b.innerHTML=ico("CheckBold");}
    };
  }
  /* часть 2: задания 2–12 */
  function drawTest(){
    shell(`<p class="qt">${D.full?"Часть 2. ":""}Задания 2–12</p><p class="mini">Прочитай текст и выполни задания.</p>
     <div class="etext">${ex.text.map((s,k)=>`<span class="n">(${k+1})</span> ${esc(s)}`).join(" ")}</div>
     ${ex.tasks.map((t,i)=>`<div class="etask"><p class="mini" style="font-weight:900">Задание ${t.n}</p><p style="font-weight:800;font-size:17px">${esc(t.q)}</p>
       ${t.stem?`<div class="stem" style="font-size:17px">${esc(t.stem)}</div>`:""}
       ${t.type==="text"?`<input type="text" data-i="${i}" value="${esc(D.ans[i]??"")}" inputmode="${t.digits?"numeric":"text"}" placeholder="${t.digits?"например: 134":"ответ"}" aria-label="Ответ на задание ${t.n}">`
        :`<div class="opts">${t.opts.map((o,k)=>`<button class="opt ${(t.type==="multi"?D.ans[i].includes(k):D.ans[i]===k)?"sel":""}" data-i="${i}" data-k="${k}">${k+1}) ${esc(o)}</button>`).join("")}</div>`}</div>`).join("")}`);
    $$("input[data-i]").forEach(inp=>inp.oninput=()=>{D.ans[+inp.dataset.i]=inp.value;save();});
    $$(".opt[data-i]").forEach(b=>b.onclick=()=>{const i=+b.dataset.i,k=+b.dataset.k,t=ex.tasks[i];
      if(t.type==="multi"){const a=D.ans[i],p=a.indexOf(k);p>-1?a.splice(p,1):a.push(k);b.classList.toggle("sel",p===-1);}
      else{D.ans[i]=k;$$(`.opt[data-i="${i}"]`).forEach(x=>x.classList.toggle("sel",x===b));}sTap();save();});
  }
  /* часть 3: сочинение 13 */
  function drawEssay(){
    const n=words(D.essay).length;
    shell(`<p class="qt">Часть 3. Сочинение</p>
     <div class="etext">${ex.text.map((s,k)=>`<span class="n">(${k+1})</span> ${esc(s)}`).join(" ")}</div>
     <div class="card" style="background:var(--plum-soft)"><b>${esc(ex.essay)}</b><p class="mini" style="margin:6px 0 0">Объём не менее 70 слов. Работа без опоры на текст не оценивается.</p></div>
     <label class="f" for="es">Сочинение</label><textarea id="es" style="min-height:260px">${esc(D.essay)}</textarea>
     <p class="mini" id="wc">${n} ${ruPlural(n,"слово","слова","слов")}</p>
     <p class="mini">Нужна помощь со структурой? Потренируйся в <b>конструкторе сочинения</b> во вкладке «Тренажёры».</p>`);
    $("#es").oninput=e=>{D.essay=e.target.value;save();const k=words(D.essay).length;$("#wc").textContent=`${k} ${ruPlural(k,"слово","слова","слов")}`;};
  }
  async function submit(byTime){
    clearInterval(timer);stopSay();
    const res=ex.tasks.map((t,i)=>taskOk(t,D.ans[i]));const test=res.filter(Boolean).length;
    ex.tasks.forEach((t,i)=>{rec("exam_"+t.n,res[i]);if(!res[i])addErr("exam",`Задание ${t.n}: ${t.q}`,fmtRight(t),t.rule);});
    const R={ex,D:JSON.parse(JSON.stringify(D)),res,test,byTime};
    S.drafts.exam=null;save();
    if(!D.full){S.exams.push({id:ex.id,s:test,full:false,d:new Date().toLocaleDateString("ru-RU")});save();addXP(test*4);return examResult(R);}
    $("#screen").innerHTML=`<div style="text-align:center;padding-top:30px"><img src="${IMG("glasses")}" class="bob" style="width:150px;margin:auto" alt=""><h2>${byTime?"Время вышло. ":""}Словик проверяет работу…</h2><p class="mini">Тест проверен сразу, изложение и сочинение оцениваются по критериям.</p></div>`;
    R.ai=null;
    if(aiOn()&&(words(D.izl).length>=70||words(D.essay).length>=70)){
      try{R.ai=await aiJSON(`${AI_TONE}\nТы эксперт ОГЭ-2027 по русскому языку. Оцени изложение и сочинение строго по критериям ФИПИ 2027.
Изложение (исходный текст, 3 микротемы: ${ex.izl.micro.join("; ")}):\n${ex.izl.text.join("\n")}
Изложение ученика:\n${D.izl||"(пусто)"}
ИК1 содержание 0-2 (все микротемы — 2, упущена одна — 1); ИК2 сжатие 0-3 (приёмы сжатия во всех микротемах — 3); ИК3 смысловая цельность и последовательность 0-1.
Текст для сочинения:\n${ex.text.join(" ")}\nВопрос: ${ex.essay}\nСочинение ученика:\n${D.essay||"(пусто)"}
СК1 ответ на вопрос 0-1; СК2 два примера из текста с пояснением к каждому 0-4; СК3 логичность 0-2; СК4 композиция 0-1. Если в сочинении меньше 70 слов или оно не по тексту, СК1-СК4 = 0. Если в изложении меньше 70 слов, ИК = 0.
Грамотность по изложению и сочинению вместе: ГК1 орфография 0-3, ГК2 пунктуация 0-3, ГК3 грамматика 0-3, ГК4 речь 0-2, ФК1 фактическая точность 0-2.
Верни JSON {"ik1":0,"ik2":0,"ik3":0,"ck1":0,"ck2":0,"ck3":0,"ck4":0,"gk1":0,"gk2":0,"gk3":0,"gk4":0,"fk1":0,"izl_comment":"2 предложения","essay_comment":"2-3 предложения","gram_comment":"2 предложения с примерами ошибок"}`,"grade");}catch(e){R.ai=null;R.aiErr=e?.code||e?.message||"ошибка";}
    }
    examResult(R);
  }
  timer=setInterval(clock,1000);draw();
});}
function fmtRight(t){if(t.type==="multi")return "ответ: "+t.a.map(k=>k+1).sort().join(", ");if(t.type==="single")return t.opts[t.a];return "ответ: "+t.a[0];}
function fmtMine(t,a){if(t.type==="multi")return a?.length?[...a].sort().map(k=>k+1).join(", "):"";if(t.type==="single")return a==null?"":t.opts[a];return String(a??"").trim();}

function examResult(R){focusView(()=>{
  const {ex,D,res,test}=R,full=D.full,ai=R.ai;
  const izlW=words(D.izl).length,esW=words(D.essay).length;
  const crit={izl:[["ИК1","Содержание",2,"ik1"],["ИК2","Сжатие",3,"ik2"],["ИК3","Цельность",1,"ik3"]],
   essay:[["СК1","Ответ на вопрос",1,"ck1"],["СК2","Примеры и пояснения",4,"ck2"],["СК3","Логичность",2,"ck3"],["СК4","Композиция",1,"ck4"]],
   gram:[["ГК1","Орфография",3,"gk1"],["ГК2","Пунктуация",3,"gk2"],["ГК3","Грамматика",3,"gk3"],["ГК4","Речь",2,"gk4"],["ФК1","Фактическая точность",2,"fk1"]]};
  const V={};Object.values(crit).flat().forEach(([c,t,m,k])=>V[k]=ai?clamp(+ai[k]||0,0,m):0);
  if(izlW<70)crit.izl.forEach(c=>V[c[3]]=0);if(esW<70)crit.essay.forEach(c=>V[c[3]]=0);
  if(izlW+esW<140)crit.gram.forEach(c=>V[c[3]]=0);
  const sum=g=>crit[g].reduce((s,c)=>s+V[c[3]],0);
  const draw=()=>{
    const total=test+(full?sum("izl")+sum("essay")+sum("gram"):0),gr=gradeOf(total);
    $("#top5").innerHTML=full?`<div class="mark pop" style="background:${gr[2]}">${gr[1]}</div><h2 style="text-align:center;margin-top:0">${total} из 38 · ${gr[3]}</h2><p class="mini" style="text-align:center">По шкале 2026 года, ориентировочно.</p>`
      :`<div class="mark pop" style="background:var(--sky)">${test}</div><h2 style="text-align:center;margin-top:0">${test} из 11 в тестовой части</h2>`;
    $$(".gsum").forEach(e=>e.textContent=sum(e.dataset.g));
    return total;
  };
  const block=(g,title,max,comment)=>`<div class="card" style="margin-top:12px"><div class="row"><h3>${title}: <span class="gsum" data-g="${g}"></span> из ${max}</h3><span class="spacer"></span>${ai?`<span class="chip p">${ico("RobotFill")} ИИ</span>`:`<span class="chip">самопроверка</span>`}</div>
     <div class="score">${crit[g].map(([c,t,m,k])=>`<div class="srow"><span><b>${c}</b> ${t}</span><select data-k="${k}" style="width:auto" aria-label="${c}">${Array.from({length:m+1},(_,v)=>`<option ${v===V[k]?"selected":""}>${v}</option>`).join("")}</select></div>`).join("")}</div>
     ${comment?`<div class="ai"><div class="h">${ico("RobotFill")} Комментарий</div><span class="cm" data-c="${esc(comment)}"></span></div>`:""}</div>`;
  $("#screen").innerHTML=`<div class="lhead"><button class="x" id="x" aria-label="Закрыть">${ico("XBold")}</button><b>${esc(ex.title)}: результат</b></div>
   <div id="top5"></div>
   ${full?`${!ai?`<div class="warn">${ico("RobotFill")}<div>${aiOn()?`ИИ сейчас недоступен${R.aiErr?` (${esc(String(R.aiErr))})`:""}.`:"ИИ-проверка работает в claude.ai или с ключом API в профиле."} Изложение и сочинение оцени сам: выставь баллы по каждому критерию, итог пересчитается.</div></div>`:""}
    ${izlW<70?`<p class="mini" style="color:var(--coral)">В изложении ${izlW} слов: меньше 70, по критериям ИК ставится 0.</p>`:""}
    ${esW<70?`<p class="mini" style="color:var(--coral)">В сочинении ${esW} слов: меньше 70, по критериям СК ставится 0.</p>`:""}
    ${izlW+esW<140?`<p class="mini" style="color:var(--coral)">В изложении и сочинении вместе меньше 140 слов, поэтому грамотность оценивается нулём.</p>`:""}
    ${block("izl","Изложение",6,ai?.izl_comment)}${block("essay","Сочинение",8,ai?.essay_comment)}${block("gram","Грамотность",13,ai?.gram_comment)}`:""}
   <div class="card" style="margin-top:12px"><h3>Тестовая часть: ${test} из 11</h3>
    ${ex.tasks.map((t,i)=>`<div class="check"><span class="chip ${res[i]?"g":"c"}">${t.n}</span><div><b style="font-size:15px">${esc(t.q)}</b><p class="mini" style="margin:2px 0">Твой ответ: ${esc(fmtMine(t,D.ans[i])||"нет")}${res[i]?"":` · верно: ${esc(fmtRight(t))}`}</p>${res[i]?"":`<p class="mini" style="margin:0;color:var(--ink)">${esc(t.rule)}</p>`}</div></div>`).join("")}</div>
   <div class="foot"><button class="btn" id="save">Сохранить результат</button></div>`;
  $$(".cm").forEach(e=>e.textContent=e.dataset.c);
  $$("select[data-k]").forEach(s=>s.onchange=()=>{V[s.dataset.k]=+s.value;draw();});
  const total=draw();
  if(total>=33||(!full&&test>=10)){confetti();sWin();}
  $("#x").onclick=()=>backTo("exam");
  $("#save").onclick=()=>{
    const t=draw();
    if(full){S.exams.push({id:ex.id,s:t,full:true,d:new Date().toLocaleDateString("ru-RU"),izl:sum("izl"),es:sum("essay"),gr:sum("gram"),test});
      S.izlHist.push({t:Date.now(),s:sum("izl")});S.essayHist.push({t:Date.now(),s:sum("essay")});rec("izlozh_full",sum("izl")>=4);rec("essay",sum("essay")>=6);
      if(gradeOf(t)[1]===5)award("exam");addXP(Math.round(t*1.5));
      sendWork({kind:"exam",title:ex.title+" · полный пробник",question:ex.essay,izl:D.izl,text:D.essay,test,
        crit:Object.values(crit).flat().map(([c,tt,m,k])=>[c,tt,V[k],m]),total:t,max:38});}
    if(D.hw)hwReport(D.hw,full?t:test,full?38:11);
    else{const ex_=S.exams[S.exams.length-1];}
    save();backTo("exam");};
});}
