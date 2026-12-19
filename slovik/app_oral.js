/* ═══════════ Итоговое собеседование 2027 ═══════════
   3 задания: чтение вслух (3), беседа по тексту (5), монолог (3) + грамотность речи (6) = 17, зачёт от 10. */

const SCENES={scene_tea:"tea",scene_metro:"glasses",scene_chair:"pencil"};
const ORAL_PARTS=[["Чтение вслух",3,"5 мин подготовки, 2 мин чтения","EarFill"],["Беседа по тексту",5,"5 вопросов экзаменатора","ChatCircleTextFill"],["Монолог",3,"10+ предложений, 2+3 мин","MicrophoneFill"],["Грамотность речи",6,"оценивается по всем ответам","ShieldCheckFill"]];

SCREENS.oral=function(){
  const last=S.orals.slice(-4).reverse(),d=countdown(S.dates.oral);
  $("#screen").innerHTML=`
   <h1>Итоговое собеседование</h1>
   <p class="lede">Формат 2027 года: три задания, максимум 17 баллов, зачёт от 10. ${d!=null&&d>=0?`До собеседования ${d} ${ruPlural(d,"день","дня","дней")}.`:""}</p>
   <div class="card" style="display:grid;grid-template-columns:110px minmax(0,1fr);gap:12px;align-items:center;background:var(--plum);color:#fff">
     <img src="${IMG("glasses")}" alt="" class="bob" style="width:110px;margin:-10px 0 -16px">
     <div><h3 style="font-size:20px">Полный прогон</h3><p style="font-size:14.5px;margin-bottom:10px">Все задания подряд под таймер, как на экзамене. Словик задаёт вопросы голосом и ставит оценку.</p>
     <button class="btn honey sm" id="full">${ico("PlayFill")} Начать прогон</button></div>
   </div>
   <div class="score" style="margin-top:16px">${ORAL_PARTS.map(([t,p,s,i])=>`<div class="card row" style="flex-wrap:nowrap;padding:12px 14px">${ico(i)}<div class="spacer"><b>${t}</b><div class="mini">${s}</div></div><span class="chip p">${p} ${ruPlural(p,"балл","балла","баллов")}</span></div>`).join("")}</div>
   ${canListen()?"":`<div class="warn">${ico("MicrophoneFill")}<div>Распознавание речи доступно в Chrome и в приложении Claude. Здесь можно отвечать текстом: оценка будет та же.</div></div>`}
   <h2>Тренировка по частям</h2>
   <div class="tcat">
    <button class="tile" data-m="read"><span class="ic" style="background:var(--sky)">${ico("EarFill")}</span><b>Чтение вслух</b><small>подсветка слов, темп, ошибки</small></button>
    <button class="tile" data-m="talk"><span class="ic" style="background:var(--green)">${ico("ChatCircleTextFill")}</span><b>Беседа</b><small>5 вопросов голосом Словика</small></button>
    <button class="tile" data-m="mono"><span class="ic" style="background:var(--plum)">${ico("MicrophoneFill")}</span><b>Монолог</b><small>каркас, счётчик предложений</small></button>
    <button class="tile" data-m="stress"><span class="ic" style="background:var(--coral)">${ico("MegaphoneFill")}</span><b>Ударения</b><small>частые ошибки в речи</small></button>
   </div>
   <label class="f" for="vsel">Вариант</label><select id="vsel">${ORAL_SETS.map((o,k)=>`<option value="${k}">${o.title}: ${esc(o.hero)}</option>`).join("")}</select>
   ${last.length?`<h2>Последние прогоны</h2>${last.map(r=>`<div class="card row" style="margin-bottom:8px;flex-wrap:nowrap"><span class="chip ${r.s>=10?"g":"c"}">${r.s>=10?"зачёт":"незачёт"}</span><b class="spacer">${esc(r.title)}</b><b>${r.s}/17</b></div>`).join("")}`:""}`;
  const v=()=>ORAL_SETS[+$("#vsel").value];
  $("#vsel").value=S.drafts.oralV||0;$("#vsel").onchange=e=>{S.drafts.oralV=+e.target.value;save();};
  $("#full").onclick=()=>oralRun(v(),"full");
  $$(".tile[data-m]").forEach(b=>b.onclick=()=>b.dataset.m==="stress"?tStress():oralRun(v(),b.dataset.m));
};

/* ── прогон ── */
function oralRun(set,mode){focusView(()=>{
  const R={set,mode,tr:{read:"",talk:[],mono:""},read:null,topic:null,rec:null,clips:[]};
  let timer=null;VIEW.cleanup=()=>{clearInterval(timer);R.stopL?.();R.rec?.stop?.();stopSay();};
  const stageList=mode==="full"?["prep","read","talk","mono"]:[mode];
  const head=(st,title)=>`<div class="lhead"><button class="x" id="x" aria-label="Выйти">${ico("XBold")}</button><div style="flex:1"><div class="stages">${["prep","read","talk","mono"].map(s=>`<i class="${s===st?"on":stageList.indexOf(s)>-1&&stageList.indexOf(s)<stageList.indexOf(st)?"done":""}"></i>`).join("")}</div><span class="mini" style="font-weight:900">${esc(title)}</span></div><span class="clock" id="clk"></span></div>`;
  const bindExit=()=>$("#x").onclick=async()=>{if(await ask("Прервать собеседование?","Результат не сохранится.",[["Продолжить","",false],["Выйти","ghost",true]]))backTo("oral");};
  const countdownT=(sec,onEnd)=>{clearInterval(timer);let left=sec;const show=()=>{const c=$("#clk");if(c){c.textContent=`${Math.floor(left/60)}:${String(left%60).padStart(2,"0")}`;c.classList.toggle("hot",left<=15);}};show();
    timer=setInterval(()=>{left--;show();if(left<=0){clearInterval(timer);onEnd();}},1000);return()=>sec-left;};
  const next=cur=>{R.stopL?.();R.stopL=null;const k=stageList.indexOf(cur);if(k+1<stageList.length)STAGES[stageList[k+1]]();else results();};

  /* запись голоса (идея 8): работает на своём сайте, в песочнице claude.ai микрофон закрыт */
  const startRec=async label=>{
    if(inArtifact()||!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder)return;
    try{const st=await navigator.mediaDevices.getUserMedia({audio:true});const mr=new MediaRecorder(st),ch=[];mr.ondataavailable=e=>ch.push(e.data);
      mr.onstop=()=>{st.getTracks().forEach(t=>t.stop());R.clips.push({label,url:URL.createObjectURL(new Blob(ch,{type:mr.mimeType}))});};mr.start();R.rec=mr;}catch(e){}
  };
  const stopRec=()=>{try{R.rec?.state==="recording"&&R.rec.stop();}catch(e){}R.rec=null;};

  /* микрофон: одна кнопка, текст копится в target */
  const micUI=(id,onText)=>{
    const has=canListen();
    return {html:`${has?`<button class="mic" id="${id}" aria-label="Говорить">${ico("MicrophoneFill")}</button><p class="mini" style="text-align:center" id="${id}s">Нажми и говори</p>`:""}`,
      bind:()=>{if(!has)return;const b=$("#"+id);let on=false,base="";
        b.onclick=()=>{
          if(on){R.stopL?.();return;}
          base="";on=true;b.classList.add("on");$("#"+id+"s").textContent="Слушаю… нажми ещё раз, чтобы закончить";
          R.stopL=listen({partial:t=>onText(base,t,false),final:t=>{base=(base+" "+t).trim();onText(base,"",true);},
            state:(s)=>{if(s==="idle"){on=false;b.classList.remove("on");const st=$("#"+id+"s");if(st)st.textContent="Можно продолжить: нажми снова";}},
            error:c=>{on=false;b.classList.remove("on");const st=$("#"+id+"s");if(st)st.textContent=c==="not_granted"?"Микрофон не разрешён, отвечай текстом":"Не получилось включить микрофон, отвечай текстом";}});
        };}};
  };

  const STAGES={
   /* подготовка 5 минут: можно разметить паузы прямо в тексте (идея 4) */
   prep(){
    $("#screen").innerHTML=head("prep","Задание 1. Подготовка к чтению")+`
     <p class="qt">Прочитай текст про себя и подготовься к чтению вслух</p>
     <p class="mini">Нажимай между словами, чтобы отметить паузы «|». Подготовка длится 5 минут.</p>
     <div class="read" id="pt">${set.text.split(" ").map((w,k)=>`<span>${esc(w)}</span><button class="cg" data-g="${k}" aria-label="пауза">·</button>`).join(" ")}</div>
     <div class="foot"><button class="btn" id="go">${ico("PlayFill")} Я готов читать</button></div>`;
    bindExit();$$("#pt .cg").forEach(b=>b.onclick=()=>{b.classList.toggle("on");b.textContent=b.classList.contains("on")?"|":"·";});
    countdownT(300,()=>next("prep"));$("#go").onclick=()=>next("prep");
   },
   /* чтение вслух 2 минуты с подсветкой (идея 2) */
   read(){
    const W=set.text.split(" "),N=W.map(w=>norm(w)).map(w=>w.replace(/ /g,""));
    const st=W.map(()=>0);let p=0,t0=null;
    const mic=micUI("micR",(base,partial,fin)=>{p=0;st.fill(0);match(base,true);if(!fin)match(partial,false);});
    $("#screen").innerHTML=head("read","Задание 1. Чтение вслух")+`
     <p class="qt">Прочитай текст вслух</p>
     <div class="read" id="rt">${W.map((w,k)=>`<span class="w" data-k="${k}">${esc(w)}</span>`).join(" ")}</div>
     ${mic.html}${canListen()?"":`<p class="mini" style="text-align:center">Читай вслух, Словик засечёт время. Распознавание недоступно, поэтому ошибки отметишь сам.</p>`}
     <div class="foot"><button class="btn" id="done">Я дочитал</button></div>`;
    bindExit();startRec("Чтение");
    const match=(spoken,commit)=>{let q=p;const loc=st.slice();
      for(const sw of words(spoken)){for(let j=q;j<Math.min(N.length,q+5);j++){const a=N[j],b=sw;if(a===b||(a.length>3&&b.length>3&&(a.startsWith(b.slice(0,4))||b.startsWith(a.slice(0,4))))){for(let s=q;s<j;s++)loc[s]=2;loc[j]=1;q=j+1;break;}}}
      if(commit){for(let k=0;k<loc.length;k++)st[k]=loc[k];p=q;}
      $$("#rt .w").forEach((s,k)=>{s.className="w "+(loc[k]===1?"hit":loc[k]===2?"miss":k===q?"cur":"");});
      if(!t0&&q>0)t0=Date.now();};
    mic.bind();
    const started=Date.now();const used=countdownT(120,()=>finish());
    const finish=()=>{clearInterval(timer);stopRec();const sec=Math.max(1,(t0?Date.now()-t0:Date.now()-started)/1000);
      const read=st.filter(x=>x===1).length,miss=st.filter(x=>x===2).length;
      const measured=canListen()&&read>=10&&sec>=15;
      R.read={sec:Math.round(sec),wpm:measured?Math.round(read/sec*60):null,acc:measured?read/(read+miss||1):null};
      next("read");};
    $("#done").onclick=finish;
   },
   /* беседа: 5 вопросов голосом (идея 5) */
   talk(){
    let qi=0;
    const draw=()=>{
     const q=set.questions[qi];R.tr.talk[qi]=R.tr.talk[qi]||"";
     const mic=micUI("micT",(base,partial)=>{const ta=$("#ta");ta.value=(base+" "+partial).trim();R.tr.talk[qi]=ta.value;});
     $("#screen").innerHTML=head("talk",`Задание 2. Беседа · вопрос ${qi+1} из 5`)+`
      <div class="hero" style="grid-template-columns:90px minmax(0,1fr)"><img src="${IMG("glasses")}" alt="" style="width:90px"><div class="bubble" id="qb">${esc(q.q)}</div></div>
      <div class="row" style="justify-content:center">${canSay()?`<button class="btn ghost sm" id="rep">${ico("SpeakerHighFill")} Повторить вопрос</button>`:""}</div>
      ${mic.html}
      <label class="f" for="ta">Твой ответ ${canListen()?"(появится здесь, можно поправить)":""}</label>
      <textarea id="ta" style="min-height:100px">${esc(R.tr.talk[qi])}</textarea>
      <p class="mini">Отвечай полным предложением, опирайся на текст.</p>
      <div class="foot"><button class="btn" id="nx">${qi<4?"Следующий вопрос":"К монологу"}</button></div>`;
     bindExit();mic.bind();
     $("#ta").oninput=e=>R.tr.talk[qi]=e.target.value;
     $("#rep")&&($("#rep").onclick=()=>say(q.q).catch(()=>{}));
     say(q.q).catch(()=>{});
     $("#nx").onclick=()=>{R.tr.talk[qi]=$("#ta").value;stopSay();R.stopL?.();qi++;if(qi<5)draw();else{clearInterval(timer);stopRec();next("talk");}};
    };
    startRec("Беседа");countdownT(240,()=>{stopRec();next("talk");});draw();
   },
   /* монолог: выбор темы, каркас, счётчик предложений и слов-паразитов (идеи 6, 7, 9) */
   mono(){
    $("#screen").innerHTML=head("mono","Задание 3. Монолог · выбор темы")+`
     <p class="qt">Выбери одну тему</p>
     ${set.topics.map((t,k)=>`<button class="tile" data-k="${k}" style="width:100%;margin-bottom:10px;grid-template-columns:${t.img?"90px ":""}minmax(0,1fr);align-items:center">
       ${t.img?`<img src="${IMG(SCENES[t.img])}" alt="" style="width:90px;border-radius:14px;background:var(--card2)">`:""}<span><span class="chip ${["s","g","p"][k]}">${FRAMES[t.type].name}</span><br><b>${esc(t.title)}</b></span></button>`).join("")}`;
    bindExit();
    $$(".tile[data-k]").forEach(b=>b.onclick=()=>{R.topic=set.topics[+b.dataset.k];prep();});
    const prep=()=>{
     const t=R.topic,F=FRAMES[t.type];
     $("#screen").innerHTML=head("mono","Монолог · подготовка 2 минуты")+`
      <p class="qt">${esc(t.title)}</p>
      ${t.img?`<div class="card" style="display:grid;place-items:center;background:var(--sky-soft)"><img src="${IMG(SCENES[t.img])}" alt="Иллюстрация для описания" style="width:180px"></div>`:""}
      <h2>План ответа</h2><ol style="margin:0;padding-left:20px">${t.plan.map(x=>`<li style="margin-bottom:6px">${esc(x)}</li>`).join("")}</ol>
      <h2>Каркас «${F.name}»</h2><div class="card">${F.steps.map((s,k)=>`<div class="check" style="border-bottom:${k<F.steps.length-1?"1px solid var(--line)":0}"><b style="color:var(--plum-d);width:22px">${k+1}</b><span>${esc(s)}</span></div>`).join("")}</div>
      <div class="row" style="margin-top:12px">${F.links.map(l=>`<span class="chip p">${esc(l)}</span>`).join("")}</div>
      <label class="f" for="notes">Заметки (необязательно)</label><textarea id="notes" style="min-height:80px"></textarea>
      <div class="foot"><button class="btn" id="go">${ico("MicrophoneFill")} Начать ответ</button></div>`;
     bindExit();countdownT(120,answer);$("#go").onclick=answer;
    };
    const answer=()=>{
     const t=R.topic;
     const mic=micUI("micM",(base,partial)=>{$("#ta").value=(base+" "+partial).trim();upd();});
     $("#screen").innerHTML=head("mono","Монолог · ответ 3 минуты")+`
      <p class="qt" style="font-size:18px">${esc(t.title)}</p>
      <div class="grid2"><div class="card"><span class="mini">Предложений</span><div style="font-size:34px;font-weight:900" id="sc">0<span class="mini">/10</span></div><div class="bar"><i id="scb"></i></div></div>
       <div class="card"><span class="mini">Слова-паразиты</span><div style="font-size:34px;font-weight:900" id="fc">0</div><div class="mini" id="fl">пока чисто</div></div></div>
      ${mic.html}
      <label class="f" for="ta">Текст ответа</label><textarea id="ta" style="min-height:160px">${esc(R.tr.mono)}</textarea>
      <div class="foot"><button class="btn" id="fin">Закончить ответ</button></div>`;
     bindExit();mic.bind();
     function upd(){R.tr.mono=$("#ta").value;const n=monoSentences(R.tr.mono),f=fillers(R.tr.mono);
       $("#sc").innerHTML=`${n}<span class="mini">/10</span>`;$("#scb").style.width=Math.min(100,n*10)+"%";$("#sc").style.color=n>=10?"var(--green-d)":"";
       $("#fc").textContent=f.total;$("#fl").textContent=f.total?f.list.map(([w,c])=>`${w} ×${c}`).join(", "):"пока чисто";$("#fc").style.color=f.total>2?"var(--coral)":"";}
     $("#ta").oninput=upd;startRec("Монолог");countdownT(180,fin);
     function fin(){clearInterval(timer);stopRec();R.tr.mono=$("#ta").value;next("mono");}
     $("#fin").onclick=fin;upd();
    };
   }
  };
  /* ── итог ── */
  async function results(){
    clearInterval(timer);
    const parts={},notes=[];
    const ans=R.tr.talk.map(a=>a||""),mono=R.tr.mono||"";
    $("#screen").innerHTML=`<div style="text-align:center;padding-top:30px"><img src="${IMG("think")}" class="bob" style="width:150px;margin:auto" alt=""><h2>Словик считает баллы…</h2></div>`;
    // чтение
    if(stageList.includes("read")){
      const r=R.read||{};parts.read={a:r.acc==null?null:(r.acc>=.9?1:0),t:r.wpm==null?null:(r.wpm>=90&&r.wpm<=180?1:0)};
      notes.push(r.wpm!=null?`Темп чтения: ${r.wpm} слов в минуту (ориентир 100–160). Прочитано без пропусков: ${Math.round(r.acc*100)}%.`:`Чтение заняло ${r.sec||0} с. Темп и точность Словик измеряет, когда работает микрофон, иначе отметь их сам.`);
    }
    // беседа, монолог, грамотность: ИИ или правила
    let ai=null;
    if(aiOn()&&(stageList.includes("talk")||stageList.includes("mono"))){
      try{ai=await aiJSON(`${AI_TONE}\nОцени ответы на итоговом собеседовании 2027 по русскому языку.
Текст для чтения: ${set.text}
${stageList.includes("talk")?`Вопросы и ответы ученика:\n${set.questions.map((q,k)=>`${k+1}. ${q.q}\nОтвет: ${ans[k]||"(нет ответа)"}`).join("\n")}`:""}
${stageList.includes("mono")?`Тема монолога: ${R.topic?.title}\nМонолог ученика: ${mono||"(нет ответа)"}`:""}
Правила: за каждый ответ беседы 1 балл, если ответ верный по тексту и дан полным предложением. Монолог: topic 1 балл, если раскрыта тема; logic 1 балл, если речь связная и логичная. speech 0-6 — грамотность речи по всем ответам (грамматика, речевые ошибки, словарный запас, связность). Ответы получены распознаванием речи, не снижай за пунктуацию.
Верни JSON {"talk":[0,1,1,1,0],"topic":1,"logic":1,"speech":5,"comment":"3-4 предложения: что получилось и что подтянуть"}`);}catch(e){ai=null;}
    }
    if(stageList.includes("talk"))parts.talk=ai?.talk?.length?ai.talk.map(x=>+x?1:0):set.questions.map((q,k)=>{const a=norm(ans[k]);return words(a).length>=4&&q.keys.some(key=>a.includes(key))?1:0;});
    if(stageList.includes("mono")){const n=monoSentences(mono);parts.mono={len:n>=10?1:0,topic:ai?(+ai.topic?1:0):(n>=5?1:0),logic:ai?(+ai.logic?1:0):null};}
    const speech=ai?clamp(+ai.speech||0,0,6):null;
    renderResults(parts,speech,ai?.comment||"",notes,!!ai);
  }
  function renderResults(parts,speech,comment,notes,isAI){
    const F=fillers(R.tr.mono+" "+R.tr.talk.join(" "));
    const self=[];  // пункты, которые ученик оценивает сам
    if(parts.read){if(parts.read.a==null)self.push(["read_a","Читал без искажений и пропусков слов",1]);if(parts.read.t==null)self.push(["read_t","Темп спокойный, как в разговоре, без спешки",1]);self.push(["read_i","Читал выразительно: паузы и интонация на месте",1]);}
    if(parts.mono&&parts.mono.logic==null)self.push(["mono_l","Монолог связный, мысли идут по порядку",1]);
    if(speech==null)[["sp1","Нет грамматических ошибок (падежи, формы слов)"],["sp2","Верные ударения"],["sp3","Нет речевых ошибок и повторов"],["sp4",`Почти нет слов-паразитов (найдено ${F.total})`],["sp5","Ответы полными предложениями"],["sp6","Речь без долгих пауз"]].forEach(x=>self.push([x[0],x[1],1]));
    const draw=()=>{
      const v=k=>$(`#s_${k}`)?.checked?1:0;
      const read=parts.read?(parts.read.a??v("read_a"))+(parts.read.t??v("read_t"))+v("read_i"):0;
      const talk=parts.talk?parts.talk.reduce((a,b)=>a+b,0):0;
      const mono=parts.mono?parts.mono.len+parts.mono.topic+(parts.mono.logic??v("mono_l")):0;
      const sp=speech??["sp1","sp2","sp3","sp4","sp5","sp6"].reduce((s,k)=>s+v(k),0);
      const full=R.mode==="full",sum=read+talk+mono+(full?sp:0);
      $("#sum").innerHTML=full?`<div class="mark" style="background:${sum>=10?"var(--green)":"var(--coral)"}">${sum}</div><h2 style="text-align:center;margin-top:0">${sum>=10?"Зачёт!":"Пока незачёт"} · ${sum} из 17</h2><p class="mini" style="text-align:center">Для зачёта нужно 10 баллов.</p>`:`<h2 style="text-align:center">${{read:`Чтение: ${read} из 3`,talk:`Беседа: ${talk} из 5`,mono:`Монолог: ${mono} из 3`}[R.mode]}</h2>`;
      $("#rows").innerHTML=[parts.read&&["Чтение вслух",read,3],parts.talk&&["Беседа по тексту",talk,5],parts.mono&&["Монолог",mono,3],full&&["Грамотность речи",sp,6]].filter(Boolean)
        .map(([t,s,m])=>`<div class="srow"><span>${t}</span><b>${s}/${m}</b><div class="bar"><i style="width:${s/m*100}%"></i></div></div>`).join("");
      return sum;
    };
    $("#screen").innerHTML=`<div class="lhead"><button class="x" id="x" aria-label="Закрыть">${ico("XBold")}</button><b>Результат</b></div>
      <div id="sum"></div><div class="card"><div class="score" id="rows"></div>${isAI?`<span class="chip p">${ico("RobotFill")} беседа, монолог и грамотность оценены ИИ</span>`:""}</div>
      ${notes.map(n=>`<p class="mini" style="margin-top:10px">${esc(n)}</p>`).join("")}
      ${comment?`<div class="ai"><div class="h">${ico("RobotFill")} Отзыв Словика</div><span id="cm"></span></div>`:""}
      ${self.length?`<h2>Самопроверка</h2><p class="mini">Эти пункты не измерить автоматически. Отметь честно, баллы пересчитаются.</p><div class="card">${self.map(([k,t])=>`<label class="check"><input type="checkbox" id="s_${k}"><span>${esc(t)}</span></label>`).join("")}</div>`:""}
      ${parts.talk?`<h2>Твои ответы</h2>${set.questions.map((q,k)=>`<div class="card" style="margin-bottom:8px"><div class="row" style="flex-wrap:nowrap"><span class="chip ${parts.talk[k]?"g":"c"}">${parts.talk[k]?"+1":"0"}</span><b>${esc(q.q)}</b></div><p class="mini" style="margin:6px 0 0">${esc(R.tr.talk[k]||"нет ответа")}</p></div>`).join("")}`:""}
      ${R.clips.length?`<h2>Запись твоего ответа</h2>${R.clips.map(c=>`<p class="mini">${esc(c.label)}</p><audio controls src="${c.url}" style="width:100%"></audio>`).join("")}`:
        (R.mode!=="talk"?`<p class="mini" style="margin-top:14px">${ico("RecordFill")} Запись голоса для прослушивания работает в версии Словика на своём сайте: в песочнице claude.ai доступ к микрофону для записи закрыт.</p>`:"")}
      <div class="foot"><div class="grid2"><button class="btn ghost" id="again">Ещё раз</button><button class="btn" id="save">Сохранить</button></div></div>`;
    if(comment)$("#cm").textContent=comment;
    $$("#screen input[type=checkbox]").forEach(c=>c.onchange=draw);
    draw();
    $("#x").onclick=()=>backTo("oral");$("#again").onclick=()=>oralRun(set,R.mode);
    $("#save").onclick=()=>{const sum=draw();
      if(R.mode==="full"){S.orals.push({t:Date.now(),title:set.title,s:sum});if(sum>=10){award("oral");confetti();sWin();}addXP(30);}else addXP(15);
      rec("o_"+(R.mode==="full"?"all":R.mode),R.mode==="full"?sum>=10:true);
      if(parts.read)rec("o_read",((parts.read.t??1)+(parts.read.a??1))>=2);
      if(parts.talk)rec("o_talk",parts.talk.reduce((a,b)=>a+b,0)>=4);
      if(parts.mono)rec("o_mono",parts.mono.len&&parts.mono.topic);
      if(HW?.kind==="oral")hwFinish(sum,R.mode==="full"?17:Math.max(1,sum));
      save();backTo("oral");};
  }
  STAGES[stageList[0]]();
});}
function monoSentences(t){return String(t||"").split(/[.!?…]+|\n+/).map(s=>s.trim()).filter(s=>words(s).length>=3).length||(words(t).length>=8?Math.floor(words(t).length/8):0);}
function fillers(t){const n=" "+norm(t)+" ";const list=FILLERS.map(f=>[f,(n.match(new RegExp(" "+f+" ","g"))||[]).length]).filter(x=>x[1]);return{list,total:list.reduce((a,b)=>a+b[1],0)};}
