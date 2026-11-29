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
3. Open **Table Editor**: you should see `drawers` and `plans`, each marked as having row level security (RLS) on.

Running the file again later is safe; it updates the rules without deleting data.

## 3. Turn on email accounts

1. **Authentication → Sign In / Providers → Email**: make sure it is **enabled**.
2. Keep **Confirm email** on (the default). New accounts then get an email with a link; opening it confirms the address and brings them back to Revive, signed in. Turning it off lets people sign in straight away, which is handy for a demo but means anyone can sign up with an address that isn't theirs.
3. Set the **minimum password length** to **8**, to match what the website asks for.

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
2. **Sign in** (top menu) → **Create account** with an email and a password of at least 8 characters.
3. Open the confirmation email and click the link. You land back on Revive, signed in.
4. In **My Drawer**, choose **My household** and add a device. In Supabase, **Table Editor → drawers** now has a row for you. Sign in on a second phone with the same account: the device is there.
5. Choose a destination, save a plan and copy its ID. Sign out, then **Dashboard → Open a plan by ID**: it opens without signing in.
6. Sign out, then **Sign in → Forgot my password**. The email link brings you to a **Choose a new password** form.

## Running it on your computer

The API serves the website, so <http://localhost:8000> is all you need. With the placeholder values in `public/supabase-config.js`, the site runs in guest mode: everything works except accounts, which say they aren't set up yet.

If you open the site from another address (for example the Claude preview on port 8765), add that address to the **Redirect URLs** in step 4 too, or email links won't come back to it.

## What is stored where

| Data | Where | Who can read it |
|---|---|---|
| Email + password | Supabase Auth (the password is stored only as a hash) | Only Supabase. Not in Revive's tables |
| Drawer, devices, plan list | `drawers`, one row per account | Only that person |
| A saved plan | `plans`, one row per plan | Anyone with the exact plan ID, through `get_plan()`. Only the owner can change or delete it; nobody can list other people's plans |
| Photos and video frames | Not stored. Sent to the Revive API and its AI model for one check | — |

**Delete my account** (on the account page) asks for the password again, then deletes the login. The drawer and every plan the person saved are deleted with it.

## Before a real pilot

- Set up your own email sender: **Authentication → Emails → SMTP Settings**. While you're there, translate the email templates into Spanish.
- Turn on **CAPTCHA** (**Authentication → Attack Protection**) so bots can't mass-create accounts.
- Write a privacy notice that names Supabase and the AI model provider as processors, and get your organisers' guidance on consent.
- Replace the fictional destinations with verified ones, and check each publisher's terms first.
