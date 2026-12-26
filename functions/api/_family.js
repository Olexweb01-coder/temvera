// The TEMVÉRA email family: sign-ups (welcome email straight away), unsubscribes, newsletters and the weekly run.
// Newsletters go out as Resend Broadcasts (free up to 1,000 contacts, no daily cap; Resend adds the unsubscribe link).
// Welcome and one-year emails are single emails (Resend free: 100 a day).
import { json, all, one, run, kvGet, kvSet, notify, now, safeEqual, parseData, customerMailReady } from './_lib.js';
import { seedYear, newsletter, welcomeMail, yearMail, NEWIN } from './_mail.js';

const S = (v, n) => String(v ?? '').trim().slice(0, n);
const isMail = e => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e);
const lagosToday = (t = now()) => new Date(t + 3600e3).toISOString().slice(0, 10);
const addDays = (s, n) => { const d = new Date(s + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const FAMILY_DEFAULT = { time: '10:00', welcomeOn: 1, welcomeCode: '', newinOn: 1, newinEvery: 14, newinMin: 2, yearOn: 1, segment: '', lastNewin: 0, seenNew: [] };
export const family = async D => ({ ...FAMILY_DEFAULT, ...(await kvGet(D, 'family', {})) });
const token = () => [...crypto.getRandomValues(new Uint8Array(18))].map(b => b.toString(16).padStart(2, '0')).join('');
const from = env => env.NEWS_FROM || env.ORDERS_FROM || env.NOTIFY_FROM;

// ---------- Resend ----------
async function rs(env, path, method, body) {
  const r = await fetch('https://api.resend.com' + path, { method, headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const t = await r.text(); let j = {}; try { j = JSON.parse(t); } catch { }
  if (!r.ok) { const e = new Error(`Resend ${r.status}: ${(j.message || t).slice(0, 160)}`); e.status = r.status; throw e; }
  return j;
}
const sendOne = (env, to, subject, html, replyTo) => rs(env, '/emails', 'POST', { from: from(env), to: [to], subject, html, ...(replyTo ? { reply_to: replyTo } : {}) });
async function segment(env, D) {
  const f = await family(D);
  if (f.segment) return f.segment;
  const s = await rs(env, '/segments', 'POST', { name: 'TEMVÉRA family' });
  await kvSet(D, 'family', { ...f, segment: s.id });
  return s.id;
}
async function addContact(env, D, email, name) {
  const seg = await segment(env, D);
  try { return (await rs(env, '/contacts', 'POST', { email, first_name: name || undefined, unsubscribed: false, segments: [{ id: seg }] })).id; }
  catch (e) { if (e.status === 409 || e.status === 422) { await rs(env, '/contacts/' + encodeURIComponent(email), 'PATCH', { unsubscribed: false }); return ''; } throw e; }
}

// ---------- the store, as the website sees it (for product pictures and prices in emails) ----------
export async function storeView(request, env) {
  const o = new URL(request.url).origin;
  for (const p of ['/products.js', '/shoppreview/products.js']) {
    try {
      const u = new URL(p, o), r = env.ASSETS ? await env.ASSETS.fetch(new Request(u)) : await fetch(u);
      if (r.ok) { const t = await r.text(); if (t.includes('window.TV_ALL=')) { const d = parseData(t), base = o + (p === '/products.js' ? '/' : '/shoppreview/'); return { d, site: { base, whatsapp: d.settings.whatsapp || '2347057947137', email: d.settings.email || 'info@temvera.shop' } }; } }
    } catch { }
  }
  throw new Error('Could not read the store data.');
}
const img = (p, base) => base + (p.photos ? `img/p/${p.id}-1.jpg` : `img/${p.id}-s.jpg`);
export function pickProducts(d, ids, base) {
  const live = d.all.filter(p => !p.hidden && p.stock !== 0), P = Object.fromEntries(live.map(p => [p.id, p]));
  const chosen = (ids || []).map(id => P[id]).filter(Boolean);
  const list = chosen.length ? chosen : live.filter(p => p.isNew).concat(live.filter(p => !p.isNew)).slice(0, 4);
  return list.slice(0, 4).map(p => ({ id: p.id, name: p.name, price: p.price, img: img(p, base) }));
}

// ---------- website: join the family ----------
export async function subscribe(context, D, b) {
  const { request, env } = context;
  const email = S(b.email || (isMail(S(b.contact, 200)) ? b.contact : ''), 200).toLowerCase(), phoneRaw = S(b.phone || (!isMail(S(b.contact, 200)) ? b.contact : ''), 30), phone = phoneRaw.replace(/\D/g, ''), name = S(b.name, 80), source = S(b.source, 60);
  if (email && !isMail(email)) return json({ error: 'Please check your email.' }, 400);
  if (phoneRaw && phone.length < 10) return json({ error: 'Please check your WhatsApp number, or leave it empty.' }, 400);
  if (!email && !phone) return json({ error: 'Please enter your email.' }, 400);
  const t = now();
  let row = email ? await one(D, 'SELECT * FROM subscribers WHERE email=?', email) : await one(D, 'SELECT * FROM subscribers WHERE phone=? AND (email IS NULL OR email=\'\')', phone);
  if (row && row.status === 'confirmed') { if (phone && !row.phone) await run(D, 'UPDATE subscribers SET phone=? WHERE id=?', phone, row.id); return json({ ok: true, again: true }); }
  const tk = row && row.token ? row.token : token();
  if (row) await run(D, 'UPDATE subscribers SET name=COALESCE(NULLIF(?,\'\'),name),phone=COALESCE(NULLIF(?,\'\'),phone),status=\'confirmed\',confirmed=?,token=? WHERE id=?', name, phone, t, tk, row.id);
  else await run(D, 'INSERT INTO subscribers(created,contact,kind,name,source,email,phone,status,token,confirmed) VALUES(?,?,?,?,?,?,?,?,?,?)', t, email || phone, email ? 'email' : 'phone', name, source, email, phone, 'confirmed', tk, t);
  const work = (async () => {
    if (email && customerMailReady(env)) {
      try { const id = await addContact(env, D, email, name); if (id) await run(D, 'UPDATE subscribers SET resend_id=? WHERE email=?', id, email); } catch (e) { console.log('contact', e.message); }
      const f = await family(D);
      if (f.welcomeOn) { try { const { d, site } = await storeView(request, env); await sendOne(env, email, 'Welcome to the TEMVÉRA family', welcomeMail(name, f.welcomeCode, pickProducts(d, [], site.base), site, new URL('/api/unsub?t=' + tk, request.url).href), site.email); } catch (e) { console.log('welcome', e.message); } }
    }
    await notify(env, context, D, { kind: 'subscriber', title: 'New family member', detail: `${email || phone.replace(/(\d{4})\d+(\d{3})/, '$1•••$2')} joined from ${source || 'the website'}.`, actor: 'Website' });
  })();
  if (context.waitUntil) context.waitUntil(work); else await work;
  return json({ ok: true, welcome: !!email });
}
const page = (title, body, site) => new Response(`<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${title} | TEMVÉRA</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#14110d;color:#f4ead8;font-family:Georgia,serif;text-align:center;padding:24px}main{max-width:480px;animation:r .8s cubic-bezier(.2,.8,.2,1) both}@keyframes r{from{opacity:0;transform:translateY(20px)}}.w{letter-spacing:.42em;color:#e2c27f;font-size:20px;margin-bottom:28px}h1{font-size:38px;font-weight:600;margin:0 0 14px}p{font:16px/1.6 Arial,sans-serif;color:#d8ccb5}.c{display:inline-block;border:2px dashed #b8914a;border-radius:12px;padding:10px 18px;font:700 20px Arial,sans-serif;letter-spacing:.16em;color:#f3dfa0;margin:8px 0 18px}a{display:inline-block;margin-top:14px;background:linear-gradient(100deg,#b8914a,#f3dfa0,#c9a24f);color:#14110d;text-decoration:none;padding:13px 26px;border-radius:999px;font:700 15px Arial,sans-serif}</style></head><body><main><div class="w">TEMVÉRA</div><h1>${title}</h1>${body}<a href="${site ? site.base + 'shop' : '/'}">Visit the shop</a></main></body></html>`, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
export async function unsub(context, D) {
  const { request, env } = context, tk = S(new URL(request.url).searchParams.get('t'), 80);
  const row = tk ? await one(D, 'SELECT * FROM subscribers WHERE token=?', tk) : null;
  let site = null; try { site = (await storeView(request, env)).site; } catch { }
  if (row && row.status !== 'unsubscribed') {
    await run(D, 'UPDATE subscribers SET status=\'unsubscribed\' WHERE id=?', row.id);
    if (row.email && customerMailReady(env)) { try { await rs(env, '/contacts/' + encodeURIComponent(row.email), 'PATCH', { unsubscribed: true }); } catch { } }
  }
  return page('You have been unsubscribed', '<p>You will not get any more newsletters from us. Your orders still get their updates. You are always welcome back.</p>', site);
}
// Resend tells us when someone unsubscribes from a newsletter (signed with RESEND_WEBHOOK_SECRET).
export async function webhook(context, D) {
  const { request, env } = context;
  if (!env.RESEND_WEBHOOK_SECRET) return json({ error: 'not set up' }, 404);
  const body = await request.text(), id = request.headers.get('svix-id'), ts = request.headers.get('svix-timestamp'), sigs = request.headers.get('svix-signature') || '';
  if (!id || !ts || Math.abs(now() / 1000 - +ts) > 600) return json({ error: 'bad' }, 400);
  const raw = Uint8Array.from(atob(env.RESEND_WEBHOOK_SECRET.replace(/^whsec_/, '')), c => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('raw', raw, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${id}.${ts}.${body}`)))));
  if (!sigs.split(' ').some(s => safeEqual(s.split(',')[1] || '', mac))) return json({ error: 'bad signature' }, 401);
  const ev = JSON.parse(body), em = String(ev.data && ev.data.email || '').toLowerCase();
  if (em && (ev.type === 'contact.deleted' || (ev.type === 'contact.updated' && ev.data.unsubscribed))) await run(D, 'UPDATE subscribers SET status=\'unsubscribed\' WHERE email=?', em);
  return json({ ok: true });
}

// ---------- campaigns ----------
// No daily job. A small run once a week (Monday 07:00 Lagos, from GitHub) hands Resend every email due
// from 3 to 9 days ahead, at its exact time, and sends you one alert listing them. Resend does the sending.
// An email saved or changed after that run is handed to Resend straight away, so nothing waits for a job.
const at = (day, time) => new Date(`${day}T${time || '10:00'}:00+01:00`).toISOString();
const nextRunCovers = () => { const d = new Date(lagosToday() + 'T12:00:00Z'); do d.setUTCDate(d.getUTCDate() + 1); while (d.getUTCDay() !== 1); return addDays(d.toISOString().slice(0, 10), 3); };
export async function campaigns(D) {
  const y = Math.max(2027, +lagosToday().slice(0, 4)), have = new Set((await all(D, 'SELECT id FROM campaigns')).map(r => r.id));
  for (const yr of [y, y + 1]) {
    if (await kvGet(D, 'seeded_' + yr)) continue;
    for (const c of seedYear(yr)) if (!have.has(c.id)) await run(D, 'INSERT INTO campaigns(id,data,status,send,updated) VALUES(?,?,?,?,?)', c.id, JSON.stringify(c), 'planned', c.send, now());
    await kvSet(D, 'seeded_' + yr, 1);
  }
  return (await all(D, 'SELECT * FROM campaigns ORDER BY send')).map(r => ({ ...JSON.parse(r.data), status: r.status, send: r.send, sent_at: r.sent_at, broadcast_id: r.broadcast_id }));
}
const getOne = async (D, id) => { const r = await one(D, 'SELECT * FROM campaigns WHERE id=?', id); return r && { ...JSON.parse(r.data), status: r.status, send: r.send, sent_at: r.sent_at, broadcast_id: r.broadcast_id }; };
const isSent = c => c.status === 'queued' && c.sent_at && c.sent_at <= now() + 120e3;
async function unqueue(env, D, c) { // take an email back from Resend before it goes out
  if (c.status !== 'queued' || !c.broadcast_id) return;
  if (isSent(c)) throw new Error('This email has already gone out.');
  try { await rs(env, '/broadcasts/' + c.broadcast_id, 'DELETE'); } catch (e) { if (e.status !== 404) throw e; }
  await run(D, 'UPDATE campaigns SET status=\'planned\',broadcast_id=NULL,sent_at=NULL WHERE id=?', c.id);
}
// hand it to Resend now if the weekly run would not reach it in time
async function queueIfDue(context, D, c) {
  const { request, env } = context;
  if (!c.on || c.status !== 'planned' || c.send >= nextRunCovers() || !customerMailReady(env)) return null;
  if (Date.parse(at(c.send, c.time)) < now()) return null;
  return broadcast(env, D, c, request);
}
// emails the weekly run has already passed (for example a day seeded late): hand them over now
export async function catchUp(context, D, list) {
  const due = list.filter(c => c.on && c.status === 'planned' && c.send < nextRunCovers() && Date.parse(at(c.send, c.time)) > now());
  for (const c of due.slice(0, 5)) { try { await queueIfDue(context, D, c); } catch (e) { console.log('catch up', e.message); } }
  return due.length ? campaigns(D) : list;
}
export async function saveCampaign(context, D, c) {
  const clean = { id: S(c.id, 60) || 'custom-' + Date.now().toString(36), key: S(c.key, 40) || 'custom', group: S(c.group, 20) || 'custom', occasion: S(c.occasion, 80), day: S(c.day, 10), send: S(c.send, 10), time: /^\d\d:\d\d$/.test(c.time) ? c.time : '10:00', subject: S(c.subject, 150), preheader: S(c.preheader, 150), heading: S(c.heading, 120), body: S(c.body, 3000), code: S(c.code, 20).toUpperCase(), btn: S(c.btn, 40) || 'Visit the shop', link: S(c.link, 300) || '/shop', products: (Array.isArray(c.products) ? c.products : []).slice(0, 4).map(x => S(x, 70)), on: c.on ? 1 : 0, confirm: 0 };
  if (!/^\d{4}-\d\d-\d\d$/.test(clean.send)) throw new Error('Choose a send date.');
  if (!clean.subject || !clean.heading) throw new Error('Add a subject and a headline.');
  if (clean.on && Date.parse(at(clean.send, clean.time)) < now() - 60e3) throw new Error('That date and time has passed. Choose a later one, or use Send now.');
  const cur = await getOne(D, clean.id);
  if (cur) await unqueue(context.env, D, cur);
  await run(D, 'INSERT INTO campaigns(id,data,status,send,updated) VALUES(?,?,\'planned\',?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data,status=\'planned\',send=excluded.send,updated=excluded.updated', clean.id, JSON.stringify(clean), clean.send, now());
  const q = await queueIfDue(context, D, { ...clean, status: 'planned' });
  return { ...clean, queued: !!q };
}
async function broadcast(env, D, c, request) {
  const { d, site } = await storeView(request, env), seg = await segment(env, D);
  const html = newsletter(c, pickProducts(d, c.products, site.base), site);
  const when = at(c.send, c.time), soon = Date.parse(when) - now() < 120e3;
  const r = await rs(env, '/broadcasts', 'POST', { segment_id: seg, from: from(env), reply_to: site.email, subject: c.subject, html, name: `${c.occasion || 'Newsletter'} ${c.send}`, send: true, ...(soon ? {} : { scheduled_at: when }) });
  await run(D, 'UPDATE campaigns SET status=\'queued\',broadcast_id=?,sent_at=? WHERE id=?', r.id, soon ? now() : Date.parse(when), c.id);
  return { id: r.id, when: soon ? 'now' : when };
}
export async function sendNow(context, D, id) {
  const { request, env } = context, c = await getOne(D, id);
  if (!c) throw new Error('Email not found.');
  if (!customerMailReady(env)) throw new Error('Email is not set up yet (Resend).');
  await unqueue(env, D, c);
  c.send = lagosToday(); c.time = new Date(now() + 3600e3).toISOString().slice(11, 16); c.status = 'planned';
  await run(D, 'UPDATE campaigns SET send=?,data=? WHERE id=?', c.send, JSON.stringify(c), c.id);
  return broadcast(env, D, c, request);
}
export async function testCampaign(context, c, to) {
  const { request, env } = context;
  if (!isMail(to)) throw new Error('Enter a valid email.');
  if (!customerMailReady(env)) throw new Error('Email is not set up yet (Resend).');
  const { d, site } = await storeView(request, env);
  await sendOne(env, to, '[Test] ' + (c.subject || 'TEMVÉRA'), newsletter(c, pickProducts(d, c.products, site.base), site, { name: 'there', unsub: '#' }), site.email);
}
export async function previewCampaign(context, c) {
  const { request, env } = context, { d, site } = await storeView(request, env);
  return newsletter(c, pickProducts(d, c.products, site.base), site, { name: 'Ada', unsub: '#' });
}

// ---------- the weekly run (Mondays, .github/workflows/weekly-email.yml) ----------
export async function weekly(context, D) {
  const { request, env } = context;
  const key = request.headers.get('x-cron-key') || '';
  if (!env.CRON_SECRET || !safeEqual(key, env.CRON_SECRET)) return json({ error: 'Not allowed.' }, 403);
  const today = lagosToday(), until = addDays(today, 9), out = { today, queued: [], missed: [], newin: '', year: 0, failed: [] };
  if (!customerMailReady(env)) return json({ ...out, note: 'Resend is not set up; nothing sent.' });
  const f = await family(D), list = await campaigns(D), lines = [];
  for (const c of list) {
    if (c.status !== 'planned' || !c.on) continue;
    if (Date.parse(at(c.send, c.time)) < now()) { await run(D, 'UPDATE campaigns SET status=\'missed\' WHERE id=?', c.id); out.missed.push(c.id); continue; }
    if (c.send > until) continue;
    try { await broadcast(env, D, c, request); out.queued.push(c.id); lines.push(`${c.send} ${c.time}: ${c.subject}`); }
    catch (e) { out.failed.push(c.id); lines.push(`NOT queued, ${c.subject}: ${e.message}`); }
  }
  // "New in": only when enough new pieces arrived, and not more often than chosen
  if (f.newinOn && now() - f.lastNewin >= f.newinEvery * 864e5 - 864e5) {
    const { d } = await storeView(request, env), fresh = d.all.filter(p => p.isNew && !p.hidden && p.stock !== 0 && !f.seenNew.includes(p.id));
    let day = addDays(today, 3); while (list.some(c => c.on && c.send === day && c.status !== 'skipped')) day = addDays(day, 1);
    if (fresh.length >= f.newinMin) {
      const c = { ...NEWIN, id: 'newin-' + day, day, send: day, time: f.time, code: '', products: fresh.slice(0, 4).map(p => p.id), on: 1 };
      await run(D, 'INSERT OR IGNORE INTO campaigns(id,data,status,send,updated) VALUES(?,?,\'planned\',?,?)', c.id, JSON.stringify(c), day, now());
      try { await broadcast(env, D, c, request); out.newin = c.id; lines.push(`${day} ${f.time}: New in the house (${fresh.slice(0, 4).map(p => p.name).join(', ')})`); await kvSet(D, 'family', { ...f, lastNewin: now(), seenNew: [...f.seenNew, ...fresh.map(p => p.id)].slice(-500) }); }
      catch (e) { console.log('newin', e.message); }
    }
  }
  // "One year with us": members whose anniversary falls in the next 7 days, each at the usual time
  if (f.yearOn) {
    const y = +today.slice(0, 4), days = [...Array(7)].map((_, i) => addDays(today, i)), byMd = Object.fromEntries(days.map(x => [x.slice(5), x]));
    const rows = (await all(D, 'SELECT * FROM subscribers WHERE status=\'confirmed\' AND email!=\'\' AND confirmed>0')).filter(r => { const c = lagosToday(r.confirmed); return byMd[c.slice(5)] && +c.slice(0, 4) < y; }).slice(0, 20);
    if (rows.length) {
      const { d, site } = await storeView(request, env), pr = pickProducts(d, [], site.base);
      for (const r of rows) {
        const when = at(byMd[lagosToday(r.confirmed).slice(5)], f.time), later = Date.parse(when) - now() > 120e3;
        try { await rs(env, '/emails', 'POST', { from: from(env), to: [r.email], reply_to: site.email, subject: 'One year in the TEMVÉRA family', html: yearMail(r.name, pr, site, new URL('/api/unsub?t=' + r.token, request.url).href), ...(later ? { scheduled_at: when } : {}) }); out.year++; } catch { }
      }
      if (out.year) lines.push(`${out.year} "one year with us" thank-you email(s) this week`);
    }
  }
  if (lines.length) await notify(env, context, D, { kind: 'campaign', title: `Emails going out soon: ${out.queued.length + (out.newin ? 1 : 0)}`, detail: lines.join('\n') + '\nChange, pause or skip any of them in Customers > Newsletters before its time.', actor: 'Store Manager' });
  return json({ ok: true, ...out });
}

// ---------- admin ----------
export async function members(D) {
  return all(D, 'SELECT id,created,email,phone,name,source,status,confirmed FROM subscribers ORDER BY created DESC LIMIT 5000');
}
export async function removeMember(env, D, id) {
  const r = await one(D, 'SELECT email FROM subscribers WHERE id=?', id);
  await run(D, 'DELETE FROM subscribers WHERE id=?', id);
  if (r && r.email && customerMailReady(env)) { try { await rs(env, '/contacts/' + encodeURIComponent(r.email), 'DELETE'); } catch { } }
}
export async function familyStats(D) {
  const t = now(), c = await one(D, `SELECT SUM(status='confirmed' AND email!='') AS emails, SUM(status='confirmed' AND phone!='' AND phone IS NOT NULL) AS phones, SUM(status='unsubscribed') AS left, SUM(status='confirmed' AND confirmed>=?) AS week FROM subscribers`, t - 7 * 864e5);
  return Object.fromEntries(Object.entries(c || {}).map(([k, v]) => [k, v || 0]));
}
export async function saveFamily(D, b) {
  const f = await family(D);
  const n = { ...f, time: /^\d\d:\d\d$/.test(b.time) ? b.time : f.time, welcomeOn: b.welcomeOn ? 1 : 0, welcomeCode: S(b.welcomeCode, 20).toUpperCase(), newinOn: b.newinOn ? 1 : 0, newinEvery: [7, 14, 21, 30].includes(+b.newinEvery) ? +b.newinEvery : 14, newinMin: Math.max(1, Math.min(8, +b.newinMin || 2)), yearOn: b.yearOn ? 1 : 0 };
  await kvSet(D, 'family', n);
  return n;
}
export async function setCampaign(context, D, id, status) {
  const c = await getOne(D, id);
  if (!c) throw new Error('Email not found.');
  await unqueue(context.env, D, c);
  await run(D, 'UPDATE campaigns SET status=? WHERE id=?', status, id);
  if (status === 'planned') await queueIfDue(context, D, { ...c, status: 'planned' });
}
