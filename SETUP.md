# Setting up Revive accounts on Supabase

This guide connects Revive to your own Supabase project, so people can create accounts. Each account's drawer and saved plans are stored in Supabase's database (Postgres). The website and the AI camera are served by the API in `api/` (see the README, step 4 and **Deploy to Render**).

It takes about 15 minutes. You need a free Supabase account (<https://supabase.com>).

> **Costs and limits.** The free plan is enough for a hackathon demo. Two things to know:
> - Supabase's built-in email sender only sends a few emails per hour (confirmation and password-reset emails). For more than a quick demo, set up your own email sender (see [Before a real pilot](#before-a-real-pilot)).
> - Free projects pause after a week without activity. Open the dashboard and click **Restore** if that happens.

## 1. Create the project

1. Go to <https://supabase.com/dashboard> → **New project**.
2. Name it, for example `revive`. Choose a strong database password and keep it somewhere safe (the website never needs it).
3. Pick the region closest to your users, for example **South America (São Paulo)**.
4. Wait a minute or two while the project starts.

## 2. Create the tables

1. In the left menu, open **SQL Editor** → **New query**.
2. Paste the whole of [`supabase/schema.sql`](supabase/schema.sql) and click **Run**. It should say *Success. No rows returned*.
3. Open **Table Editor**: you should see `drawers`, `plans`, `profiles`, `listings`, `favourites` and `messages`, each marked as having row level security (RLS) on.
4. Open **Storage**: you should see two public buckets, `listing-images` and `avatars`.

Running the file again later is safe; it updates the rules without deleting data. **If you set Revive up before Settings and the Marketplace existed, run the file again**: the site shows "run the updated supabase/schema.sql" until you do.

## 3. Turn on email accounts

1. **Authentication → Sign In / Providers → Email**: make sure it is **enabled**.
2. Keep **Confirm email** on (the default). New accounts then get an email with a link; opening it confirms the address and brings them back to Revive, signed in. Turning it off lets people sign in straight away, which is handy for a demo but means anyone can sign up with an address that isn't theirs.
3. Set the **minimum password length** to **8**, to match what the website asks for.

### Google and Apple sign-in (optional)

The sign-in page shows **Continue with Google** and **Continue with Apple**. Each button stays greyed out until its provider is turned on in Supabase. Both providers redirect back to `https://<your-project>.supabase.co/auth/v1/callback`. Copy the exact address from the provider's page in Supabase.

**Google**

1. In [Google Cloud Console](https://console.cloud.google.com/) → **APIs & Services** → **OAuth consent screen**, set up the consent screen (app name "Revive", support email, and your Render address as an authorised domain).
2. **Credentials → Create credentials → OAuth client ID** → **Web application**. Under **Authorised redirect URIs**, add the Supabase callback address.
3. In Supabase, **Authentication → Sign In / Providers → Google**: turn it on and paste the **Client ID** and **Client secret**.

**Apple** (needs a paid Apple Developer account)

1. In [Apple Developer](https://developer.apple.com/account/resources/identifiers/list) create a **Services ID** with **Sign in with Apple** on. Add your Supabase project's domain (`<your-project>.supabase.co`) and the callback address as the return URL.
2. Create a **Sign in with Apple key** and download the `.p8` file.
3. In Supabase, **Authentication → Sign In / Providers → Apple**: turn it on and fill in the Services ID, Team ID, Key ID and the key. Supabase explains how to turn the key into the secret it asks for.

People who sign in with Google or Apple get a profile with the name and photo the provider shares. They can create a password later in **Settings → Password & sign-in**.

## 4. Tell Supabase where the website lives

Confirmation and password-reset links only send people back to addresses you list here.

**Authentication → URL Configuration**:

- **Site URL**: your live site, for example `https://revive.onrender.com` (or `http://localhost:8000` until it is deployed).
- **Redirect URLs** → **Add URL**, once for each address you open Revive from:
  - `http://localhost:8000/**` (the API serving the site on your computer)
  - `https://revive.onrender.com/**` (your Render address)

## 5. Connect the website

1. Open **Project Settings → API** (or the **Connect** button at the top of the dashboard).
2. Copy the **Project URL** and the **anon / publishable key** into [`public/supabase-config.js`](public/supabase-config.js), replacing both `PASTE_...` values.

These two values are meant to be public, so committing them is fine: what each person can see is decided by the security rules from step 2. **Never** paste the `service_role` / secret key there; it bypasses those rules. (If you do, the site refuses to use it and says so in the browser console.)

## 6. Check it works

1. Start the API on your computer (README, step 4) and open <http://localhost:8000>.
2. **Sign in** (top right) → **Create account** with an email and a password of at least 8 characters.
3. Open the confirmation email and click the link (in the same browser). You land on your dashboard, signed in.
4. In **My Drawer**, choose **My household** and add a device. In Supabase, **Table Editor → drawers** now has a row for you. Sign in on a second phone with the same account: the device is there.
5. Choose a destination, save a plan and copy its ID. Sign out, then **Dashboard → Open a plan by ID**: it opens without signing in.
6. Sign out, then **Sign in → Forgot your password?**. The email link brings you to a **Choose a new password** form.
7. Click your profile picture (top right) → **Settings**. Add a photo, a name and a @username, and switch the language. In Supabase, **Table Editor → profiles** shows your changes and **Storage → avatars** has your photo.
8. **Marketplace → List a device**: add two photos and publish. Open the listing in a private window while signed out: anyone can see it. Sign in there with a second account, tap the heart, then **Message the seller**. Back in the first account, the profile picture shows an unread badge and **Messages** has the conversation.

## Running it on your computer

The API serves the website, so <http://localhost:8000> is all you need. With the placeholder values in `public/supabase-config.js`, the site runs in guest mode: everything works except accounts, which say they aren't set up yet.

If you open the site from another address (for example the Claude preview on port 8765), add that address to the **Redirect URLs** in step 4 too, or email links won't come back to it.

## What is stored where

| Data | Where | Who can read it |
|---|---|---|
| Email + password | Supabase Auth (the password is stored only as a hash) | Only Supabase. Not in Revive's tables |
| Drawer, devices, plan list | `drawers`, one row per account | Only that person |
| A saved plan | `plans`, one row per plan | Anyone with the exact plan ID, through `get_plan()`. Only the owner can change or delete it; nobody can list other people's plans |
| Profile: name, @username, photo, comuna, language, notification choices | `profiles`, one row per account; photo in the `avatars` bucket | The owner. Name, @username, photo and comuna are also shown to people who see that person's listings or message them, through `public_profiles()`. Language and notification choices never are |
| Marketplace listings and their photos | `listings`; photos in the `listing-images` bucket | Everyone, including signed-out visitors. Only the owner can change or delete them |
| Favourites | `favourites` | Only that person |
| Messages | `messages` | Only the two people in the conversation. Anyone signed in can write to a listing's owner; the owner can only reply to people who wrote first |
| Photos and video frames for the AI camera | Not stored. Sent to the Revive API and its AI model for one check | — |

**Settings → Account → Delete my account** asks for the password again (or, for Google / Apple accounts without a password, the email address). It then removes the person's photos from Storage and deletes the login. Their drawer, plans, profile, listings, favourites and messages are deleted with it.

Notifications are shown while Revive is open: a message toast with an unread badge, reminders before a handover, and optional browser notifications. Revive doesn't send email notifications. Those would need a server-side sender, such as a Supabase Edge Function triggered by new rows in `messages`.

## Before a real pilot

- Set up your own email sender: **Authentication → Emails → SMTP Settings**. While you're there, translate the email templates into Spanish.
- Turn on **CAPTCHA** (**Authentication → Attack Protection**) so bots can't mass-create accounts.
- Decide how listings and messages get moderated. Revive has no reporting or blocking yet, and no rate limit on messages beyond Supabase's own API limits.
- Write a privacy notice that names Supabase and the AI model provider as processors, and get your organisers' guidance on consent.
- Replace the fictional destinations with verified ones, and check each publisher's terms first.
