/* Словик: серверная функция для Yandex Cloud Functions (Node.js 22).
   Вход и регистрация, прогресс каждого ученика, прокси к ИИ (aizona) с дневными лимитами.
   Все ключи приходят из переменных окружения (их можно подставить из Lockbox):
     TOKEN_SECRET   длинная случайная строка для подписи входа
     INVITE_CODE    код класса: без него зарегистрироваться нельзя
     ADMIN_EMAIL    почта учителя: видит список учеников и может сбросить пароль
     DEEPSEEK_KEY   ключ aizona для DeepSeek
     CLAUDE_KEY     ключ aizona для Claude Sonnet
     YDB_CONNECTION строка подключения к YDB: grpcs://ydb.serverless.yandexcloud.net:2135/?database=/ru-central1/...
   Необязательные: ALLOWED_ORIGIN, MODEL_FAST, MODEL_GRADE, LIMIT_FAST (по умолч. 200), LIMIT_GRADE (6). */
const crypto = require("crypto");

const ENV = process.env;
const CFG = {
  base: "https://api.aizona.club/v1",
  fast: ENV.MODEL_FAST || "deepseek-v4.1-flash",
  grade: ENV.MODEL_GRADE || "claude-sonnet-5-5",
  limFast: +(ENV.LIMIT_FAST || 200),
  limGrade: +(ENV.LIMIT_GRADE || 6),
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
  if (!p) throw new E("auth", 401);
  const u = await getJ("user:" + p.email);
  if (!u || u.uid !== p.uid || (u.pv || 0) !== (p.pv || 0)) throw new E("auth", 401);
  return u;
}
const issue = (u) => sign({ uid: u.uid, email: u.email, pv: u.pv || 0, exp: Date.now() + DAY30 });

/* ── действия ── */
const A = {
  async register(b) {
    const email = normEmail(b.email), name = String(b.name || "").trim().slice(0, 40), pw = String(b.password || "");
    if (!ENV.INVITE_CODE || String(b.code || "").trim() !== ENV.INVITE_CODE) throw new E("bad_code");
    if (!okEmail(email)) throw new E("bad_email");
    if (name.length < 2) throw new E("bad_name");
    if (pw.length < 8) throw new E("short_password");
    if (await store.get("user:" + email)) throw new E("exists");
    const salt = b64u(crypto.randomBytes(16));
    const u = { uid: b64u(crypto.randomBytes(9)), email, name, salt, hash: await scrypt(pw, salt), created: Date.now(), pv: 0 };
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
  async me(b, u) { return { user: pub(u), token: issue(u), left: await left(u) }; },
  async load(b, u) {
    const p = await getJ("prog:" + u.uid);
    return { data: p?.data || null, t: p?.t || 0 };
  },
  async save(b, u) {
    const s = JSON.stringify(b.data || {});
    if (s.length > 400_000) throw new E("too_big", 413);
    const t = Date.now();
    await store.put("prog:" + u.uid, JSON.stringify({ data: b.data, t }));
    await putJ("seen:" + u.uid, { name: u.name, email: u.email, t, xp: +b.data?.points || 0, streak: +b.data?.streak || 0, exams: (b.data?.exams || []).slice(-5) });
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
    const model = CFG[kind], key = kind === "grade" ? ENV.CLAUDE_KEY : ENV.DEEPSEEK_KEY;
    if (!key) throw new E(kind + "_off", 503);
    const prompt = String(b.prompt || "").slice(0, 24000);
    if (!prompt) throw new E("empty");
    const dk = "use:" + u.uid + ":" + today(), use = (await getJ(dk)) || { fast: 0, grade: 0, in: 0, out: 0 };
    if (use[kind] >= (kind === "grade" ? CFG.limGrade : CFG.limFast)) throw new E(kind + "_limit", 429);
    const max = Math.min(+b.max || 500, kind === "grade" ? 500 : 1000), temp = Math.max(0, Math.min(1, +b.temp || 0.5));
    const sys = b.json ? "Отвечай только валидным JSON без пояснений вокруг." : "";
    let r, text, inp = 0, out = 0;
    if (/^claude/.test(model)) {
      r = await fetch(CFG.base + "/messages", { method: "POST", headers: { "Content-Type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
        body: JSON.stringify({ model, max_tokens: max, temperature: temp, ...(sys ? { system: sys } : {}), messages: [{ role: "user", content: prompt }] }) });
    } else {
      r = await fetch(CFG.base + "/chat/completions", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + key },
        body: JSON.stringify({ model, max_tokens: max, temperature: temp, messages: (sys ? [{ role: "system", content: sys }] : []).concat({ role: "user", content: prompt }) }) });
    }
    if (r.status === 429) throw new E("rate_limited", 429);
    if (!r.ok) throw new E("upstream_" + r.status, 502);
    const j = await r.json();
    if (/^claude/.test(model)) { text = (j.content || []).map((c) => c.text || "").join(""); inp = j.usage?.input_tokens || 0; out = j.usage?.output_tokens || 0; }
    else { text = j.choices?.[0]?.message?.content || ""; inp = j.usage?.prompt_tokens || 0; out = j.usage?.completion_tokens || 0; }
    use[kind]++; use.in += inp; use.out += out; await putJ(dk, use);
    return { text, usage: { model, in: inp, out }, left: { fast: CFG.limFast - use.fast, grade: CFG.limGrade - use.grade } };
  },
  /* учитель */
  async students(b, u) {
    if (!isAdmin(u)) throw new E("forbidden", 403);
    const users = (await store.range("user:")).map((r) => JSON.parse(r.v));
    const seen = Object.fromEntries((await store.range("seen:")).map((r) => [r.k.slice(5), JSON.parse(r.v)]));
    return { list: users.filter((x) => x.email !== u.email).map((x) => ({ name: x.name, email: x.email, created: x.created, ...(seen[x.uid] || {}) })) };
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
  const use = (await getJ("use:" + u.uid + ":" + today())) || { fast: 0, grade: 0 };
  return { fast: CFG.limFast - use.fast, grade: CFG.limGrade - use.grade, gradeOn: !!ENV.CLAUDE_KEY, fastOn: !!ENV.DEEPSEEK_KEY };
}
const OPEN = new Set(["register", "login"]);

process.on("unhandledRejection", (e) => console.error("unhandled", e?.message || e));

/* GET по адресу функции — самопроверка: какие переменные заданы и видна ли база (без значений ключей) */
async function health(context) {
  const has = (k) => !!ENV[k];
  const out = { ok: true, env: Object.fromEntries(["YDB_CONNECTION","TOKEN_SECRET","INVITE_CODE","ADMIN_EMAIL","DEEPSEEK_KEY","CLAUDE_KEY","ALLOWED_ORIGIN"].map((k) => [k, has(k)])),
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
