# Putting Medha Mitra live (from GK Khazana by Siddhanthi)

This folder is the complete production website. There is no demo mode and there are no demo
accounts: everything is read from and saved to your Supabase database.

Do the steps in order. Steps 1–5 are needed to open the site; step 6 switches on payments; step 7
makes the emails come from noreply@zetacraft.com.

---

## 1. Supabase database (SQL Editor)

Run the files in `supabase/migrations/` in number order (0001 … 0019). Each file is safe to run twice.

**Updating a site that is already live:** run `0019_question_management.sql` first, then deploy the new website. It sets the
free trial to 7 days. Accounts still on an old 30-day trial then end 7 days after they signed up; trials you extended by hand are kept.

- New project: run all of them, 0001 to 0011.
- Already ran up to 0010: run only **`0011_live_data.sql`**.
- Already ran 0011: nothing to run.

`0008_api_grants.sql` is required on projects created after 30 May 2026 (without it, logged-in people
still see "Log in / Sign up").

## 2. Supabase log-in settings

**Authentication > URL Configuration**
- Site URL: your live address, e.g. `https://medhamitra.in`
- Redirect URLs: add the same address, plus `https://<your-project>.vercel.app` if you use both.

**Authentication > Emails > Templates**: paste the three files from `supabase/email-templates/`
(open each in Notepad; the subject is written at the top of the file):

| Template in Supabase | File | Used for |
|---|---|---|
| Confirm signup | `confirm-signup.html` | the 6-digit code after signing up |
| Reset password | `reset-password.html` | the 6-digit code for Forgot password |

**Authentication > Sign In / Providers > Email**: Email provider ON, "Confirm email" ON,
Email OTP length **6**.

## 3. Continue with Google

The Google Client ID and Client Secret go ONLY into Supabase, never into this code or Vercel.
If Google log-in already works on your current site, leave these settings exactly as they are.

1. Supabase > Authentication > Sign In / Providers > Google: enabled, Client ID and Secret pasted.
2. Google Cloud Console > Credentials > your OAuth client: Authorized redirect URI =
   `https://<project-ref>.supabase.co/auth/v1/callback`.
3. Supabase > Authentication > **Auth Hooks** > Before User Created > Postgres >
   schema `public` > function **`hook_google_signin_only`**. This stops Google from creating new
   accounts: people sign up with email first, then can use Google to log in.

## 4. Make yourself the administrator

After you have signed up on the live site with your own email, run this in the SQL Editor
(with your email):

```sql
update profiles set role = 'admin' where id = (select id from auth.users where email = 'you@example.com');
```

## 5. Deploy on Vercel

1. Open `site.env` with Notepad and fill in:
   - `SUPABASE_URL` = Project Settings > Data API > Project URL
   - `SUPABASE_PUBLISHABLE_KEY` = Project Settings > API Keys > the `sb_publishable_...` key
   - `SITE_URL` = your live address
2. Upload the `medha-mitra` folder to Vercel (drag onto vercel.com/new, or push to the GitHub
   repository Vercel is connected to). Instead of `site.env` you can add the same three names under
   Vercel > Settings > Environment Variables.
3. The build log shows `Database: https://xxxx.supabase.co`. Never put the `sb_secret_...` key
   anywhere in this folder: the build stops if it finds one.

## 6. Payments with Razorpay

Students pay in Razorpay's own window (UPI, cards, net banking, wallets). Medha Mitra never sees
card or UPI details. The price always comes from the database, and a purchase is recorded only after
the server has checked Razorpay's signature and the amount with Razorpay.

**a. Get your keys.** Razorpay Dashboard > Account & Settings > API Keys > Generate Key.
You get a **Key Id** (`rzp_live_...`) and a **Key Secret**. Start with Test Mode keys
(`rzp_test_...`) to try it, then switch to Live keys.

**b. Put them in Supabase, not in the site.** Supabase > Edge Functions > **Secrets** > add:

| Name | Value |
|---|---|
| `RAZORPAY_KEY_ID` | `rzp_live_...` (or `rzp_test_...`) |
| `RAZORPAY_KEY_SECRET` | the Key Secret |
| `RAZORPAY_WEBHOOK_SECRET` | any long random password you make up (used in step d) |

**c. Create the three Edge Functions.** Supabase > Edge Functions > Deploy a new function >
"Via Editor". For each one: name it exactly as below, delete the sample code, paste the whole file,
Deploy. Then open the function's **Details / Settings** and turn **"Verify JWT with legacy secret" OFF**
(the code checks the log-in itself, and Razorpay's webhook has no Supabase log-in).

| Function name | File to paste |
|---|---|
| `razorpay-order` | `supabase/functions/razorpay-order/index.ts` |
| `razorpay-verify` | `supabase/functions/razorpay-verify/index.ts` |
| `razorpay-webhook` | `supabase/functions/razorpay-webhook/index.ts` |

(With the Supabase CLI instead: `supabase functions deploy razorpay-order razorpay-verify razorpay-webhook`
— `supabase/config.toml` already turns JWT verification off for them.)

**d. Webhook (safety net).** Razorpay Dashboard > Account & Settings > Webhooks > Add New Webhook:
- URL: `https://<your-project-ref>.supabase.co/functions/v1/razorpay-webhook`
- Secret: the same value as `RAZORPAY_WEBHOOK_SECRET`
- Active events: `payment.captured`, `payment.failed`

This records a purchase even if the student closes the page right after paying.

**e. Prices.** Admin > Settings: paid test price and Premium Mock price. Each test's price is set
in its editor. Prices include GST.

**f. Try it.** With Test Mode keys, buy a test using Razorpay's test UPI ID `success@razorpay` or a
test card from Razorpay's docs. Admin > Payments shows it as Success; the test shows as owned. Then
swap the three secrets to Live keys (and add the webhook again in Live mode). No redeploy needed.

## 7. Emails from noreply@zetacraft.com

Supabase's built-in email sends only a few emails an hour and only to your team, so a live site
needs your own sender. You need an email service that gives SMTP details for zetacraft.com.

**a. In your email service**, verify the domain `zetacraft.com` (it gives you DNS records — SPF,
DKIM, and usually a DMARC record — to add where zetacraft.com's DNS is managed), and create the
sender `noreply@zetacraft.com` or an SMTP password/API key.

Typical SMTP details:

| Service | Host | Port | Username | Password |
|---|---|---|---|---|
| Zoho Mail (India) | `smtp.zoho.in` | 465 | noreply@zetacraft.com | an app password |
| Google Workspace | `smtp.gmail.com` | 465 | noreply@zetacraft.com | an app password (2-step verification on) |
| Hostinger email | `smtp.hostinger.com` | 465 | noreply@zetacraft.com | the mailbox password |
| Resend | `smtp.resend.com` | 465 | `resend` | your Resend API key |
| Brevo | `smtp-relay.brevo.com` | 587 | your Brevo SMTP login | your SMTP key |

**b. In Supabase** > Authentication > Emails > **SMTP Settings** > Enable custom SMTP:
- Sender email: `noreply@zetacraft.com`
- Sender name: `Medha Mitra`
- Host, port, username, password: from the table above. Save.

**c.** Authentication > Rate Limits > "Rate limit for sending emails": raise it (e.g. 100 per hour)
so codes aren't held back at busy times.

**d. Test:** sign up with a new address; the code should arrive from "Medha Mitra
&lt;noreply@zetacraft.com&gt;" within a minute. Check spam the first time; if it lands there, the
DNS records from step a are missing or not yet active.

---

## How signing in works

| Way | What the person does |
|---|---|
| **Sign up** | Name, email and password → a 6-digit code is emailed → type it in → signed in. Free 7-day trial starts. |
| **Log in** | Email and password. |
| **Continue with Google** | Picks their Google account → signed in. Only for people who already signed up with email; a new Google address is refused by the server (`hook_google_signin_only`) and told to sign up first. |
| **Forgot password** | Email → 6-digit code → new password. |
| **Privileged logins (GKVIP01–10)** | Login ID and password. Every test free for life. |

Magic-link log-in stays off: the only emailed codes are for sign-up and Forgot password.

## If something goes wrong

| What you see | What to do |
|---|---|
| "Medha Mitra is almost ready" page | `SUPABASE_URL` / `SUPABASE_PUBLISHABLE_KEY` missing: fill `site.env` (or Vercel's variables) and deploy again. |
| `BUILD STOPPED ... holds a SECRET key` | You pasted an `sb_secret_...` key. Use the `sb_publishable_...` key, and rotate the secret in Supabase. |
| `Could not read package.json` / `No Output Directory named "dist"` | Vercel > Settings > Build and Deployment > Root Directory = the folder that holds `package.json`. |
| No email arrives | Step 7. Supabase > Logs > Auth shows the SMTP error. |
| "Payments aren’t set up on the server yet" | Step 6c: function names must match exactly. |
| "Online payment isn’t set up yet" | Step 6b: the three secrets are missing. |
| Paid but test not unlocked | Step 6d webhook. Admin > Payments shows the payment; Razorpay retries the webhook automatically. |
| Logged-in people still see "Log in" | Run `0008_api_grants.sql`. |

## What is saved where

Everything goes to your Supabase database and shows for everyone after a reload:
- **Admin**: settings, categories, questions (with Telugu, answers and which quizzes they are in),
  tests, uploaded papers, user status / role / trial, report status.
- **Students**: finished tests (marked by the server), Today's quiz answers, bookmarks, reports,
  profile, purchases (recorded only by the payment functions).
- Secrets live only in Supabase: the Google secret, the Razorpay Key Secret and webhook secret.
