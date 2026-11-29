# Revive

A repair-first e-waste triage website for households in Santiago, Chile (Santiago, La Florida, San Bernardo), aligned with SDG 12.5.

Households list the unused electronics in their drawer and get a suggested route for each one: **repair, give away or recycle**. They then pick a destination, save a dated plan and record the handover. The **AI camera** looks at photos or a short video of a device, asks a few questions and explains what is probably wrong. The **Marketplace** lets neighbours sell, give away or pass on damaged devices for parts or repair, and message each other about them. Spanish first, with an English switch for judges.

## Requirements

- Git
- Node.js 26.13.1 (installed with nvm, [step 1](#1-install-node))
- Python 3.14
- Expo Go on your phone (SDK 58)
- A free Expo account

If `git` or `curl` is missing, run:

```bash
sudo apt install git curl
```

`npm` and `npx` come with Node ([step 1](#1-install-node)).

> **Windows users:** run everything inside Ubuntu (WSL).

## 1. Install Node

```bash
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.41.0/install.sh | bash
```

Open a new terminal, then run:

```bash
nvm install 26.13.1
nvm use 26.13.1
which node npm npx
```

All three paths should be inside `.nvm`. If any start with `/mnt/c`, you are using the Windows version.

## 2. Clone the repo

The repo is private, so sign in with an account that has access (`gh auth login`).

```bash
git clone https://github.com/bansal-arsh/revive.git
cd revive
```

## 3. Run the app

From the `revive` folder:

```bash
cd app
npm install
npx expo login
npx expo start --tunnel
```

Scan the QR code with Expo Go (Android) or the camera (iPhone). On iPhone, sign in to Expo Go with the same account.

Press `Ctrl+C` to stop, then run `cd ..`.

## 4. Set up the API

From the `revive` folder (the `apt` lines are for Ubuntu):

```bash
sudo apt update
sudo apt install python3-venv
cd api
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

The `pip install` line installs all the API packages listed in `requirements.txt`. Make sure it finishes without errors. To check what is installed, run `pip list`.

Run the `source` line again in each new terminal. Never commit `.env` or `.venv`.

To run the API locally (from the `api` folder, with the venv active):

```bash
uvicorn app.main:app --reload
```

Open <http://localhost:8000/docs> to try the endpoints. To run the tests:

```bash
pip install -r requirements-dev.txt
pytest
```

The AI camera uses Google Gemini: `gemini-3.8-flash` for both `/api/observe` and `/api/chat`, switching to `gemini-3.5-flash-lite` when Google says the main model is busy. Copy the settings template (from the `api` folder):

```bash
cp .env.example .env
```

Get a key at <https://aistudio.google.com/apikey> and put it in `api/.env`:

```bash
GEMINI_API_KEY=your-gemini-key
```

Without a Gemini key, the API uses the older SPUR models instead (Qwen2.5-VL for photos, GLM-5.3 for chat), each with its own key: `SPUR_VISION_API_KEY` and `SPUR_CHAT_API_KEY`. An endpoint with no key for its model answers `503 model not configured`. To change models, set `GEMINI_VISION_MODEL`, `GEMINI_CHAT_MODEL` or `GEMINI_FALLBACK_MODEL` (see `.env.example`).

The API also serves the website in `public/`, so <http://localhost:8000> opens the site with the AI camera connected.

### Deploy to Render

One Render web service runs both the website (at `/`) and the API (at `/api/*` and `/health`) under a single URL. `render.yaml` sets it up:

1. In Render, choose **New → Blueprint** and pick this repo.
2. When asked, paste `GEMINI_API_KEY`. Leave the SPUR keys empty unless you want SPUR instead.
3. Open the `onrender.com` URL Render gives you.

To set it up by hand instead, create a **Web Service** with the root directory left empty, the build command `pip install -r api/requirements.txt`, the start command `cd api && uvicorn app.main:app --host 0.0.0.0 --port $PORT`, and the environment variables `PYTHON_VERSION=3.14` and `GEMINI_API_KEY`.

### API

| Endpoint | Request | Response |
|---|---|---|
| `POST /api/observe` | `{ "image": "<base64>", "mime_type": "image/jpeg" \| "image/png" \| "image/webp" }`, up to 5 MB. Photos larger than 4032 × 2268 are shrunk to fit before they reach the model | `{ "summary", "observations": [...], "unclear": [...], "device_guess" }` |
| `POST /api/chat` | `{ "history": [{ "role": "user" \| "assistant", "content": "..." }], "question": "..." }` | `{ "history": [...] }` with the question and reply added |
| `GET /health` | | `{ "status": "ok" }` |

Errors come back as `{ "error": "..." }`: `400` for bad input, `502` if the model fails, `503` while no model is set up. Chat accepts plain text only, so `data:` URIs, long base64 strings and extra fields such as `image` are rejected.

## 5. Website and accounts (Supabase)

### Project layout

| Path | What it is |
|---|---|
| `public/index.html` | The whole website: five pages (About, My Drawer, Dashboard, Marketplace, Common Fixes) plus sign-in and Settings (open from the profile picture). Plain HTML/CSS/JS, no build step |
| `public/supabase-app.js` | Connects the page to Supabase: accounts (email, Google, Apple), profiles, each person's drawer and saved plans, and the marketplace (listings, photos in Storage, favourites, messages) |
| `public/supabase-config.js` | Your Supabase project URL and anon key. **Placeholder until you follow SETUP.md** |
| `public/revive-api.js` | Connects the AI camera to the API in `api/` |
| `supabase/schema.sql` | Tables, security rules, functions and photo buckets. Run in the Supabase SQL Editor (again after updates; it's safe to re-run). People see only their own drawer, favourites and messages; plans open by exact ID only; listings are public |
| `claude-artifact/revive.html` | The earlier version published as a Claude page (uses Claude's built-in storage and AI, no accounts) |
| `claude-artifact/falla.html` | The earlier "damage data for producers" concept page |
| `scripts/serve.ps1` | Tiny local web server used by the Claude preview (`.claude/launch.json`) |

### Getting started

Read **[SETUP.md](SETUP.md)**. In short: create a Supabase project, run `supabase/schema.sql` in its SQL Editor, add your site's address under **Authentication → URL Configuration**, and paste the project URL and anon key into `public/supabase-config.js`. The website is served by the API (see [Deploy to Render](#deploy-to-render)).

Until then the site runs in **guest mode**. Sample households, triage, destinations, the dashboard and repair guides all work. The Marketplace shows sample listings you can browse but not post to, and accounts say they aren't set up yet.

### Sample data

All sample households (H-01…H-06), 40 devices, 15 destinations, 4 campaign dates and the 8 guest-mode marketplace listings are **fictional** and marked as such in the app. Device weights are team estimates (to be replaced with a cited table). Repair costs in CLP are not shown until they are verified locally.

### Tests to run on the deployed site

| Test | What to do | Expected |
|---|---|---|
| Normal | Sample H-03, laptop D-0014 | Suggested route "give away"; data-wipe checklist required |
| Missing data | D-0015 (condition unknown) | Stays "unknown"; asks one question |
| Failure | Mark D-0014 delivered without the checklist | Blocked with a reason and a link |
| Duplicate | Sample H-02, D-0011 and D-0012 | Flagged; both kept; confirm or dismiss |
| Outdated | Small appliance → repair destinations | "Servicio Técnico Ejemplo Electro" shows "may be out of date" |
| Save failure | Tick "Simulate offline", press Save plan | "Not saved", Retry button, no false success |
| Account | Create account, open the confirmation email, add a device, sign in on a second phone | Same drawer on both phones |
| Password reset | Sign in → "Forgot your password?", open the email link | Account page asks for a new password; signing in with it works |
| Sign-in redirect | Signed out, Marketplace → heart on a listing → sign in | Back on that listing; a plain sign-in lands on the dashboard |
| Google / Apple | Sign in → Continue with Google (after SETUP.md step 3) | Back on Revive, signed in, with the Google name and photo in Settings |
| Settings | Profile picture → Settings: change @username to one already used | "That username is taken"; a free one saves |
| Listing | Marketplace → List a device → Give away free, phone, no data-wipe tick | Blocked until the data-wipe box is ticked; then the listing opens |
| From the drawer | My Drawer → a working device → "give it away or sell it on the Marketplace" | Listing form opens prefilled from the device |
| Messages | Second account → Message the seller | First account gets an unread badge; the seller can reply only after the buyer writes |
| Shared plan | Signed in, save a plan, copy its ID; sign out, Dashboard → open plan by ID | The plan opens without signing in |
| AI camera | Add a photo, tick consent, analyse, then ask a follow-up | What it sees, a first answer, your question and its reply |

## Troubleshooting

- **"UNC paths are not supported":** you are using Windows Node. Redo [step 1](#1-install-node).
- Do not run `npm audit fix --force`. It can break package versions.

## Branches

Name branches `issue-<number>-short-desc`.
