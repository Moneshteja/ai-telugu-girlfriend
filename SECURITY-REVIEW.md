# Security review

Applies to `ai-telugu-girlfriend` (public) and the identical private copy `tenglish-girlfriend-private`.

## Findings

| # | Severity | File | Vulnerability | Status |
|---|----------|------|---------------|--------|
| 1 | HIGH | `cloudflare/worker.js` (`POST /config`) | Anyone could change the bot's name and behaviour prompt through the open config endpoint (for example from a script, not only the page) | Fixed: endpoint needs the setup key |
| 2 | MEDIUM | `cloudflare/worker.js` (`ALLOWED_ORIGINS`) | The literal origin `"null"` was allowed, so any sandboxed page or local file could call the API from a browser | Fixed: `"null"` removed |
| 3 | MEDIUM | `cloudflare/worker.js` (`stateKey`) | Hardcoded fallback key `tenglish-state-fallback` used to encrypt KV memory when no secret was set | Fixed: fallback removed |
| 4 | LOW | `index.html` | No way for the owner to prove identity when changing bot settings; the page sent config without a key | Fixed: "Bot sync key" field in Setup |

## Remediation

### Finding 1 — Open bot config endpoint

- `POST /config` now reads the header `X-Setup-Key` and compares it in constant time with the Worker secret `TG_WEBHOOK_SECRET`. A missing or wrong key returns `403 {"ok":false,"error":"forbidden"}`.
- `POST /setup` (which points Telegram at the Worker) uses the same key check.
- `POST /telegram` still checks `X-Telegram-Bot-Api-Secret-Token` against `TG_WEBHOOK_SECRET`.
- Name and prompt values are still trimmed and limited (24 and 800 characters).

### Finding 2 — `"null"` origin

- `ALLOWED_ORIGINS` is now `https://moneshteja.github.io`, `http://localhost:3000` and `http://127.0.0.1:3000`. The `"null"` entry was removed.

### Finding 3 — Hardcoded fallback encryption key

- `stateKey` now uses `STATE_KEY` or, if missing, `TELEGRAM_BOT_TOKEN`. If both are missing it throws; `kvPut` catches the error so the bot still replies but does not save memory. `kvGet` treats the memory as empty.
- No fixed string remains in the code, so old memory can no longer be decrypted with a public key.

### Finding 4 — Setup key in the page

- The Setup sheet has a **Bot sync key** field. The value is stored only in `sessionStorage` (`tenglish.setup.key`) and cleared when the tab closes. It is sent as `X-Setup-Key` only for `POST /config`.
- The page text tells the owner to paste `TG_WEBHOOK_SECRET` there to sync name and tone to the bot.

### Checked, no change needed

- Bot token and secrets exist only in Worker secrets, never in `index.html` or the repository.
- Web chat data stays in browser `localStorage`. Telegram memory is encrypted with AES-256-GCM in KV; the token is never written to KV.
- Browser errors are short and contain no stack trace; details go only to the Worker log. Debug mode is off.
- Removed test fallback origins can be narrowed further later: the two localhost entries are only for local testing.

## Owner actions still open (Cloudflare)

These steps cannot be done from the repository. The owner must do them in the Cloudflare dashboard:

1. **Set Worker secrets** for `tenglish-girlfriend-bot` (Settings → Variables and Secrets):
   - `TELEGRAM_BOT_TOKEN` — from @BotFather. Rotate it if it was shared.
   - `TG_WEBHOOK_SECRET` — long random string (also the bot sync key).
   - `STATE_KEY` — long random string for memory encryption. If it is new, old KV memory cannot be read; new chats start fresh.
2. **Deploy the Worker:** `cd cloudflare && npx wrangler deploy`. The live bot keeps the old code until you deploy.
3. **Re-run `setWebhook`** with the current token and `TG_WEBHOOK_SECRET`, then check `getWebhookInfo` shows `https://` and no `last_error_message`.
4. **Check bindings:** KV namespace `TG_KV` and Workers AI binding `AI` must still be bound in `wrangler.toml` / the dashboard.
5. **Enter the sync key in the site:** open **⚙ Setup → Bot sync key**, paste `TG_WEBHOOK_SECRET`, press **Save key**, then save name and prompt.
6. **Account safety:** keep two-factor login on the Cloudflare account. Give the deploy API token only Workers Scripts and Workers KV Storage edit rights; rotate it if it was shared.
7. **Backups:** KV memory is encrypted at rest but has no automatic backup. Export KV or keep the main settings in the page if you need a copy.
