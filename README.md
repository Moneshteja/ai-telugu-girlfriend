# Surayya 💗 — Telugu AI Girlfriend Chat + Telegram Bot

A single-file, ready-to-host chat companion who talks like a sweet Telugu girlfriend from Hyderabad. She speaks **Tenglish** (Roman Telugu + English), switches to **Telugu script** or an **English mix**, learns what you ask her to call you, follows a behaviour prompt you can edit any time, sends her own photo, and can reply to you on **Telegram** through your own bot token.

No build step. No dependencies. No server. Just one `index.html`.

> Live site: `https://moneshteja.github.io/ai-telugu-girlfriend/`

---

## Features

- **Chat UI** — pink gradient header with Surayya's photo, "Surayya 💗", "online • Hyderabad nunchi" status, pink chat bubbles and timestamps. Full-screen on mobile, soft pink card on desktop.
- **Her name (you choose it)** — the default name is **Tenglish Girlfriend**. On the first chat she asks you to choose her name; the name box is prefilled with the default. Change it any time in **⚙ Setup → Her name**. The header, title, input placeholder, replies and AI prompt all use the chosen name.
- **Typing indicator** — "{name} typing…" with a natural, reply-length based delay.
- **Rule-based reply engine** — detects intent from English, Roman Telugu and Telugu-script keywords, with several varied replies for each intent: greeting, how are you, sad, miss you, love, playful flirt, bored, joke, song, food, already ate, busy/office, sick, happy news, movie, angry, sorry, doing, tired, good morning, good night, who are you, thanks, compliments, goodbye, **photo/selfie**.
- **Context-aware replies** — Surayya follows your chat. Short replies like `ok`, `sare`, `avunu`, `hmm` are answered based on what she just said. Unclear messages repeat a word you wrote instead of changing the subject. She never repeats the same reply twice in a row.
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
- **Her photos (one fixed face)** — six realistic photos of Surayya with the **same face** in every one. Only her clothes and the background change: `home` (yellow kurti, her room — also her profile photo and avatar), `saree` (red silk saree, balcony with diyas), `cafe` (denim jacket, coffee shop), `balcony` (pink tee, evening skyline), `out` (green kurti, Charminar), `night` (hoodie, bed at night). Ask for a photo (`nee photo pettu`, `selfie`, `photo`, `picture`, `ఫోటో`) and she sends the next photo in rotation, or the one you name: `saree photo pettu`, `cafe photo`, `balcony photo`, `charminar photo`, `night photo`, `home photo`. The caption fits the photo. Works in the web chat and on Telegram (`sendPhoto` with the file). Her face stays the same in every photo; all six images are embedded in `index.html` (440×592 JPEG data URLs), so no image service is needed.
- **Telegram bot (set up in the web app)** — open **⚙ Setup → Telegram bot**, paste a bot token from @BotFather, press **Connect**. Then chat with your bot in Telegram; Surayya answers there with the same brain, your learned name, likes and behaviour prompt. See below.
- **localStorage memory** — chat history (with a **Clear** button), language mode, voice setting, learned name and likes, behaviour prompt, Telegram token and Telegram chat memory. All stay in this browser.
- **Voice replies (optional)** — speechSynthesis, toggled with the 🔊 button in the header.
- **Time-aware opening greeting** — good morning, afternoon, evening or night, depending on the device clock.
- **Privacy** — Surayya is a fictional adult AI companion (24, Hyderabad). Chats and settings stay in your browser. Nothing goes to a server except the Telegram Bot API calls you turn on with your own token.

---

## Connect the Telegram bot

1. Open the live site and press **⚙** in the header.
2. In Telegram, open a chat with **@BotFather**, send `/newbot`, pick a name and username. BotFather gives you a token like `123456:ABC…`.
3. Paste the token in **Telegram bot** and press **Connect**. The status line changes to `Connected as @your_bot.`
   - She uses the name you chose in **Her name** in Telegram replies too.
4. Open your new bot in Telegram, press **Start** and send a message. Surayya replies there.

How it works and limits:

- The bot runs **inside the web page**. The page sends the bot token to `api.telegram.org`, collects new messages and sends replies. **Keep the page open in a tab** (phone or computer) while you chat on Telegram. When the page is closed, the bot is offline and stores your messages until the page opens again. Reopening the page reconnects automatically and answers the waiting messages.
- **On a phone**: if you open the Telegram app, the browser tab goes to the background and phones pause it, so she cannot read or answer your Telegram messages. Use a computer, or keep the page visible in split screen, or open the bot in Telegram Web inside a desktop browser tab.
- If you close the tab in the middle of a reply, the message is not lost. Telegram sends it again when the page opens.
- **Free AI limit**: the free AI service allows a limited number of replies per day per network. When the limit is reached, she answers with her built-in replies instead of AI replies. She still replies; the words are just simpler.
- Press **Disconnect** to forget the token in this browser.
- If you open the site in two tabs, only one can read the bot. The second tab shows a message; close it and reconnect.
- Each Telegram chat has its own memory (name, last topic). The name she learns in Telegram is kept for that chat; the web chat name stays separate.
- The token is saved only in this browser's localStorage. Anyone who uses this browser can read it. Do not connect on a shared device.
- **Test the token first**: @BotFather is the only official source. A wrong token shows `Telegram did not accept the token`.

### Why not WhatsApp?

WhatsApp chat bots need the **WhatsApp Business Cloud API** from Meta: a Meta Business account, a business phone number, and a **webhook server** that stays online with a public HTTPS URL. A static page on GitHub Pages cannot run that server, so WhatsApp cannot be set up from this page. Telegram needs only a token and works from the page, so Telegram is the best option here.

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
   git commit -m "Surayya: Telugu girlfriend chat + Telegram bot"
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
- **Her photos** — `SURAYYA_PHOTOS` is a list of `{ id, src }`; each `src` is a base64 JPEG data URL (440×592). `SURAYYA_PHOTO` points to the first one (`home`), used as avatar and Telegram profile photo. To use your own photos, replace a `src` with your own JPEG (base64) — keep the same face for all of them. `PHOTO_LINES` holds the captions per photo and `PHOTO_KEYWORDS` holds the words that select a photo. `settings.photoIdx` (localStorage key `ananya.settings.v1`) keeps the rotation position; each Telegram chat has its own position in `surayya.tg.profiles.v1`.
- **Telegram bridge** — functions `tgStart`, `tgLoop`, `tgHandleMessage`, `tgSendPhoto`, `planForProfile` in the `<script>` tag. The bot uses `getUpdates` long polling, `sendMessage`, `sendChatAction` and `sendPhoto` from `api.telegram.org`.
- **Look** — edit the colors in the `<style>` block at the top (header gradient, bubble colors, `.phone` width on desktop).

### Notes

- **Voice** depends on the voices installed on the device. Android Chrome and most desktop browsers include a `te-IN` or `en-IN` voice; others fall back to the closest available voice, and some may stay silent. The setting is remembered in the browser.
- **Data** lives in `localStorage` under `ananya.chat.v1`, `ananya.settings.v1`, `surayya.tg.profiles.v1` and `surayya.tg.offset.v1`. Clearing site data resets everything. The learned name is kept after **Clear**; use **Setup → Forget my name** to remove it.
- **Content** is kept sweet, playful and clean. The reply engine is local and rule-based, so it does not call any AI model. The only network calls are to Telegram, and only after you connect a bot token.
