// Every other admin and website endpoint under /api/.
import { json, authed, can, sameSite, db, all, one, run, kvGet, kvSet, notify, now, actorName, hashPw, tempPassword, safeEqual, PERMS, mergePrefs, vapid, limited, liveData, customerMail, customerMailReady, teamMailReady, CUSTOMER_MAIL_DEFAULT } from './_lib.js';
import * as F from './_family.js';

const S = (v, n) => String(v ?? '').trim().slice(0, n);
const naira = n => '\u20a6' + Number(n || 0).toLocaleString('en-NG');
const STATUSES = ['new', 'confirmed', 'paid', 'shipped', 'delivered', 'cancelled'];

export async function onRequest(context) {
  const { request, env, params } = context;
  const route = (params.route || []).join('/'), m = request.method;
  let D;
  try { D = await db(env); } catch (e) { return json({ error: e.message }, 503); }
  try {
    // ---------------- public: from the website ----------------
    if (route === 'order' && m === 'POST') return await publicOrder(context, D);
    if (route === 'enquiry' && m === 'POST') return await publicEnquiry(context, D);
    if (route === 'subscribe' && m === 'POST') return await publicSubscribe(context, D);
    if (route === 'unsub' && m === 'GET') return await F.unsub(context, D);
    if (route === 'resend-webhook' && m === 'POST') return await F.webhook(context, D);
    if (route === 'cron' && m === 'POST') return await F.weekly(context, D);

    // ---------------- admin ----------------
    const u = await authed(request, env);
    if (!u) return json({ error: 'Please sign in.' }, 401);
    if (m !== 'GET' && !sameSite(request)) return json({ error: 'Not allowed.' }, 403);
    const body = m === 'GET' ? {} : await request.json().catch(() => ({}));
    const q = new URL(request.url).searchParams;
    if (route === 'me') return await me(context, D, u, body);
    if (u.mustChange) return json({ error: 'Please set your own password first.', mustChange: true }, 403);
    const need = p => { if (!can(u, p)) throw Object.assign(new Error('You do not have access to this.'), { status: 403 }); };

    if (route === 'dashboard') return json(await dashboard(D, u));
    if (route === 'feed') {
      if (m === 'POST') { await run(D, 'INSERT INTO seen(staff,last) VALUES(?,?) ON CONFLICT(staff) DO UPDATE SET last=MAX(last,excluded.last)', u.id, +body.seen || 0); return json({ ok: true }); }
      const since = +q.get('since') || 0, seen = (await one(D, 'SELECT last FROM seen WHERE staff=?', u.id))?.last || 0;
      const items = (await all(D, 'SELECT * FROM activity WHERE id>? ORDER BY id DESC LIMIT ?', since, +q.get('limit') || 40)).filter(a => visible(u, a.kind));
      const unread = (await all(D, 'SELECT kind FROM activity WHERE id>? ORDER BY id DESC LIMIT 200', seen)).filter(a => visible(u, a.kind)).length;
      return json({ items, unread, seen });
    }
    if (route === 'orders') {
      need('orders');
      if (m === 'POST') {
        const o = await one(D, 'SELECT * FROM orders WHERE id=?', S(body.id, 30));
        if (!o) return json({ error: 'Order not found.' }, 404);
        const st = body.status && STATUSES.includes(body.status) ? body.status : o.status;
        await run(D, 'UPDATE orders SET status=?,staff_note=?,updated=? WHERE id=?', st, body.staff_note != null ? S(body.staff_note, 1000) : o.staff_note, now(), o.id);
        let emailed = false, mailError = '';
        if (st !== o.status) {
          await notify(env, context, D, { kind: 'status', title: `Order ${o.id}: ${st}`, detail: `${o.name}, ${naira(o.total)}. Marked ${st} by ${actorName(u)}.`, actor: actorName(u), ref: o.id });
          const cm = { ...CUSTOMER_MAIL_DEFAULT, ...(await kvGet(D, 'customer_mail', {})) };
          if (o.email && !o.test && cm[st]) { try { emailed = await customerMail(env, o, st, (await liveData(request, env).catch(() => ({ settings: {} }))).settings); } catch (e) { mailError = e.message; } }
        }
        return json({ ok: true, emailed, mailError });
      }
      const where = [], a = [];
      if (q.get('status')) { where.push('status=?'); a.push(q.get('status')); }
      if (q.get('phone')) { where.push('phone=?'); a.push(q.get('phone')); }
      if (q.get('q')) { where.push('(id LIKE ? OR name LIKE ? OR phone LIKE ?)'); const s = `%${q.get('q')}%`; a.push(s, s, s); }
      const rows = await all(D, `SELECT * FROM orders ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY created DESC LIMIT 300`, ...a);
      return json({ orders: rows.map(r => ({ ...r, items: JSON.parse(r.items || '[]') })) });
    }
    if (route === 'customers') {
      need('customers');
      const rows = await all(D, `SELECT phone, MAX(name) AS name, MAX(state) AS state, COUNT(*) AS orders, SUM(CASE WHEN status IN ('paid','shipped','delivered') THEN total ELSE 0 END) AS spent, MAX(created) AS last FROM orders WHERE test=0 AND status!='cancelled' GROUP BY phone ORDER BY last DESC LIMIT 500`);
      return json({ customers: rows });
    }
    if (route === 'enquiries') {
      need('enquiries');
      if (m === 'POST') {
        const e = await one(D, 'SELECT * FROM enquiries WHERE id=?', +body.id);
        if (!e) return json({ error: 'Enquiry not found.' }, 404);
        await run(D, 'UPDATE enquiries SET status=?,staff_note=? WHERE id=?', ['new', 'replied', 'closed'].includes(body.status) ? body.status : e.status, body.staff_note != null ? S(body.staff_note, 1000) : e.staff_note, e.id);
        return json({ ok: true });
      }
      return json({ enquiries: await all(D, 'SELECT * FROM enquiries ORDER BY created DESC LIMIT 300') });
    }
    if (route === 'subscribers') {
      need('subscribers');
      if (m === 'POST' && body.action === 'delete') { await F.removeMember(env, D, +body.id); return json({ ok: true }); }
      const rows = await F.members(D);
      if (q.get('csv')) {
        const cell = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
        const csv = 'Joined,Email,WhatsApp,Name,Source,Status\n' + rows.map(r => [new Date(r.created).toISOString().slice(0, 10), r.email, r.phone, r.name, r.source, r.status].map(cell).join(',')).join('\n');
        return new Response(csv, { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': 'attachment; filename="temvera-family.csv"', 'cache-control': 'no-store' } });
      }
      return json({ subscribers: rows, stats: await F.familyStats(D), settings: can(u, 'campaigns') ? await F.family(D) : null, ready: customerMailReady(env) });
    }
    if (route === 'campaigns') {
      need('campaigns');
      if (m === 'GET') return json({ campaigns: await F.catchUp(context, D, await F.campaigns(D)), settings: await F.family(D), stats: await F.familyStats(D), ready: customerMailReady(env), cron: !!env.CRON_SECRET, products: (await liveData(request, env).catch(() => ({ all: [] }))).all.filter(p => !p.hidden).map(p => ({ id: p.id, name: p.name, price: p.price, isNew: !!p.isNew })) });
      const a = body.action;
      if (a === 'settings') return json({ ok: true, settings: await F.saveFamily(D, body.settings || {}) });
      if (a === 'save') { const c = await F.saveCampaign(context, D, body.campaign || {}); await notify(env, context, D, { kind: 'campaign', title: `Newsletter saved: ${c.subject}`, detail: `Sends ${c.send} at ${c.time}${c.on ? (c.queued ? ' (already handed to Resend)' : '') : ' (paused)'}. By ${actorName(u)}.`, actor: actorName(u) }); return json({ ok: true, campaign: c }); }
      if (a === 'skip') { await F.setCampaign(context, D, S(body.id, 60), 'skipped'); return json({ ok: true }); }
      if (a === 'restore') { await F.setCampaign(context, D, S(body.id, 60), 'planned'); return json({ ok: true }); }
      if (a === 'delete') { await F.setCampaign(context, D, S(body.id, 60), 'skipped'); await run(D, "DELETE FROM campaigns WHERE id=? AND id LIKE 'custom-%'", S(body.id, 60)); return json({ ok: true }); }
      if (a === 'preview') return new Response(await F.previewCampaign(context, body.campaign || {}), { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
      if (a === 'test') { await F.testCampaign(context, body.campaign || {}, S(body.to, 200)); return json({ ok: true }); }
      if (a === 'sendnow') { const r = await F.sendNow(context, D, S(body.id, 60)); await notify(env, context, D, { kind: 'campaign', title: 'Newsletter sent now', detail: `Sent to the family list by ${actorName(u)}.`, actor: actorName(u) }); return json({ ok: true, ...r }); }
      return json({ error: 'Unknown action.' }, 400);
    }
    if (route === 'mail') {
      if (!can(u, 'store')) return json({ error: 'You do not have access to this.' }, 403);
      if (m === 'POST' && body.action === 'save') { const c = {}; for (const k of Object.keys(CUSTOMER_MAIL_DEFAULT)) c[k] = body.customer && body.customer[k] ? 1 : 0; await kvSet(D, 'customer_mail', c); return json({ ok: true }); }
      if (m === 'POST' && body.action === 'test') {
        const to = S(body.to, 200); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to)) return json({ error: 'Enter a valid email.' }, 400);
        const sample = { id: 'TV-000000-TEST', name: 'Test Customer', email: to, state: 'Lagos', address: '12 Example Street, Lekki', items: [{ name: 'Signature eau de parfum', q: 1, price: 38500 }], subtotal: 38500, discount: 3850, code: 'TEMVERA10', delivery: 3000, total: 37650 };
        await customerMail(env, sample, ['received', 'confirmed', 'paid', 'shipped', 'delivered', 'cancelled'].includes(body.kind) ? body.kind : 'received', (await liveData(request, env).catch(() => ({ settings: {} }))).settings);
        return json({ ok: true });
      }
      return json({ customer: { ...CUSTOMER_MAIL_DEFAULT, ...(await kvGet(D, 'customer_mail', {})) }, customerReady: customerMailReady(env), teamReady: teamMailReady(env), teamVia: env.CF_ACCOUNT_ID && env.CF_EMAIL_TOKEN ? 'cloudflare' : (teamMailReady(env) ? 'resend' : '') });
    }
    if (route === 'staff') {
      if (u.role !== 'owner') return json({ error: 'Only the owner manages staff.' }, 403);
      if (m === 'GET') return json({ staff: (await all(D, 'SELECT id,name,email,perms,must_change,active,created,last_login FROM staff ORDER BY id')).map(s => ({ ...s, perms: JSON.parse(s.perms || '[]') })), perms: PERMS });
      return await staffAction(context, D, u, body);
    }
    if (route === 'push') {
      if (m === 'GET') return json({ key: (await vapid(D)).pub });
      const ep = S(body.endpoint, 1000);
      if (body.action === 'subscribe') {
        if (!/^https:\/\//.test(ep)) return json({ error: 'Not a push address.' }, 400);
        await run(D, 'INSERT INTO push(endpoint,staff,created) VALUES(?,?,?) ON CONFLICT(endpoint) DO UPDATE SET staff=excluded.staff', ep, u.id, now());
        return json({ ok: true });
      }
      if (body.action === 'unsubscribe') { await run(D, 'DELETE FROM push WHERE endpoint=?', ep); return json({ ok: true }); }
      if (body.action === 'test') { await notify(env, context, D, { kind: 'staff', title: 'Test alert', detail: `Alerts are working on ${actorName(u)}'s devices.`, actor: actorName(u) }); return json({ ok: true }); }
    }
    return json({ error: 'Not found.' }, 404);
  } catch (e) {
    return json({ error: String(e.message || e) }, e.status || 500);
  }
}

const KIND = { order: 'orders', status: 'orders', enquiry: 'enquiries', subscriber: 'subscribers', campaign: 'campaigns', stock: 'stock', publish: null, staff: null };
const visible = (u, kind) => u.role === 'owner' || (KIND[kind] ? can(u, KIND[kind]) : kind === 'publish');

// ---------------- signed-in person: profile, password, alert settings ----------------
async function me(ctx, D, u, b) {
  const { env } = ctx;
  if (b.action === 'password') {
    if (u.role === 'owner') return json({ error: 'The owner password is ADMIN_PASSWORD in Cloudflare settings. Change it there.' }, 400);
    const s = await one(D, 'SELECT * FROM staff WHERE id=?', u.id);
    if (!safeEqual((await hashPw(String(b.current || ''), s.salt)).hash, s.hash)) return json({ error: 'Your current password is not right.' }, 400);
    const nw = String(b.next || '');
    if (nw.length < 10) return json({ error: 'Choose a new password of at least 10 characters.' }, 400);
    const h = await hashPw(nw);
    await run(D, 'UPDATE staff SET salt=?,hash=?,must_change=0,pwv=pwv+1 WHERE id=?', h.salt, h.hash, u.id);
    return json({ ok: true, signInAgain: true });
  }
  if (b.action === 'prefs') {
    const p = mergePrefs(b.prefs);
    if (u.role === 'owner') { p.alertEmail = S(p.alertEmail, 200); await kvSet(D, 'owner_prefs', p); }
    else { delete p.alertEmail; await run(D, 'UPDATE staff SET prefs=? WHERE id=?', JSON.stringify(p), u.id); }
    return json({ ok: true });
  }
  const prefs = u.role === 'owner' ? mergePrefs(await kvGet(D, 'owner_prefs')) : mergePrefs(JSON.parse((await one(D, 'SELECT prefs FROM staff WHERE id=?', u.id))?.prefs || 'null'));
  return json({ user: u, prefs, emailReady: teamMailReady(env), teamVia: env.CF_ACCOUNT_ID && env.CF_EMAIL_TOKEN ? 'cloudflare' : 'resend' });
}

// ---------------- staff (owner only, up to 5) ----------------
async function staffAction(ctx, D, u, b) {
  const { env } = ctx;
  const perms = (Array.isArray(b.perms) ? b.perms : []).filter(p => PERMS.includes(p));
  if (b.action === 'create') {
    const n = (await one(D, 'SELECT COUNT(*) AS n FROM staff')).n;
    if (n >= 5) return json({ error: 'You can have up to 5 staff. Remove one first.' }, 400);
    const email = S(b.email, 200).toLowerCase(), name = S(b.name, 80);
    if (!name || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ error: 'Enter a name and a valid email.' }, 400);
    if (await one(D, 'SELECT id FROM staff WHERE email=?', email)) return json({ error: 'That email already has a login.' }, 400);
    const temp = tempPassword(), h = await hashPw(temp);
    await run(D, 'INSERT INTO staff(name,email,salt,hash,perms,must_change,active,pwv,created) VALUES(?,?,?,?,?,?,1,1,?)', name, email, h.salt, h.hash, JSON.stringify(perms), b.mustChange === false ? 0 : 1, now());
    await notify(env, ctx, D, { kind: 'staff', title: `Staff added: ${name}`, detail: `${email} can now sign in.`, actor: 'Owner' });
    return json({ ok: true, temp });
  }
  const s = await one(D, 'SELECT * FROM staff WHERE id=?', +b.id);
  if (!s) return json({ error: 'Staff member not found.' }, 404);
  if (b.action === 'update') {
    await run(D, 'UPDATE staff SET name=?,perms=?,active=?,pwv=CASE WHEN ?=0 THEN pwv+1 ELSE pwv END WHERE id=?', S(b.name, 80) || s.name, JSON.stringify(perms), b.active ? 1 : 0, b.active ? 1 : 0, s.id);
    return json({ ok: true });
  }
  if (b.action === 'reset') {
    const temp = tempPassword(), h = await hashPw(temp);
    await run(D, 'UPDATE staff SET salt=?,hash=?,must_change=?,pwv=pwv+1 WHERE id=?', h.salt, h.hash, b.mustChange === false ? 0 : 1, s.id);
    return json({ ok: true, temp });
  }
  if (b.action === 'delete') {
    await run(D, 'DELETE FROM staff WHERE id=?', s.id); await run(D, 'DELETE FROM push WHERE staff=?', s.id);
    await notify(env, ctx, D, { kind: 'staff', title: `Staff removed: ${s.name}`, detail: `${s.email} can no longer sign in.`, actor: 'Owner' });
    return json({ ok: true });
  }
  return json({ error: 'Unknown action.' }, 400);
}

// ---------------- dashboard numbers ----------------
async function dashboard(D, u) {
  const day = 864e5, t = now(), lagosMidnight = Math.floor((t + 3600e3) / day) * day - 3600e3;
  const out = {};
  if (can(u, 'orders')) {
    const live = `test=0 AND status!='cancelled'`;
    out.today = await one(D, `SELECT COUNT(*) AS n, COALESCE(SUM(total),0) AS v FROM orders WHERE ${live} AND created>=?`, lagosMidnight);
    out.week = await one(D, `SELECT COUNT(*) AS n, COALESCE(SUM(total),0) AS v FROM orders WHERE ${live} AND created>=?`, t - 7 * day);
    out.month = await one(D, `SELECT COUNT(*) AS n, COALESCE(SUM(total),0) AS v FROM orders WHERE ${live} AND created>=?`, t - 30 * day);
    out.open = (await one(D, `SELECT COUNT(*) AS n FROM orders WHERE test=0 AND status IN ('new','confirmed','paid')`)).n;
    out.byDay = await all(D, `SELECT CAST((created+3600000)/86400000 AS INTEGER) AS d, COUNT(*) AS n, SUM(total) AS v FROM orders WHERE ${live} AND created>=? GROUP BY d ORDER BY d`, lagosMidnight - 13 * day);
    out.recent = (await all(D, 'SELECT id,created,status,name,state,total,test FROM orders ORDER BY created DESC LIMIT 6'));
    const items = await all(D, `SELECT items FROM orders WHERE ${live} AND created>=?`, t - 30 * day), top = {};
    for (const r of items) for (const it of JSON.parse(r.items || '[]')) top[it.name] = (top[it.name] || 0) + it.q;
    out.top = Object.entries(top).sort((a, b) => b[1] - a[1]).slice(0, 5);
    out.states = await all(D, `SELECT state, COUNT(*) AS n FROM orders WHERE ${live} AND created>=? GROUP BY state ORDER BY n DESC LIMIT 5`, t - 30 * day);
  }
  if (can(u, 'enquiries')) out.enquiries = (await one(D, `SELECT COUNT(*) AS n FROM enquiries WHERE status='new'`)).n;
  if (can(u, 'subscribers')) out.subscribers = await one(D, "SELECT COUNT(*) AS n, SUM(CASE WHEN confirmed>=? THEN 1 ELSE 0 END) AS week FROM subscribers WHERE status='confirmed'", t - 7 * day);
  out.activity = (await all(D, 'SELECT * FROM activity ORDER BY id DESC LIMIT 30')).filter(a => visible(u, a.kind)).slice(0, 8);
  return out;
}

// ---------------- website: an order sent to WhatsApp is also recorded here ----------------
async function publicOrder(context, D) {
  const { request, env } = context;
  if (await limited(request, env, D, 'order', 12)) return json({ error: 'Too many orders from this connection. Please try again later.' }, 429);
  const b = await request.json().catch(() => null);
  if (!b || !/^TV-\d{6}-[A-Z0-9]{4}$/.test(b.id || '')) return json({ error: 'Bad order.' }, 400);
  if (await one(D, 'SELECT id FROM orders WHERE id=?', b.id)) return json({ ok: true });
  const data = await liveData(request, env), P = Object.fromEntries(data.all.map(p => [p.id, p]));
  const items = (Array.isArray(b.items) ? b.items : []).slice(0, 60).map(it => {
    const p = P[S(it.id, 70)], q = Math.max(1, Math.min(99, parseInt(it.q) || 1));
    return p ? { id: p.id, name: p.name, size: S(it.size, 20), q, price: p.price } : null;
  }).filter(Boolean);
  if (!items.length) return json({ error: 'The bag is empty.' }, 400);
  const name = S(b.name, 80), phone = S(b.phone, 30), state = S(b.state, 40), address = S(b.address, 400), email = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(S(b.email, 200)) ? S(b.email, 200).toLowerCase() : '';
  if (!name || phone.replace(/\D/g, '').length < 10 || !state || !address) return json({ error: 'Missing details.' }, 400);
  const st = data.settings, t = now(), sub = items.reduce((a, i) => a + i.price * i.q, 0);
  const code = (st.codes || []).find(c => c.on && c.code === S(b.code, 20).toUpperCase() && t >= Date.parse(c.from) && t < Date.parse(c.until));
  const discount = code ? Math.round(sub * code.percent / 100) : 0;
  const fee = st.delivery ? st.delivery[state] : null, wrap = b.wrap ? (+st.giftWrapFee || 0) : 0;
  const total = sub - discount + (Number.isInteger(fee) ? fee : 0) + wrap;
  const test = b.test ? 1 : 0;
  await run(D, 'INSERT INTO orders(id,created,updated,status,name,phone,state,address,items,subtotal,discount,code,delivery,wrap,total,note,extra,staff_note,test,email) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
    b.id, t, t, 'new', name, phone, state, address, JSON.stringify(items), sub, discount, code ? code.code : '', Number.isInteger(fee) ? fee : null, b.wrap ? 1 : 0, total, S(b.note, 300), S(b.extra, 600), '', test, email);
  await notify(env, context, D, { kind: 'order', title: `${test ? 'Test order' : 'New order'} ${b.id}: ${naira(total)}`, detail: `${name} (${state}), ${items.reduce((a, i) => a + i.q, 0)} item(s): ${items.map(i => `${i.q} × ${i.name}`).join(', ')}.${Number.isInteger(fee) ? '' : ' Delivery fee to confirm.'}`, actor: 'Website', ref: b.id });
  const cm = { ...CUSTOMER_MAIL_DEFAULT, ...(await kvGet(D, 'customer_mail', {})) };
  if (email && cm.received) { const job = customerMail(env, { id: b.id, name, email, state, address, items, subtotal: sub, discount, code: code ? code.code : '', delivery: Number.isInteger(fee) ? fee : null, total }, 'received', st).catch(e => console.log('customer mail', e.message)); if (context.waitUntil) context.waitUntil(job); else await job; }
  return json({ ok: true });
}
async function publicEnquiry(context, D) {
  const { request, env } = context;
  if (await limited(request, env, D, 'enquiry', 8)) return json({ error: 'Too many messages. Please try again later.' }, 429);
  const b = await request.json().catch(() => null);
  if (!b || b.website) return json({ ok: true }); // the hidden "website" field catches bots
  const name = S(b.name, 80), message = S(b.message, 2000);
  if (!name || !message) return json({ error: 'Missing details.' }, 400);
  const r = await run(D, 'INSERT INTO enquiries(created,status,topic,name,contact,message,via,staff_note) VALUES(?,?,?,?,?,?,?,?)', now(), 'new', S(b.topic, 60), name, S(b.contact, 120), message, S(b.via, 20), '');
  await notify(env, context, D, { kind: 'enquiry', title: `New enquiry${b.topic ? ': ' + S(b.topic, 60) : ''}`, detail: `${name}${b.via ? ' (sent by ' + (b.via === 'wa' ? 'WhatsApp' : 'email') + ')' : ''}: ${message.slice(0, 240)}`, actor: 'Website', ref: String(r.meta && r.meta.last_row_id || '') });
  return json({ ok: true });
}
async function publicSubscribe(context, D) {
  const { request, env } = context;
  if (await limited(request, env, D, 'subscribe', 6)) return json({ error: 'Please try again later.' }, 429);
  const b = await request.json().catch(() => null);
  if (!b || b.website) return json({ ok: true }); // the hidden "website" field catches bots
  return F.subscribe(context, D, b);
}
