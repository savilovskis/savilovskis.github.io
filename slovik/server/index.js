/* Словик: серверная функция для Yandex Cloud Functions (Node.js 22).
   Вход и регистрация, прогресс каждого ученика, прокси к ИИ (aizona) с дневными лимитами.
   Все ключи приходят из переменных окружения (их можно подставить из Lockbox):
     TOKEN_SECRET   длинная случайная строка для подписи входа
     INVITE_CODE    код класса: без него зарегистрироваться нельзя
     ADMIN_EMAIL    почта учителя: видит список учеников и может сбросить пароль
     DEEPSEEK_KEY   ключ aizona для DeepSeek
     CLAUDE_KEY     ключ aizona для Claude Sonnet
     YDB_CONNECTION строка подключения к YDB: grpcs://ydb.serverless.yandexcloud.net:2135/?database=/ru-central1/...
   Необязательные: ALLOWED_ORIGIN, MODEL_FAST, MODEL_GRADE. */
const crypto = require("crypto");

const ENV = process.env;
const VERSION = "2026-12-19 between_tools";
const CFG = {
  base: "https://api.aizona.club/v1",
  fast: ENV.MODEL_FAST || "deepseek-v4.1-flash",
  grade: ENV.MODEL_GRADE || "claude-sonnet-5-5",
  origin: ENV.ALLOWED_ORIGIN || "*",
};

/* ── хранилище: одна таблица kv(k Utf8, v Utf8) в YDB; в тестах — память ── */
let store;
function memoryStore() {
  const m = new Map();
  return {
    get: async (k) => (m.has(k) ? m.get(k) : null),
    put: async (k, v) => void m.set(k, v),
    range: async (p) => [...m.entries()].filter(([k]) => k.startsWith(p)).map(([k, v]) => ({ k, v })),
  };
}
/* SDK берёт путь базы из пути URL раньше, чем из ?database=, поэтому собираем строку сами:
   grpcs://хост:порт/ru-central1/... — подходит любая запись из консоли */
function ydbConn() {
  const raw = String(ENV.YDB_CONNECTION || "").trim().replace(/^["']|["']$/g, "");
  const u = new URL(raw);
  let db = u.searchParams.get("database") || (u.pathname !== "/" ? u.pathname : "");
  if (!db) throw new Error("YDB_CONNECTION: не указан путь базы");
  if (!db.startsWith("/")) db = "/" + db;
  return `${u.protocol}//${u.host}${db}`;
}
function ydbStore() {
  const { Driver, TokenAuthService, TypedValues } = require("ydb-sdk");
  const auth = new TokenAuthService("");
  let driver = null;
  const rows = (r) => (r.resultSets[0]?.rows || []).map((x) => ({ k: x.items[0].textValue, v: x.items[1]?.textValue }));
  async function q(text, params) {
    if (!driver) {
      driver = new Driver({ connectionString: ydbConn(), authService: auth });
      if (!(await driver.ready(8000))) { driver = null; throw new Error("ydb_unavailable"); }
    }
    try { return await driver.tableClient.withSessionRetry((s) => s.executeQuery(text, params), 10000, 3); }
    catch (e) { const d = driver; driver = null; try { d && d.destroy(); } catch (x) {} throw e; }
  }
  return {
    setToken: (t) => { if (t) auth.token = t; },
    async get(k) {
      const r = await q("DECLARE $k AS Utf8; SELECT k, v FROM kv WHERE k = $k;", { $k: TypedValues.utf8(k) });
      return rows(r)[0]?.v ?? null;
    },
    async put(k, v) {
      await q("DECLARE $k AS Utf8; DECLARE $v AS Utf8; UPSERT INTO kv (k, v) VALUES ($k, $v);", { $k: TypedValues.utf8(k), $v: TypedValues.utf8(v) });
    },
    async range(p) {
      const r = await q("DECLARE $a AS Utf8; DECLARE $b AS Utf8; SELECT k, v FROM kv WHERE k >= $a AND k < $b LIMIT 500;",
        { $a: TypedValues.utf8(p), $b: TypedValues.utf8(p + "\uffff") });
      return rows(r);
    },
  };
}
const getJ = async (k) => { const v = await store.get(k); return v ? JSON.parse(v) : null; };
const putJ = (k, o) => store.put(k, JSON.stringify(o));

/* ── пароли и вход ── */
const b64u = (b) => Buffer.from(b).toString("base64url");
const scrypt = (pw, salt) => new Promise((ok, no) => crypto.scrypt(pw, salt, 32, { N: 16384 }, (e, k) => (e ? no(e) : ok(k.toString("hex")))));
function sign(payload) {
  const body = b64u(JSON.stringify(payload));
  return body + "." + crypto.createHmac("sha256", ENV.TOKEN_SECRET).update(body).digest("base64url");
}
function verify(tok) {
  if (!tok || typeof tok !== "string" || !tok.includes(".")) return null;
  const [body, sig] = tok.split(".");
  const good = crypto.createHmac("sha256", ENV.TOKEN_SECRET).update(body).digest("base64url");
  if (sig.length !== good.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(good))) return null;
  const p = JSON.parse(Buffer.from(body, "base64url").toString());
  return p.exp > Date.now() ? p : null;
}
const normEmail = (e) => String(e || "").trim().toLowerCase();
const okEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e) && e.length <= 120;
const today = () => new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10); // день по Москве
const DAY30 = 30 * 86400e3;
const isAdmin = (u) => !!ENV.ADMIN_EMAIL && u.email === normEmail(ENV.ADMIN_EMAIL);
const pub = (u) => ({ uid: u.uid, email: u.email, name: u.name, admin: isAdmin(u) });
class E extends Error { constructor(code, status = 400) { super(code); this.code = code; this.status = status; } }

async function authUser(token) {
  const p = verify(token);
  if (!p || p.rep || !p.email) throw new E("auth", 401);
  const u = await getJ("user:" + p.email);
  if (!u || u.uid !== p.uid || (u.pv || 0) !== (p.pv || 0)) throw new E("auth", 401);
  return u;
}
const issue = (u) => sign({ uid: u.uid, email: u.email, pv: u.pv || 0, exp: Date.now() + DAY30 });

/* ── действия ── */
const A = {
  async register(b) {
    const email = normEmail(b.email), name = String(b.name || "").trim().slice(0, 40), pw = String(b.password || "");
    const code = String(b.code || "").trim().toUpperCase();
    const cls = await classByCode(code);
    if (!cls) throw new E("bad_code");
    if (!okEmail(email)) throw new E("bad_email");
    if (name.length < 2) throw new E("bad_name");
    if (pw.length < 8) throw new E("short_password");
    if (await store.get("user:" + email)) throw new E("exists");
    const salt = b64u(crypto.randomBytes(16));
    const u = { uid: b64u(crypto.randomBytes(9)), email, name, salt, hash: await scrypt(pw, salt), created: Date.now(), pv: 0, cls: cls.code };
    await store.put("uid:" + u.uid, email);
    await putJ("user:" + email, u);
    return { token: issue(u), user: pub(u) };
  },
  async login(b) {
    const email = normEmail(b.email);
    const u = await getJ("user:" + email);
    if (u?.lock && u.lock > Date.now()) throw new E("locked", 429);
    if (!u || (await scrypt(String(b.password || ""), u.salt)) !== u.hash) {
      if (u) { u.fails = (u.fails || 0) + 1; if (u.fails >= 8) { u.lock = Date.now() + 15 * 60e3; u.fails = 0; } await putJ("user:" + email, u); }
      throw new E("bad_login", 401);
    }
    if (u.fails || u.lock) { u.fails = 0; u.lock = 0; await putJ("user:" + email, u); }
    return { token: issue(u), user: pub(u) };
  },
  async me(b, u) { const c = await classByCode(clsOf(u)); return { user: { ...pub(u), cls: clsOf(u), clsName: c?.name || "" }, token: issue(u), left: await left(u) }; },
  async load(b, u) {
    const p = await getJ("prog:" + u.uid);
    return { data: p?.data || null, t: p?.t || 0 };
  },
  async save(b, u) {
    const s = JSON.stringify(b.data || {});
    if (s.length > 400_000) throw new E("too_big", 413);
    const t = Date.now();
    await store.put("prog:" + u.uid, JSON.stringify({ data: b.data, t }));
    const sum = b.summary && JSON.stringify(b.summary).length < 20000 ? b.summary : {};
    await putJ("seen:" + u.uid, { ...sum, name: u.name, email: u.email, cls: u.cls || "", uid: u.uid, t, xp: +b.data?.points || 0, streak: +b.data?.streak || 0, exams: (b.data?.exams || []).slice(-10) });
    return { t };
  },
  async password(b, u) {
    if ((await scrypt(String(b.old || ""), u.salt)) !== u.hash) throw new E("bad_login", 401);
    if (String(b.password || "").length < 8) throw new E("short_password");
    u.salt = b64u(crypto.randomBytes(16)); u.hash = await scrypt(String(b.password), u.salt); u.pv = (u.pv || 0) + 1;
    await putJ("user:" + u.email, u);
    return { token: issue(u) };
  },
  async ai(b, u) {
    const kind = b.kind === "grade" ? "grade" : "fast";
    const model = CFG[kind], key = /^claude/.test(CFG[kind]) ? ENV.CLAUDE_KEY : ENV.DEEPSEEK_KEY;
    if (!key) throw new E(kind + "_off", 503);
    const prompt = String(b.prompt || "").slice(0, 24000);
    if (!prompt) throw new E("empty");
    let max = Math.min(+b.max || 500, 3000), temp = Math.max(0, Math.min(1, +b.temp || 0.5));
    const sys = b.json ? "Отвечай только валидным JSON без пояснений вокруг." : "";
    const claude = /^claude/.test(model);
    /* размышления выключаем (у Claude Sonnet 5.5 — режим between_tools: без инструментов он отвечает сразу): иначе модель тратит весь лимит на скрытые рассуждения и ответ обрывается */
    const send = (noThink) => (claude
      ? fetch(CFG.base + "/messages", { method: "POST", headers: { "Content-Type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
          body: JSON.stringify({ model, max_tokens: max, ...(noThink ? { thinking: { type: "between_tools" } } : {}), ...(sys ? { system: sys } : {}), messages: [{ role: "user", content: prompt }] }) })
      : fetch(CFG.base + "/chat/completions", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + key },
          body: JSON.stringify({ model, max_tokens: max, temperature: temp, ...(noThink ? { thinking: { type: "disabled" } } : {}),
            ...(noThink && b.json ? { response_format: { type: "json_object" } } : {}),
            messages: (sys ? [{ role: "system", content: sys }] : []).concat({ role: "user", content: prompt }) }) }));
    /* ждём ответа до победного: до 4 попыток, пауза растёт; обрезанный ответ — повтор с большим лимитом */
    const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
    let text = "", inp = 0, out = 0, stop, thought = 0, lastErr = "no_answer", noThink = true;
    for (let i = 0; i < 4; i++) {
      if (i) await sleep([0, 2000, 5000, 10000][i]);
      let r;
      try { r = await send(noThink); } catch (e) { lastErr = "network"; console.log("ai network", String(e)); continue; }
      if (r.status === 400 && noThink) { console.log("ai 400 with noThink:", (await r.text()).slice(0, 300)); noThink = false; i--; continue; }
      if (r.status === 429 || r.status >= 500) { lastErr = "upstream_" + r.status; console.log("ai retry", r.status, (await r.text()).slice(0, 200)); continue; }
      if (!r.ok) { console.log("ai upstream", r.status, (await r.text()).slice(0, 300)); throw new E("upstream_" + r.status, 502); }
      const j = await r.json();
      if (claude) { text = (j.content || []).filter((c) => (!c.type || c.type === "text") && c.text).map((c) => c.text || "").join(""); thought = (j.content || []).filter((c) => c.type && c.type !== "text").length;
        inp = j.usage?.input_tokens || 0; out = j.usage?.output_tokens || 0; stop = j.stop_reason; }
      else { const m = j.choices?.[0]?.message || {}; text = m.content || ""; thought = (m.reasoning_content || m.reasoning || "").length;
        inp = j.usage?.prompt_tokens || 0; out = j.usage?.completion_tokens || 0; stop = j.choices?.[0]?.finish_reason; }
      console.log(JSON.stringify({ ai: model, try: i + 1, max, in: inp, out, stop, textLen: text.length, thought }));
      const cut = stop === "max_tokens" || stop === "length";
      if (text.trim() && !(cut && b.json)) break;
      lastErr = text.trim() ? "cut" : thought ? "only_thinking" : "empty_answer";
      if (cut) max = Math.min(max * 2, 4000);
      if (i === 3 && text.trim()) break;   // последний шанс: отдаём что есть, клиент вытащит целые баллы
    }
    if (!text.trim()) throw new E(lastErr, 502);
    return { text, stop, usage: { model, in: inp, out } };
  },
  /* учитель */
  async students(b, u) {
    needAdmin(u);
    const users = (await store.range("user:")).map((r) => JSON.parse(r.v));
    const seen = Object.fromEntries((await store.range("seen:")).map((r) => [r.k.slice(5), JSON.parse(r.v)]));
    return { classes: await allClasses(),
      list: users.filter((x) => x.email !== u.email).map((x) => ({ ...(seen[x.uid] || {}), name: x.name, email: x.email, uid: x.uid, cls: clsOf(x), created: x.created })) };
  },
  async student(b, u) {
    needAdmin(u);
    const x = await userByUid(String(b.uid || ""));
    if (!x) throw new E("no_user", 404);
    const subs = (await store.range("sub:" + x.uid + ":")).map((r) => ({ key: r.k, ...JSON.parse(r.v), text: undefined })).reverse().slice(0, 30);
    const msgs = (await store.range("msg:" + x.uid + ":")).map((r) => JSON.parse(r.v)).reverse().slice(0, 20);
    return { seen: (await getJ("seen:" + x.uid)) || {}, name: x.name, email: x.email, cls: clsOf(x), uid: x.uid, subs, msgs };
  },
  /* классы */
  async classAdd(b, u) {
    needAdmin(u);
    const name = cut(b.name, 40).trim(); if (name.length < 1) throw new E("bad_name");
    let code; do { code = Array.from(crypto.randomBytes(6), (x) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[x % 32]).join(""); } while (await store.get("class:" + code));
    const c = { code, name, created: Date.now() }; await putJ("class:" + code, c);
    return { class: c, classes: await allClasses() };
  },
  async classRename(b, u) {
    needAdmin(u);
    const code = cut(b.code, 20).toUpperCase(), c = await classByCode(code); if (!c) throw new E("no_class", 404);
    c.name = cut(b.name, 40).trim() || c.name; await putJ("class:" + code, c);
    return { classes: await allClasses() };
  },
  async moveStudent(b, u) {
    needAdmin(u);
    const x = await userByUid(String(b.uid || "")), c = await classByCode(cut(b.code, 20).toUpperCase());
    if (!x || !c) throw new E("no_user", 404);
    x.cls = c.code; await putJ("user:" + x.email, x);
    const sn = await getJ("seen:" + x.uid); if (sn) { sn.cls = c.code; await putJ("seen:" + x.uid, sn); }
    return {};
  },
  /* домашние задания и контрольные */
  async hwAdd(b, u) {
    needAdmin(u);
    const c = await classByCode(cut(b.cls, 20).toUpperCase()); if (!c) throw new E("no_class", 404);
    const kinds = ["topic", "trainer", "exam", "oral", "custom"]; if (!kinds.includes(b.kind)) throw new E("bad_kind");
    const id = rid(), hw = { id, cls: c.code, kind: b.kind, ref: cut(b.ref, 40), n: Math.max(1, Math.min(40, +b.n || 10)), full: !!b.full,
      minutes: Math.max(5, Math.min(235, +b.minutes || 30)), title: cut(b.title, 80), due: +b.due || 0, start: +b.start || 0, created: Date.now() };
    await putJ("hw:" + c.code + ":" + id, hw);
    return { hw };
  },
  async hwDel(b, u) { needAdmin(u); const k = String(b.key || ""); if (!k.startsWith("hw:")) throw new E("bad_key"); await store.put(k, ""); return {}; },
  async hwAll(b, u) {
    needAdmin(u);
    const hws = (await store.range("hw:")).filter((r) => r.v).map((r) => ({ key: r.k, ...JSON.parse(r.v) }));
    const res = {}; for (const r of await store.range("hwr:")) { const [, id] = r.k.split(":"); (res[id] = res[id] || []).push(JSON.parse(r.v)); }
    return { list: hws.map((h) => ({ ...h, results: res[h.id] || [] })).sort((a, b) => b.created - a.created), classes: await allClasses() };
  },
  async hwDone(b, u) {
    const id = cut(b.id, 40), hw = await getJ("hw:" + clsOf(u) + ":" + id);
    if (!hw) throw new E("no_hw", 404);
    const prev = await getJ("hwr:" + id + ":" + u.uid);
    const r = { uid: u.uid, name: u.name, score: +b.score || 0, max: +b.max || 0, t: Date.now(), tries: (prev?.tries || 0) + 1 };
    if (prev && prev.max && prev.score / prev.max > r.score / (r.max || 1)) { prev.tries = r.tries; prev.lastT = r.t; await putJ("hwr:" + id + ":" + u.uid, prev); return { best: prev }; }
    await putJ("hwr:" + id + ":" + u.uid, r);
    return { best: r };
  },
  /* сводка для ученика: задания класса, свои вопросы учителя, сообщения, проверенные работы */
  async mine(b, u) {
    const cls = clsOf(u);
    const hws = (await store.range("hw:" + cls + ":")).filter((r) => r.v).map((r) => JSON.parse(r.v));
    for (const h of hws) h.mine = await getJ("hwr:" + h.id + ":" + u.uid);
    const cq = (await store.range("cq:" + cls + ":")).filter((r) => r.v).map((r) => ({ id: r.k.split(":")[2], ...JSON.parse(r.v) }));
    const inbox = (await store.range("msg:" + u.uid + ":")).map((r) => JSON.parse(r.v)).slice(-30);
    const subs = (await store.range("sub:" + u.uid + ":")).map((r) => { const x = JSON.parse(r.v); return { key: r.k, kind: x.kind, title: x.title, t: x.t, total: x.total, max: x.max, teacher: x.teacher || null }; }).slice(-20);
    return { hw: hws, cq, inbox, subs, cls };
  },
  /* работы на проверку */
  async submit(b, u) {
    const kinds = ["essay", "exam", "izl"]; if (!kinds.includes(b.kind)) throw new E("bad_kind");
    const key = "sub:" + u.uid + ":" + Date.now().toString(36);
    const x = { kind: b.kind, title: cut(b.title, 120), question: cut(b.question, 400), text: cut(b.text, 12000), izl: cut(b.izl, 8000),
      ai: b.ai && typeof b.ai === "object" ? b.ai : null, crit: Array.isArray(b.crit) ? b.crit.slice(0, 20) : [], total: +b.total || 0, max: +b.max || 0,
      test: b.test ?? null, t: Date.now(), name: u.name, uid: u.uid, cls: clsOf(u), teacher: null };
    await putJ(key, x);
    return { key };
  },
  async works(b, u) {
    needAdmin(u);
    const list = (await store.range("sub:")).map((r) => { const x = JSON.parse(r.v); return { key: r.k, kind: x.kind, title: x.title, name: x.name, uid: x.uid, cls: x.cls, t: x.t, total: x.total, max: x.max, teacher: x.teacher }; });
    return { list: list.sort((a, b) => b.t - a.t).slice(0, 200) };
  },
  async work(b, u) {
    const k = String(b.key || ""); if (!k.startsWith("sub:")) throw new E("bad_key");
    const x = await getJ(k); if (!x) throw new E("no_work", 404);
    if (!isAdmin(u) && x.uid !== u.uid) throw new E("forbidden", 403);
    return { work: { key: k, ...x } };
  },
  async review(b, u) {
    needAdmin(u);
    const k = String(b.key || ""); if (!k.startsWith("sub:")) throw new E("bad_key");
    const x = await getJ(k); if (!x) throw new E("no_work", 404);
    x.teacher = { total: +b.total || 0, crit: Array.isArray(b.crit) ? b.crit.slice(0, 20) : [], comment: cut(b.comment, 2000), t: Date.now(), by: u.name };
    await putJ(k, x);
    await putJ("msg:" + x.uid + ":" + Date.now().toString(36), { kind: "review", key: k, title: x.title, total: x.teacher.total, max: x.max, text: x.teacher.comment, t: Date.now(), from: u.name });
    return { work: { key: k, ...x } };
  },
  /* сообщения ученику: похвала, напоминание, свой текст */
  async message(b, u) {
    needAdmin(u);
    const uids = [].concat(b.uid || []).map(String).slice(0, 60); if (!uids.length) throw new E("no_user");
    const kind = ["praise", "nudge", "note"].includes(b.kind) ? b.kind : "note", text = cut(b.text, 500);
    for (const uid of uids) await putJ("msg:" + uid + ":" + Date.now().toString(36) + crypto.randomBytes(2).toString("hex"), { kind, text, t: Date.now(), from: u.name });
    return { sent: uids.length };
  },
  /* свои вопросы учителя */
  async cqAdd(b, u) {
    needAdmin(u);
    const c = await classByCode(cut(b.cls, 20).toUpperCase()); if (!c) throw new E("no_class", 404);
    const opts = (Array.isArray(b.opts) ? b.opts : []).map((o) => cut(o, 200).trim()).filter(Boolean).slice(0, 6);
    const a = +b.ans; if (opts.length < 2 || !(a >= 0 && a < opts.length) || !cut(b.q, 300).trim()) throw new E("bad_question");
    const q = { q: cut(b.q, 300), stem: cut(b.stem, 500), opts, a, rule: cut(b.rule, 500), hint: cut(b.hint, 200), t: Date.now() };
    await putJ("cq:" + c.code + ":" + rid(), q);
    return { ok: true };
  },
  async cqAll(b, u) { needAdmin(u); return { list: (await store.range("cq:")).filter((r) => r.v).map((r) => ({ key: r.k, cls: r.k.split(":")[1], ...JSON.parse(r.v) })) }; },
  async cqDel(b, u) { needAdmin(u); const k = String(b.key || ""); if (!k.startsWith("cq:")) throw new E("bad_key"); await store.put(k, ""); return {}; },
  /* отчёт для родителей: ссылка только на чтение, действует 60 дней */
  async parentLink(b, u) {
    needAdmin(u);
    const x = await userByUid(String(b.uid || "")); if (!x) throw new E("no_user", 404);
    return { rt: sign({ rep: x.uid, exp: Date.now() + 60 * 86400e3 }) };
  },
  async report(b) {
    const p = verify(String(b.rt || ""));
    if (!p || !p.rep) throw new E("bad_link", 403);
    const x = await userByUid(p.rep); if (!x) throw new E("no_user", 404);
    const seen = (await getJ("seen:" + x.uid)) || {};
    const subs = (await store.range("sub:" + x.uid + ":")).map((r) => { const s = JSON.parse(r.v); return { kind: s.kind, title: s.title, t: s.t, total: s.teacher?.total ?? s.total, max: s.max, checked: !!s.teacher }; }).slice(-10);
    const cls = clsOf(x), hws = (await store.range("hw:" + cls + ":")).filter((r) => r.v).map((r) => JSON.parse(r.v));
    let done = 0; for (const h of hws) if (await getJ("hwr:" + h.id + ":" + x.uid)) done++;
    return { name: x.name, seen, subs, hw: { total: hws.length, done }, until: p.exp };
  },
  async reset(b, u) {
    if (!isAdmin(u)) throw new E("forbidden", 403);
    const t = await getJ("user:" + normEmail(b.email));
    if (!t) throw new E("no_user", 404);
    const pw = b64u(crypto.randomBytes(6));
    t.salt = b64u(crypto.randomBytes(16)); t.hash = await scrypt(pw, t.salt); t.pv = (t.pv || 0) + 1; t.fails = 0; t.lock = 0;
    await putJ("user:" + t.email, t);
    return { password: pw };
  },
};
async function left(u) {
  return { fast: 1, grade: 1, gradeOn: !!ENV.CLAUDE_KEY, fastOn: !!ENV.DEEPSEEK_KEY };
}
/* классы: основной код из INVITE_CODE и коды, созданные учителем */
async function classByCode(code) {
  if (!code) return null;
  const c = await getJ("class:" + code);
  if (c) return c;
  if (ENV.INVITE_CODE && code === ENV.INVITE_CODE.trim().toUpperCase()) return { code, name: "Основной класс" };
  return null;
}
async function allClasses() {
  const list = (await store.range("class:")).map((r) => JSON.parse(r.v));
  const main = ENV.INVITE_CODE ? ENV.INVITE_CODE.trim().toUpperCase() : null;
  if (main && !list.some((c) => c.code === main)) list.unshift({ code: main, name: "Основной класс" });
  return list;
}
const needAdmin = (u) => { if (!isAdmin(u)) throw new E("forbidden", 403); };
const rid = () => Date.now().toString(36) + crypto.randomBytes(3).toString("hex");
const cut = (x, n) => String(x ?? "").slice(0, n);
async function userByUid(uid) {
  if (!uid) return null;
  const em = await store.get("uid:" + uid); if (em) return getJ("user:" + em);
  const hit = (await store.range("user:")).map((r) => JSON.parse(r.v)).find((x) => x.uid === uid); // аккаунты до появления индекса
  if (hit) await store.put("uid:" + uid, hit.email);
  return hit || null;
}
const clsOf = (u) => (u.cls || (ENV.INVITE_CODE || "").trim().toUpperCase());
const OPEN = new Set(["register", "login", "report"]);

process.on("unhandledRejection", (e) => console.error("unhandled", e?.message || e));

/* GET по адресу функции — самопроверка: какие переменные заданы и видна ли база (без значений ключей) */
async function health(context) {
  const has = (k) => !!ENV[k];
  const out = { ok: true, version: VERSION, env: Object.fromEntries(["YDB_CONNECTION","TOKEN_SECRET","INVITE_CODE","ADMIN_EMAIL","DEEPSEEK_KEY","CLAUDE_KEY","ALLOWED_ORIGIN"].map((k) => [k, has(k)])),
    database: (() => { try { return new URL(ydbConn()).pathname; } catch (e) { return String(e.message); } })(), serviceAccount: !!context?.token?.access_token };
  try { if (!store) store = ENV.STORE === "memory" ? memoryStore() : ydbStore(); store.setToken?.(context?.token?.access_token); await store.get("health"); out.db = "ok"; }
  catch (e) { out.ok = false; out.db = String(e?.message || e).replace(/"grpc-status-details-bin".*$/, "").slice(0, 300); }
  return out;
}

/* ── точка входа Cloud Functions ── */
module.exports.handler = async function (event, context) {
  const headers = { "Content-Type": "application/json; charset=utf-8", "Access-Control-Allow-Origin": CFG.origin, "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Allow-Methods": "POST, OPTIONS", "Cache-Control": "no-store" };
  if (event.httpMethod === "OPTIONS") return { statusCode: 204, headers, body: "" };
  if (event.httpMethod === "GET") return { statusCode: 200, headers, body: JSON.stringify(await health(context), null, 2) };
  try {
    if (!ENV.TOKEN_SECRET || ENV.TOKEN_SECRET.length < 24) throw new E("server_not_configured", 500);
    if (!store) store = ENV.STORE === "memory" ? memoryStore() : ydbStore();
    store.setToken?.(context?.token?.access_token);
    let raw = event.body || "{}";
    if (event.isBase64Encoded) raw = Buffer.from(raw, "base64").toString();
    if (raw.length > 500_000) throw new E("too_big", 413);
    const b = JSON.parse(raw);
    const fn = A[b.a];
    if (!fn) throw new E("unknown_action", 404);
    const u = OPEN.has(b.a) ? null : await authUser(b.token);
    return { statusCode: 200, headers, body: JSON.stringify({ ok: true, ...(await fn(b, u)) }) };
  } catch (e) {
    const code = e.code && e instanceof E ? e.code : "server_error";
    if (!(e instanceof E)) console.error(e);
    return { statusCode: e.status || 500, headers, body: JSON.stringify({ ok: false, error: code }) };
  }
};
module.exports._test = { memoryStore, setStore: (s) => (store = s) };
