// Shared helpers for the admin API (Cloudflare Pages Functions).
// Secrets come from Cloudflare environment variables, never from the code:
//   ADMIN_PASSWORD, SESSION_SECRET, GITHUB_TOKEN, GITHUB_REPO (owner/name), GITHUB_BRANCH (default main)
const enc = new TextEncoder();
export const json = (obj, status = 200, headers = {}) =>
  new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers } });

const b64url = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
async function hmac(secret, msg) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64url(await crypto.subtle.sign('HMAC', key, enc.encode(msg)));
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
export async function makeSession(env) {
  const exp = Date.now() + 12 * 3600 * 1000;
  return `${exp}.${await hmac(env.SESSION_SECRET, 'tva.' + exp)}`;
}
export const cookie = (v, maxAge) => `tva=${v}; Path=/api; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`;
export async function authed(request, env) {
  if (configProblem(env)) return false;
  const m = (request.headers.get('cookie') || '').match(/(?:^|;\s*)tva=([^;]+)/);
  if (!m) return false;
  const [exp, sig] = m[1].split('.');
  if (!exp || !sig || Date.now() > +exp) return false;
  return safeEqual(sig, await hmac(env.SESSION_SECRET, 'tva.' + exp));
}
// Writes must come from the admin page itself (custom header can't be sent cross-site without permission).
export const sameSite = request => request.headers.get('x-tv') === '1';

// ---- GitHub ----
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

// ---- products.js: the one data file the storefront reads ----
export function parseData(js) {
  const get = name => {
    const line = js.split('\n').find(l => l.startsWith(`window.${name}=`));
    if (!line) throw new Error(`products.js has no ${name} line`);
    return JSON.parse(line.slice(name.length + 8).replace(/;\s*$/, ''));
  };
  return { rooms: get('TV_ROOMS'), all: get('TV_ALL'), settings: get('TV_SETTINGS') };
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
}
