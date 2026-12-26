# Moving temvera.shop to Cloudflare Pages (free plan)

Why: Vercel's free plan is for non-commercial use, and a shop counts as commercial. Cloudflare Pages' free plan
serves the site's pages and photos without a request limit, and the admin's sign-in and publishing run as small
Cloudflare functions. There is no database: the store's data and photos are files in this GitHub repo.

You do every step yourself. Never paste a password or key into a chat.

## 1. Create the Cloudflare project
1. Sign up free at dash.cloudflare.com.
2. Workers & Pages > Create > Pages > Connect to Git > choose **Olexweb01-coder/temvera**.
3. Build settings:
   - Framework preset: **None**
   - Build command: `node scripts/cf-build.mjs`
   - Build output directory: `dist`
   - Environment variable: `NODE_VERSION` = `20`
4. Save and deploy. You get a test address like temvera.pages.dev. Check the countdown, /shoppreview/ and /admin/ there.
   The countdown there is built from the same files as the Next.js one (lib/site.ts, lib/countdown-markup.ts,
   lib/countdown.js, app/globals.css), so edit those as before; both versions follow.

The build stops on purpose (and nothing is published) if the countdown page or the store is missing,
if a file is over 25 MiB, or if the site nears Cloudflare's 20,000-file limit.

## 2. The admin's keys (Settings > Variables and Secrets, type "Secret", Production)
| Name | What to put |
|---|---|
| `ADMIN_PASSWORD` | The admin password. At least 10 characters; a long phrase is best. |
| `SESSION_SECRET` | Any random text of 32+ characters (for example from a password generator). |
| `GITHUB_TOKEN` | A fine-grained GitHub token: github.com > Settings > Developer settings > Fine-grained tokens > Generate. Repository access: only **Olexweb01-coder/temvera**. Permissions: **Contents: Read and write**. Choose the longest expiry offered and note the date. |
| `GITHUB_REPO` | `Olexweb01-coder/temvera` |
| `GITHUB_BRANCH` | `main` |

Then Deployments > Retry the latest deployment so the keys take effect.

If the GitHub token ever expires, the shop keeps working; only Publish in the admin stops,
and the admin says so. Make a new token and replace `GITHUB_TOKEN`.

## 2b. The database for orders, enquiries, staff and alerts (free, never pauses)
1. Cloudflare dashboard > Storage & Databases > D1 > Create database. Name: `temvera`. Create.
2. Workers & Pages > temvera > Settings > Bindings > Add > D1 database.
   Variable name: `DB` (capital letters). Database: `temvera`. Save.
3. Deployments > top deployment > ... > Retry deployment.
The tables are created by themselves the first time the admin opens.
Free limits: 100,000 saves and 5 million reads a day, 500 MB. If ever exceeded, only the admin's
records pause until midnight UTC; the shop and WhatsApp orders keep working.

## 2c. Email alerts for your team (free, Cloudflare)
Phone and computer alerts work without this. Do it after step 3, once temvera.shop runs on Cloudflare.
1. Cloudflare > Compute > Email Service > Email Sending > onboard the domain `temvera.shop`
   (Cloudflare adds the DNS records for you).
2. Email Service > Email Routing > Destination addresses: add every address that should get alerts
   (Deborah's, yours, each staff member's). Each one gets a confirmation email: click Verify.
   Sending to verified addresses is free on every plan and has no daily limit.
3. My Profile > API Tokens > Create token > Custom token. Permission: Account, Email Sending, Edit
   (the permission that allows sending email). Account: yours. Create, and copy the token.
4. temvera > Settings > Variables and Secrets:
   - Text `CF_ACCOUNT_ID` = your Account ID (Workers & Pages overview, right-hand side)
   - Secret `CF_EMAIL_TOKEN` = the token
   - Text `ALERTS_FROM` = `TEMVÉRA <alerts@temvera.shop>`
5. Retry the latest deployment. In the admin: Settings > choose which alerts come by email,
   and (owner) "Send my email alerts to".

## 2d. Emails to customers (Resend, free up to 100 a day)
Checkout asks for an optional email. Customers who give it get a branded email when the order arrives
and at each step you switch on (Settings > Emails to customers): confirmed, paid, on its way, delivered, cancelled.
1. Sign up at resend.com. Domains > Add domain > `temvera.shop`. Add the DNS records it shows, wherever
   temvera.shop's DNS is managed (Cloudflare after step 3). Wait for Verified.
2. Resend > API Keys > Create (Sending access). Copy it; don't paste it into any chat.
3. temvera > Settings > Variables and Secrets:
   - Secret `RESEND_API_KEY` = the key
   - Text `ORDERS_FROM` = `TEMVÉRA <orders@temvera.shop>`
4. Retry the latest deployment. In the admin: Settings > Emails to customers > Send sample.
Replies from customers go to the store email set in Settings (info@temvera.shop).

## 2e. The email family and newsletters (Resend, free up to 1,000 members)
People join from the "Before you go" popup, the box at the bottom of every page, the home page letter
and checkout. They get a welcome email straight away. Newsletters are planned in the Store Manager
(Customers > Newsletters). Resend holds each one and sends it at its time, so nothing runs every day.
1. Make a long random key (for example, a password manager's 40-character password). Don't paste it into any chat.
2. temvera > Settings > Variables and Secrets: Secret `CRON_SECRET` = that key. Retry the latest deployment.
3. GitHub > Olexweb01-coder/temvera > Settings > Secrets and variables > Actions > New repository secret:
   name `CRON_SECRET`, the same key. Every Monday at 7am Lagos, GitHub runs "Weekly emails": it hands
   Resend the emails due in the coming week and sends you one alert listing them.
   To try it now: GitHub > Actions > Weekly emails > Run workflow.
4. So that newsletter unsubscribes reach your list: Resend > Webhooks > Add endpoint
   `https://temvera.shop/api/resend-webhook`, events `contact.updated` and `contact.deleted`.
   Copy its signing secret (starts with `whsec_`) into Cloudflare as Secret `RESEND_WEBHOOK_SECRET`. Retry the deployment.
Optional: Text `NEWS_FROM` = `TEMVÉRA <hello@temvera.shop>` to send newsletters from a different address than orders.

## Staff logins
The owner signs in with the email box empty and the ADMIN_PASSWORD. In the admin, Staff > Add staff
creates up to 5 logins with chosen access and a temporary password (shown once).

## 3. Point temvera.shop to Cloudflare
Custom domains > Set up a domain > temvera.shop (and www.temvera.shop). Follow Cloudflare's DNS steps
at your domain registrar. When Cloudflare shows the domain as Active, the site runs from Cloudflare.
Keep the Vercel project until then; remove the domain from Vercel only after Cloudflare is Active.

## 4. The admin app
Open https://temvera.shop/admin/ and sign in. To install it: on a phone, use "Add to Home screen";
on a computer, use the install icon in the address bar.
Changes are saved on the device until you press **Publish**. Publish sends everything in one commit,
and the shop shows the changes in about 2 minutes. Free plan: 500 publishes a month.

## 5. Launch day (Saturday 9 January 2027, 12 noon Lagos)
- The scheduled job in .github/workflows/launch.yml moves the store to the main address at 11:00 UTC.
- Visitors on the countdown at noon go straight to the premiere, even if GitHub starts the job late.
- All of 9 January: each visitor's first visit plays the premiere in full (no pause, skip or scrub), then the store opens.
- From 10 January until the date set in Admin > Settings: the home page offers "Watch the launch film" (skippable).
- TEMVERA10 (10% off) works from launch until the end of 31 January. Manage it in Admin > Codes.
