# TEMVÉRA store: preview now, main address at launch (Next.js on Vercel)

## What this adds
- `public/shoppreview/`: the store (Home, Shop, Our Story, Talk to Us, The Journal). Opens at temvera.shop/shoppreview, hidden from search engines. Fonts and the 3D engine are inside it, so the site's Content-Security-Policy stays as strict as it is.
- `next.config.ts`: your config, unchanged, plus one block that checks which files exist at build time:
  - before launch: "/" stays the countdown; "/shoppreview" opens the store.
  - after launch: "/" opens the store; old "/shoppreview" links forward to the same page at the main address.
- `.github/workflows/launch.yml`: runs at 12:00 noon Lagos time (11:00 UTC) on 9 January 2027, or by hand from the Actions tab (type LAUNCH).
- `scripts/launch.sh`: moves the store from public/shoppreview into public (the home page becomes public/home.html), lets search engines in, and removes the preview folder. It moves files only and never edits code. It stops if anything would be overwritten, and running it twice is safe.

## Notes
- Your countdown (app/page.tsx) stays in the repo untouched, for rollback.
- Your app/favicon.ico is kept; the store's own icon file is not moved at launch.
- Vercel rebuilds after the launch push (about 1 to 3 minutes). GitHub may also start scheduled jobs a few minutes late.
- Repo setting needed: Settings > Actions > General > Workflow permissions > "Read and write permissions".
