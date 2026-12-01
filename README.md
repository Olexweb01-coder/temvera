# TEMVÉRA — temvera.shop

Pre-launch countdown page for TEMVÉRA. Opens 12 noon (Lagos), Saturday 9 January 2027.

- Next.js + TypeScript, deployed on Vercel from the `main` branch.
- All contact details, links and the launch time live in **`lib/site.ts`**.
- Fonts (Cormorant Garamond, Jost) and three.js are bundled with the site; no outside services.
- Security headers and Content-Security-Policy are in `next.config.ts`.
- SEO: metadata in `app/layout.tsx`, `robots.txt` and `sitemap.xml` from `app/robots.ts` and `app/sitemap.ts`, structured data in `app/page.tsx`, share image `public/og.jpg`.

## Commands
- `npm install` — install packages
- `npm run dev` — local preview at http://localhost:3000
- `npm run build` — production build (must pass before every push)
