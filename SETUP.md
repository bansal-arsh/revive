# Setting up Revive

Accounts, each person's drawer and saved plans, and the marketplace (listings, photos and messages) run on **Supabase**. People sign in with **Google, Apple or Microsoft**. The website is still served by Firebase Hosting (below), and the AI camera uses the Revive API in `api/` (see README).

## Supabase: accounts and marketplace

Free tier is enough for a demo. You need Node.js and a Supabase account (<https://supabase.com>).

### 1. Create the project

```bash
npx supabase@3.4.0 login
npx supabase@3.4.0 projects create revive --region <region> --org-id <your org id>
```

`npx supabase@3.4.0 orgs list` shows your org ID, and `--region` takes any Supabase region (for example `us-east-1`). The CLI asks for a database password: keep it in a password manager, never in the repo or `.env`. You can also create the project in the dashboard (**New project**). Note the **project ref** (the `xxxx` in `https://xxxx.supabase.co`).

### 2. Create the tables

From the repo root:

```bash
npx supabase@3.4.0 link --project-ref <project ref>
npx supabase@3.4.0 db push
```

This runs `supabase/migrations/`: profiles, drawers, plans, listings, conversations, messages, the `listing-photos` bucket, and the row level security rules that decide who can read and change what.

### 3. Turn on Google, Apple and Microsoft sign-in

Each provider needs an app registered on its side. In all three, the redirect (callback) URL is:

```
https://<project ref>.supabase.co/auth/v1/callback
```

- **Google**: Google Cloud Console → APIs & Services → Credentials → Create credentials → OAuth client ID → Web application. Add the callback URL under Authorized redirect URIs. Copy the client ID and secret.
- **Apple** (needs a paid Apple Developer account): Certificates, Identifiers & Profiles → create a Services ID with Sign in with Apple, add the callback URL as a Return URL, and create a Sign in with Apple key (.p8). The secret is a JWT made from that key; Supabase's Apple guide has a generator. It expires every 6 months.
- **Microsoft**: Azure portal → Microsoft Entra ID → App registrations → New registration → "Accounts in any organizational directory and personal Microsoft accounts". Add the callback URL as a Web redirect URI, then Certificates & secrets → New client secret.

Put the IDs and secrets in your shell (never in a committed file) and push the auth settings in `supabase/config.toml`:

```bash
export SUPABASE_AUTH_GOOGLE_CLIENT_ID=... SUPABASE_AUTH_GOOGLE_SECRET=...
export SUPABASE_AUTH_APPLE_CLIENT_ID=... SUPABASE_AUTH_APPLE_SECRET=...
export SUPABASE_AUTH_AZURE_CLIENT_ID=... SUPABASE_AUTH_AZURE_SECRET=...
npx supabase@3.4.0 config push
```

Or paste them in the dashboard under **Authentication → Sign In / Providers**. `config push` also sets the allowed redirect URLs: the website (`https://revive-santiago.web.app`, `http://localhost:5000`) and the app (`revive://`, `exp://` for Expo Go, `http://localhost:8081`). Change `site_url` and that list if your site lives elsewhere.

### 4. Connect the website and the app

Dashboard → **Project Settings → API**: copy the **Project URL** and the **anon public** key. Both are safe to ship: the row level security rules protect the data. **Never use the `service_role` key in the app or website.**

- Website: paste them into `public/supabase-config.js`.
- App: create `app/.env` (git-ignored) with

  ```
  EXPO_PUBLIC_SUPABASE_URL=https://<project ref>.supabase.co
  EXPO_PUBLIC_SUPABASE_ANON_KEY=<anon key>
  ```

  and restart `npx expo start`.

Until these are set, the website and app run as a guest: everything works except accounts and the marketplace.

### What is stored where

| Data | Where | Who can read it |
|---|---|---|
| Sign-in | Supabase Auth, through Google, Apple or Microsoft. Revive never sees a password | Only Supabase |
| Profile: name, avatar, comuna, household or reseller | `profiles` | Anyone (shown on listings). Only you can change it. Your email is never shown |
| Drawer, devices, plan list | `drawers` | Only you |
| A saved plan | `plans` | Anyone with the exact plan ID (through `get_plan`). Only the owner can change or delete it |
| Listings | `listings` | Anyone while active; you always see yours; people you're talking to keep seeing it |
| Listing photos | Storage bucket `listing-photos`, in a folder named after your user ID | Anyone (public photos). Only you can upload or delete yours |
| Conversations and messages | `conversations`, `messages` | Only the buyer and seller in that conversation |
| AI camera photos | Not stored. Sent to the Revive API for one check | — |

**Delete my account** (Settings in the app, the account page on the website) removes your listing photos, then the account and, with it, your profile, drawer, plans, listings, conversations and messages.

# Hosting the website on Firebase

This part serves `public/` with Firebase Hosting. The Firestore and Cloud Function steps below are from the earlier version and are no longer needed for accounts.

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

## Before a real pilot

- Add **App Check** (Firebase console → App Check) so only your site can call the function.
- Write a privacy notice that names Firebase (Google) and Anthropic as processors, and get your organisers' guidance on consent.
- Replace the fictional destinations with verified ones, and check each publisher's terms first.
