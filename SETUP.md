# Setting up Revive on Firebase

This guide connects Revive to your own Firebase project, so people can create accounts. Each account's drawer and saved plans are stored in Firestore, and the AI camera runs on a Cloud Function.

It takes about 20–30 minutes the first time. You need a Google account, Node.js 22 and an Anthropic API key (for the AI camera).

> **Costs.** Accounts, Firestore and Hosting fit in Firebase's free allowance for a hackathon demo. **Cloud Functions need the Blaze plan** (pay-as-you-go, with a free monthly allowance), so the AI camera needs a billing account. Each AI check also uses your Anthropic API credit. The function caps every user at 40 checks per day (`DAILY_LIMIT` in `functions/index.js`). Set a budget alert in Google Cloud and in the Anthropic Console.

## 1. Install the tools

1. Install **Node.js 22** from <https://nodejs.org> (the LTS installer is fine).
2. In a terminal, install the Firebase CLI and log in:

   ```powershell
   npm install -g firebase-tools
   ```

   ```powershell
   firebase login
   ```

## 2. Create the Firebase project

1. Go to <https://console.firebase.google.com> → **Add project** → name it e.g. `revive-santiago`. Google Analytics is optional; you can turn it off.
2. **Authentication** → **Get started** → **Sign-in method** → **Email/Password** → turn on **Email/Password** → **Save**.
3. **Firestore Database** → **Create database** → choose a location near your users (for example `southamerica-west1` (Santiago) or `southamerica-east1`) → start in **production mode**. Our own rules replace the defaults in step 5.
4. **Project settings** (gear icon) → **General** → **Your apps** → click the **web** icon `</>` → register an app named `Revive` (you don't need to set up Firebase Hosting here; we deploy it in step 5).
5. Copy the `firebaseConfig` values it shows into **`public/firebase-config.js`**, replacing every `PASTE_...` value and `demo-revive`.
6. Open **`.firebaserc`** and replace `demo-revive` with your project ID.

## 3. Turn on billing for the AI camera (Blaze plan)

Firebase console → bottom-left **Upgrade** → **Blaze**. Then, in Google Cloud Billing, set a **budget alert** (for example US$10).

If you skip this step, accounts, the drawer and plans still work. The AI camera then shows an error, and you can demo it from the published Claude page instead.

## 4. Add the Anthropic API key as a secret

1. Create a key at <https://platform.claude.com> → **API keys**. Put a spend limit on it.
2. Store it in Firebase. Don't put it in the code or in `firebase-config.js`.

   ```powershell
   firebase functions:secrets:set ANTHROPIC_API_KEY
   ```

   Paste the key when asked.

## 5. Install and deploy

From the project folder (the one with `firebase.json`):

```powershell
cd functions; npm install; cd ..
```

```powershell
firebase deploy
```

This deploys the website (Hosting), the security rules (`firestore.rules`) and the `diagnose` function. At the end it prints your site URL, for example `https://revive-santiago.web.app`.

**Region:** the function runs in `us-central1`. To change it, edit `REGION` in `functions/index.js` **and** `FUNCTIONS_REGION` in `public/firebase-config.js` so they match.

## 6. Check it works

1. Open the site URL on your phone.
2. **Sign in** (top menu) → **Create account** with an email and a password of at least 8 characters.
3. In **My Drawer**, choose **My household** and add a device. Open the site on a second phone with the same account: the device is there.
4. Try the **AI camera** with a photo.
5. In the Firebase console, **Authentication → Users** shows the new account. **Firestore → users/<uid>/private/drawer** holds the drawer.

## Running it on your computer

**Quick look (no Firebase):** the local preview in Claude (`revive-local` in `.claude/launch.json`) serves `public/`. With the placeholder config, the site runs in guest mode, and accounts and the AI camera say they aren't set up yet.

**Full test with the Firebase Emulator Suite** (no real project needed; uses the `demo-revive` project ID):

```powershell
cd functions; npm install; cd ..
```

```powershell
firebase emulators:start
```

Then open <http://127.0.0.1:5000/?emulators=1>. Accounts and Firestore work locally, and the Emulator UI at <http://127.0.0.1:4000> shows users and data. For the AI camera in the emulator, put `ANTHROPIC_API_KEY=your-key` in `functions/.secret.local`. That file is git-ignored; never commit it.

## What is stored where

| Data | Where | Who can read it |
|---|---|---|
| Email + password | Firebase Authentication (Google hashes the password) | Only Firebase. Never stored in Firestore |
| Profile (created date, language) | `users/<uid>` | Only that user |
| Drawer, devices, plan list | `users/<uid>/private/drawer` | Only that user |
| A saved plan | `plans/<plan ID>` | Anyone with the exact ID. Only the owner can change or delete it |
| AI checks per day | `usage/<uid>_<date>` | Only the Cloud Function |
| Photos and video frames | Not stored. Sent to the function, then to Claude, for one check | — |

**Delete my account** (on the account page) deletes the account, the drawer and the user's plans. The daily usage counters hold no personal data besides the user ID. You can clean them up with a scheduled job later.

## Before a real pilot

- Add **App Check** (Firebase console → App Check) so only your site can call the function.
- Write a privacy notice that names Firebase (Google) and Anthropic as processors, and get your organisers' guidance on consent.
- Replace the fictional destinations with verified ones, and check each publisher's terms first.
