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
