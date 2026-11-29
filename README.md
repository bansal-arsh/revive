# Revive

A repair-first e-waste triage website for households in Santiago, Chile (Santiago, La Florida, San Bernardo), aligned with SDG 12.5.

Households list the unused electronics in their drawer and get a suggested route for each one: **repair, give away or recycle**. They then pick a destination, save a dated plan and record the handover. The **AI camera** looks at photos or a short video of a device, asks a few questions and explains what is probably wrong. Spanish first, with an English switch for judges.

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

## 5. Firebase website

### Project layout

| Path | What it is |
|---|---|
| `public/index.html` | The whole website, laid out like the app: My Drawer (with the Revo AI chat and My impact), Community, Marketplace, Dashboard, Common Fixes and About, plus Settings (account, language, privacy, About) behind the gear. Technozen look. Plain HTML/CSS/JS, no build step |
| `public/supabase-app.js` | Connects the page to Supabase: username and password accounts, the drawer, saved plans, the marketplace and the community and anonymous fault reports. Same tables as the app |
| `public/supabase-config.js` | Your Supabase URL and anon key. **Placeholder until you follow SETUP.md** |
| `supabase/` | Database tables, security rules and auth settings (`migrations/`, `config.toml`) |
| `functions/index.js` | Cloud Function `diagnose`: checks the user is signed in, limits use to 40 checks per day, builds the prompt and calls Claude with the photos |
| `firebase.json`, `.firebaserc` | Firebase Hosting / Functions / emulator config |
| `claude-artifact/revive.html` | The earlier version published as a Claude page (uses Claude's built-in storage and AI, no accounts) |
| `claude-artifact/falla.html` | The earlier "damage data for producers" concept page |
| `scripts/serve.ps1` | Tiny local web server used by the Claude preview (`.claude/launch.json`) |

### Getting started

Read **[SETUP.md](SETUP.md)**. In short: create a Supabase project, run `npx supabase db push` and `npx supabase config push`, and paste the URL and anon key into `public/supabase-config.js` and `app/.env`. Firebase only hosts the website.

Until then the site runs in **guest mode**: your drawer is kept in this browser, and triage, destinations, the dashboard, repair guides and Revo AI all work; accounts and the marketplace say they aren't set up yet.

### Sample data

The 15 destinations and 4 campaign dates are **fictional** and marked as such. Like the app, there are no sample households: the drawer starts empty. Device weights are team estimates (to be replaced with a cited table). Repair costs in CLP are not shown until they are verified locally.

### Tests to run on the deployed site

| Test | What to do | Expected |
|---|---|---|
| Normal | Add a laptop that works, holds personal data | Suggested route "give away"; data-wipe checklist required |
| Missing data | Add a phone with condition "Not sure" | Stays "unknown"; asks one question |
| Failure | Mark that laptop delivered without the checklist | Blocked with a reason and a link |
| Duplicate | Add two phones of the same age | Flagged; both kept; confirm or dismiss |
| Outdated | Small appliance → repair destinations | "Servicio Técnico Ejemplo Electro" shows "may be out of date" |
| Save failure | Tick "Simulate offline", press Save plan | "Not saved", Retry button, no false success |
| Account | Create account, add a device, sign in on a second phone | Same drawer on both phones |
| Revo AI | My Drawer → Diagnose with Revo AI: pick a device, describe the fault (and/or add a photo) | Up to 3 questions, then likely causes; buttons to add the device, open Common Fixes or the Marketplace; asks once to share an anonymous fault report |
| Community | Signed in, Community → Share a project with a photo; like it and comment | The post opens, then leads the feed above the 5 examples with its counts; you can delete your comment and post |
| AI check in the form | Add a photo in the device form, analyse | Observations, then a result you can save with the device |

## Troubleshooting

- **"UNC paths are not supported":** you are using Windows Node. Redo [step 1](#1-install-node).
- Do not run `npm audit fix --force`. It can break package versions.

## Branches

Name branches `issue-<number>-short-desc`.
