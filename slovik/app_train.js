/* ═══════════ Тренажёры ═══════════ */

const TRAINERS=[
 {g:"Письмо и грамматика",items:[
  {id:"comma",t:"Запятые тапом",s:"ставь запятые прямо в тексте",i:"PencilSimpleFill",c:"var(--honey)",run:()=>tComma()},
  {id:"base",t:"Подчеркни основу",s:"подлежащее и сказуемое, как в тетради",i:"HighlighterFill",c:"var(--sky)",run:()=>tBase()},
  {id:"morph",t:"Состав слова",s:"приставка, корень, суффикс, окончание",i:"ScissorsFill",c:"var(--coral)",run:()=>tMorph()},
  {id:"nn",t:"Н или НН",s:"свайп влево или вправо на скорость",i:"HandSwipeRightFill",c:"var(--plum)",run:()=>tSwipe("nn")},
  {id:"ne",t:"НЕ слитно или раздельно",s:"свайп-режим",i:"HandSwipeRightFill",c:"var(--green)",run:()=>tSwipe("ne")},
  {id:"err",t:"Найди ошибку",s:"одна ошибка в предложении",i:"MagnifyingGlassFill",c:"var(--coral)",run:()=>tFindErr()},
  {id:"dict",t:"Мини-диктант",s:"Словик диктует, ты пишешь",i:"HeadphonesFill",c:"var(--sky)",run:()=>tDictation()},
  {id:"vocab",t:"Словарные слова",s:"карточки с умным повтором",i:"CardsFill",c:"var(--honey)",run:()=>tVocab()}]},
 {g:"Изложение и сочинение",items:[
  {id:"compress",t:"Тренажёр сжатия",s:"исключение, обобщение, упрощение",i:"ListChecksFill",c:"var(--green)",run:()=>tCompress()},
  {id:"essay",t:"Конструктор сочинения",s:"13.1–13.3 по блокам, проверка ИИ",i:"NotebookFill",c:"var(--plum)",run:()=>tEssay()}]},
 {g:"Устная речь",items:[
  {id:"stress",t:"Ударения",s:"звонИт, тОрты, договОр",i:"MegaphoneFill",c:"var(--coral)",run:()=>tStress()},
  {id:"pause",t:"Разметка текста",s:"паузы и логические ударения",i:"WaveformFill",c:"var(--plum)",run:()=>tPause()}]},
 {g:"Личное",items:[
  {id:"errs",t:"Мой словарик ошибок",s:"всё, в чём ты ошибался",i:"BookOpenFill",c:"var(--coral)",run:()=>tErrs()},
  {id:"duel",t:"Дуэль 60 секунд",s:"с ботом или с другом онлайн",i:"SwordFill",c:"var(--plum)",run:()=>openDuel()}]}
];

SCREENS.train=function(){
  $("#screen").innerHTML=`<h1>Тренажёры</h1><p class="lede">Короткие упражнения на 2–5 минут. Каждое идёт в карту знаний.</p>
   ${TRAINERS.map(g=>`<h2>${g.g}</h2><div class="tcat">${g.items.map(t=>{const m=mastery("t_"+t.id);
     const extra=t.id==="errs"?`${S.errs.length} записей`:t.id==="vocab"?`${dueVocab().length} к повтору`:m==null?"ещё не начато":`точность ${Math.round(m*100)}%`;
     return `<button class="tile" data-t="${t.id}"><span class="ic" style="background:${t.c}">${ico(t.i)}</span><b>${t.t}</b><small>${t.s}</small><span class="chip">${extra}</span></button>`;}).join("")}</div>`).join("")}`;
  $$(".tile[data-t]").forEach(b=>b.onclick=()=>{sTap();TRAINERS.flatMap(g=>g.items).find(t=>t.id===b.dataset.t).run();});
};

/* общая шапка тренажёра */
function tHead(title,i,n){return `<div class="lhead"><button class="x" id="x" aria-label="Выйти">${ico("XBold")}</button><div class="bar"><i style="width:${n?i/n*100:0}%"></i></div><span class="mini" style="font-weight:900">${n?`${Math.min(i+1,n)}/${n}`:""}</span></div><p class="qk"><span>${esc(title)}</span></p>`;}
function bindX(){$("#x").onclick=()=>backTo("train");}
function tDone(title,right,n,xp,extra=""){
  if(xp)addXP(xp);
  hwFinish(right,n);
  $("#screen").innerHTML=`<div style="text-align:center;padding:30px 0"><img class="pop" src="${IMG(right===n?"glasses":"tea")}" alt="" style="width:170px;margin:0 auto">
   <h1>${right===n?"Без ошибок!":"Тренировка завершена"}</h1><p class="lede">${esc(title)}: ${right} из ${n}${xp?` · +${xp} баллов`:""}</p>${extra}
   <button class="btn" id="back">К тренажёрам</button></div>`;
  if(right===n){confetti();sWin();}
  $("#back").onclick=()=>backTo("train");
}
function feedback(ok,el){if(ok){sOk();buzz(15);}else{sBad();buzz([30,40,30]);el?.classList.add("shake");}}

/* ── 15. Запятые тапом ── */
function tComma(){focusView(()=>{
  const set=fresh("comma",COMMAS,8,x=>x.s);let i=0,right=0;
  const draw=()=>{
    const it=set[i],w=it.s.split(" "),on=new Set();
    $("#screen").innerHTML=tHead("Запятые тапом",i,set.length)+`
     <p class="qt">Нажми между словами, где нужна запятая</p>
     <div class="words" id="ws">${w.map((x,k)=>`<span class="w">${esc(x)}</span>${k<w.length-1?`<button class="cg" data-g="${k}" aria-label="запятая после слова ${esc(x)}">·</button>`:'<span class="w">.</span>'}`).join("")}</div>
     <div id="fb"></div><div class="foot"><button class="btn" id="ok">Проверить</button></div>`;
    bindX();
    $$(".cg").forEach(b=>b.onclick=()=>{const g=+b.dataset.g;on.has(g)?on.delete(g):on.add(g);b.textContent=on.has(g)?",":"·";b.classList.toggle("on",on.has(g));sTap();});
    $("#ok").onclick=()=>{
      if($("#ok").dataset.done){i++;return i<set.length?draw():tDone("Запятые",right,set.length,right*6);}
      const need=new Set(it.c),ok=[...need].every(g=>on.has(g))&&[...on].every(g=>need.has(g));
      $$(".cg").forEach(b=>{const g=+b.dataset.g;b.disabled=true;if(need.has(g)&&on.has(g))b.classList.add("ok");else if(on.has(g))b.classList.add("bad");else if(need.has(g)){b.classList.add("miss");b.textContent=",";}});
      if(ok)right++;rec("t_comma",ok);feedback(ok,$("#ws"));
      if(!ok)addErr("comma",it.s,"запятые: "+(it.c.length?it.c.map(g=>"после «"+it.s.split(" ")[g]+"»").join(", "):"не нужны"),it.r);
      $("#fb").innerHTML=`<div class="verdict ${ok?"good":"bad"} enter"><img src="${IMG(ok?"wink":"confused")}" alt=""><div><h3>${ok?"Верно!":"Есть ошибка"}</h3><div class="rule">${ico("GraduationCapFill")}<span>${esc(it.r)}</span></div></div></div>`;
      $("#ok").textContent="Дальше";$("#ok").dataset.done=1;};
  };draw();});}

/* ── 16. Подчеркни основу ── */
function tBase(){focusView(()=>{
  const set=fresh("base",BASES,6,x=>x.s);let i=0,right=0;
  const draw=()=>{
    const it=set[i],w=it.s.split(" "),P=new Set(),K=new Set();let mode="p";
    $("#screen").innerHTML=tHead("Подчеркни основу",i,set.length)+`
     <p class="qt">Отметь подлежащее одной чертой, сказуемое двумя</p>
     <div class="seg" role="group" aria-label="Что отмечаем"><button aria-pressed="true" data-m="p">${ico("HighlighterFill")} Подлежащее <u>─</u></button><button aria-pressed="false" data-m="k">Сказуемое <u>═</u></button></div>
     <div class="words" id="ws">${w.map((x,k)=>`<button class="w" data-k="${k}">${esc(x)}</button>`).join("")}</div>
     <div id="fb"></div><div class="foot"><button class="btn" id="ok">Проверить</button></div>`;
    bindX();
    $$(".seg button").forEach(b=>b.onclick=()=>{mode=b.dataset.m;$$(".seg button").forEach(x=>x.setAttribute("aria-pressed",x===b));});
    $$("#ws .w").forEach(b=>b.onclick=()=>{const k=+b.dataset.k,A=mode==="p"?P:K,B=mode==="p"?K:P;B.delete(k);A.has(k)?A.delete(k):A.add(k);
      b.classList.toggle("p",P.has(k));b.classList.toggle("k",K.has(k));sTap();});
    $("#ok").onclick=()=>{
      if($("#ok").dataset.done){i++;return i<set.length?draw():tDone("Основа",right,set.length,right*6);}
      const eq=(a,b)=>a.size===b.length&&b.every(x=>a.has(x));const ok=eq(P,it.p)&&eq(K,it.k);
      $$("#ws .w").forEach(b=>{const k=+b.dataset.k;b.disabled=true;b.classList.toggle("p",it.p.includes(k));b.classList.toggle("k",it.k.includes(k));
        if((P.has(k)||K.has(k))&&!it.p.includes(k)&&!it.k.includes(k))b.classList.add("miss");});
      if(ok)right++;rec("t_base",ok);feedback(ok,$("#ws"));
      if(!ok)addErr("base",it.s,"основа: "+it.p.map(k=>w[k]).join(" ")+" + "+it.k.map(k=>w[k]).join(" "),it.r);
      $("#fb").innerHTML=`<div class="verdict ${ok?"good":"bad"} enter"><img src="${IMG(ok?"wink":"think")}" alt=""><div><h3>${ok?"Верно!":"Смотри правильную разметку"}</h3><div class="rule">${ico("GraduationCapFill")}<span>${esc(it.r)}</span></div></div></div>`;
      $("#ok").textContent="Дальше";$("#ok").dataset.done=1;};
  };draw();});}

/* ── 17. Состав слова ── */
function tMorph(){focusView(()=>{
  const set=fresh("morph",MORPH,6,x=>x.w);let i=0,right=0;
  const NAMES={п:"Приставка",к:"Корень",с:"Суффикс",о:"Окончание"};
  const draw=()=>{
    const it=set[i],L=[...it.w],lab=L.map(()=>null);let mode="к",zero=false;
    const exp=[];it.parts.forEach(([t,s])=>[...s].forEach(()=>exp.push(t)));const expZero=it.parts.some(p=>p[0]==="о"&&p[1]==="");
    $("#screen").innerHTML=tHead("Состав слова",i,set.length)+`
     <p class="qt">Раскрась буквы: выбери часть слова и нажимай на буквы</p>
     <div class="seg">${Object.entries(NAMES).map(([k,v])=>`<button aria-pressed="${k===mode}" data-m="${k}">${v}</button>`).join("")}</div>
     <div class="letters" id="lt">${L.map((c,k)=>`<button class="lt" data-k="${k}">${c}</button>`).join("")}</div>
     <div class="row" style="justify-content:center"><button class="btn ghost sm" id="zero" aria-pressed="false">Нулевое окончание ▢</button></div>
     <div id="fb"></div><div class="foot"><button class="btn" id="ok">Проверить</button></div>`;
    bindX();
    $$(".seg button").forEach(b=>b.onclick=()=>{mode=b.dataset.m;$$(".seg button").forEach(x=>x.setAttribute("aria-pressed",x===b));});
    $$("#lt .lt").forEach(b=>b.onclick=()=>{const k=+b.dataset.k;lab[k]=lab[k]===mode?null:mode;b.className="lt "+(lab[k]||"");sTap();});
    $("#zero").onclick=e=>{zero=!zero;e.currentTarget.setAttribute("aria-pressed",zero);e.currentTarget.textContent=zero?"Нулевое окончание ■":"Нулевое окончание ▢";};
    $("#ok").onclick=()=>{
      if($("#ok").dataset.done){i++;return i<set.length?draw():tDone("Состав слова",right,set.length,right*6);}
      const ok=lab.every((x,k)=>x===exp[k])&&zero===expZero;
      $$("#lt .lt").forEach((b,k)=>{b.className="lt "+exp[k];b.disabled=true;});
      if(ok)right++;rec("t_morph",ok);feedback(ok,$("#lt"));
      const sch=it.parts.map(([t,s])=>`${NAMES[t].toLowerCase()} «${s||"нулевое"}»`).join(", ");
      if(!ok)addErr("morph",it.w,sch,"");
      $("#fb").innerHTML=`<div class="verdict ${ok?"good":"bad"} enter"><img src="${IMG(ok?"wink":"think")}" alt=""><div><h3>${ok?"Верно!":"Правильный разбор"}</h3><p style="font-size:15px">${esc(sch)}</p></div></div>`;
      $("#ok").textContent="Дальше";$("#ok").dataset.done=1;};
  };draw();});}

/* ── 18. Свайп-режим ── */
function tSwipe(kind){focusView(()=>{
  const src=kind==="nn"?SWIPE_NN:SWIPE_NE,set=fresh("swipe_"+kind,src,15,x=>x.w),title=kind==="nn"?"Н или НН":"НЕ слитно или раздельно";
  let i=0,right=0,t0=Date.now();
  const opts=kind==="nn"?["н","нн"]:["слитно","раздельно"];
  const draw=()=>{
    if(i>=set.length){const sec=Math.round((Date.now()-t0)/1000);return tDone(title,right,set.length,right*3,`<p class="mini">Время: ${sec} с</p>`);}
    const it=set[i];
    $("#screen").innerHTML=tHead(title,i,set.length)+`
     <p class="qt" style="text-align:center">Свайпни карточку или нажми кнопку</p>
     <div class="swipe"><div class="scard" id="card" tabindex="0"><span class="lab l">${opts[0]}</span><span class="lab r">${opts[1]}</span><span>${esc(it.w).replace("_",'<u style="text-decoration-color:var(--honey)">&nbsp;?&nbsp;</u>').replace("(не)","<u>(не)</u>")}</span></div></div>
     <div class="grid2"><button class="btn sky" data-v="0">${ico("CaretLeftBold")} ${opts[0]}</button><button class="btn plum" data-v="1">${opts[1]} ${ico("CaretRightBold")}</button></div>`;
    bindX();
    const card=$("#card");let x0=null,dx=0;
    const answer=v=>{
      const ok=opts[v]===it.a;if(ok)right++;rec("t_"+kind,ok);feedback(ok);
      if(!ok)addErr(kind,it.w,it.a,kind==="nn"?"Н/НН в прилагательных и причастиях":"НЕ с разными частями речи");
      card.style.transform=`translateX(${v?1:-1}*0px)`;card.style.transform=`translateX(${v?420:-420}px) rotate(${v?18:-18}deg)`;card.style.opacity=0;
      card.parentElement.insertAdjacentHTML("beforeend",`<div class="chip ${ok?"g":"c"} pop" style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);font-size:20px;padding:10px 18px">${ok?"Верно":"Нет: "+esc(it.a)}</div>`);
      i++;setTimeout(draw,ok?380:1100);};
    $$("[data-v]").forEach(b=>b.onclick=()=>answer(+b.dataset.v));
    card.onpointerdown=e=>{x0=e.clientX;card.classList.add("dragging");card.setPointerCapture(e.pointerId);};
    card.onpointermove=e=>{if(x0==null)return;dx=e.clientX-x0;card.style.transform=`translateX(${dx}px) rotate(${dx/18}deg)`;
      card.querySelector(".l").style.opacity=clamp(-dx/80,0,1);card.querySelector(".r").style.opacity=clamp(dx/80,0,1);};
    card.onpointerup=()=>{card.classList.remove("dragging");if(Math.abs(dx)>90)answer(dx>0?1:0);else{card.style.transform="";$$(".lab",card).forEach(l=>l.style.opacity=0);}x0=null;dx=0;};
    card.onkeydown=e=>{if(e.key==="ArrowLeft")answer(0);if(e.key==="ArrowRight")answer(1);};card.focus();
  };draw();});}

/* ── 19. Найди ошибку ── */
function tFindErr(){focusView(()=>{
  const set=fresh("finderr",FINDERR,6,x=>x.s);let i=0,right=0;
  const draw=()=>{
    const it=set[i],w=it.s.split(" "),E=[].concat(it.e);
    $("#screen").innerHTML=tHead("Найди ошибку",i,set.length)+`
     <p class="qt">Нажми на слово с ошибкой</p>
     <div class="words" id="ws">${w.map((x,k)=>`<button class="w" data-k="${k}">${esc(x)}</button>`).join("")}</div>
     <button class="btn ghost" id="none">Ошибки нет</button><div id="fb"></div>`;
    bindX();
    const answer=k=>{
      $$("#ws .w").forEach(b=>{b.disabled=true;const kk=+b.dataset.k;if(E.includes(kk))b.classList.add("hit");else if(kk===k)b.classList.add("miss");});
      $("#none").disabled=true;
      const ok=E.includes(k);if(ok)right++;rec("t_err",ok);feedback(ok,$("#ws"));
      if(!ok)addErr("finderr",it.s,it.f?("исправить: "+it.f):"ошибки нет",it.r);
      $("#fb").innerHTML=`<div class="verdict ${ok?"good":"bad"} enter" style="margin-top:14px"><img src="${IMG(ok?"glasses":"confused")}" alt=""><div><h3>${ok?"Нашёл!":"Не то"}</h3>${it.f?`<p>Правильно: <b>${esc(it.f)}</b></p>`:""}<div class="rule">${ico("GraduationCapFill")}<span>${esc(it.r)}</span></div></div></div>
       <button class="btn" id="nx">Дальше</button>`;
      $("#nx").onclick=()=>{i++;i<set.length?draw():tDone("Найди ошибку",right,set.length,right*6);};};
    $$("#ws .w").forEach(b=>b.onclick=()=>answer(+b.dataset.k));$("#none").onclick=()=>answer(-1);
  };draw();});}

/* ── 23. Мини-диктант ── */
function tDictation(){focusView(()=>{
  const set=fresh("dict",DICTATION,4,x=>x);let i=0,right=0;
  const draw=()=>{
    const s=set[i];
    $("#screen").innerHTML=tHead("Мини-диктант",i,set.length)+`
     <p class="qt">Послушай и запиши предложение</p>
     <div class="row" style="justify-content:center;margin:14px 0"><button class="mic" id="play" aria-label="Прослушать" style="background:var(--sky);box-shadow:0 6px 0 var(--sky-d)">${ico("SpeakerHighFill")}</button></div>
     <p class="mini" style="text-align:center" id="st">${canSay()?"Нажми, чтобы Словик продиктовал":"Озвучка недоступна в этом браузере: текст покажется на 3 секунды."}</p>
     <label class="f" for="ans">Твоя запись</label><textarea id="ans" style="min-height:90px" autocomplete="off" spellcheck="false"></textarea>
     <div id="fb"></div><div class="foot"><button class="btn" id="ok">Проверить</button></div>`;
    bindX();
    $("#play").onclick=async()=>{
      if(!canSay()){$("#st").textContent=s;setTimeout(()=>$("#st").textContent="Пиши по памяти",3000);return;}
      $("#st").textContent="Слушай…";try{await say(s,{rate:.8});}catch(e){$("#st").textContent=s;}$("#st").textContent="Можно прослушать ещё раз";};
    $("#ok").onclick=()=>{
      if($("#ok").dataset.done){i++;return i<set.length?draw():tDone("Диктант",right,set.length,right*8);}
      const a=$("#ans").value,W=words(s),U=words(a);
      let errs=0;const html=s.split(" ").map((w,k)=>{const okw=norm(w)===(U[k]||"");if(!okw)errs++;return `<span class="w ${okw?"hit":"miss"}">${esc(w)}</span>`;}).join(" ");
      const pOk=(s.match(/,/g)||[]).length===(a.match(/,/g)||[]).length;if(!pOk)errs++;if(U.length!==W.length)errs+=0;
      const ok=errs===0;if(ok)right++;rec("t_dict",ok);feedback(ok);
      if(!ok)addErr("dict",s,s,"Проверь орфографию и запятые в этом предложении.");
      $("#fb").innerHTML=`<div class="card enter" style="margin-top:12px"><h3>${ok?"Без ошибок!":`Ошибок: ${errs}`}</h3><div class="words" style="box-shadow:none;padding:0;font-size:18px">${html}</div>${pOk?"":`<p class="mini">Запятых должно быть ${(s.match(/,/g)||[]).length}.</p>`}</div>`;
      $("#ok").textContent="Дальше";$("#ok").dataset.done=1;};
  };draw();});}

/* ── 24. Словарные слова, интервальное повторение ── */
const BOX_DAYS=[0,1,3,7,14,30];
function dueVocab(){const t=dkey();return VOCAB.filter(v=>{const r=S.srs[v[0]];return r&&r.due<=t;});}
function tVocab(){focusView(()=>{
  const due=dueVocab(),fresh=VOCAB.filter(v=>!S.srs[v[0]]).slice(0,Math.max(0,10-due.length));
  let queue=shuffle(due).concat(fresh).slice(0,12),i=0,right=0,total=queue.length;
  if(!total){$("#screen").innerHTML=tHead("Словарные слова",0,0)+`<div style="text-align:center;padding:40px 0"><img src="${IMG("tea")}" style="width:160px;margin:auto" alt=""><h2>На сегодня всё повторено</h2><p class="lede">Новые карточки появятся завтра.</p></div>`;bindX();return;}
  const draw=()=>{
    if(i>=queue.length){const learned=Object.values(S.srs).filter(r=>r.box>=2).length;if(learned>=20)award("srs");return tDone("Словарные слова",right,total,right*3,`<p class="mini">Выучено (повтор через 3+ дня): ${learned} из ${VOCAB.length}</p>`);}
    const [w,a,o]=queue[i],r=S.srs[w],opts=shuffle([a,o]);
    $("#screen").innerHTML=tHead("Словарные слова",i,queue.length)+`
     <p class="qt" style="text-align:center">Какая буква пропущена?</p>
     <div class="flash"><div class="big">${esc(w).replace("_",'<span style="color:var(--honey-d)">_</span>')}</div><p class="mini">${r?`коробка ${r.box} из 5`:"новое слово"}</p></div>
     <div class="grid2">${opts.map(x=>`<button class="btn ghost" style="font-size:26px" data-v="${x}">${x}</button>`).join("")}</div><div id="fb"></div>`;
    bindX();
    $$("[data-v]").forEach(b=>b.onclick=()=>{
      const ok=b.dataset.v===a,rr=S.srs[w]||{box:0,due:dkey()};
      if(ok){rr.box=Math.min(5,rr.box+1);right++;}else{rr.box=0;queue.push(queue[i]);addErr("vocab",w,w.replace("_",a),"Словарное слово: запомни написание.");}
      const d=new Date();d.setDate(d.getDate()+BOX_DAYS[rr.box]);rr.due=dkey(d);S.srs[w]=rr;save();rec("t_vocab",ok);feedback(ok);
      $(".flash .big").innerHTML=`<span style="color:${ok?"var(--green-d)":"var(--coral)"}">${esc(w.replace("_",a))}</span>`;
      $$("[data-v]").forEach(x=>x.disabled=true);
      setTimeout(()=>{i++;draw();},ok?650:1300);});
  };draw();});}

/* ── 13. Тренажёр сжатия ── */
function tCompress(){focusView(()=>{
  const it=fresh("compress",COMPRESS,1,x=>x.t)[0],n0=words(it.t).length;
  $("#screen").innerHTML=tHead("Тренажёр сжатия",0,1)+`
   <p class="qt">Сожми абзац. Приём: <span class="chip p">${esc(it.m)}</span></p>
   <div class="read" style="font-size:17px">${esc(it.t)}</div><p class="mini">В исходном абзаце ${n0} слов. Хорошее сжатие короче на треть или больше и сохраняет главное.</p>
   <label class="f" for="ans">Твой вариант</label><textarea id="ans" placeholder="Запиши сжатый абзац своими словами"></textarea>
   <p class="mini" id="wc">0 слов</p><div id="fb"></div>
   <div class="foot"><button class="btn" id="ok">Проверить</button></div>`;
  bindX();
  $("#ans").oninput=()=>$("#wc").textContent=words($("#ans").value).length+" слов";
  $("#ok").onclick=async()=>{
    if($("#ok").dataset.done)return backTo("train");
    const a=$("#ans").value,n=words(a).length,cut=1-n/n0,keys=it.keys.filter(k=>norm(a).includes(k)).length;
    const ok=n>3&&cut>=.25&&cut<=.8&&keys>=2;rec("t_compress",ok);feedback(ok);
    $("#fb").innerHTML=`<div class="card enter"><h3>${ok?"Хорошее сжатие":"Можно лучше"}</h3>
      <p>Сокращение: <b>${Math.round(cut*100)}%</b> · главные мысли: <b>${keys} из ${it.keys.length}</b></p>
      <div class="rule">${ico("GraduationCapFill")}<span>Пример сжатия: ${esc(it.ref)}</span></div><div id="aiBox"></div></div>`;
    if(ok)addXP(12);
    $("#ok").textContent="Готово";$("#ok").dataset.done=1;
    if(aiOn()&&n>3){$("#aiBox").innerHTML=`<div class="ai"><div class="h">${ico("RobotFill")} Словик проверяет…</div></div>`;
      try{const j=await aiJSON(`${AI_TONE}\nУченик сжимал абзац приёмом «${it.m}».\nИсходный абзац: ${it.t}\nВариант ученика: ${a}\nОцени: сохранён ли смысл, верно ли применён приём, нет ли ошибок. Верни JSON {"ok":true|false,"comment":"2-3 предложения"}`,"fast");
        $("#aiBox").innerHTML=`<div class="ai"><div class="h">${ico("RobotFill")} Отзыв Словика</div><span id="aiT"></span></div>`;$("#aiT").textContent=j.comment||"";}
      catch(e){$("#aiBox").innerHTML="";}}
  };});}

/* ── 12. Конструктор сочинения ── */
const ESSAY_BLOCKS=[
 ["ans","Ответ на вопрос","Ответь на вопрос задания одним-двумя предложениями. Это критерий СК1.",["Я думаю, что…","Ответ на этот вопрос можно найти в тексте…"]],
 ["ex1","Пример 1 из текста","Сошлись на текст: цитата, номер предложения или сжатый пересказ.",["В предложении … автор пишет, что…","Например, в предложениях …"]],
 ["ex1e","Пояснение к примеру 1","Объясни, как пример подтверждает твой ответ. В 2027 году без пояснения балл снижают.",["Этот пример показывает, что…","Значит,…"]],
 ["link","Связка","Покажи, как примеры связаны: дополняют или противопоставлены.",["Другой пример дополняет первый.","В отличие от первого примера,…"]],
 ["ex2","Пример 2 из текста","Второй пример, тоже из текста.",["В предложении … мы видим…","Кроме того, автор рассказывает…"]],
 ["ex2e","Пояснение к примеру 2","Как второй пример подтверждает ответ.",["Это доказывает, что…","Отсюда понятно, что…"]],
 ["end","Вывод","Вернись к ответу на вопрос. Это часть композиции (СК4).",["Таким образом,…","Итак,…"]]
];
function tEssay(){focusView(()=>{
  const ex=EXAMS[(S.drafts.essayV??0)%EXAMS.length];const D=S.drafts.essay=S.drafts.essay||{};
  const total=()=>ESSAY_BLOCKS.reduce((s,b)=>s+words(D[b[0]]||"").length,0);
  $("#screen").innerHTML=tHead("Конструктор сочинения",0,0)+`
   <div class="row"><span class="chip p">${esc(ex.title)}</span><span class="spacer"></span><button class="btn ghost sm" id="other">${ico("ArrowsClockwiseBold")} Другой текст</button></div>
   <details class="card" style="margin:12px 0"><summary style="font-weight:900;cursor:pointer;min-height:32px">Текст для сочинения</summary>
     <div class="etext" style="box-shadow:none;padding:8px 0 0">${ex.text.map((s,k)=>`<span class="n">(${k+1})</span> ${esc(s)}`).join(" ")}</div></details>
   <p class="qt" style="font-size:19px">${esc(ex.essay)}</p>
   ${ESSAY_BLOCKS.map(([id,t,h,ph])=>`<div class="card" style="margin:12px 0"><h3>${t}</h3><p class="mini">${h}</p>
     <div class="row" style="margin-bottom:6px">${ph.map(p=>`<button class="chip s" data-ins="${id}" data-p="${esc(p)}" style="border:0;min-height:34px">+ ${esc(p)}</button>`).join("")}</div>
     <textarea id="e_${id}" style="min-height:80px" aria-label="${t}">${esc(D[id]||"")}</textarea></div>`).join("")}
   <div class="card" style="position:sticky;bottom:12px;z-index:5"><div class="row"><b id="wc">0 слов</b><span class="mini" id="wcn"></span><span class="spacer"></span>
     <button class="btn ghost sm" id="copy">${ico("CopyFill")} Копировать</button></div><div class="bar" style="margin-top:8px"><i id="wcb"></i></div></div>
   <div id="res"></div>
   <div class="foot"><button class="btn plum" id="check">${ico("RobotFill")} ${aiOn()?"Проверить по критериям СК1–СК4":"Самопроверка по критериям"}</button></div>`;
  bindX();
  const upd=()=>{const n=total();$("#wc").textContent=n+" "+ruPlural(n,"слово","слова","слов");$("#wcn").textContent=n<70?` · нужно ещё ${70-n}`:" · объём достаточный";$("#wcb").style.width=Math.min(100,n/70*100)+"%";};
  ESSAY_BLOCKS.forEach(([id])=>$("#e_"+id).oninput=e=>{D[id]=e.target.value;save();upd();});
  $$("[data-ins]").forEach(b=>b.onclick=()=>{const ta=$("#e_"+b.dataset.ins);ta.value=(ta.value?ta.value.trimEnd()+" ":"")+b.dataset.p;ta.dispatchEvent(new Event("input"));ta.focus();});
  $("#other").onclick=()=>{S.drafts.essayV=((S.drafts.essayV??0)+1)%EXAMS.length;S.drafts.essay={};save();tEssay();};
  const full=()=>ESSAY_BLOCKS.map(b=>(D[b[0]]||"").trim()).filter(Boolean).join(" ");
  $("#copy").onclick=async()=>{try{await navigator.clipboard.writeText(full());toast("CopyFill","Сочинение скопировано");}catch(e){toast("XBold","Не удалось скопировать","","var(--coral)");}};
  $("#check").onclick=()=>gradeEssay(ex,full(),$("#res"));
  upd();});}

/* оценка сочинения по СК1–СК4 (ИИ или самопроверка) */
async function gradeEssay(ex,text,box,onScore,strict=false){
  const n=words(text).length;
  if(n<70){box.innerHTML=`<div class="verdict bad enter"><img src="${IMG("confused")}" alt=""><div><h3>Меньше 70 слов</h3><p>По критериям СК1–СК4 такая работа получает 0. Допиши ещё ${70-n} ${ruPlural(70-n,"слово","слова","слов")}.</p></div></div>`;onScore?.(0);return;}
  if(!aiOn())return selfGrade(box,"Сочинение",[["СК1","Дан ответ на вопрос",1],["СК2","Два примера из текста, к каждому есть пояснение",4],["СК3","Нет логических ошибок",2],["СК4","Есть вступление, основная часть и вывод",1]],onScore);
  box.innerHTML=`<div class="ai"><div class="h">${ico("RobotFill")} Словик проверяет сочинение${strict?" строже":""}…</div></div>`;
  try{
    const j=await aiJSON(`${AI_TONE}\nОцени сочинение ОГЭ-2027 (задание 13) строго по критериям ФИПИ 2027:
СК1 ответ на вопрос (0-1); СК2 два примера из текста и пояснение к каждому (0-4: по 2 балла за пример с пояснением, 1 за пример без пояснения); СК3 логичность (0-2); СК4 композиция (0-1).
Текст варианта: ${ex.text.join(" ")}\nВопрос: ${ex.essay}\nСочинение ученика: ${text}
Верни JSON {"ck1":0,"ck2":0,"ck3":0,"ck4":0,"comment":"что хорошо и что исправить, 3-4 предложения"}`,strict?"grade":"fast");
    showCrit(box,"Сочинение",[["СК1","Ответ на вопрос",j.ck1,1],["СК2","Примеры и пояснения",j.ck2,4],["СК3","Логичность",j.ck3,2],["СК4","Композиция",j.ck4,1]],j.comment,true);
    const sc=(+j.ck1||0)+(+j.ck2||0)+(+j.ck3||0)+(+j.ck4||0);S.essayHist.push({t:Date.now(),s:sc});save();rec("essay",sc>=6);onScore?.(sc);
    if(!strict)sendWork({kind:"essay",title:"Сочинение · "+ex.title,question:ex.essay,text,crit:[["СК1","Ответ на вопрос",+j.ck1||0,1],["СК2","Примеры и пояснения",+j.ck2||0,4],["СК3","Логичность",+j.ck3||0,2],["СК4","Композиция",+j.ck4||0,1]],total:sc,max:8});
    if(HW?.kind==="trainer"&&HW.ref==="essay")hwFinish(sc,8);
    if(!strict&&!CAP.sample&&hasClaudeKey()&&sonnetLeft()>0){const b=document.createElement("button");b.className="btn ghost sm";b.style.marginTop="10px";
      b.innerHTML=`${ico("ShieldCheckFill")} Проверить строже <span class="mini">(осталось ${sonnetLeft()} сегодня)</span>`;b.onclick=()=>gradeEssay(ex,text,box,onScore,true);box.appendChild(b);}
  }catch(e){selfGrade(box,"Сочинение",[["СК1","Дан ответ на вопрос",1],["СК2","Два примера из текста с пояснениями",4],["СК3","Нет логических ошибок",2],["СК4","Есть вступление, основная часть и вывод",1]],onScore);}
}
function showCrit(box,title,rows,comment,isAI){
  const sum=rows.reduce((s,r)=>s+(+r[2]||0),0),max=rows.reduce((s,r)=>s+r[3],0);
  box.innerHTML=`<div class="card enter" style="margin-top:12px"><div class="row"><h3>${title}: ${sum} из ${max}</h3><span class="spacer"></span>${isAI?`<span class="chip p">${ico("RobotFill")} оценка ИИ</span>`:`<span class="chip">самопроверка</span>`}</div>
   <div class="score">${rows.map(([c,t,v,m])=>`<div class="srow"><span><b>${c}</b> ${t}</span><b>${+v||0}/${m}</b><div class="bar"><i style="width:${(+v||0)/m*100}%"></i></div></div>`).join("")}</div>
   ${comment?`<div class="ai"><div class="h">${ico("RobotFill")} Комментарий</div><span class="cm"></span></div>`:""}
   ${isAI?`<p class="mini" style="margin-top:8px">Оценка ИИ ориентировочная: на экзамене работу проверяет эксперт.</p>`:""}</div>`;
  if(comment)box.querySelector(".cm").textContent=comment;
}
function selfGrade(box,title,crit,onScore){
  box.innerHTML=`<div class="card enter" style="margin-top:12px"><h3>${title}: самопроверка</h3><p class="mini">${aiOn()?"ИИ сейчас недоступен.":"ИИ-проверка работает в claude.ai или с ключом API в профиле."} Отметь честно, что получилось.</p>
   ${crit.map(([c,t,m],k)=>`<div class="srow" style="padding:8px 0;border-bottom:1px solid var(--line)"><span><b>${c}</b> ${t}</span><select data-k="${k}" style="width:auto">${Array.from({length:m+1},(_,v)=>`<option value="${v}">${v}</option>`).join("")}</select></div>`).join("")}
   <button class="btn sm" id="sgOk" style="margin-top:12px">Посчитать</button></div>`;
  box.querySelector("#sgOk").onclick=()=>{const v=$$("select[data-k]",box).map(s=>+s.value);
    showCrit(box,title,crit.map((c,k)=>[c[0],c[1],v[k],c[2]]),"",false);onScore?.(v.reduce((a,b)=>a+b,0));};
}

/* ── 3. Ударения ── */
function tStress(){focusView(()=>{
  const set=fresh("stress",STRESS,15,x=>x[0]);let i=0,right=0;
  const draw=()=>{
    if(i>=set.length)return tDone("Ударения",right,set.length,right*2);
    const [ok,bad]=set[i],opts=shuffle([ok,bad]);
    const show=w=>esc(w).replace(/([АЕЁИОУЫЭЮЯ])/,'<span style="color:var(--coral)">$1</span>');
    $("#screen").innerHTML=tHead("Ударения",i,set.length)+`
     <p class="qt" style="text-align:center">Как правильно?</p>
     <div class="grid2" style="margin-top:20px">${opts.map(w=>`<button class="btn ghost" style="font-size:24px;min-height:90px" data-w="${esc(w)}"><span>${show(w)}</span></button>`).join("")}</div>
     <p class="mini" style="text-align:center;margin-top:14px">Ударная гласная выделена заглавной буквой</p><div id="fb"></div>`;
    bindX();
    $$("[data-w]").forEach(b=>b.onclick=async()=>{
      const good=b.dataset.w===ok;if(good)right++;rec("t_stress",good);feedback(good,b);
      if(!good)addErr("stress",ok.toLowerCase(),ok,"Орфоэпическая норма: запомни ударение.");
      $$("[data-w]").forEach(x=>{x.disabled=true;if(x.dataset.w===ok)x.style.borderColor="var(--green)";else x.style.opacity=.5;});
      $("#fb").innerHTML=`<div class="row" style="justify-content:center;margin-top:14px">${canSay()?`<button class="btn ghost sm" id="say">${ico("SpeakerHighFill")} Послушать</button>`:""}<button class="btn sm" id="nx">Дальше</button></div>`;
      $("#say")&&($("#say").onclick=()=>say(ok.toLowerCase()).catch(()=>{}));
      $("#nx").onclick=()=>{i++;draw();};});
  };draw();});}

/* ── 4. Разметка пауз и логических ударений ── */
function tPause(){focusView(()=>{
  const src=fresh("pause",PAUSE_TEXTS,1,x=>x)[0];
  const toks=[];src.split(" ").forEach(t=>{if(t==="|")toks[toks.length-1].p=1;else{const st=/^\*.*\*[,.]?$/.test(t);toks.push({w:t.replace(/\*/g,""),s:st?1:0,p:0});}});
  const P=new Set(),A=new Set();
  $("#screen").innerHTML=tHead("Разметка текста",0,0)+`
   <p class="qt">Расставь паузы и логические ударения</p>
   <p class="mini">Нажми между словами, чтобы поставить паузу «|». Долгое нажатие или двойной тап по слову выделяет логическое ударение.</p>
   <div class="words" id="ws" style="font-size:19px">${toks.map((t,k)=>`<button class="w" data-k="${k}">${esc(t.w)}</button>${k<toks.length-1?`<button class="cg" data-g="${k}" aria-label="пауза после ${esc(t.w)}">·</button>`:""}`).join("")}</div>
   <div id="fb"></div>
   <div class="foot"><div class="grid2"><button class="btn ghost" id="listen">${ico("SpeakerHighFill")} Эталон</button><button class="btn" id="ok">Сравнить</button></div></div>`;
  bindX();
  $$(".cg").forEach(b=>b.onclick=()=>{const g=+b.dataset.g;P.has(g)?P.delete(g):P.add(g);b.textContent=P.has(g)?"|":"·";b.classList.toggle("on",P.has(g));sTap();});
  $$("#ws .w").forEach(b=>b.ondblclick=b.oncontextmenu=e=>{e.preventDefault();const k=+b.dataset.k;A.has(k)?A.delete(k):A.add(k);b.classList.toggle("sel",A.has(k));sTap();});
  $("#listen").onclick=()=>{const chunks=src.replace(/\*/g,"").split("|").map(s=>s.trim()).filter(Boolean);say(chunks,{rate:.9}).catch(()=>toast("SpeakerHighFill","Озвучка недоступна","","var(--coral)"));};
  $("#ok").onclick=()=>{
    const ref=new Set(toks.map((t,k)=>t.p?k:-1).filter(k=>k>=0&&k<toks.length-1)),refA=new Set(toks.map((t,k)=>t.s?k:-1).filter(k=>k>=0));
    const hit=[...P].filter(g=>ref.has(g)).length,prec=P.size?hit/P.size:0,recl=ref.size?hit/ref.size:1;
    $$(".cg").forEach(b=>{const g=+b.dataset.g;if(ref.has(g)&&P.has(g))b.classList.add("ok");else if(P.has(g))b.classList.add("bad");else if(ref.has(g)){b.classList.add("miss");b.textContent="|";}});
    $$("#ws .w").forEach(b=>{if(refA.has(+b.dataset.k))b.style.boxShadow="inset 0 -3px 0 var(--honey)";});
    const ok=prec>=.7&&recl>=.7;rec("t_pause",ok);feedback(ok);if(ok)addXP(10);
    $("#fb").innerHTML=`<div class="card enter"><h3>Совпало пауз: ${hit} из ${ref.size}</h3><p class="mini">Лишних: ${P.size-hit}. Жёлтым подчёркнуты логические ударения эталона. Паузы ставят на запятых, между группой подлежащего и сказуемого и перед важным словом.</p></div>`;};
});}

/* ── 31. Словарик ошибок ── */
const ERR_KIND={quiz:"Уроки",comma:"Запятые",base:"Основа",morph:"Состав слова",nn:"Н/НН",ne:"НЕ",finderr:"Найди ошибку",dict:"Диктант",vocab:"Словарные слова",stress:"Ударения",exam:"Пробник"};
function tErrs(){focusView(()=>{
  const groups={};S.errs.forEach(e=>(groups[e.kind]=groups[e.kind]||[]).push(e));
  $("#screen").innerHTML=tHead("Мой словарик ошибок",0,0)+`
   <p class="lede">Сюда попадает всё, в чём ты ошибался. Повтори карточки: то, что знаешь, уходит из словарика.</p>
   ${S.errs.length?`<button class="btn" id="rep">${ico("CardsFill")} Повторить ${Math.min(10,S.errs.length)} карточек</button>`:`<div class="card" style="text-align:center"><img src="${IMG("glasses")}" style="width:120px;margin:auto" alt=""><p>Ошибок пока нет. Отличная работа!</p></div>`}
   ${Object.entries(groups).map(([k,list])=>`<h2>${ERR_KIND[k]||k} <span class="chip">${list.length}</span></h2>
     ${list.slice(-12).reverse().map(e=>`<div class="card" style="margin-bottom:10px"><b>${esc(e.front)}</b><p style="margin:4px 0 0;color:var(--green-d)">${esc(e.back)}</p>${e.rule?`<p class="mini" style="margin:4px 0 0">${esc(e.rule)}</p>`:""}</div>`).join("")}`).join("")}`;
  bindX();
  $("#rep")&&($("#rep").onclick=()=>{
    const set=shuffle(S.errs).slice(0,10);let i=0,known=0;
    const draw=()=>{
      if(i>=set.length)return tDone("Словарик ошибок",known,set.length,known*2);
      const e=set[i];let open=false;
      $("#screen").innerHTML=tHead("Повтор ошибок",i,set.length)+`<div class="flash" id="fc" style="cursor:pointer" tabindex="0"><p class="mini">${ERR_KIND[e.kind]||""}</p><div style="font-size:22px;font-weight:900">${esc(e.front)}</div><div id="bk" style="display:none;margin-top:14px"><div style="color:var(--green-d);font-size:20px;font-weight:900">${esc(e.back)}</div><p class="mini">${esc(e.rule||"")}</p></div><p class="mini" id="tapHint">Вспомни ответ и нажми на карточку</p></div>
       <div class="grid2" id="btns" style="visibility:hidden"><button class="btn coral" data-k="0">Ещё не помню</button><button class="btn" data-k="1">Помню</button></div>`;
      bindX();
      $("#fc").onclick=$("#fc").onkeydown=()=>{if(open)return;open=true;$("#bk").style.display="block";$("#tapHint").remove();$("#btns").style.visibility="visible";};
      $$("#btns button").forEach(b=>b.onclick=()=>{if(+b.dataset.k){known++;S.errs=S.errs.filter(x=>x.k!==e.k);save();sOk();}else sTap();i++;draw();});
    };draw();});
});}

/* ── 35. Дуэль 60 секунд: бот или живой соперник ── */
const MYID=Math.random().toString(36).slice(2,10);
function duelPool(seed){const all=allQ().filter(x=>x.q.opts.length<=4&&x.q.type!=="gap");let s=seed;const rnd=()=>{s=(s*16807)%2147483647;return s/2147483647;};return all.map(v=>[rnd(),v]).sort((a,b)=>a[0]-b[0]).map(v=>v[1]);}
function openDuel(){focusView(()=>{
  const peers=()=>[...PEERS.entries()].map(([id,p])=>({id,st:p.state||p.presence||p.data||p})).filter(x=>x.st?.mid&&x.st.mid!==MYID);
  const draw=()=>{
    const list=peers();
    $("#screen").innerHTML=tHead("Дуэль 60 секунд",0,0)+`
     <div class="hero"><img src="${IMG("glasses")}" alt="" class="bob"><div class="bubble">Решай задания на скорость. Верный ответ +1, ошибка не отнимает очки, но тратит время.</div></div>
     <div class="grid2" style="margin:14px 0"><div class="card"><span class="mini">Победы</span><div style="font-size:28px;font-weight:900">${S.duels.w}</div></div><div class="card"><span class="mini">Поражения</span><div style="font-size:28px;font-weight:900">${S.duels.l}</div></div></div>
     <button class="btn plum" id="bot">${ico("RobotFill")} Сразиться с ботом Ёжиком</button>
     <h2>Онлайн</h2>
     ${ROOM?(list.length?list.map(p=>`<div class="card row" style="margin-bottom:10px"><span class="a" style="width:40px;height:40px;border-radius:50%;background:var(--card2);display:grid;place-items:center">${ico("UserFill")}</span><b class="spacer">${esc(p.st.name||"Ученик")}</b><button class="btn sm" data-p="${esc(p.st.mid)}">Вызвать</button></div>`).join("")
        :`<p class="mini">Сейчас в Словике больше никого нет. Поделись ссылкой с другом: когда он откроет приложение, его можно будет вызвать на дуэль.</p>`)
       :`<p class="mini">Живые дуэли работают, когда Словик открыт в claude.ai. Пока можно сразиться с ботом.</p>`}`;
    bindX();
    $("#bot").onclick=()=>duelRun({seed:Date.now()%2147483646+1,bot:true});
    $$("[data-p]").forEach(b=>b.onclick=()=>{const seed=Date.now()%2147483646+1;try{ROOM.emit("duel",{type:"invite",to:b.dataset.p,from:MYID,seed});}catch(e){}
      b.disabled=true;b.textContent="Ждём ответа…";VIEW.onDuel=m=>{if(m?.type==="accept"&&m.to===MYID)duelRun({seed:m.seed,peer:m.from,start:m.start});};});
  };
  try{ROOM?.presence({ready:true,mid:MYID,t:Date.now()});}catch(e){}
  VIEW.onPeers=draw;VIEW.onDuel=null;draw();
});}
async function duelInvite(m){
  if(m?.type!=="invite"||m.to!==MYID)return;
  const ok=await ask("Вызов на дуэль!","Тебя вызывают на дуэль на 60 секунд. Принять?",[["Нет","ghost",false],["Принять","plum",true]]);
  if(!ok)return;const start=Date.now()+2500;try{ROOM.emit("duel",{type:"accept",to:m.from,from:MYID,seed:m.seed,start});}catch(e){}
  duelRun({seed:m.seed,peer:m.from,start});
}
function duelRun(o){focusView(()=>{
  const pool=duelPool(o.seed);let i=0,me=0,op=0,left=60,timer=null,botT=null,over=false;
  const draw=()=>{
    const it=pool[i%pool.length],q=it.q,order=shuffle(q.opts.map((_,k)=>k));
    $("#screen").innerHTML=`<div class="lhead"><button class="x" id="x" aria-label="Сдаться">${ico("XBold")}</button><span class="clock ${left<=10?"hot":""}" id="clk">${Math.floor(left/60)}:${String(left%60).padStart(2,"0")}</span></div>
     <div class="grid2"><div class="card"><span class="mini">Ты</span><div style="font-size:32px;font-weight:900;color:var(--green-d)" id="me">${me}</div></div>
      <div class="card"><span class="mini">${o.bot?"Бот Ёжик":"Соперник"}</span><div style="font-size:32px;font-weight:900;color:var(--plum-d)" id="op">${op}</div></div></div>
     <p class="qt" style="margin-top:16px">${esc(q.q)}</p>${q.stem?`<div class="stem"><em>${esc(q.stem)}</em></div>`:""}
     <div class="opts">${order.map(k=>`<button class="opt" data-k="${k}">${esc(q.opts[k])}</button>`).join("")}</div>`;
    $("#x").onclick=()=>end(true);
    $$(".opt").forEach(b=>b.onclick=()=>{if(over)return;const ok=+b.dataset.k===q.a;b.classList.add(ok?"ok":"bad");
      if(ok){me++;sOk();}else sBad();rec(it.mid,ok);i++;try{if(o.peer)ROOM.emit("score",{to:o.peer,from:MYID,s:me});}catch(e){}setTimeout(()=>!over&&draw(),ok?200:600);});
  };
  const end=async(gaveUp)=>{
    if(over)return;over=true;clearInterval(timer);clearTimeout(botT);
    const win=!gaveUp&&me>op,draw_=!gaveUp&&me===op;
    if(win){S.duels.w++;award("duel");}else if(!draw_)S.duels.l++;save();
    tDone(win?"Победа в дуэли":draw_?"Ничья":"Дуэль проиграна",me,Math.max(me,op,1),win?20:5,`<p class="lede">Счёт ${me} : ${op}</p>`);
    $("#back").onclick=()=>openDuel();$("#back").textContent="К дуэлям";
  };
  VIEW.onScore=m=>{if(m?.to===MYID&&m.from===o.peer){op=m.s;const el=$("#op");if(el)el.textContent=op;}};
  VIEW.cleanup=()=>{over=true;clearInterval(timer);clearTimeout(botT);};
  const go_=()=>{
    draw();timer=setInterval(()=>{left--;const c=$("#clk");if(c){c.textContent=Math.floor(left/60)+":"+String(left%60).padStart(2,"0");c.classList.toggle("hot",left<=10);}if(left<=0)end(false);},1000);
    if(o.bot){const tick=()=>{botT=setTimeout(()=>{if(over)return;if(Math.random()<.72){op++;const el=$("#op");if(el){el.textContent=op;el.classList.add("bump");}}tick();},3200+Math.random()*3300);};tick();}
  };
  const wait=o.start?Math.max(0,o.start-Date.now()):0;
  if(wait){$("#screen").innerHTML=`<div class="bigclock" style="margin-top:30vh">Готовься…</div>`;setTimeout(go_,wait);}else go_();
});}
