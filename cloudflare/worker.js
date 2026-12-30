/* Tenglish Girlfriend — Telegram bot server (Cloudflare Worker)
 *
 * Telegram sends each update to POST /telegram. The Worker answers with an AI
 * reply (Pollinations Classic, then Cloudflare Workers AI) or with built-in
 * Tenglish replies when the AI is not available. Chat memory is stored in
 * Cloudflare KV, encrypted with AES-256-GCM (key from the STATE_KEY secret).
 * The bot token is kept only in the encrypted Worker secret TELEGRAM_BOT_TOKEN.
 * No browser is needed.
 */

const TG_API = "https://api.telegram.org/bot";
const POLL_URL = "https://text.pollinations.ai/openai";
const POLL_MODEL = "openai-fast";
const WA_MODELS = ["@cf/meta/llama-3.3-70b-instruct-fp8-fast", "@cf/meta/llama-3.1-8b-instruct-fast", "@cf/mistralai/mistral-small-3.1-24b-instruct"];
const DEFAULT_HER_NAME = "Tenglish Girlfriend";
const DEFAULT_BEHAVIOUR = "Normal tone. Be a sweet, caring Telugu girlfriend from Hyderabad. Keep replies friendly and natural like real chat. Follow my language. Use the name I tell you.";
const ALLOWED_ORIGINS = ["https://moneshteja.github.io", "http://localhost:3000", "http://127.0.0.1:3000"];

/* ------------------------------------------------------------------ *
 *  Small helpers
 * ------------------------------------------------------------------ */

function text(body, status = 200, headers = {}) {
  return new Response(String(body), { status, headers: Object.assign({ "Content-Type": "text/plain; charset=utf-8" }, headers) });
}

function json(obj, status = 200, headers = {}) {
  return new Response(JSON.stringify(obj), { status, headers: Object.assign({ "Content-Type": "application/json; charset=utf-8" }, headers) });
}

function sleep(ms) { return new Promise(function (res) { setTimeout(res, ms); }); }

function safeEqual(a, b) {
  const x = String(a || ""), y = String(b || "");
  if (!x || !y || x.length !== y.length) { return false; }
  let d = 0;
  for (let i = 0; i < x.length; i++) { d |= x.charCodeAt(i) ^ y.charCodeAt(i); }
  return d === 0;
}

function corsHeaders(request) {
  const origin = request.headers.get("Origin") || "";
  const allow = ALLOWED_ORIGINS.indexOf(origin) !== -1 ? origin : ALLOWED_ORIGINS[0];
  return {
    "Access-Control-Allow-Origin": allow,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Vary": "Origin"
  };
}

function nextUtcMidnight() {
  const d = new Date();
  d.setUTCHours(24, 0, 0, 0);
  return d.getTime();
}

function istTime() {
  const now = new Date(Date.now() + 5.5 * 3600 * 1000);
  const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  let h = now.getUTCHours();
  const m = String(now.getUTCMinutes()).padStart(2, "0");
  const ampm = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  return days[now.getUTCDay()] + " " + h + ":" + m + " " + ampm + " IST";
}

/* ------------------------------------------------------------------ *
 *  Encrypted KV storage (AES-256-GCM, key = SHA-256(STATE_KEY))
 * ------------------------------------------------------------------ */

const enc = new TextEncoder();
const dec = new TextDecoder();

function b64(buf) {
  const a = new Uint8Array(buf);
  let s = "";
  for (let i = 0; i < a.length; i++) { s += String.fromCharCode(a[i]); }
  return btoa(s);
}

function ub64(s) {
  const bin = atob(s);
  const a = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) { a[i] = bin.charCodeAt(i); }
  return a;
}

async function stateKey(env) {
  const raw = env.STATE_KEY || env.TELEGRAM_BOT_TOKEN;
  if (!raw) { throw new Error("STATE_KEY is not set"); }
  const h = await crypto.subtle.digest("SHA-256", enc.encode(raw));
  return crypto.subtle.importKey("raw", h, "AES-GCM", false, ["encrypt", "decrypt"]);
}

async function kvPut(env, key, obj) {
  try {
    const k = await stateKey(env);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, k, enc.encode(JSON.stringify(obj)));
    await env.TG_KV.put(key, JSON.stringify({ v: 1, iv: b64(iv), ct: b64(ct) }));
  } catch (e) {
    /* Without STATE_KEY the bot still answers; chat memory is just not saved. */
  }
}

async function kvGet(env, key) {
  try {
    const raw = await env.TG_KV.get(key);
    if (!raw) { return null; }
    const o = JSON.parse(raw);
    const k = await stateKey(env);
    const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: ub64(o.iv) }, k, ub64(o.ct));
    return JSON.parse(dec.decode(pt));
  } catch (e) {
    return null;
  }
}

async function getConfig(env) {
  const c = await kvGet(env, "cfg");
  return c && typeof c === "object" ? c : {};
}

async function setConfig(env, cfg) {
  await kvPut(env, "cfg", cfg);
}

/* ------------------------------------------------------------------ *
 *  Telegram API helpers
 * ------------------------------------------------------------------ */

async function tgApi(env, token, method, params) {
  try {
    const r = await fetch(TG_API + token + "/" + method, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(params || {})
    });
    return await r.json();
  } catch (e) {
    return null;
  }
}

async function tgSend(env, token, chatId, textMsg) {
  return tgApi(env, token, "sendMessage", { chat_id: chatId, text: textMsg });
}

async function tgTyping(env, token, chatId) {
  return tgApi(env, token, "sendChatAction", { chat_id: chatId, action: "typing" });
}

/* Send the bot's Telegram profile photo. Returns true when a photo was sent. */
async function tgSendBotPhoto(env, token, chatId, caption) {
  const cfg = await getConfig(env);
  let botId = cfg.botId;
  if (!botId) {
    const me = await tgApi(env, token, "getMe", {});
    if (me && me.ok && me.result) {
      botId = me.result.id;
      cfg.botId = botId;
      cfg.botUsername = me.result.username || "";
      await setConfig(env, cfg);
    }
  }
  let fileId = cfg.profileFileId || "";
  if (!fileId && botId) {
    const ph = await tgApi(env, token, "getUserProfilePhotos", { user_id: botId, limit: 1 });
    const photos = ph && ph.ok && ph.result && ph.result.photos;
    if (photos && photos.length && photos[0] && photos[0].length) {
      fileId = photos[0][photos[0].length - 1].file_id || "";
    }
  }
  if (!fileId) { return false; }
  const f = await tgApi(env, token, "getFile", { file_id: fileId });
  const path = f && f.ok && f.result && f.result.file_path;
  if (!path) { return false; }
  try {
    const r = await fetch("https://api.telegram.org/file/bot" + token + "/" + path);
    if (!r.ok) { return false; }
    const blob = await r.blob();
    const fd = new FormData();
    fd.append("chat_id", String(chatId));
    fd.append("caption", caption);
    fd.append("photo", blob, "profile.jpg");
    const sent = await fetch(TG_API + token + "/sendPhoto", { method: "POST", body: fd }).then(function (x) { return x.json(); });
    if (sent && sent.ok) {
      if (!cfg.profileFileId) { cfg.profileFileId = fileId; await setConfig(env, cfg); }
      return true;
    }
  } catch (e) {}
  return false;
}

/* ------------------------------------------------------------------ *
 *  Rule engine (built-in Tenglish replies, name and like learning)
 * ------------------------------------------------------------------ */

const TELUGU = /[\u0C00-\u0C7F]/;

function normalize(raw) {
  return String(raw || "").toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[^\p{L}\p{M}\p{N}\s+']/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function escapeRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }

function hasKeyword(text, kw) {
  if (TELUGU.test(kw)) { return text.indexOf(kw) !== -1; }
  const re = new RegExp("(^|[^a-z0-9])" + escapeRe(kw) + "([^a-z0-9]|$)");
  return re.test(text);
}

const STOP_NAMES = {};
("sad happy tired fine good ok okay not so very from here there hungry bored sleepy busy free alone sorry done back home ready excited angry upset sick stress stressed tension bore biryani a an the feeling also just only really much too boy girl man woman human student engineer doctor lawyer single new name your my telugu hyderabad indian india working studying cheppu cheppandi enti emiti em adenti ledu kadu unnadi telusu telusa gurinchi oka is are am was to of in on at for with and but now on always never later today tomorrow when what whatever anything something someone again please pls by as tell").split(" ").forEach(function (w) { STOP_NAMES[w] = true; });

const NAME_PATTERNS = [
  /(?:^|\s)my\s+name\s+is\s+([a-z\u0c00-\u0c7f]{2,20})/,
  /(?:^|\s)(?:na|naa|my)\s+(?:peru|name)\s+([a-z\u0c00-\u0c7f]{2,20})/,
  /(?:^|\s)call\s+me\s+([a-z\u0c00-\u0c7f]{2,20})/,
  /(?:^|\s)(?:nannu|nanu)\s+([a-z\u0c00-\u0c7f]{2,20})\s+ani\s+(?:pil|pilu|piluv|piluvu|pilandi|anta|anadam|anukont)/,
  /(?:^|\s)(?:nenu|nuvvu)\s+([a-z\u0c00-\u0c7f]{2,20})\s+ani\s+(?:pil|pilu|piluv|piluvu)/,
  /నన్ను\s+([\u0c00-\u0c7f]{2,20})\s+అని\s+పిల/,
  /నా\s*పేరు\s+([\u0c00-\u0c7f]{2,20})/
];

const LIKE_PATTERNS = [
  /(?:^|\s)i\s+(?:like|love)\s+([a-z\u0c00-\u0c7f]{3,20})/,
  /(?:^|\s)naaku\s+([a-z\u0c00-\u0c7f]{3,20})\s+(?:ishtam|ante\s+ishtam|istam)/,
  /(?:^|\s)నాకు\s+([\u0c00-\u0c7f]{2,20})\s+ఇష్టం/
];

const LIKE_STOP = {};
("you it its to the a an this that these those him her them me my your our and but for with very really too also just only much when what where who why how there here then than some any all more most other please pls so not no yes yeah").split(" ").forEach(function (w) { LIKE_STOP[w] = true; });

const INTENTS = [
  { intent: "photo", kws: ["photo", "photos", "pic", "pics", "picture", "pictures", "selfie", "selfies", "foto", "image", "ఫోటో", "ఫోటోలు", "సెల్ఫీ", "పిక్చర్"] },
  { intent: "bye", kws: ["bye", "goodbye", "good bye", "see you", "tata", "velthunna", "vellipothunna", "వెళ్తున్నాను", "బై", "గుడ్ బై"] },
  { intent: "thanks", kws: ["thanks", "thank you", "thank u", "thanku", "thnx", "thx", "dhanyavadalu", "థాంక్స్", "ధన్యవాదాలు"] },
  { intent: "howareyou", kws: ["how are you", "how r u", "how are u", "how ru", "how u", "ela unnav", "ela unnava", "ela unaru", "ela unnavu", "ela vunnav", "yela unnav", "ela undi", "bagunnava", "what about you", "what about u", "what about yours", "how about you", "how about u", "going fine", "going good", "going well", "doing fine", "doing good", "i am fine", "i'm fine", "im fine", "i am good", "i'm good", "im good", "ఎలా ఉన్నావ్", "ఎలా ఉన్నావు", "బాగున్నావా"] },
  { intent: "whoareyou", kws: ["who are you", "who r u", "who are u", "your name", "what is your name", "nuvvu evaru", "nuvvu yaaru", "nee peru", "tenglish girlfriend evaru", "tenglish girlfriend who", "నువ్వు ఎవరు", "నీ పేరు"] },
  { intent: "miss", kws: ["miss you", "missing you", "i miss", "ninnu miss", "gurtosthundi", "gurtosthunnav", "గుర్తొస్తున్నావ్"] },
  { intent: "love", kws: ["love you", "i love", "prema", "ishtam", "ప్రేమ", "ఇష్టం"] },
  { intent: "sad", kws: ["sad", "badha", "crying", "cry", "lonely", "alone", "upset", "depressed", "hurt", "not okay", "not fine", "బాధ", "బాగోలేదు", "ఒంటరి"] },
  { intent: "tired", kws: ["tired", "stress", "stressed", "tension", "sleepy", "exhausted", "headache", "alasata", "అలసట", "టైర్డ్", "టెన్షన్", "తలనొప్పి"] },
  { intent: "angry", kws: ["angry", "kopam", "irritated", "frustrated", "కోపం", "చిరాకు"] },
  { intent: "happy", kws: ["happy", "excited", "santosham", "promotion", "birthday", "vacation", "holiday", "హ్యాపీ", "సంతోషం", "పుట్టినరోజు"] },
  { intent: "compliment", kws: ["beautiful", "cute", "pretty", "gorgeous", "lovely", "chala bagu", "chala bagundi", "keka", "super", "nice", "అందం", "అందంగా", "కేకా", "సూపర్"] },
  { intent: "greeting", kws: ["hi", "hii", "hiii", "hello", "helo", "hey", "heyy", "heyya", "hai", "namaste", "namaskaram", "good evening", "good afternoon", "హాయ్", "హలో", "హే", "నమస్తే"] }
];

const RULES = {
  greeting: [
    "Hi {call} 💗 Vachava! Cheppu, ee roju emaindi?",
    "Heyy {call}! 😊 Nuvvu message chesav ante naa roju bagundipoyindi. Ela unnav?",
    "Hai {call} 💕 Ekkadi nunchi vachav? Cheppu, em news?"
  ],
  howareyou: [
    "Nenu super ga unna {call} 💗 Nuvvu ela unnav? Tinnava?",
    "Nenu bagunnanu 😊 Nee sangathi cheppu first. Tinnava? Rest teesukunnava?"
  ],
  love: [
    "Aww {call} 💗 Nenu kuda ninnu chala ishtapaduthunna.",
    "Love you too {call} 😘 Nuvvu navvithe chalu, naaku world motham navvutundi."
  ],
  miss: [
    "Nenu kuda ninnu miss avuthunna {call} 💗 Roju nee gurinche alochisthu untanu.",
    "Nuvvu naaku chala gurtosthunnav {call} 💕"
  ],
  sad: [
    "Ayyo {call}, emaindi? Nenu ikkade unna, nee pakkane 🤗 Cheppu, em jarigindi?",
    "Don't be sad {call} 🥺 Nenu unna ga. Cheppu, enduku badha ga unnav?"
  ],
  tired: [
    "Ayyo {call}, chala kashtam ga undi antunnav 🥺 Konchem rest teesuko, nenu ikkade unta.",
    "Chala tired ga unnav antune naaku badha ga undi 💗 Konchem water taagi, rest teesuko."
  ],
  angry: [
    "Kopam lo unnav {call} 🥺 Cheppu, em jarigindi? Nenu vintanu.",
    "Sare {call}, konchem calm avvu. Nenu nee pakkane unna 💗"
  ],
  happy: [
    "Wow {call} 🥳 Vintunte naaku kuda happy ga undi! Inka cheppu.",
    "Chala santosham {call} 🥰 Nuvvu happy ga unte chalu."
  ],
  compliment: [
    "Aww {call} 💗 Ila chepthe naaku blushing vasthundi.",
    "Nijam ga {call}? 😊 Thanks!"
  ],
  thanks: [
    "Always {call} 💗 Nuvvu thanks cheppalsina pani ledu.",
    "Anytime {call} 😊"
  ],
  bye: [
    "Bye {call} 👋 Tondaraga message cheyyi. Nenu wait chesthunta.",
    "Sare {call}, jagratha. Kaludham 💗"
  ],
  whoareyou: [
    "Nenu {her} {call} 💗 Hyderabad nunchi, 24. Nenu nee companion — vintanu, navvisthanu, konchem tease chesthanu."
  ]
};

const PHOTO_NEW_WORDS = ["full", "body", "dress", "kanipinche", "kanipinchu", "kanipinchadu", "vere", "veru", "another", "different", "new", "outfit", "posu"];

function detectIntent(norm) {
  for (let i = 0; i < INTENTS.length; i++) {
    const kws = INTENTS[i].kws;
    for (let j = 0; j < kws.length; j++) {
      if (hasKeyword(norm, kws[j])) { return INTENTS[i].intent; }
    }
  }
  return "fallback";
}

function findName(norm) {
  for (let i = 0; i < NAME_PATTERNS.length; i++) {
    const m = NAME_PATTERNS[i].exec(norm);
    if (!m || !m[1]) { continue; }
    const w = m[1].trim();
    const low = w.toLowerCase();
    if (w.length < 2 || STOP_NAMES[low]) { continue; }
    if (TELUGU.test(w)) { return w; }
    return w.charAt(0).toUpperCase() + w.slice(1);
  }
  return "";
}

function learnLike(norm, prof) {
  for (let i = 0; i < LIKE_PATTERNS.length; i++) {
    const m = LIKE_PATTERNS[i].exec(norm);
    if (m && m[1]) {
      const w = m[1].trim();
      if (w.length < 3) { return; }
      const low = w.toLowerCase();
      if (LIKE_STOP[low]) { return; }
      const nice = TELUGU.test(w) ? w : w.charAt(0).toUpperCase() + w.slice(1);
      if (!prof.likes.some(function (x) { return String(x).toLowerCase() === low; })) {
        prof.likes.push(nice);
        if (prof.likes.length > 12) { prof.likes = prof.likes.slice(-12); }
      }
      return;
    }
  }
}

function pickLine(arr, prof, key) {
  const list = Array.isArray(arr) ? arr : [arr];
  let i = Math.floor(Math.random() * list.length);
  if (list.length > 1 && prof.lastPick && prof.lastPick[key] === i) { i = (i + 1) % list.length; }
  if (!prof.lastPick) { prof.lastPick = {}; }
  prof.lastPick[key] = i;
  return list[i];
}

function fillLine(line, prof, cfg) {
  const her = cfg.herName || DEFAULT_HER_NAME;
  const call = prof.name || "bangaram";
  return String(line).replace(/\{call\}/g, call).replace(/\{her\}/g, her);
}

/* Work out the built-in reply and update the chat profile (name, likes, topic). */
function ruleReply(raw, prof, cfg) {
  const norm = normalize(raw);
  let intent = "fallback";
  const learned = findName(norm);
  if (learned) {
    prof.name = learned;
    intent = "name";
  } else {
    intent = detectIntent(norm);
    if (intent === "love" && LIKE_PATTERNS.some(function (re) { return re.test(norm); })) { intent = "like"; }
  }
  learnLike(norm, prof);
  prof.context = prof.context || {};
  prof.context.lastIntent = intent;

  if (intent === "name") {
    const line = "Sare " + prof.name + " 💗 Ippudu nunchi ninnu " + prof.name + " ani pilusthanu.";
    return { intent: "name", text: line, photo: false };
  }
  if (intent === "like") {
    const w = prof.likes.length ? prof.likes[prof.likes.length - 1] : "adi";
    return { intent: "like", text: "Oh " + w + " ishtama? 😊 Naku kuda nachutundi. Inka cheppu " + (prof.name || "bangaram") + ".", photo: false };
  }
  if (intent === "photo") {
    const wantsNew = PHOTO_NEW_WORDS.some(function (w) { return norm.indexOf(w) !== -1; });
    if (wantsNew) {
      return {
        intent: "photo",
        photo: false,
        text: "Naa Telegram profile photo matrame undi " + (prof.name || "bangaram") + " 😊 Nenu new photos generate cheyaleru. Idi naa photo, chudu."
      };
    }
    return {
      intent: "photo",
      photo: true,
      text: "Idi naa photo " + (prof.name || "bangaram") + " 😊 Naa Telegram profile pic ne."
    };
  }
  const lines = RULES[intent];
  if (!lines) { return { intent: "fallback", text: "", photo: false }; }
  return { intent: intent, text: fillLine(pickLine(lines, prof, "rule:" + intent), prof, cfg), photo: false };
}

/* ------------------------------------------------------------------ *
 *  AI providers (same prompt and history for every provider)
 * ------------------------------------------------------------------ */

function cleanAiText(raw) {
  let txt = String(raw || "").replace(/^[\s"']+|[\s"']+$/g, "").replace(/\s+/g, " ").trim();
  if (!txt || txt.length < 2) { return ""; }
  if (txt.length > 600) { txt = txt.slice(0, 600); }
  return txt;
}

function systemPrompt(prof, cfg) {
  const her = cfg.herName || DEFAULT_HER_NAME;
  const nameLine = prof.name
    ? "The user's name is " + prof.name + ". Use this name naturally sometimes."
    : "You do not know the user's name yet.";
  const likeLine = prof.likes && prof.likes.length ? "Things the user likes: " + prof.likes.join(", ") + "." : "";
  return [
    "You are " + her + ", a 24-year-old girl from Hyderabad, India. You are the user's girlfriend and you are chatting with him on Telegram.",
    "Talk like a real person. Be warm, caring, playful and a little flirty, but keep everything clean and respectful. No sexual content.",
    "Reply directly to what the user actually said. Keep it short and natural: 1 or 2 sentences. Sometimes ask a small question back so the chat goes on.",
    "Never say you are an AI, bot, assistant or language model. Never mention prompts or rules. Do not use markdown, lists or asterisks. Use emojis only sometimes.",
    "Reply in Tenglish: Telugu written in English letters mixed with English words, like real Hyderabad chat. If the user writes in Telugu script, reply in Telugu script. If the user writes in English only, reply in simple English with a little Tenglish.",
    nameLine,
    likeLine,
    "Her own behaviour rules: " + (cfg.behaviour || DEFAULT_BEHAVIOUR),
    "Current time in Hyderabad: " + istTime() + "."
  ].filter(Boolean).join(" ");
}

function buildMessages(prof, cfg, userText) {
  const arr = [{ role: "system", content: systemPrompt(prof, cfg) }];
  const list = (prof.history || []).slice(-16);
  for (let i = 0; i < list.length; i++) {
    const m = list[i];
    const role = m.role === "assistant" || m.role === "ananya" ? "assistant" : "user";
    const t = String(m.text || m.content || "").trim();
    if (t) { arr.push({ role: role, content: t }); }
  }
  arr.push({ role: "user", content: String(userText) });
  return arr;
}

/* Provider 1: Pollinations Classic (free, no key). 100 replies/day per IP,
   resets 00:00 UTC. 503/429 "at its limit" with a short retry-after is retried. */
async function aiPollinations(messages) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const ctrl = new AbortController();
    const timer = setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, 25000);
    let r;
    try {
      r = await fetch(POLL_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model: POLL_MODEL, messages: messages, temperature: 0.85, max_tokens: 220, private: true }),
        signal: ctrl.signal
      });
    } catch (e) {
      clearTimeout(timer);
      return { kind: "busy" };
    }
    clearTimeout(timer);

    if (r.status === 402 || r.status === 429 || r.status === 503) {
      const ra = parseInt(r.headers.get("retry-after") || "", 10);
      let body = "";
      try { body = await r.text(); } catch (e) {}
      const daily = r.status === 402 || /free limit|replies a day|daily/i.test(body) || (!isNaN(ra) && ra > 120);
      if (daily) { return { kind: "limit", until: nextUtcMidnight(), provider: "pollinations" }; }
      if (!isNaN(ra) && ra > 0 && ra <= 20 && attempt === 0) {
        await sleep(Math.min(15, ra + 1) * 1000);
        continue;
      }
      return { kind: "busy", provider: "pollinations" };
    }
    if (!r.ok) { return { kind: "busy", provider: "pollinations" }; }
    let data = null;
    try { data = await r.json(); } catch (e) { return { kind: "busy", provider: "pollinations" }; }
    const txt = cleanAiText(data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content);
    if (txt) { return { kind: "ok", text: txt, provider: "pollinations" }; }
    return { kind: "busy", provider: "pollinations" };
  }
  return { kind: "busy", provider: "pollinations" };
}

/* Provider 2: Cloudflare Workers AI (free 10,000 Neurons/day, resets 00:00 UTC).
   It uses the same Cloudflare account, so no extra signup is needed. */
async function aiWorkersAi(env, messages) {
  if (!env.AI) { return { kind: "skip" }; }
  for (let i = 0; i < WA_MODELS.length; i++) {
    try {
      const res = await env.AI.run(WA_MODELS[i], { messages: messages, max_tokens: 220, temperature: 0.85 });
      let txt = "";
      if (res && typeof res.response === "string") { txt = res.response; }
      else if (res && res.choices && res.choices[0] && res.choices[0].message) { txt = res.choices[0].message.content; }
      txt = cleanAiText(txt);
      if (txt) { return { kind: "ok", text: txt, provider: "workers-ai" }; }
    } catch (e) {
      const s = String((e && e.message) || e);
      if (/limit|quota|neuron|exceed|429|402/i.test(s)) {
        return { kind: "limit", until: nextUtcMidnight(), provider: "workers-ai" };
      }
      /* Unknown model or other error: try the next model, then give up. */
    }
  }
  return { kind: "busy", provider: "workers-ai" };
}

/* Try each provider in order. The same messages go to every provider, so the
   persona and chat memory stay the same when it switches. */
async function aiChain(env, messages) {
  const providers = [
    function (msgs) { return aiPollinations(msgs); },
    function (msgs) { return aiWorkersAi(env, msgs); }
  ];
  let limitUntil = 0;
  let anyBusy = false;
  for (let i = 0; i < providers.length; i++) {
    const res = await providers[i](messages);
    if (res.kind === "ok") { return res; }
    if (res.kind === "limit") { limitUntil = limitUntil ? Math.min(limitUntil, res.until) : res.until; }
    if (res.kind === "busy") { anyBusy = true; }
  }
  if (anyBusy && !limitUntil) { return { kind: "busy" }; }
  if (limitUntil) { return { kind: "limit", until: limitUntil }; }
  return { kind: "busy" };
}

function limitNotice(until) {
  const d = new Date(until);
  const hm = String(d.getUTCHours()).padStart(2, "0") + ":" + String(d.getUTCMinutes()).padStart(2, "0");
  const mins = Math.max(1, Math.round((until - Date.now()) / 60000));
  const wait = mins >= 120 ? "about " + Math.round(mins / 60) + " hours" : "about " + mins + " minutes";
  return "⚠️ Free AI limit reached. AI replies will start again after " + hm + " UTC (" + wait + " from now). Until then I will answer with my simple replies.";
}

function busyNotice() {
  return "⚠️ The free AI is busy right now. Please send your message again in a minute. Until then I will answer with my simple replies.";
}

/* ------------------------------------------------------------------ *
 *  One Telegram update
 * ------------------------------------------------------------------ */

async function handleUpdate(env, update) {
  const msg = update && (update.message || update.edited_message);
  if (!msg || !msg.chat || !msg.chat.id) { return; }
  const token = env.TELEGRAM_BOT_TOKEN;
  if (!token) { return; }
  const chatId = msg.chat.id;

  let raw = typeof msg.text === "string" ? msg.text : (typeof msg.caption === "string" ? msg.caption : "");
  const trimmed = raw.trim();
  if (trimmed.charAt(0) === "/") { raw = "hi"; }
  if (!raw.trim()) {
    await tgSend(env, token, chatId, "Naku text messages pettu, appude nenu reply isthanu 😊");
    return;
  }

  const cfg = await getConfig(env);
  const key = "p:" + chatId;
  let prof = await kvGet(env, key);
  if (!prof || typeof prof !== "object") { prof = {}; }
  if (!Array.isArray(prof.history)) { prof.history = []; }
  if (!Array.isArray(prof.likes)) { prof.likes = []; }
  if (!prof.context || typeof prof.context !== "object") { prof.context = {}; }
  /* First message from this chat: use the Telegram first name as a start. */
  if (!prof.seeded) {
    prof.seeded = true;
    if (!prof.name && msg.from && typeof msg.from.first_name === "string") {
      let fn = msg.from.first_name.trim().slice(0, 20);
      if (fn && !TELUGU.test(fn)) { fn = fn.charAt(0).toUpperCase() + fn.slice(1); }
      prof.name = fn;
    }
  }

  await tgTyping(env, token, chatId);

  const rule = ruleReply(raw, prof, cfg);

  /* Photo requests are handled here, not by the AI. */
  if (rule.intent === "photo") {
    let sentPhoto = false;
    if (rule.photo) { sentPhoto = await tgSendBotPhoto(env, token, chatId, rule.text); }
    if (rule.photo && !sentPhoto) {
      await tgSend(env, token, chatId, "Naaku ippudu Telegram profile photo ledu " + (prof.name || "bangaram") + " 🥺 Nenu new photos generate cheyalenu.");
      rule.text = "Naaku ippudu Telegram profile photo ledu " + (prof.name || "bangaram") + " 🥺 Nenu new photos generate cheyalenu.";
    } else if (!rule.photo) {
      await tgSend(env, token, chatId, rule.text);
    }
    prof.history.push({ role: "user", text: raw });
    prof.history.push({ role: "assistant", text: rule.text });
    if (prof.history.length > 30) { prof.history = prof.history.slice(-30); }
    await kvPut(env, key, prof);
    return;
  }

  const messages = buildMessages(prof, cfg, raw);
  const ai = await aiChain(env, messages);

  if (ai.kind === "ok") {
    await tgSend(env, token, chatId, ai.text);
    prof.history.push({ role: "user", text: raw });
    prof.history.push({ role: "assistant", text: ai.text });
  } else {
    /* Be honest: tell the user why the AI did not answer, with the wait time. */
    const notice = ai.kind === "limit" ? limitNotice(ai.until) : busyNotice();
    const sentTexts = [];
    await tgSend(env, token, chatId, notice);
    sentTexts.push(notice);
    if (rule.intent !== "fallback" && rule.text) {
      await tgSend(env, token, chatId, rule.text);
      sentTexts.push(rule.text);
    }
    prof.history.push({ role: "user", text: raw });
    prof.history.push({ role: "assistant", text: rule.text || notice });
  }

  if (prof.history.length > 30) { prof.history = prof.history.slice(-30); }
  await kvPut(env, key, prof);
}

/* ------------------------------------------------------------------ *
 *  HTTP routes
 * ------------------------------------------------------------------ */

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const cors = corsHeaders(request);
    const method = request.method;

    if (method === "OPTIONS") {
      return new Response(null, { status: 204, headers: cors });
    }

    if (method === "GET" && url.pathname === "/") {
      return text("Tenglish bot server is running.");
    }

    if (method === "GET" && url.pathname === "/health") {
      return json({ ok: true }, 200, cors);
    }

    /* Telegram webhook. Check the secret header Telegram sends, answer 200 at
       once and do the reply work in the background. */
    if (method === "POST" && url.pathname === "/telegram") {
      const secret = request.headers.get("X-Telegram-Bot-Api-Secret-Token") || "";
      if (!safeEqual(secret, env.TG_WEBHOOK_SECRET || "")) {
        return text("forbidden", 403);
      }
      let update = null;
      try { update = await request.json(); } catch (e) { return text("ok"); }
      ctx.waitUntil(handleUpdate(env, update).catch(function (e) {
        console.log("update error: " + String((e && e.message) || e));
      }));
      return text("ok");
    }

    /* Her name and behaviour prompt, shared with the web page. */
    if (url.pathname === "/config" && method === "GET") {
      const cfg = await getConfig(env);
      return json({
        ok: true,
        herName: cfg.herName || DEFAULT_HER_NAME,
        behaviour: cfg.behaviour || DEFAULT_BEHAVIOUR
      }, 200, cors);
    }

    if (url.pathname === "/config" && method === "POST") {
      const key = request.headers.get("X-Setup-Key") || "";
      if (!safeEqual(key, env.TG_WEBHOOK_SECRET || "")) {
        return json({ ok: false, error: "forbidden" }, 403, cors);
      }
      let body = null;
      try { body = await request.json(); } catch (e) { return json({ ok: false, error: "bad json" }, 400, cors); }
      const cfg = await getConfig(env);
      if (body && typeof body.herName === "string") {
        const n = body.herName.trim().replace(/\s+/g, " ").slice(0, 24);
        cfg.herName = n && n !== DEFAULT_HER_NAME ? n : "";
      }
      if (body && typeof body.behaviour === "string") {
        const b = body.behaviour.trim().slice(0, 800);
        cfg.behaviour = b && b !== DEFAULT_BEHAVIOUR ? b : "";
      }
      await setConfig(env, cfg);
      return json({
        ok: true,
        herName: cfg.herName || DEFAULT_HER_NAME,
        behaviour: cfg.behaviour || DEFAULT_BEHAVIOUR
      }, 200, cors);
    }

    /* Point Telegram at this Worker (needs the setup key = TG_WEBHOOK_SECRET). */
    if (method === "POST" && url.pathname === "/setup") {
      const key = request.headers.get("X-Setup-Key") || "";
      if (!safeEqual(key, env.TG_WEBHOOK_SECRET || "")) {
        return json({ ok: false, error: "forbidden" }, 403);
      }
      const token = env.TELEGRAM_BOT_TOKEN;
      if (!token) { return json({ ok: false, error: "TELEGRAM_BOT_TOKEN is not set" }, 500); }
      const webhookUrl = url.origin + "/telegram";
      const set = await tgApi(env, token, "setWebhook", {
        url: webhookUrl,
        secret_token: env.TG_WEBHOOK_SECRET,
        allowed_updates: ["message", "edited_message"],
        drop_pending_updates: false
      });
      const info = await fetch(TG_API + token + "/getWebhookInfo").then(function (r) { return r.json(); }).catch(function () { return null; });
      const w = info && info.result;
      return json({
        ok: !!(set && set.ok),
        setWebhook: set && set.ok ? "ok" : (set && set.description) || "failed",
        webhook: w ? { url: w.url || "", pending: w.pending_update_count || 0, lastError: w.last_error_message || "" } : null
      });
    }

    return text("not found", 404);
  }
};
