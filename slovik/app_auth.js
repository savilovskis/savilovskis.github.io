/* ═══════════ Словик: вход, регистрация, кабинет, панель учителя ═══════════
   Работает, когда в config.js указан адрес серверной функции. */

const AUTH_ERR={
  bad_code:"Неверный код класса. Спроси его у учителя.",bad_email:"Проверь почту: похоже, в ней опечатка.",
  bad_name:"Напиши имя, хотя бы две буквы.",short_password:"Пароль должен быть не короче 8 символов.",
  exists:"Такая почта уже зарегистрирована. Попробуй войти.",bad_login:"Почта или пароль не подходят.",
  locked:"Слишком много попыток. Подожди 15 минут или попроси учителя сбросить пароль.",
  network:"Нет связи с сервером. Проверь интернет.",server_not_configured:"Сервер ещё не настроен.",
};
const authErr=e=>AUTH_ERR[e?.code]||"Что-то пошло не так. Попробуй ещё раз.";

function showAuth(mode="login"){
  cleanup?.();document.body.classList.add("focus");
  const reg=mode==="register";
  $("#screen").innerHTML=`<div class="auth enter">
    <img src="${IMG(reg?"hi":"glasses")}" class="bob auth-ava" alt="">
    <h1>${reg?"Давай знакомиться":"С возвращением!"}</h1>
    <p class="mini">${reg?"Создай свой кабинет: прогресс, ошибки и пробники будут только твоими.":"Войди, и Словик продолжит с того места, где ты остановился."}</p>
    <div class="aseg" role="tablist">
      <button role="tab" aria-selected="${!reg}" data-m="login">Вход</button>
      <button role="tab" aria-selected="${reg}" data-m="register">Регистрация</button>
    </div>
    <form id="af" novalidate>
      ${reg?`<label class="f" for="an">Имя</label><input type="text" id="an" autocomplete="given-name" maxlength="40" required>`:""}
      <label class="f" for="ae">Почта</label><input type="email" id="ae" autocomplete="email" inputmode="email" required>
      <label class="f" for="ap">Пароль</label><input type="password" id="ap" autocomplete="${reg?"new-password":"current-password"}" minlength="8" required>
      ${reg?`<p class="mini" style="margin:6px 0 0">Не короче 8 символов.</p>
      <label class="f" for="ac">Код класса</label><input type="text" id="ac" autocomplete="off" autocapitalize="characters" required>
      <p class="mini" style="margin:6px 0 0">Код даёт учитель.</p>`:""}
      <p class="aerr" id="aerr" role="alert"></p>
      <button class="btn" id="ago" type="submit">${reg?"Создать кабинет":"Войти"}</button>
    </form>
    ${reg?"":`<p class="mini" style="text-align:center;margin-top:14px">Забыл пароль? Попроси учителя: он выдаст новый.</p>`}
  </div>`;
  $$(".aseg button").forEach(b=>b.onclick=()=>showAuth(b.dataset.m));
  $("#af").onsubmit=async e=>{
    e.preventDefault();const btn=$("#ago"),err=$("#aerr");err.textContent="";
    const body={email:$("#ae").value,password:$("#ap").value};
    if(reg){body.name=$("#an").value;body.code=$("#ac").value;}
    btn.disabled=true;btn.textContent=reg?"Создаю…":"Вхожу…";
    try{
      const r=await api(reg?"register":"login",body);
      setSession({token:r.token,user:r.user});
      document.body.classList.remove("focus");
      boot.done=false;await boot();
      toast("SmileyFill",reg?`Привет, ${r.user.name}!`:`С возвращением, ${r.user.name}!`,reg?"Кабинет создан":"Прогресс загружен");
    }catch(x){err.textContent=authErr(x);btn.disabled=false;btn.textContent=reg?"Создать кабинет":"Войти";}
  };
  setTimeout(()=>$(reg?"#an":"#ae")?.focus(),50);
}

function logout(silent){
  if(saveT&&!silent){clearTimeout(saveT);syncUp(true);}
  setSession(null);S=JSON.parse(JSON.stringify(DEF));
  try{localStorage.removeItem("slovik:ai");}catch(e){}
  if(silent)toast("LockSimpleFill","Нужно войти заново","","var(--coral)");
  showAuth();
}

/* карточка аккаунта в профиле */
function accountCard(){
  if(!serverMode()||!SESSION)return "";
  const u=SESSION.user;
  return `<div class="card acc">
    <div class="row"><span class="acc-a">${esc((u.name||"У")[0].toUpperCase())}</span>
      <div class="spacer"><b>${esc(u.name)}</b><div class="mini">${esc(u.email)}${u.admin?" · учитель":""}</div></div>
      <button class="btn ghost sm" id="logout">${ico("ArrowLeftBold")} Выйти</button></div>
    <details class="pwd"><summary>Сменить пароль</summary>
      <label class="f" for="po">Старый пароль</label><input type="password" id="po" autocomplete="current-password">
      <label class="f" for="pn">Новый пароль</label><input type="password" id="pn" autocomplete="new-password" minlength="8">
      <p class="aerr" id="perr" role="alert"></p>
      <button class="btn sm" id="pgo">Сохранить пароль</button></details>
  </div>${u.admin?`<h2>Ученики</h2><div class="card" id="studs"><p class="mini">Загружаю…</p></div>`:""}`;
}
function accountWire(){
  if(!serverMode()||!SESSION)return;
  $("#logout").onclick=async()=>{if(await ask("Выйти из кабинета?","Прогресс сохранён на сервере. Войти можно с любого устройства."))logout();};
  $("#pgo").onclick=async()=>{
    const err=$("#perr");err.textContent="";
    try{const r=await api("password",{old:$("#po").value,password:$("#pn").value});setSession({...SESSION,token:r.token});toast("CheckBold","Пароль изменён");$("#po").value=$("#pn").value="";}
    catch(x){err.textContent=authErr(x);}
  };
  if(SESSION.user.admin)loadStudents();
}
async function loadStudents(){
  const box=$("#studs");if(!box)return;
  try{
    const all=(await api("students")).list;if(!box.isConnected)return;const list=all.filter(s=>s.email!==SESSION.user.email);
    list.sort((a,b)=>(b.t||0)-(a.t||0));
    const ago=t=>{if(!t)return "ещё не занимался";const d=Math.floor((Date.now()-t)/864e5);return d<1?"сегодня":d===1?"вчера":`${d} ${ruPlural(d,"день","дня","дней")} назад`;};
    box.innerHTML=list.length?list.map((s,i)=>`<div class="stu">
      <span class="acc-a">${esc((s.name||"У")[0].toUpperCase())}</span>
      <div class="spacer"><b>${esc(s.name)}</b><div class="mini">${esc(s.email)} · ${ago(s.t)}</div>
        <div class="stu-m"><span>${ico("DiamondFill")} ${s.xp||0}</span><span>${ico("FireFill")} ${s.streak||0}</span>${(s.exams||[]).length?`<span>${ico("ExamFill")} ${s.exams.map(e=>e.s).join(", ")}</span>`:""}</div></div>
      <button class="btn ghost sm" data-r="${i}">Новый пароль</button></div>`).join(""):`<p class="mini">Пока никто не зарегистрировался. Дай ученикам ссылку и код класса.</p>`;
    $$("[data-r]",box).forEach(b=>b.onclick=async()=>{
      const s=list[+b.dataset.r];
      if(!await ask(`Сбросить пароль ${s.name}?`,"Старый пароль перестанет работать, ученика выкинет из кабинета на всех устройствах."))return;
      try{const r=await api("reset",{email:s.email});await ask("Новый пароль",`${s.name}: ${r.password}\nПередай его ученику, потом он сможет сменить его в профиле.`,[["Готово","",true]]);}
      catch(x){toast("XBold","Не получилось",authErr(x),"var(--coral)");}
    });
  }catch(x){box.innerHTML=`<p class="mini">${esc(authErr(x))}</p>`;}
}
