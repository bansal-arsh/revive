# Revive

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

## 4. Set up the server

From the `revive` folder (the `apt` lines are for Ubuntu):

```bash
sudo apt update
sudo apt install python3-venv
cd server
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

The `pip install` line installs all the server packages listed in `requirements.txt`. Make sure it finishes without errors. To check what is installed, run `pip list`.

Run the `source` line again in each new terminal. Never commit `.env` or `.venv`.

## Troubleshooting

- **"UNC paths are not supported":** you are using Windows Node. Redo [step 1](#1-install-node).
- Do not run `npm audit fix --force`. It can break package versions.

## Branches

Name branches `issue-<number>-short-desc`.
