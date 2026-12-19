/* Озвучка Словика через Yandex SpeechKit.
   Собирает все тексты, которые приложение читает вслух, и синтезирует недостающие mp3 в папку audio/.
   Запуск: SPEECHKIT_API_KEY=... node tools/tts.mjs   (без ключа только печатает список)
   Необязательно: SPEECHKIT_VOICE (по умолчанию alena), SPEECHKIT_EMOTION (neutral). */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "audio");
const KEY = process.env.SPEECHKIT_API_KEY || "";
const VOICE = process.env.SPEECHKIT_VOICE || "alena";
const EMOTION = process.env.SPEECHKIT_EMOTION || "neutral";

// тот же хэш, что в app_core.js (function hash)
function hash(t) { let h = 5381; for (let i = 0; i < t.length; i++) h = (h * 33 ^ t.charCodeAt(i)) >>> 0; return h.toString(36) + t.length; }

const files = ["data.js", "bank.js"].map((f) => path.join(ROOT, f)).filter((f) => fs.existsSync(f));
const code = files.map((f) => fs.readFileSync(f, "utf8")).join("\n;\n");
const D = vm.runInContext(code + "\n;({EXAMS,DICTATION,STRESS,PAUSE_TEXTS,ORAL_SETS,IZL:typeof IZL!=='undefined'?IZL:[]})", vm.createContext({ window: {}, console }));

/* item: key — текст, как его передаёт say(); text — что отдать синтезу; speed */
const items = new Map();
const add = (key, text, speed) => { key = String(key).trim(); if (key && !items.has(key)) items.set(key, { text: String(text).trim(), speed }); };
const stressMark = (w) => w.replace(/([АЕЁИОУЫЭЮЯ])/g, (m) => "+" + m.toLowerCase()); // «звонИт» -> «звон+ит»

const izls = [...D.EXAMS.map((e) => e.izl), ...D.IZL].filter(Boolean);
for (const I of izls) { add(I.title + ".", I.title + ".", 0.92); I.text.forEach((p) => add(p, p, 0.92)); }
D.DICTATION.forEach((s) => add(s, s, 0.8));
D.STRESS.forEach(([ok]) => add(ok.toLowerCase(), stressMark(ok), 0.95));
D.PAUSE_TEXTS.forEach((src) => src.replace(/\*/g, "").split("|").map((s) => s.trim()).filter(Boolean).forEach((c) => add(c, c, 0.9)));
D.ORAL_SETS.forEach((o) => (o.questions || []).forEach((q) => add(q.q, q.q, 1.0)));

fs.mkdirSync(OUT, { recursive: true });
const manifest = {};
let made = 0, have = 0, chars = 0;
for (const [key, it] of items) {
  const id = hash(key), file = id + ".mp3";
  manifest[id] = file;
  if (fs.existsSync(path.join(OUT, file))) { have++; continue; }
  chars += it.text.length;
  if (!KEY) continue;
  const body = new URLSearchParams({ text: it.text, lang: "ru-RU", voice: VOICE, emotion: EMOTION, speed: String(it.speed), format: "mp3" });
  let r;
  for (let attempt = 0; attempt < 3; attempt++) {
    r = await fetch("https://tts.api.cloud.yandex.net/speech/v1/tts:synthesize", { method: "POST", headers: { Authorization: "Api-Key " + KEY }, body });
    if (r.ok) break;
    if (r.status === 429 || r.status >= 500) { await new Promise((s) => setTimeout(s, 1500 * (attempt + 1))); continue; }
    break;
  }
  if (!r.ok) { console.error("Ошибка SpeechKit", r.status, await r.text(), "для:", it.text.slice(0, 60)); process.exitCode = 1; delete manifest[id]; continue; }
  fs.writeFileSync(path.join(OUT, file), Buffer.from(await r.arrayBuffer()));
  made++;
}
// удаляем только из манифеста то, чего нет на диске
for (const [id, f] of Object.entries(manifest)) if (!fs.existsSync(path.join(OUT, f))) delete manifest[id];
fs.writeFileSync(path.join(OUT, "manifest.json"), JSON.stringify(manifest));
console.log(`Текстов: ${items.size}. Уже было: ${have}. Озвучено сейчас: ${made}.${KEY ? "" : ` Без ключа: нужно озвучить ${items.size - have} (${chars} символов).`}`);
