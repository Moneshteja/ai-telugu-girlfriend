# Ananya 💗 — Telugu AI Girlfriend Chat

A single-file, ready-to-host chat companion who talks like a sweet Telugu girlfriend from Hyderabad. She speaks **Tenglish** (Roman Telugu + English), switches to **Telugu script** or an **English mix** on demand, and keeps every chat in your browser.

No build step. No dependencies. No API key. Just one `index.html`.

> Live demo (after you enable GitHub Pages): `https://<username>.github.io/ai-telugu-girlfriend/`

---

## Features

- **Chat UI** — pink gradient header, "A" avatar, "Ananya 💗", "online • Hyderabad nunchi" status, pink chat bubbles and timestamps. Full-screen on mobile, soft pink card on desktop.
- **Typing indicator** — "Ananya typing…" with a natural, reply-length based delay.
- **3 language modes** — Tenglish (default), తెలుగు script, English mix. Switch from the row under the header.
- **Quick-reply chips** — `Hi bangaram 💗`, `Nuvvu em chestunnav?`, `Naku bore kodtundi`, `Naku sad ga undi`, `Oka joke cheppu`, `Paata suggest cheyyi`, `Ninnu miss avuthunna`.
- **Rule-based reply engine** — detects intent from English, Roman Telugu and Telugu-script keywords, with several varied replies for each intent:
  greeting, how are you, sad/lonely, miss you, love, playful flirt, bored, joke, song/paata, food/biryani, already ate, "em chestunnav", tired/stress, office/college/exam, sick/fever, happy news, movie, angry, sorry, good morning, good night, who are you, thanks, compliments, goodbye.
- **Context-aware replies** — Ananya follows your chat, not a fixed script. New topics (office, exam, fever, movie, good news, anger) get their own answers. Short replies like `ok`, `sare`, `avunu`, `hmm` are answered based on what she just said. When a message is unclear, she repeats a word you wrote (e.g. "'chennai' gurinchi cheppav... inka cheppu") instead of changing the subject. She never repeats the same reply twice in a row.
- **localStorage memory** — chat history (with a **Clear** button), language mode, voice setting, and the user's name learned from `na peru <name>` (also "my name is …", "call me …", or a capitalised "Nenu Ravi").
- **Voice replies (optional)** — speechSynthesis, toggled with the 🔊 button in the header. Uses a `te-IN` voice for Telugu / Tenglish and `en-IN` for English when the device has one.
- **Time-aware opening greeting** — good morning, afternoon, evening or night, depending on the device clock.
- **Privacy** — Ananya is a fictional adult AI companion. Everything stays in your browser; nothing is sent to any server.
- **Responsive** — mobile-first, works on any phone, tablet or desktop browser.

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
   git commit -m "Ananya: Telugu AI girlfriend chat"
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
  - `REPLIES` holds every intent with `tg` (Tenglish), `te` (Telugu script) and `en` (English) versions. `{call}` becomes the user's name, or "bangaram".
  - `INTENTS` maps keywords to intents. Add a keyword to an existing list, or add a new intent.
  - `FALLBACK_TOPIC` holds the topic-echo replies; `ACK_CONTEXT` holds the replies to short answers, one per last topic.
  - `NAME_REPLIES` and `OPENINGS` hold the name reply and the time-aware greetings.
- **Look** — edit the CSS variables and colors in the `<style>` block at the top (header gradient, bubble colors, `.phone` width on desktop).
- **Quick-reply chips** — edit or add `<button class="chip">` elements in `#chips`.

### Notes

- **Voice** depends on the voices installed on the device. Android Chrome and most desktop browsers include a `te-IN` or `en-IN` voice; others fall back to the closest available voice, and some may stay silent. The setting is remembered in the browser.
- **Data** lives in `localStorage` under `ananya.chat.v1` and `ananya.settings.v1`. Clearing site data or using the **Clear** button resets it. The learned name is kept after **Clear**; remove it by clearing site data.
- **Content** is kept sweet, playful and clean. The reply engine is local and rule-based, so it does not call any AI model or network service, and no API key can leak from a public static page.
