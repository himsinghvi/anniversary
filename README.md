# Humsafar — Anniversary Surprise (v2)

My own take on the anniversary-surprise idea: a private, mobile-first,
scroll-through love letter that is **never the same twice**. Every time it
opens, a seeded choreography engine reshuffles the order of your photos and the
reveal animation, layout, colour palette and particle mood of every scene — so
each refresh is a genuinely different surprise.

This is a standalone app in `v2/`; it does **not** touch the v1 folders. It
reuses the same project `.env` (the shared `AZURE_OPENAI_*` values) for the
optional AI writing helper.

## What's inside

- **Tap-to-open gate** — randomly an envelope / gift box / curtain / wish-star.
  The tap also unlocks mobile audio autoplay, so the song starts right there.
- **Seeded journey** (`src/lib/choreography.js` + `rng.js`) — deterministic per
  seed, fresh seed per visit. `?seed=123` pins one exact journey to re-share.
- **Canvas particle engine** — petals, stars, fireflies, hearts, bokeh, snow;
  the mood cross-fades as you scroll between scenes.
- **Scene reveals** — rise, 3D tilt, polaroid drop, iris, swing, zoom, blur-in,
  slide, flip, unfold; plus layouts (full / card / polaroid / circle / split).
- **Living counter** — years together (auto-computed from the date), days
  shared, and a countdown to the next anniversary.
- **Surprises** — tap anywhere to spray hearts, shake the phone for confetti,
  a scratch-to-reveal hidden photo, interlude quote cards, and a "reasons I love
  you" scene.
- **Fireworks finale** — your letter typed out, signed, with a
  **"surprise me again"** button that reseeds the whole experience.
- **Setup screen** (`/setup`) — names, date, letter (AI-assisted shayari / poem
  / letter in English · Hindi · Hinglish · Urdu), reasons, photos, song, mood.

## Stack

- **Frontend:** React 18 + Vite, Bootstrap (base CSS), a hand-written animation
  layer. No heavy animation libraries.
- **Backend:** FastAPI (serves the API **and** the built SPA on one port).
- **AI (optional):** Azure OpenAI via the shared `.env`.

## Run (single port)

```bash
# from the v2/ folder
pip install -r requirements.txt     # or reuse the project .venv
python run.py                       # builds the frontend, then serves it
```

Then open **http://127.0.0.1:8010**

- `/`            → landing
- `/setup`       → build/edit the surprise
- `/experience`  → the surprise itself (share this link)

Useful flags:

- `python run.py --rebuild` — rebuild the frontend
- `python run.py --host 0.0.0.0` — open it on her phone over the same Wi-Fi
- `python run.py --port 9000` — a different port

> Default port is **8010** so it never clashes with v1 on 8000 — run both at once.

## Deploy to Vercel (single app, one domain)

The repo is Vercel-ready. On Vercel a **single project / one domain** serves
both the static React frontend and the FastAPI backend — the backend runs as a
Python serverless function, so there's still just one origin (no separate
front/back ports), exactly like the local single-port setup.

How it's wired (`vercel.json`):

- **Frontend** → built with Vite into `frontend/dist` and served as static files.
- **Backend** → `api/index.py` re-exports the same FastAPI `app`; every `/api/*`
  request is rewritten to it.
- **SPA routes** (`/setup`, `/experience`, …) → rewritten to `index.html`.
- **Photos** → `uploads/` is copied into the static output at build time.

### One-time setup

1. Push this repo to GitHub, then **Import** it into Vercel (Root Directory =
   this folder). The build command and output dir come from `vercel.json`.
2. In **Project → Settings → Environment Variables**, add (optional, for the AI
   writing helper):
   - `AZURE_OPENAI_API_KEY`, `AZURE_OPENAI_ENDPOINT`,
     `AZURE_OPENAI_DEPLOYMENT`, `AZURE_OPENAI_API_VERSION`
3. Deploy.

Or from the CLI:

```bash
npm i -g vercel
vercel          # preview
vercel --prod   # production
```

### ⚠️ Persistence on serverless (important)

Vercel's function filesystem is **read-only except `/tmp`**, which is wiped
between invocations. So edits made on the *live* `/setup` page won't persist.
The intended flow for a real deployment is **configure locally, then commit the
content**:

```bash
python run.py                 # fill in /setup: names, date, letter, photos, song
# then commit the generated content (these are git-ignored by default):
git add -f data/config.json uploads/
git commit -m "my anniversary content"
vercel --prod
```

The live site reads the committed `data/config.json` and serves the committed
photos — fully functional and read-only. (Want live editing in production? Swap
the file store in `backend/storage.py` for Vercel KV / Blob; the API stays the
same.) For custom hosts, set `HUMSAFAR_DATA_DIR` to any writable path.

## Music notes

- **Local file:** uploaded and looped with an HTML `<audio>` element.
- **YouTube:** played via the IFrame API (hidden) after the opening tap.

Keep the link private — this is a surprise, not an SEO page.
