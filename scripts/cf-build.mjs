// Cloudflare Pages build: assembles the plain site into dist/.
// Before launch "/" is the countdown (countdown/); after launch it is the store's home page.
// Stops with an error (so nothing half-built goes live) if anything is missing.
import fs from 'node:fs';
import path from 'node:path';
const root = process.cwd(), out = path.join(root, 'dist');
const must = (p, why) => { if (!fs.existsSync(path.join(root, p))) { console.error(`STOP: ${p} is missing (${why}).`); process.exit(1); } };
fs.rmSync(out, { recursive: true, force: true });
must('public', 'the site files');
must('admin/index.html', 'the admin app');
fs.cpSync(path.join(root, 'public'), out, { recursive: true });
fs.cpSync(path.join(root, 'admin'), path.join(out, 'admin'), { recursive: true });
const launched = fs.existsSync(path.join(root, 'public/home.html'));
if (launched) {
  fs.copyFileSync(path.join(root, 'public/home.html'), path.join(out, 'index.html'));
} else {
  must('countdown/index.html', 'the countdown page shown before launch');
  must('public/shoppreview/shop.html', 'the store preview');
  for (const f of fs.readdirSync(path.join(root, 'countdown'))) {
    const dst = path.join(out, f);
    if (fs.existsSync(dst) && f !== 'index.html') { console.error(`STOP: countdown/${f} would overwrite public/${f}.`); process.exit(1); }
    fs.cpSync(path.join(root, 'countdown', f), dst, { recursive: true });
  }
}
const csp = ["default-src 'self'", "script-src 'self' 'unsafe-inline'", "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:", "font-src 'self' data:",
  "connect-src 'self'", "media-src 'self' blob:", "worker-src 'self' blob:", "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'", 'upgrade-insecure-requests'].join('; ');
fs.writeFileSync(path.join(out, '_headers'), `/*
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
`);
fs.writeFileSync(path.join(out, '_redirects'), launched
  ? `/shoppreview / 302\n/shoppreview/ / 302\n/shoppreview/index.html / 302\n/shoppreview/* /:splat 302\n`
  : `/shoppreview /shoppreview/ 302\n`);
let n = 0; const count = d => { for (const f of fs.readdirSync(d, { withFileTypes: true })) f.isDirectory() ? count(path.join(d, f.name)) : n++; }; count(out);
if (n > 19500) { console.error(`STOP: ${n} files, near Cloudflare's 20,000 file limit.`); process.exit(1); }
const big = []; const scan = d => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) scan(p); else if (fs.statSync(p).size > 25 * 1024 * 1024) big.push(path.relative(out, p)); } }; scan(out);
if (big.length) { console.error('STOP: over Cloudflare\'s 25 MiB file limit: ' + big.join(', ')); process.exit(1); }
console.log(`Built dist/ (${launched ? 'store is live at /' : 'countdown at /, store at /shoppreview/'}), ${n} files.`);
