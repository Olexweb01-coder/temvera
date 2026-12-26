// Shared helpers for the TEMVÉRA admin API (Cloudflare Pages Functions).
// Secrets live in Cloudflare settings, never in the code:
//   ADMIN_PASSWORD (owner sign-in), SESSION_SECRET, GITHUB_TOKEN, GITHUB_REPO, GITHUB_BRANCH
//   team email alerts (free, Cloudflare, verified addresses only): CF_ACCOUNT_ID, CF_EMAIL_TOKEN, ALERTS_FROM
//   customer emails (Resend free plan): RESEND_API_KEY, ORDERS_FROM (e.g. "TEMVÉRA <orders@temvera.shop>")
// Database: a Cloudflare D1 database bound to this project with the name DB.
const enc = new TextEncoder();
export const json = (obj, status = 200, headers = {}) =>
  new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers } });
export const now = () => Date.now();

const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
async function hmac(secret, msg) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64u(await crypto.subtle.sign('HMAC', key, enc.encode(msg)));
}
export function safeEqual(a, b) {
  a = String(a); b = String(b);
  let d = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) d |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return d === 0;
}
export function configProblem(env) {
  const miss = ['ADMIN_PASSWORD', 'SESSION_SECRET', 'GITHUB_TOKEN', 'GITHUB_REPO'].filter(k => !env[k]);
  if (miss.length) return 'Missing settings in Cloudflare: ' + miss.join(', ');
  if (String(env.ADMIN_PASSWORD).length < 10) return 'ADMIN_PASSWORD must be at least 10 characters.';
  if (String(env.SESSION_SECRET).length < 24) return 'SESSION_SECRET must be at least 24 characters.';
  return null;
}

// ---------- permissions ----------
export const PERMS = ['orders', 'customers', 'enquiries', 'subscribers', 'products', 'stock', 'codes', 'delivery', 'popups', 'photos', 'store', 'activity', 'campaigns'];
export const can = (u, p) => !!u && (u.role === 'owner' || (u.perms || []).includes(p));

// ---------- database ----------
const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS staff(id INTEGER PRIMARY KEY AUTOINCREMENT,name TEXT,email TEXT UNIQUE,salt TEXT,hash TEXT,perms TEXT,must_change INTEGER DEFAULT 0,active INTEGER DEFAULT 1,pwv INTEGER DEFAULT 1,prefs TEXT,created INTEGER,last_login INTEGER)`,
  `CREATE TABLE IF NOT EXISTS orders(id TEXT PRIMARY KEY,created INTEGER,updated INTEGER,status TEXT,name TEXT,phone TEXT,state TEXT,address TEXT,items TEXT,subtotal INTEGER,discount INTEGER,code TEXT,delivery INTEGER,wrap INTEGER,total INTEGER,note TEXT,extra TEXT,staff_note TEXT,test INTEGER DEFAULT 0)`,
  `CREATE INDEX IF NOT EXISTS orders_created ON orders(created)`,
  `CREATE TABLE IF NOT EXISTS enquiries(id INTEGER PRIMARY KEY AUTOINCREMENT,created INTEGER,status TEXT,topic TEXT,name TEXT,contact TEXT,message TEXT,via TEXT,staff_note TEXT)`,
  `CREATE TABLE IF NOT EXISTS subscribers(id INTEGER PRIMARY KEY AUTOINCREMENT,created INTEGER,contact TEXT UNIQUE,kind TEXT,name TEXT,source TEXT)`,
  `CREATE TABLE IF NOT EXISTS activity(id INTEGER PRIMARY KEY AUTOINCREMENT,created INTEGER,kind TEXT,title TEXT,detail TEXT,actor TEXT,ref TEXT)`,
  `CREATE TABLE IF NOT EXISTS seen(staff INTEGER PRIMARY KEY,last INTEGER)`,
  `CREATE TABLE IF NOT EXISTS push(endpoint TEXT PRIMARY KEY,staff INTEGER,created INTEGER)`,
  `CREATE TABLE IF NOT EXISTS kv(k TEXT PRIMARY KEY,v TEXT)`,
  `CREATE TABLE IF NOT EXISTS hits(ip TEXT,kind TEXT,t INTEGER)`,
  `CREATE TABLE IF NOT EXISTS campaigns(id TEXT PRIMARY KEY,data TEXT,status TEXT,send TEXT,updated INTEGER,sent_at INTEGER,broadcast_id TEXT,reminded INTEGER DEFAULT 0)`,
];
// columns added after the first launch (each runs once; "duplicate column" errors are expected afterwards)
const ADD = ['orders ADD COLUMN email TEXT', 'subscribers ADD COLUMN email TEXT', 'subscribers ADD COLUMN phone TEXT', 'subscribers ADD COLUMN status TEXT', 'subscribers ADD COLUMN token TEXT', 'subscribers ADD COLUMN confirmed INTEGER DEFAULT 0', 'subscribers ADD COLUMN resend_id TEXT'];
let ready = false;
export async function db(env) {
  if (!env.DB) throw new Error('The database is not connected yet: in Cloudflare, add a D1 binding named DB to this project.');
  if (!ready) { await env.DB.batch(SCHEMA.map(s => env.DB.prepare(s))); for (const a of ADD) { try { await env.DB.prepare('ALTER TABLE ' + a).run(); } catch { } }
    // sign-ups from before the email family: keep them as confirmed members
    await env.DB.prepare(`UPDATE subscribers SET status='confirmed',confirmed=created,email=CASE WHEN kind='email' THEN contact ELSE '' END,phone=CASE WHEN kind='phone' THEN contact ELSE phone END,token=lower(hex(randomblob(18))) WHERE status IS NULL`).run();
    ready = true; }
  return env.DB;
}
export const all = async (D, sql, ...a) => (await D.prepare(sql).bind(...a).all()).results || [];
export const one = (D, sql, ...a) => D.prepare(sql).bind(...a).first();
export const run = (D, sql, ...a) => D.prepare(sql).bind(...a).run();
export async function kvGet(D, k, dflt = null) { const r = await one(D, 'SELECT v FROM kv WHERE k=?', k); return r ? JSON.parse(r.v) : dflt; }
export const kvSet = (D, k, v) => run(D, 'INSERT INTO kv(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v', k, JSON.stringify(v));

// ---------- passwords (PBKDF2, salted) ----------
export async function hashPw(pw, saltHex) {
  const salt = saltHex ? Uint8Array.from(saltHex.match(/../g), h => parseInt(h, 16)) : crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 10000 }, key, 256);
  return { salt: hex(salt), hash: hex(bits) };
}
export function tempPassword() {
  const A = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789', r = crypto.getRandomValues(new Uint8Array(12));
  return [...r].map(x => A[x % A.length]).join('').replace(/(.{4})(?!$)/g, '$1-');
}

// ---------- sessions ----------
const ownerPwv = async env => (await hmac(env.SESSION_SECRET, 'owner.' + env.ADMIN_PASSWORD)).slice(0, 10);
export async function makeSession(env, id, pwv) {
  const exp = now() + 12 * 3600 * 1000, body = `${exp}.${id}.${pwv}`;
  return `${body}.${await hmac(env.SESSION_SECRET, 'tva.' + body)}`;
}
export const ownerSession = async env => makeSession(env, 0, await ownerPwv(env));
export const cookie = (v, maxAge) => `tva=${v}; Path=/api; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`;
export async function authed(request, env) {
  if (configProblem(env)) return null;
  const m = (request.headers.get('cookie') || '').match(/(?:^|;\s*)tva=([^;]+)/);
  if (!m) return null;
  const parts = m[1].split('.');
  if (parts.length !== 4) return null;
  const [exp, id, pwv, sig] = parts;
  if (now() > +exp || !safeEqual(sig, await hmac(env.SESSION_SECRET, `tva.${exp}.${id}.${pwv}`))) return null;
  if (id === '0') return safeEqual(pwv, await ownerPwv(env)) ? { id: 0, name: 'Owner', email: '', role: 'owner', perms: PERMS } : null;
  if (!env.DB) return null;
  const D = await db(env), s = await one(D, 'SELECT * FROM staff WHERE id=?', +id);
  if (!s || !s.active || String(s.pwv) !== pwv) return null;
  return { id: s.id, name: s.name, email: s.email, role: 'staff', perms: JSON.parse(s.perms || '[]'), mustChange: !!s.must_change };
}
// Writes must come from the admin page itself (a custom header can't be sent cross-site without permission).
export const sameSite = request => request.headers.get('x-tv') === '1';
export const actorName = u => (u ? (u.role === 'owner' ? 'Owner' : u.name) : 'Website');

// ---------- abuse limits for the public endpoints ----------
export async function limited(request, env, D, kind, max) {
  const ip = (await hmac(env.SESSION_SECRET, request.headers.get('cf-connecting-ip') || 'x')).slice(0, 16), t = now();
  const r = await one(D, 'SELECT COUNT(*) AS n FROM hits WHERE ip=? AND kind=? AND t>?', ip, kind, t - 600000);
  if (r && r.n >= max) return true;
  await run(D, 'INSERT INTO hits(ip,kind,t) VALUES(?,?,?)', ip, kind, t);
  if (Math.random() < 0.05) await run(D, 'DELETE FROM hits WHERE t<?', t - 86400000);
  return false;
}

// ---------- alerts: activity feed, push, email ----------
const KIND_PERM = { order: 'orders', status: 'orders', enquiry: 'enquiries', subscriber: 'subscribers', campaign: 'campaigns', stock: 'stock', publish: 'products', staff: null };
export const DEFAULT_PREFS = { sound: 1, push: { order: 1, enquiry: 1, subscriber: 1, campaign: 1, stock: 1, publish: 1, staff: 1, status: 0 }, email: { order: 1, enquiry: 1, subscriber: 0, campaign: 1, stock: 1, publish: 0, staff: 1, status: 0 }, alertEmail: '' };
export const mergePrefs = p => { const d = JSON.parse(JSON.stringify(DEFAULT_PREFS)); if (p) { d.sound = p.sound ?? d.sound; Object.assign(d.push, p.push || {}); Object.assign(d.email, p.email || {}); d.alertEmail = p.alertEmail || ''; } return d; };
async function people(D) {
  const owner = { id: 0, role: 'owner', perms: PERMS, prefs: mergePrefs(await kvGet(D, 'owner_prefs')) };
  owner.email = owner.prefs.alertEmail;
  const staff = (await all(D, 'SELECT id,email,perms,prefs FROM staff WHERE active=1')).map(s => ({ id: s.id, role: 'staff', email: s.email, perms: JSON.parse(s.perms || '[]'), prefs: mergePrefs(s.prefs ? JSON.parse(s.prefs) : null) }));
  return [owner, ...staff];
}
export async function notify(env, ctx, D, a) {
  const res = await run(D, 'INSERT INTO activity(created,kind,title,detail,actor,ref) VALUES(?,?,?,?,?,?)', now(), a.kind, a.title, a.detail || '', a.actor || '', a.ref || '');
  const job = (async () => {
    try {
      const ppl = (await people(D)).filter(p => KIND_PERM[a.kind] === null ? p.role === 'owner' : can(p, KIND_PERM[a.kind] || 'activity'));
      const pushTo = ppl.filter(p => p.prefs.push[a.kind]).map(p => p.id);
      if (pushTo.length) {
        const subs = await all(D, `SELECT endpoint FROM push WHERE staff IN (${pushTo.map(() => '?').join(',')})`, ...pushTo);
        await Promise.all(subs.map(s => sendPush(env, D, s.endpoint)));
      }
      const mailTo = [...new Set(ppl.filter(p => p.prefs.email[a.kind] && p.email).map(p => p.email))];
      if (mailTo.length && teamMailReady(env)) await sendMail(env, mailTo, a.title, a.detail);
    } catch (e) { console.log('alert failed', e && e.message); }
  })();
  if (ctx && ctx.waitUntil) ctx.waitUntil(job); else await job;
  return res;
}
export const teamMailReady = env => !!((env.CF_ACCOUNT_ID && env.CF_EMAIL_TOKEN) || (env.RESEND_API_KEY && (env.ORDERS_FROM || env.NOTIFY_FROM)));
export const customerMailReady = env => !!(env.RESEND_API_KEY && (env.ORDERS_FROM || env.NOTIFY_FROM));
const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const shell = (inner, foot) => `<!DOCTYPE html><html><body style="margin:0;background:#efe8dc"><div style="max-width:560px;margin:0 auto;padding:28px 16px"><div style="background:#14110d;border-radius:18px 18px 0 0;padding:22px 28px;text-align:center"><span style="font:600 20px Georgia,serif;letter-spacing:.38em;color:#e2c27f">TEMVÉRA</span></div><div style="background:#f7f2ea;border-radius:0 0 18px 18px;padding:28px;color:#14110d;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.55">${inner}</div><p style="text-align:center;font:12px Arial,sans-serif;color:#8a7f6e;margin:16px 0 0">${foot}</p></div></body></html>`;
// Alerts for the team. Cloudflare sends free to the verified addresses in your account.
async function sendMail(env, to, subject, detail) {
  const html = shell(`<h2 style="font:600 22px Georgia,serif;margin:0 0 12px">${esc(subject)}</h2><p style="white-space:pre-line;margin:0">${esc(detail || '')}</p><p style="margin:22px 0 0"><a href="https://temvera.shop/admin/" style="display:inline-block;background:#14110d;color:#f4ead8;text-decoration:none;padding:11px 20px;border-radius:999px;font-weight:600">Open the Store Manager</a></p>`, 'You get this because alerts are on in the TEMVÉRA Store Manager (Settings).');
  if (env.CF_ACCOUNT_ID && env.CF_EMAIL_TOKEN) {
    for (const addr of to) {
      const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${env.CF_ACCOUNT_ID}/email/sending/send`, { method: 'POST', headers: { authorization: `Bearer ${env.CF_EMAIL_TOKEN}`, 'content-type': 'application/json' }, body: JSON.stringify({ from: env.ALERTS_FROM || 'TEMVÉRA <alerts@temvera.shop>', to: addr, subject: 'TEMVÉRA: ' + subject, html, text: subject + '\n\n' + (detail || '') + '\n\nhttps://temvera.shop/admin/' }) });
      if (!r.ok) console.log('team mail failed', r.status, (await r.text()).slice(0, 200));
    }
    return;
  }
  await resend(env, to, 'TEMVÉRA: ' + subject, html);
}
async function resend(env, to, subject, html, replyTo) {
  const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' }, body: JSON.stringify({ from: env.ORDERS_FROM || env.NOTIFY_FROM, to, subject, html, ...(replyTo ? { reply_to: replyTo } : {}) }) });
  if (!r.ok) throw new Error('Email not sent (' + r.status + '): ' + (await r.text()).slice(0, 160));
}
// ---------- emails to customers (Resend) ----------
export const CUSTOMER_MAIL_DEFAULT = { received: 1, confirmed: 1, paid: 1, shipped: 1, delivered: 1, cancelled: 1 };
const MSG = {
  received: ['We have your order', 'Thank you for shopping with TEMVÉRA. We have your order and will confirm it with you on WhatsApp shortly, with the delivery date and how to pay.'],
  confirmed: ['Your order is confirmed', 'Good news: your order is confirmed. We are getting it ready for you.'],
  paid: ['Payment received', 'Thank you, we have received your payment. Your pieces are being prepared with care.'],
  shipped: ['Your order is on its way', 'Your order has left the house and is on its way to you.'],
  delivered: ['Delivered. Enjoy.', 'Your order has been delivered. We hope every piece brings you joy. If anything is not right, reply to this email or message us on WhatsApp.'],
  cancelled: ['Your order was cancelled', 'Your order has been cancelled. If this is unexpected, reply to this email or message us on WhatsApp and we will sort it out.'],
};
export async function customerMail(env, o, kind, settings) {
  if (!o.email || !customerMailReady(env) || !MSG[kind]) return false;
  const [title, body] = MSG[kind], items = typeof o.items === 'string' ? JSON.parse(o.items || '[]') : o.items || [];
  const n = v => '₦' + Number(v || 0).toLocaleString('en-NG'), wa = (settings && settings.whatsapp) || '2347057947137';
  const rows = items.map(i => `<tr><td style="padding:8px 0;border-bottom:1px solid #e4dccd">${i.q} × ${esc(i.name)}${i.size ? ` <span style="color:#8a7f6e">(size ${esc(i.size)})</span>` : ''}</td><td style="padding:8px 0;border-bottom:1px solid #e4dccd;text-align:right;white-space:nowrap">${n(i.price * i.q)}</td></tr>`).join('');
  const sum = `<table style="width:100%;border-collapse:collapse;font-size:14px;margin:16px 0">${rows}
   <tr><td style="padding:6px 0">Subtotal</td><td style="text-align:right">${n(o.subtotal)}</td></tr>${o.discount ? `<tr><td style="padding:6px 0">${esc(o.code)}</td><td style="text-align:right">−${n(o.discount)}</td></tr>` : ''}
   <tr><td style="padding:6px 0">Delivery to ${esc(o.state)}</td><td style="text-align:right">${o.delivery == null ? 'to confirm' : o.delivery ? n(o.delivery) : 'Free'}</td></tr>
   <tr><td style="padding:10px 0;font-weight:700;font-size:16px;border-top:2px solid #14110d">Total</td><td style="text-align:right;font-weight:700;font-size:16px;border-top:2px solid #14110d">${n(o.total)}${o.delivery == null ? ' + delivery' : ''}</td></tr></table>`;
  const html = shell(`<p style="margin:0 0 6px;color:#8a6a35;font-size:12px;letter-spacing:.18em;font-weight:700">ORDER ${esc(o.id)}</p><h2 style="font:600 26px Georgia,serif;margin:0 0 12px">${title}</h2><p style="margin:0">Hello ${esc(String(o.name).split(' ')[0])},</p><p>${body}</p>${sum}<p style="margin:0;color:#6f665a;font-size:14px">Delivering to: ${esc(o.address)}, ${esc(o.state)}</p><p style="margin:22px 0 0"><a href="https://wa.me/${wa}?text=${encodeURIComponent('Hello TEMVÉRA, about my order ' + o.id + ': ')}" style="display:inline-block;background:#14110d;color:#f4ead8;text-decoration:none;padding:11px 20px;border-radius:999px;font-weight:600">Message us on WhatsApp</a></p>`,
    'TEMVÉRA · temvera.shop · You get this email because you gave it at checkout.');
  await resend(env, [o.email], `${title}: order ${o.id}`, html, (settings && settings.email) || 'info@temvera.shop');
  return true;
}
// Web Push without a message body: the phone wakes the admin app, which then reads the latest alert itself.
export async function vapid(D) {
  let v = await kvGet(D, 'vapid');
  if (!v) {
    const k = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    v = { pub: b64u(await crypto.subtle.exportKey('raw', k.publicKey)), priv: await crypto.subtle.exportKey('jwk', k.privateKey) };
    await kvSet(D, 'vapid', v);
  }
  return v;
}
async function sendPush(env, D, endpoint) {
  const v = await vapid(D), aud = new URL(endpoint).origin;
  const head = b64u(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const body = b64u(enc.encode(JSON.stringify({ aud, exp: Math.floor(now() / 1000) + 12 * 3600, sub: 'mailto:info@temvera.shop' })));
  const key = await crypto.subtle.importKey('jwk', v.priv, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const sig = b64u(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(`${head}.${body}`)));
  const r = await fetch(endpoint, { method: 'POST', headers: { authorization: `vapid t=${head}.${body}.${sig}, k=${v.pub}`, ttl: '86400', urgency: 'high', 'content-length': '0' } });
  if (r.status === 404 || r.status === 410) await run(D, 'DELETE FROM push WHERE endpoint=?', endpoint);
}
export { unb64u };

// ---------- GitHub ----------
export function gh(env) {
  const repo = env.GITHUB_REPO, branch = env.GITHUB_BRANCH || 'main';
  const call = async (path, opts = {}) => {
    const r = await fetch(`https://api.github.com/repos/${repo}${path}`, {
      ...opts,
      headers: { authorization: `Bearer ${env.GITHUB_TOKEN}`, accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28', 'user-agent': 'temvera-admin', ...(opts.body ? { 'content-type': 'application/json' } : {}) },
    });
    if (!r.ok && r.status !== 404) {
      const t = await r.text();
      throw new Error(`GitHub ${r.status} on ${path.split('?')[0]}: ${t.slice(0, 200)}`);
    }
    return r.status === 404 ? null : r.json();
  };
  return { repo, branch, call };
}
// Before launch the store lives in public/shoppreview/, after launch in public/.
export async function storeBase(g) {
  const launched = await g.call(`/contents/public/home.html?ref=${g.branch}`);
  return launched ? 'public/' : 'public/shoppreview/';
}
export const b64ToText = b64 => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\n/g, '')), c => c.charCodeAt(0)));

// ---------- products.js: the one data file the storefront reads ----------
export function parseData(js) {
  const get = name => {
    const line = js.split('\n').find(l => l.startsWith(`window.${name}=`));
    if (!line) throw new Error(`products.js has no ${name} line`);
    return JSON.parse(line.slice(name.length + 8).replace(/;\s*$/, ''));
  };
  const d = { rooms: get('TV_ROOMS'), all: get('TV_ALL'), settings: get('TV_SETTINGS') };
  if (!Array.isArray(d.settings.popups)) d.settings.popups = [];
  if (d.settings.lowStock == null) d.settings.lowStock = 2;
  return d;
}
// The live site's own products.js (used to price orders on the server, so nobody can change prices in the browser).
export async function liveData(request, env) {
  for (const p of ['/products.js', '/shoppreview/products.js']) {
    try {
      const u = new URL(p, request.url), r = env.ASSETS ? await env.ASSETS.fetch(new Request(u)) : await fetch(u);
      if (r.ok) { const t = await r.text(); if (t.includes('window.TV_ALL=')) return parseData(t); }
    } catch { }
  }
  throw new Error('Could not read the store data.');
}
export function writeData(d) {
  return `/* TEMVÉRA store data. Written by the admin app: edit it there, not by hand.
   Each line below is plain JSON after the "=". */
window.TV_ROOMS=${JSON.stringify(d.rooms)};
window.TV_ALL=${JSON.stringify(d.all)};
window.TV_SETTINGS=${JSON.stringify(d.settings)};
/* helpers */
window.TV_PRODUCTS=window.TV_ALL.filter(p=>!p.hidden).map(p=>{const q=Object.assign({},p);if(!q.sizes||!q.sizes.length)delete q.sizes;return q;});
window.TV_P=Object.fromEntries(window.TV_PRODUCTS.map(p=>[p.id,p]));
window.TV_ROOM=Object.fromEntries(window.TV_ROOMS);
window.TV_NAIRA=n=>"\\u20a6"+Number(n).toLocaleString("en-NG");
window.TV_IMG=(p,n)=>n&&p.photos>=n?"img/p/"+p.id+"-"+n+".jpg":"img/"+p.id+"-s.jpg";
`;
}
// Checks the data before it can reach the live store.
export function checkData(d) {
  const err = m => { throw new Error(m); };
  if (!d || !Array.isArray(d.rooms) || !Array.isArray(d.all) || typeof d.settings !== 'object') err('Data is incomplete.');
  const rooms = new Set(d.rooms.map(r => r[0])), ids = new Set();
  if (d.all.length > 5000) err('Too many products.');
  for (const p of d.all) {
    if (!/^[a-z0-9][a-z0-9-]{0,60}$/.test(p.id || '')) err(`Bad product id: ${p.id}`);
    if (ids.has(p.id)) err(`Two products share the id ${p.id}`);
    ids.add(p.id);
    if (!p.name || String(p.name).length > 120) err(`Product ${p.id} needs a name (up to 120 characters).`);
    if (!rooms.has(p.room)) err(`Product ${p.name} has an unknown room.`);
    if (!(Number.isInteger(p.price) && p.price > 0 && p.price < 1e9)) err(`Product ${p.name} needs a price.`);
    if (p.was != null && !(Number.isInteger(p.was) && p.was > 0)) err(`Product ${p.name}: the old price is not a number.`);
    if (p.stock != null && !(Number.isInteger(p.stock) && p.stock >= 0)) err(`Product ${p.name}: stock must be a whole number.`);
    if (!Number.isInteger(p.photos) || p.photos < 0 || p.photos > 8) err(`Product ${p.name}: bad photo count.`);
    if (!Array.isArray(p.sizes)) err(`Product ${p.name}: sizes must be a list.`);
  }
  const s = d.settings;
  if (!/^234\d{10}$/.test(s.whatsapp || '')) err('WhatsApp number must look like 2347057947137.');
  for (const [st, fee] of Object.entries(s.delivery || {})) if (fee != null && !(Number.isInteger(fee) && fee >= 0)) err(`Delivery fee for ${st} is not a number.`);
  for (const c of s.codes || []) {
    if (!/^[A-Z0-9]{3,20}$/.test(c.code || '')) err(`Code ${c.code} must be 3 to 20 letters or numbers.`);
    if (!(c.percent > 0 && c.percent <= 90)) err(`Code ${c.code}: percent must be between 1 and 90.`);
    if (isNaN(Date.parse(c.from)) || isNaN(Date.parse(c.until))) err(`Code ${c.code} needs start and end dates.`);
  }
  for (const k of ['launchAt', 'premiereDayEnd', 'filmButtonUntil']) if (isNaN(Date.parse(s[k]))) err(`Setting ${k} is not a date.`);
  if (!(Number.isInteger(s.lowStock) && s.lowStock >= 0 && s.lowStock < 1000)) err('Low-stock alert level must be a whole number.');
  if (!Array.isArray(s.popups) || s.popups.length > 30) err('Popups list is not valid.');
  for (const p of s.popups) {
    if (!/^[a-z0-9-]{1,40}$/.test(p.id || '')) err('A popup has a bad id.');
    if (!['center', 'bar', 'corner', 'signup'].includes(p.type)) err(`Popup "${p.title || p.id}" has an unknown type.`);
    if (isNaN(Date.parse(p.from)) || isNaN(Date.parse(p.until))) err(`Popup "${p.title || p.id}" needs start and end dates.`);
    if (p.link && !/^(https:\/\/|\/|[a-z0-9-]+\.html|#)/i.test(p.link)) err(`Popup "${p.title || p.id}": the button link must start with https:// or be a page of the site.`);
    for (const k of ['title', 'text', 'btn', 'code']) if (p[k] && String(p[k]).length > 400) err(`Popup "${p.title || p.id}": ${k} is too long.`);
  }
}
