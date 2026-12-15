# tg3 — Telegram photo text bot

A Telegram bot that writes styled text onto a photo and sends the result back without the user ever opening an image editor. The user picks a style, types the text, and receives a finished image.

## Features

- Renders text onto an image with Pillow, no external editing required
- Several text styles to choose from
- Result returned to the chat as a photo
- Session state stored in Upstash Redis, so an in-progress edit survives a restart
- Webhook mode with a Flask application fronted by Gunicorn
- Blueprint definition for one-click provisioning on Render

## Tech stack

| Layer | Technology |
| --- | --- |
| Language | Python 3 |
| Web layer | Flask 3.1 |
| WSGI server | Gunicorn 23 |
| Imaging | Pillow 11.1 |
| Session storage | Upstash Redis |
| Configuration | python-dotenv |
| HTTP client | requests |
| Hosting | Render |

## Getting started

### Requirements

- Python 3.11 or newer
- A bot token from [@BotFather](https://t.me/BotFather)
- An Upstash Redis database, used as a free alternative to managed storage

### Environment variables

| Variable | Required | Description |
| --- | --- | --- |
| `BOT_TOKEN` | yes | Token issued by BotFather |
| `BOT_USERNAME` | yes | Bot username, without the leading `@` |
| `EXTERNAL_URL` | webhook mode | Public HTTPS URL of the deployed instance |
| `REDIS_URL` | yes | Upstash Redis connection string |
| `REDIS_TOKEN` | yes | Upstash Redis access token |

Create a `.env` file in the project root:

```
BOT_TOKEN=123456:ABCDEF...
BOT_USERNAME=my_photo_bot
REDIS_URL=rediss://default:token@host.upstash.io:6379
REDIS_TOKEN=token
EXTERNAL_URL=https://your-instance.onrender.com
```

### Installation

```bash
git clone https://github.com/glcskl/tg3.git
cd tg3
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

### Running

Local development:

```bash
python app.py
```

Webhook mode, which is what the hosting platform uses:

```bash
gunicorn webhook_app:app
```

## Landing page

`landing/` holds the CoverCraft landing page: a Vite + React single-page site with a full cover editor. Everything renders in the browser, so photos never leave the device.

```bash
cd landing
npm install
npm run dev      # http://localhost:5173
npm run build
```

Pushes to `main` that touch `landing/` trigger `.github/workflows/deploy-landing.yml`, which builds with `VITE_BASE=/tg3/` and publishes `landing/dist` to the `gh-pages` branch. GitHub Pages serves that branch at https://glcskl.github.io/tg3/.

### Editor capabilities

The editor tab (`#editor`) is organised into six sections:

- **ИИ-сборка** — describe the cover in plain language, get a structured JSON plan, preview the rationale and apply it. A local demo planner works without a backend.
- **Фото** — brightness, contrast, saturation, hue, blur, vignette, grain, overlay tint, plus look presets such as YouTube CTR, Кино and Неон.
- **Текст** — 55 local fonts, size, line height, alignment, rotation, letter spacing, gradient fill, independent stroke/shadow/glow, and title/subtitle blocks. Drag the text directly on the canvas or use the X/Y sliders for free 2D placement inside the frame.
- **Шрифты** — searchable font library with live Cyrillic specimens, grouped by style (serif, sans, geometric, mono, display, script). All WOFF2 files and their licenses are stored in `landing/public/fonts/`.
- **Слои** — reorder, hide, lock, set opacity and pick from nine blend modes for background, overlay, title and subtitle.
- **Сетки** — safe-zone guides for YouTube, Shorts and TikTok, rule-of-thirds, crosshair and one-click centering.

Formats cover 16:9 and 9:16; export is PNG or JPEG. Account/quota state stays in `localStorage`.

### AI proxy and invite-code access

Static GitHub Pages cannot hold API keys, so the text-LLM call goes through a small Cloudflare Worker in `server/cloudflare-worker/`. The Worker stores only SHA-256 hashes of invite codes, enforces per-code request limits, revocation and expiry, and keeps provider keys in secrets. The browser sends just the prompt and the invite code; image rendering never leaves the client.

The current deployment lives at `https://covercraft-ai.glcskl.workers.dev/api/ai`; the admin panel is at `https://glcskl.github.io/tg3/#admin`.

Deploy it with:

```bash
cd server/cloudflare-worker
npm install
npx wrangler login
npx wrangler kv namespace create COVERCRAFT_KV   # id уже прописан в wrangler.toml
npx wrangler secret put OPENAI_API_KEY            # or GEMINI_API_KEY
npx wrangler secret put ADMIN_PASSWORD
npx wrangler deploy
```

Then either paste `https://<worker>.workers.dev/api/ai` into «ИИ-сборка» → «Настроить API», or build with a default:

```bash
VITE_AI_ENDPOINT=https://<worker>.workers.dev/api/ai npm run build
```

Open `#admin` (or the «Админ» footer link) with the master password to create one-time invite codes, set request limits, and revoke or delete codes. Full setup, CORS and security notes live in [`server/cloudflare-worker/README.md`](server/cloudflare-worker/README.md).

## Project structure

```
app.py             local entry point and message handlers
webhook_app.py     Flask application serving the Telegram webhook
image_processor.py text rendering and image composition
landing/           CoverCraft landing page and browser editor (Vite + React)
server/cloudflare-worker/  AI proxy + invite-code admin API (Cloudflare Worker)
.github/workflows/ CI and GitHub Pages deployment
render.yaml        Render service blueprint
Procfile           process definition for the hosting platform
requirements.txt   pinned dependencies
```

## Deployment

`render.yaml` lets Render provision the service straight from the blueprint. The `Procfile` starts Gunicorn on `webhook_app:app`, and the webhook URL must be registered with Telegram before traffic arrives.

## Notes

This project is personal. It performs no image recognition and no machine learning; every effect is deterministic image composition done with Pillow.