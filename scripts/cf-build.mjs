// Cloudflare Pages build: assembles the plain site into dist/.
// Before launch, "/" is the countdown, generated from the same files the Next.js version uses
// (lib/site.ts, lib/countdown-markup.ts, lib/countdown.js, app/globals.css), so there is one place to edit.
// After launch, "/" is the store's home page.
// Stops with an error, so nothing half-built goes live, if anything is missing.
import fs from 'node:fs';
import path from 'node:path';
const root = process.cwd(), out = path.join(root, 'dist');
const R = p => path.join(root, p), O = p => path.join(out, p);
const stop = m => { console.error('STOP: ' + m); process.exit(1); };
const must = (p, why) => { if (!fs.existsSync(R(p))) stop(`${p} is missing (${why}).`); };
const put = (p, data) => { fs.mkdirSync(path.dirname(O(p)), { recursive: true }); fs.writeFileSync(O(p), data); };
const esc = t => String(t).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

fs.rmSync(out, { recursive: true, force: true });
must('public', 'the site files'); must('admin/index.html', 'the admin app');
fs.cpSync(R('public'), out, { recursive: true });
fs.cpSync(R('admin'), O('admin'), { recursive: true });
const launched = fs.existsSync(R('public/home.html'));

// ---- shared site settings (lib/site.ts) ----
must('lib/site.ts', 'site settings');
const siteSrc = fs.readFileSync(R('lib/site.ts'), 'utf8');
const m = siteSrc.match(/export const site = (\{[\s\S]*?\}) as const;/);
if (!m) stop('could not read lib/site.ts (expected "export const site = { ... } as const;").');
const site = Function(`return (${m[1]});`)();
for (const k of ['name', 'url', 'launchISO', 'title', 'description', 'email', 'whatsapp']) if (!site[k]) stop(`lib/site.ts has no ${k}.`);

for (const f of ['favicon.ico', 'icon.png', 'apple-icon.png']) if (fs.existsSync(R('app/' + f)) && !fs.existsSync(O(f))) fs.copyFileSync(R('app/' + f), O(f));
const head = (title, desc, extra = '') => `<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#8a6a35">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="icon" href="/favicon.ico" sizes="any">
<link rel="icon" href="/icon.png" type="image/png">
<link rel="apple-touch-icon" href="/apple-icon.png">
${extra}`;

if (launched) {
  fs.copyFileSync(R('public/home.html'), O('index.html'));
  if (!fs.existsSync(O('404.html'))) put('404.html', `<!DOCTYPE html><html lang="en-NG"><head>${head(`Page not found | ${site.name}`, site.description, '<meta name="robots" content="noindex">')}
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f4efe6;color:#14110d;font-family:Georgia,serif;text-align:center;padding:24px}a{display:inline-block;margin-top:18px;padding:12px 22px;border-radius:999px;background:#14110d;color:#f4efe6;text-decoration:none;font-family:system-ui,sans-serif}</style></head>
<body><main><h1>This page isn't here</h1><p>It may have moved. Everything in the house is in the shop.</p><a href="/shop">Go to the shop</a> &nbsp; <a href="/">Home</a></main></body></html>`);
  put('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${['/', '/shop', '/story', '/journal', '/talk'].map(u => `<url><loc>${site.url}${u === '/' ? '/' : u}</loc></url>`).join('')}</urlset>\n`);
} else {
  must('public/shoppreview/shop.html', 'the store preview');
  for (const p of ['lib/countdown-markup.ts', 'lib/countdown.js', 'app/globals.css', 'countdown/cd/three-lite.js', 'countdown/cd/fonts.css']) must(p, 'the countdown page');
  if (fs.existsSync(O('cd'))) stop('public/cd already exists and would clash with the countdown files.');
  // markup: the same template the Next.js page renders
  let mk = fs.readFileSync(R('lib/countdown-markup.ts'), 'utf8');
  if (!/^import \{ site \} from "\.\/site";/m.test(mk) || !/export const countdownMarkup =/.test(mk)) stop('lib/countdown-markup.ts has an unexpected shape.');
  mk = mk.replace(/^import \{ site \} from "\.\/site";/m, '').replace(/export const /g, 'const ');
  const markup = Function('site', mk + '\nreturn countdownMarkup;')(site);
  fs.cpSync(R('countdown/cd'), O('cd'), { recursive: true });
  fs.copyFileSync(R('lib/countdown.js'), O('cd/countdown.js'));
  fs.copyFileSync(R('app/globals.css'), O('cd/site.css'));
  const ogTitle = `${site.name} opens on 9 January 2027`;
  const jsonLd = { '@context': 'https://schema.org', '@graph': [
    { '@type': 'OnlineStore', '@id': `${site.url}/#store`, name: site.name, url: site.url, logo: `${site.url}/assets/logo-512.png`, image: `${site.url}/og.jpg`, description: site.description, email: site.email, telephone: `+${site.whatsapp}`, areaServed: { '@type': 'Country', name: 'Nigeria' }, sameAs: [`https://instagram.com/${site.instagram}`], contactPoint: { '@type': 'ContactPoint', contactType: 'customer service', telephone: `+${site.whatsapp}`, email: site.supportEmail, areaServed: 'NG', availableLanguage: 'English' } },
    { '@type': 'WebSite', '@id': `${site.url}/#website`, name: site.name, url: site.url, publisher: { '@id': `${site.url}/#store` }, inLanguage: 'en-NG' }] };
  const ext = `<meta name="application-name" content="${esc(site.name)}">
<link rel="canonical" href="${site.url}/">
<meta name="robots" content="index, follow">
<meta name="format-detection" content="telephone=no">
<meta property="og:type" content="website"><meta property="og:url" content="${site.url}/"><meta property="og:site_name" content="${esc(site.name)}"><meta property="og:locale" content="en_NG">
<meta property="og:title" content="${esc(ogTitle)}"><meta property="og:description" content="${esc(site.description)}">
<meta property="og:image" content="${site.url}/og.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="TEMVÉRA gold monogram on a glass card, opening 9 January 2027">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(ogTitle)}"><meta name="twitter:description" content="${esc(site.description)}"><meta name="twitter:image" content="${site.url}/og.jpg">
<link rel="stylesheet" href="/cd/fonts.css">
<link rel="stylesheet" href="/cd/site.css">`;
  put('index.html', `<!DOCTYPE html>
<html lang="en-NG">
<head>
${head(site.title, site.description, ext)}
</head>
<body>
<main id="countdown" data-launch="${esc(site.launchISO)}">${markup}</main>
<script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, '\\u003c')}</script>
<script type="module">
import { isLite, initCountdown } from "/cd/countdown.js";
const three = isLite() ? null : await import("/cd/three-lite.js").catch(() => null);
initCountdown(three);
</script>
</body>
</html>
`);
  put('404.html', `<!DOCTYPE html>
<html lang="en-NG">
<head>
${head(`Page not found | ${site.name}`, site.description, '<meta name="robots" content="noindex, follow">\n<link rel="stylesheet" href="/cd/fonts.css">\n<link rel="stylesheet" href="/cd/site.css">')}
</head>
<body>
<main class="nf"><img src="/assets/icon.webp" alt="" width="555" height="588"><h1>This page isn't here</h1><p>TEMVÉRA opens on 9 January 2027. The countdown is on the home page.</p><a class="btn" href="/">Go to the home page</a></main>
</body>
</html>
`);
  put('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${site.url}</loc><lastmod>${new Date().toISOString()}</lastmod><changefreq>weekly</changefreq><priority>1</priority></url></urlset>\n`);
}
put('robots.txt', `User-Agent: *\nAllow: /\n\nHost: ${site.url}\nSitemap: ${site.url}/sitemap.xml\n`);

const csp = ["default-src 'self'", "script-src 'self' 'unsafe-inline'", "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:", "font-src 'self' data:",
  "connect-src 'self'", "media-src 'self' blob:", "worker-src 'self' blob:", "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'", 'upgrade-insecure-requests'].join('; ');
put('_headers', `/*
  Content-Security-Policy: ${csp}
  Strict-Transport-Security: max-age=63072000; includeSubDomains
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()
  Cross-Origin-Opener-Policy: same-origin
/admin/*
  Cache-Control: no-cache
  X-Robots-Tag: noindex, nofollow
/products.js
  Cache-Control: no-cache
/shoppreview/products.js
  Cache-Control: no-cache
/shoppreview/*
  X-Robots-Tag: noindex
`);
put('_redirects', launched
  ? `/shoppreview / 302\n/shoppreview/ / 302\n/shoppreview/index.html / 302\n/shoppreview/* /:splat 302\n`
  : `/shoppreview /shoppreview/ 302\n`);
let n = 0; const big = [];
const scan = d => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) scan(p); else { n++; if (fs.statSync(p).size > 25 * 1024 * 1024) big.push(path.relative(out, p)); } } };
scan(out);
if (big.length) stop("over Cloudflare's 25 MiB file limit: " + big.join(', '));
if (n > 19500) stop(`${n} files, near Cloudflare's 20,000-file limit.`);
console.log(`Built dist/ (${launched ? 'store is live at /' : 'countdown at /, store at /shoppreview/'}), ${n} files.`);
