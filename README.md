# Tenglish Girlfriend 💗 — Telugu AI Girlfriend Chat + Telegram Bot

A single-file, ready-to-host chat companion who talks like a sweet Telugu girlfriend from Hyderabad. She speaks **Tenglish** (Roman Telugu + English), switches to **Telugu script** or an **English mix**, learns what you ask her to call you, follows a behaviour prompt you can edit any time, sends her own photo, and replies on **Telegram** through her own bot server.

The web chat is one `index.html` with no build step. The Telegram bot runs on a small Cloudflare Worker (`cloudflare/`), so it answers in the Telegram app even when no browser is open.

> Live site: `https://moneshteja.github.io/ai-telugu-girlfriend/`

---

## Features

- **Chat UI** — pink gradient header with her photo, "Tenglish Girlfriend 💗", "online • Hyderabad nunchi" status, pink chat bubbles and timestamps. Full-screen on mobile, soft pink card on desktop.
- **Her name (you choose it)** — the default name is **Tenglish Girlfriend**. On the first chat she asks you to choose her name; the name box is prefilled with the default. Change it any time in **⚙ Setup → Her name**. The header, title, input placeholder, replies and AI prompt all use the chosen name.
- **Typing indicator** — "{name} typing…" with a natural, reply-length based delay.
- **Rule-based reply engine** — detects intent from English, Roman Telugu and Telugu-script keywords, with several varied replies for each intent: greeting, how are you, sad, miss you, love, playful flirt, bored, joke, song, food, already ate, busy/office, sick, happy news, movie, angry, sorry, doing, tired, good morning, good night, who are you, thanks, compliments, goodbye, **photo/selfie**.
- **Context-aware replies** — She follows your chat. Short replies like `ok`, `sare`, `avunu`, `hmm` are answered based on what she just said. Unclear messages repeat a word you wrote instead of changing the subject. She never repeats the same reply twice in a row.
- **Language that follows you** — she replies in the style you type: English → English, Tenglish → Tenglish, Telugu script → Telugu, and she switches when you switch. Very short messages get short replies. There are no language buttons. A language named in the behaviour prompt still wins.
- **Warm, varied replies** — every intent has several replies, never the same one twice in a row. Flirty messages (kiss, hug, romantic) and adult/sexual messages each have their own set of natural replies: playful, shy, caring or a gentle boundary, always clean and using your name.
- **Name learning** — say `call me Ravi`, `from now call me Anna`, `na peru Ravi`, `nannu Chintu ani pilu`, `nanu babe ani piluv`, `నా పేరు రవి`, `my name is Ravi`, or a capitalised `Nenu Ravi`. After that **every reply calls you by that name only** (never "bangaram"). Places like "nenu chennai lo unna" do not change your name. She also remembers things you say you like (`I like biryani`, `naaku tea ishtam`).
- **Behaviour prompt (editable)** — open **⚙ Setup** in the header. The default prompt is a normal, sweet tone. Change it any time; she uses it from the next reply:
  - Tone: `normal`, `sweet`, `romantic`, `playful`, `caring`
  - Length: `short` / `brief` / `one line`, or `long` / `detailed`
  - Language: `Speak in Telugu`, `Speak in English`, `Talk in Tenglish` (overrides the language you type in)
  - Call name: `Call me Anna from now`
  - `No emoji`
  - **Default** button restores the default prompt.
- **Her photos (one fixed face)** — six realistic photos of her with the **same face** in every one. Only her clothes and the background change: `home` (yellow kurti, her room — also her profile photo and avatar), `saree` (red silk saree, balcony with diyas), `cafe` (denim jacket, coffee shop), `balcony` (pink tee, evening skyline), `out` (green kurti, Charminar), `night` (hoodie, bed at night). Ask for a photo (`nee photo pettu`, `selfie`, `photo`, `picture`, `ఫోటో`) and she sends the next photo in rotation, or the one you name: `saree photo pettu`, `cafe photo`, `balcony photo`, `charminar photo`, `night photo`, `home photo`. The caption fits the photo. Works in the web chat and on Telegram (`sendPhoto` with the file). Her face stays the same in every photo; all six images are embedded in `index.html` (440×592 JPEG data URLs), so no image service is needed.
- **Telegram bot (runs on its own server)** — the bot lives in a Cloudflare Worker. Telegram sends each message straight to it and she answers in 1–3 seconds, with no browser open and no phone or computer running. See below.
- **AI replies with clear limits** — the free Pollinations Classic AI is used first. If it is busy, the bot retries briefly. If the free daily limit is reached, she tells you clearly: “Free AI limit reached. AI replies will start again after 00:00 UTC (about N hours from now).” Then she answers with her built-in Tenglish replies until the limit resets. The bot also falls back to Cloudflare Workers AI (same Cloudflare account, free 10,000 Neurons/day, resets 00:00 UTC) without any interruption in the chat.
- **localStorage memory** — chat history (with a **Clear** button), language mode, voice setting, learned name and likes and behaviour prompt stay in this browser. Telegram chat memory (name, likes, history) is kept on the bot server, encrypted with AES-256-GCM.
- **Voice replies (optional)** — speechSynthesis, toggled with the 🔊 button in the header.
- **Time-aware opening greeting** — good morning, afternoon, evening or night, depending on the device clock.
- **Privacy** — She is a fictional adult AI companion (24, Hyderabad). Web chats and settings stay in your browser. The bot token is kept only as an encrypted Worker secret on the server, never in the page. Telegram chat memory in the server's KV store is encrypted at rest. Nothing else goes to any server.

---

## Telegram bot (server)

The bot runs on a **Cloudflare Worker** in the free plan. It works even when your phone and computer are off. You chat with your bot in the Telegram app and it replies there.

### Files

- `cloudflare/worker.js` — the whole bot: Telegram webhook, AI calls, built-in replies, encrypted KV memory.
- `cloudflare/wrangler.toml` — Cloudflare settings (Worker name, KV binding `TG_KV`, Workers AI binding `AI`).

### Secrets (set once, never in the page)

| Secret | What it is |
|---|---|
| `TELEGRAM_BOT_TOKEN` | Token from **@BotFather** (`123456:ABC…`). Stored as an encrypted Cloudflare Worker secret. |
| `CLOUDFLARE_API_TOKEN` | Cloudflare API token used to deploy the Worker (Workers Scripts + Workers KV Storage edit permissions). Only used on your machine to deploy; not stored in the Worker. |
| `TG_WEBHOOK_SECRET` | Random string. Telegram sends it in the `X-Telegram-Bot-Api-Secret-Token` header; the Worker rejects any request without it. It is also the **bot sync key**: the web page sends it in the `X-Setup-Key` header to change her name and prompt (`POST /config`) and to point Telegram at the Worker (`POST /setup`). Without the correct key those calls get `403`. |
| `STATE_KEY` | Random string. Key for AES-256-GCM encryption of the KV memory (chat history, learned name, likes). If it is not set, the Worker uses `TELEGRAM_BOT_TOKEN` as the key. Set `STATE_KEY` so that changing the bot token does not make old chat memory unreadable. If neither value is set, the bot still answers but does not save memory. |

`TG_WEBHOOK_SECRET` and `STATE_KEY` are generated during deploy and saved as Worker secrets. You only provide `TELEGRAM_BOT_TOKEN` and `CLOUDFLARE_API_TOKEN`.

### Deploy

```bash
cd cloudflare
npx wrangler deploy
```

The Worker URL looks like `https://tenglish-girlfriend-bot.<your-subdomain>.workers.dev`. Put that URL in `WORKER_URL` inside `index.html` so her name and behaviour prompt from the web setup also go to the bot server. To change the bot setting from the page, also enter the sync key (`TG_WEBHOOK_SECRET`) in **⚙ Setup → Bot sync key**. The key is kept only in that browser tab and is cleared when the tab closes; without it, saving Setup changes the web chat only and the bot keeps its old name and tone.

After changes to `worker.js`, run `npx wrangler deploy` again. The live bot keeps the old code until you deploy. If you change `TG_WEBHOOK_SECRET`, run the `setWebhook` command below again with the new value, and enter the new key in Setup.

After deploy, point Telegram at the Worker:

```bash
curl -X POST "https://api.telegram.org/bot<TOKEN>/setWebhook" \
  -H 'Content-Type: application/json' \
  -d '{"url":"<WORKER_URL>/telegram","secret_token":"<TG_WEBHOOK_SECRET>","allowed_updates":["message","edited_message"]}'
```

### How it works and limits

- Telegram sends each message to `POST /telegram`. The Worker checks the secret header, answers `200` at once, and sends the reply in the background.
- **AI order**: (1) Pollinations Classic (`openai-fast`, free, no key, 100 replies/day per network, resets 00:00 UTC). (2) Cloudflare Workers AI (Llama 3.3 70B fast, then Llama 3.1 8B fast, then Mistral Small 3.1; free 10,000 Neurons/day, resets 00:00 UTC). The limit notice comes only when both AIs fail. The same system prompt and same last 16 messages go to both, so her tone and memory do not change if it switches.
- **When the limit is reached**: she sends a clear warning with the reset time, for example `⚠️ Free AI limit reached. AI replies will start again after 00:00 UTC (about 11 hours from now). Until then I will answer with my simple replies.` After that she answers with her built-in Tenglish replies until the AI works again. If the AI is only busy (not out of limit), the warning says to try again in a minute.
- **Photos**: photo requests send the bot's Telegram profile photo. Requests for a new dress, full body or another angle get an honest reply that she cannot generate new photos, and no photo.
- **Memory**: each Telegram chat keeps its own name, likes and last 30 messages in Cloudflare KV, encrypted with AES-256-GCM. The token is never written to KV.
- **Her name and behaviour prompt**: **⚙ Setup → Bot sync key** lets the page change the bot's name and tone. Enter the same value as the Worker secret `TG_WEBHOOK_SECRET` there; the key is kept only in `sessionStorage` for that tab and is sent as `X-Setup-Key` with `POST /config`. The Worker compares it with `TG_WEBHOOK_SECRET` and answers `403` if it is missing or wrong. With the right key, both chats use the same name and tone. The default name is **Tenglish Girlfriend**.
- **Commands**: `/start` (and any other command) counts as a hello.

### Security and owner follow-up in Cloudflare

What the code now does:

- `POST /config` and `POST /setup` need the header `X-Setup-Key` equal to `TG_WEBHOOK_SECRET`; otherwise they return `403`. Because of this, a stranger cannot change her name or prompt, or move the webhook.
- Cross-origin browser calls are allowed only from `https://moneshteja.github.io` and the local test addresses `http://localhost:3000` and `http://127.0.0.1:3000`. The old `"null"` origin was removed.
- The hardcoded fallback encryption key was removed. The memory key is `STATE_KEY`, or `TELEGRAM_BOT_TOKEN` if `STATE_KEY` is missing. If both are missing, memory is not saved; the bot still replies.
- Error messages to the browser are short and do not include stack traces. Errors are written only to the Worker log. Debug mode is off.
- No bot token or other secret is stored in `index.html` or in the repository.

Owner checklist (cannot be done from the repository):

1. **Cloudflare Worker secrets** (Workers → tenglish-girlfriend-bot → Settings → Variables and Secrets): set `TELEGRAM_BOT_TOKEN`, `TG_WEBHOOK_SECRET` and `STATE_KEY`. Use a long random value for `TG_WEBHOOK_SECRET`. If `STATE_KEY` is new, old KV memory becomes unreadable; that is fine, new chats start fresh. If the old fallback key may have been used, rotate `TELEGRAM_BOT_TOKEN` in @BotFather and set a new `TG_WEBHOOK_SECRET`.
2. **Deploy the Worker:** run `cd cloudflare && npx wrangler deploy` so the live bot gets this code. Then run the `setWebhook` command above again with the current token and secret.
3. **Check the webhook:** open `https://api.telegram.org/bot<TOKEN>/getWebhookInfo` and confirm the URL uses `https://` and shows no `last_error_message`. Check the Worker's **KV** binding `TG_KV` and **AI** binding are still present.
4. **Cloudflare account:** keep two-factor login on the Cloudflare account, and give the deploy API token only Workers Scripts and Workers KV Storage edit rights. Rotate that token if it was shared.
5. **Web page:** after deploy, open the site, go to **⚙ Setup → Bot sync key**, paste the same `TG_WEBHOOK_SECRET`, press **Save key**, then save her name and prompt. Without this step the bot keeps its old name and tone.
6. **Backups:** KV memory is encrypted at rest but has no automatic backup. If you need a copy, use Cloudflare's KV export or keep the settings in the page as the source.

### Why not WhatsApp?

WhatsApp chat bots need the **WhatsApp Business Cloud API** from Meta: a Meta Business account, a business phone number, and a **webhook server** that stays online with a public HTTPS URL. A static page on GitHub Pages cannot run that server, so WhatsApp cannot be set up from this page. Telegram needs only a token and works from the Worker, so Telegram is the best option here.

---

## Run locally

`index.html` is fully self-contained, so you can simply open it in a browser. To serve it like the live site:

```bash
# Python 3
python3 -m http.server 8000
# then open http://localhost:8000
```

or with Node.js:

```bash
npx serve .
```

No install, no build, no environment variables.

---

## Deploy to GitHub Pages

1. Create a **public** GitHub repository named `ai-telugu-girlfriend`.
2. Add `index.html` (and this `README.md`) to the **root** of the repo on branch `main`:

   ```bash
   git init -b main
   git add index.html README.md
   git commit -m "Tenglish Girlfriend: Telugu girlfriend chat + Telegram bot"
   git remote add origin https://github.com/<username>/ai-telugu-girlfriend.git
   git push -u origin main
   ```

3. On GitHub, open the repo → **Settings** → **Pages**.
4. Under **Build and deployment**, choose **Deploy from a branch**.
5. Select branch **main** and folder **/ (root)**, then **Save**.
6. Wait a minute or two. The site is live at:

   ```
   https://<username>.github.io/ai-telugu-girlfriend/
   ```

Every later push to `main` updates the live site automatically.

---

## Make it yours

Open `index.html` in any editor. Everything is in one file.

- **Replies and keywords** — inside the `<script>` tag:
  - `REPLIES` holds every intent with `tg` (Tenglish), `te` (Telugu script) and `en` (English) versions. `{call}` becomes your learned name, or "bangaram". `adult` holds the replies to sexual messages (tease, shy, warm, clean); `flirt` holds kiss/hug/romantic lines.
  - `detectLang` picks the reply language from the user's message; `ROMAN_TELUGU` and `ENGLISH_WORDS` are the word lists it uses. She follows the language you type in, unless the behaviour prompt names one.
  - `INTENTS` maps keywords to intents. Add a keyword to an existing list, or add a new intent.
  - `FALLBACK_TOPIC` holds the topic-echo replies; `ACK_CONTEXT` holds the replies to short answers, one per last topic.
  - `NAME_REPLIES` and `OPENINGS` hold the name reply and the time-aware greetings.
- **Behaviour prompt** — `DEFAULT_BEHAVIOUR` is the starting prompt. `parseBehaviour` reads tone, length, language, no-emoji and call name. `TONE_LINES` holds the extra lines added for each tone.
- **Her photos** — `TG_PHOTOS` is a list of `{ id, src }`; each `src` is a base64 JPEG data URL (440×592). `TG_PHOTO` points to the first one (`home`), used as avatar and Telegram profile photo. To use your own photos, replace a `src` with your own JPEG (base64) — keep the same face for all of them. `PHOTO_LINES` holds the captions per photo and `PHOTO_KEYWORDS` holds the words that select a photo. `settings.photoIdx` (localStorage key `ananya.settings.v1`) keeps the rotation position; each Telegram chat has its own position in `tenglish.tg.profiles.v1`.
- **Telegram bot server** — `cloudflare/worker.js`. Keywords and built-in replies are in `INTENTS` and `RULES`; the AI system prompt is in `systemPrompt()`; the AI providers and fallback order are in `aiChain()`, `aiPollinations()` and `aiWorkersAi()`; the clear limit message is in `limitNotice()`. The old browser polling helpers in `index.html` are dormant and not started.
- **Look** — edit the colors in the `<style>` block at the top (header gradient, bubble colors, `.phone` width on desktop).

### Notes

- **Voice** depends on the voices installed on the device. Android Chrome and most desktop browsers include a `te-IN` or `en-IN` voice; others fall back to the closest available voice, and some may stay silent. The setting is remembered in the browser.
- **Data** lives in `localStorage` under `ananya.chat.v1` and `ananya.settings.v1`. Clearing site data resets the web chat. The learned name is kept after **Clear**; use **Setup → Forget my name** to remove it. Telegram data lives encrypted in the Worker's KV store.
- **Content** is kept sweet, playful and clean. The web chat calls the free Pollinations AI (no account, no key) and falls back to the built-in replies. The Telegram bot calls Pollinations and Cloudflare Workers AI from the server.
