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

The AI camera's main model is Google Gemini, for both `/api/observe` and `/api/chat`. Copy the settings template (from the `api` folder):

```bash
cp .env.example .env
```

Then put a Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey) in `api/.env`:

```bash
GEMINI_API_KEY=your-gemini-key
```

It uses `gemini-3.5-flash`. When Google says that model is busy or unavailable, or it takes more than 45 seconds, it tries `gemini-3.5-flash-lite`, then `gemini-3.8-flash`. To change these, set `GEMINI_MODEL` and `GEMINI_FALLBACK_MODELS` (comma-separated).

Without `GEMINI_API_KEY`, the API uses models hosted on SPUR instead: Qwen2.5-VL (`spur-vision`) for `/api/observe` and DeepSeek V4 (`spur-deepseek-v4`) for `/api/chat`. Each SPUR model has its own API key. Put both in `api/.env`:

```bash
SPUR_VISION_API_KEY=your-vision-key
SPUR_CHAT_API_KEY=your-deepseek-key
```

An endpoint whose key isn't set answers `503 model not configured`, so `/api/observe` and `/api/chat` can be turned on one at a time. To use different SPUR models, set `SPUR_VISION_MODEL` or `SPUR_CHAT_MODEL`.

On Render, set the root directory to `api`, the build command to `pip install -r requirements.txt` and the start command to `uvicorn app.main:app --host 0.0.0.0 --port $PORT`. Add `GEMINI_API_KEY` (or the two SPUR keys) under **Environment**.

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
| `public/index.html` | The whole website: four pages (About, My Drawer, Dashboard, Common Fixes) plus the account page. Plain HTML/CSS/JS, no build step |
| `public/firebase-app.js` | Connects the page to Firebase Auth (accounts), Firestore (drawer + plans) and the `diagnose` function (AI camera) |
| `public/firebase-config.js` | Your Firebase web config. **Placeholder until you follow SETUP.md** |
| `functions/index.js` | Cloud Function `diagnose`: checks the user is signed in, limits use to 40 checks per day, builds the prompt and calls Claude with the photos |
| `firestore.rules` | Security rules: users see only their own drawer; plans open by exact ID only |
| `firebase.json`, `.firebaserc` | Firebase Hosting / Firestore / Functions / emulator config |
| `claude-artifact/revive.html` | The earlier version published as a Claude page (uses Claude's built-in storage and AI, no accounts) |
| `claude-artifact/falla.html` | The earlier "damage data for producers" concept page |
| `scripts/serve.ps1` | Tiny local web server used by the Claude preview (`.claude/launch.json`) |

### Getting started

Read **[SETUP.md](SETUP.md)**. In short: create a Firebase project, turn on Email/Password sign-in and Firestore, paste the web config into `public/firebase-config.js`, set the `ANTHROPIC_API_KEY` secret, then run `firebase deploy`.

Until then the site runs in **guest mode**. Sample households, triage, destinations, the dashboard and repair guides all work; accounts and the AI camera say they aren't set up yet.

### Sample data

All sample households (H-01…H-06), 40 devices, 15 destinations and 4 campaign dates are **fictional** and marked as such in the app. Device weights are team estimates (to be replaced with a cited table). Repair costs in CLP are not shown until they are verified locally.

### Tests to run on the deployed site

| Test | What to do | Expected |
|---|---|---|
| Normal | Sample H-03, laptop D-0014 | Suggested route "give away"; data-wipe checklist required |
| Missing data | D-0015 (condition unknown) | Stays "unknown"; asks one question |
| Failure | Mark D-0014 delivered without the checklist | Blocked with a reason and a link |
| Duplicate | Sample H-02, D-0011 and D-0012 | Flagged; both kept; confirm or dismiss |
| Outdated | Small appliance → repair destinations | "Servicio Técnico Ejemplo Electro" shows "may be out of date" |
| Save failure | Tick "Simulate offline", press Save plan | "Not saved", Retry button, no false success |
| Account | Create account, add a device, sign in on a second phone | Same drawer on both phones |
| AI camera | Signed in, add a photo, analyse | Observations, up to 3 questions, then a result you can apply |

## Troubleshooting

- **"UNC paths are not supported":** you are using Windows Node. Redo [step 1](#1-install-node).
- Do not run `npm audit fix --force`. It can break package versions.

## Branches

Name branches `issue-<number>-short-desc`.
