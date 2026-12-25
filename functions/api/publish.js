import { json, authed, can, sameSite, gh, storeBase, b64ToText, parseData, writeData, checkData, db, notify, actorName } from './_lib.js';
// Saves everything from the admin in ONE commit, so the store rebuilds once.
const OK_PATH = [/^img\/p\/[a-z0-9][a-z0-9-]{0,60}-\d{1,2}\.jpg$/, /^img\/[a-z0-9][a-z0-9-]{0,60}-s\.jpg$/, /^img\/pop\/[a-z0-9-]{1,40}\.jpg$/, /^img\/[a-z0-9][a-z0-9_-]{0,80}\.(jpg|jpeg|png|webp)$/];
const KEEP = /^img\/(app-192|app-512|apple-touch|fav-32|icon|wordmark)\./; // brand files the admin never touches
const J = x => JSON.stringify(x);
export async function onRequestPost({ request, env, waitUntil }) {
  if (!sameSite(request)) return json({ error: 'Not allowed.' }, 403);
  const u = await authed(request, env);
  if (!u) return json({ error: 'Please sign in again.' }, 401);
  if (u.mustChange) return json({ error: 'Please set your own password first.' }, 403);
  let body;
  try { body = await request.json(); } catch { return json({ error: 'The upload was cut off. Try again.' }, 400); }
  try {
    const d = body.data;
    checkData(d);
    const files = body.files || [], dels = body.deletes || [];
    if (files.length > 150 || dels.length > 300) throw new Error('Too many photos in one publish. Publish in smaller batches.');
    for (const f of files) {
      if (!OK_PATH.some(r => r.test(f.path)) || KEEP.test(f.path)) throw new Error(`Not allowed to write ${f.path}`);
      if (typeof f.b64 !== 'string' || f.b64.length > 4.5e6) throw new Error(`${f.path} is too large (max about 3 MB).`);
    }
    for (const p of dels) if (!(OK_PATH[0].test(p) || OK_PATH[1].test(p) || OK_PATH[2].test(p))) throw new Error(`Not allowed to delete ${p}`);

    const g = gh(env), base = await storeBase(g);
    const ref = await g.call(`/git/ref/heads/${g.branch}`);
    const cur = parseData(b64ToText((await g.call(`/contents/${base}products.js?ref=${ref.object.sha}`)).content));
    // ---- who may change what ----
    const changed = [], deny = m => { throw new Error(`You do not have access to change ${m}.`); };
    const strip = list => list.map(p => ({ ...p, stock: null }));
    if (J(cur.all) !== J(d.all) || J(cur.rooms) !== J(d.rooms)) {
      if (J(strip(cur.all)) === J(strip(d.all)) && J(cur.rooms) === J(d.rooms)) { if (!can(u, 'stock') && !can(u, 'products')) deny('stock'); changed.push('stock'); }
      else { if (!can(u, 'products')) deny('products'); changed.push('products'); }
    }
    const sec = { delivery: 'delivery', codes: 'codes', popups: 'popups' };
    for (const [k, p] of Object.entries(sec)) if (J(cur.settings[k] || []) !== J(d.settings[k] || [])) { if (!can(u, p)) deny(k === 'codes' ? 'discount codes' : k); changed.push(k); }
    const rest = s => { const o = { ...s }; delete o.delivery; delete o.codes; delete o.popups; return o; };
    if (J(rest(cur.settings)) !== J(rest(d.settings))) { if (!can(u, 'store')) deny('store settings'); changed.push('settings'); }
    for (const f of files.map(f => f.path).concat(dels)) {
      if (/^img\/pop\//.test(f)) { if (!can(u, 'popups')) deny('popup images'); }
      else if (/^img\/p\/|-s\.jpg$/.test(f) && d.all.concat(cur.all).some(p => f.includes('/' + p.id + '-') || f === `img/${p.id}-s.jpg`)) { if (!can(u, 'products')) deny('product photos'); }
      else if (!can(u, 'photos')) deny('site photos');
    }
    const photoN = files.length + dels.length;
    if (!changed.length && !photoN) return json({ ok: true, commit: ref.object.sha, nothing: true });

    const head = await g.call(`/git/commits/${ref.object.sha}`);
    const entries = [];
    const dataBlob = await g.call('/git/blobs', { method: 'POST', body: JSON.stringify({ content: writeData(d), encoding: 'utf-8' }) });
    entries.push({ path: base + 'products.js', mode: '100644', type: 'blob', sha: dataBlob.sha });
    for (const f of files) {
      const b = await g.call('/git/blobs', { method: 'POST', body: JSON.stringify({ content: f.b64, encoding: 'base64' }) });
      entries.push({ path: base + f.path, mode: '100644', type: 'blob', sha: b.sha });
    }
    if (dels.length) {
      const tree = await g.call(`/git/trees/${head.tree.sha}?recursive=1`);
      const have = new Set(tree.tree.map(t => t.path));
      for (const p of dels) if (have.has(base + p) && !files.some(f => f.path === p)) entries.push({ path: base + p, mode: '100644', type: 'blob', sha: null });
    }
    const summary = [...changed, ...(photoN ? [`${photoN} photo change${photoN > 1 ? 's' : ''}`] : [])].join(', ');
    const tree = await g.call('/git/trees', { method: 'POST', body: JSON.stringify({ base_tree: head.tree.sha, tree: entries }) });
    const commit = await g.call('/git/commits', { method: 'POST', body: JSON.stringify({ message: `Store update: ${summary} (by ${actorName(u)} in the TEMVÉRA admin)`, tree: tree.sha, parents: [ref.object.sha] }) });
    const upd = await g.call(`/git/refs/heads/${g.branch}`, { method: 'PATCH', body: JSON.stringify({ sha: commit.sha, force: false }) });
    if (!upd) throw new Error('GitHub refused the update.');
    // ---- alerts: what changed, and anything now running low ----
    if (env.DB) {
      const D = await db(env), ctx = { waitUntil };
      await notify(env, ctx, D, { kind: 'publish', title: `Published by ${actorName(u)}`, detail: `Changed: ${summary}. Live in about 2 minutes.`, actor: actorName(u) });
      const was = Object.fromEntries(cur.all.map(p => [p.id, p.stock]));
      const low = d.all.filter(p => !p.hidden && p.stock != null && p.stock <= d.settings.lowStock && was[p.id] !== p.stock);
      if (low.length) await notify(env, ctx, D, { kind: 'stock', title: `Low stock: ${low.length} piece${low.length > 1 ? 's' : ''}`, detail: low.map(p => `${p.name}: ${p.stock === 0 ? 'sold out' : p.stock + ' left'}`).join('\n'), actor: actorName(u) });
    }
    return json({ ok: true, commit: commit.sha });
  } catch (e) {
    const m = String(e.message || e);
    return json({ error: /422/.test(m) && /fast forward/i.test(m) ? 'Someone else changed the store at the same moment. Press Publish again.' : m }, 400);
  }
}
