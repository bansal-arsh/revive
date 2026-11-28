REVIVE


REQUIREMENTS

- Git
- Node.js 26.13.1 (installed with nvm, step 1)
- Python 3.14
- Expo Go on your phone (SDK 58)
- A free Expo account

If git or curl is missing, run: sudo apt install git curl
npm and npx come with Node (step 1).

Windows users: run everything inside Ubuntu (WSL).


1. INSTALL NODE

    curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.41.0/install.sh | bash

Open a new terminal, then run:

    nvm install 26.13.1
    nvm use 26.13.1
    which node npm npx

All three paths should be inside .nvm. If any start with /mnt/c, you are using the Windows version.


2. CLONE THE REPO

The repo is private, so sign in with an account that has access (gh auth login).

    git clone https://github.com/bansal-arsh/revive.git
    cd revive


3. RUN THE APP

From the revive folder:

    cd app
    npm install
    npx expo login
    npx expo start --tunnel

Scan the QR code with Expo Go (Android) or the camera (iPhone). On iPhone, sign in to Expo Go with the same account.

Press Ctrl+C to stop, then run: cd ..


4. SET UP THE SERVER

From the revive folder (the apt lines are for Ubuntu):

    sudo apt update
    sudo apt install python3-venv
    cd server
    python3 -m venv .venv
    source .venv/bin/activate
    pip install -r requirements.txt

The pip install line installs all the server packages listed in requirements.txt. Make sure it finishes without errors. To check what is installed, run: pip list

Run the source line again in each new terminal. Never commit .env or .venv.


TROUBLESHOOTING

- "UNC paths are not supported": you are using Windows Node. Redo step 1.
- Do not run npm audit fix --force. It can break package versions.


BRANCHES

Name branches issue-<number>-short-desc