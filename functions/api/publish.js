import { json, authed, sameSite, gh, storeBase, writeData, checkData } from './_lib.js';
// Saves everything from the admin in ONE commit, so the store rebuilds once.
const OK_PATH = [/^img\/p\/[a-z0-9][a-z0-9-]{0,60}-\d{1,2}\.jpg$/, /^img\/[a-z0-9][a-z0-9-]{0,60}-s\.jpg$/, /^img\/[a-z0-9][a-z0-9_-]{0,80}\.(jpg|jpeg|png|webp)$/];
const KEEP = /^img\/(app-192|app-512|apple-touch|fav-32|icon|wordmark)\./; // brand files the admin never touches
export async function onRequestPost({ request, env }) {
  if (!sameSite(request)) return json({ error: 'Not allowed.' }, 403);
  if (!(await authed(request, env))) return json({ error: 'Please sign in again.' }, 401);
  let body;
  try { body = await request.json(); } catch { return json({ error: 'The upload was cut off. Try again.' }, 400); }
  try {
    checkData(body.data);
    const files = body.files || [], dels = body.deletes || [];
    if (files.length > 150 || dels.length > 300) throw new Error('Too many photos in one publish. Publish in smaller batches.');
    for (const f of files) {
      if (!OK_PATH.some(r => r.test(f.path)) || KEEP.test(f.path)) throw new Error(`Not allowed to write ${f.path}`);
      if (typeof f.b64 !== 'string' || f.b64.length > 4.5e6) throw new Error(`${f.path} is too large (max about 3 MB).`);
    }
    for (const p of dels) if (!(OK_PATH[0].test(p) || OK_PATH[1].test(p))) throw new Error(`Not allowed to delete ${p}`);

    const g = gh(env), base = await storeBase(g);
    const ref = await g.call(`/git/ref/heads/${g.branch}`);
    const head = await g.call(`/git/commits/${ref.object.sha}`);
    const entries = [];
    const dataBlob = await g.call('/git/blobs', { method: 'POST', body: JSON.stringify({ content: writeData(body.data), encoding: 'utf-8' }) });
    entries.push({ path: base + 'products.js', mode: '100644', type: 'blob', sha: dataBlob.sha });
    for (const f of files) {
      const b = await g.call('/git/blobs', { method: 'POST', body: JSON.stringify({ content: f.b64, encoding: 'base64' }) });
      entries.push({ path: base + f.path, mode: '100644', type: 'blob', sha: b.sha });
    }
    if (dels.length) {
      // only delete files that exist, or GitHub refuses the whole tree
      const tree = await g.call(`/git/trees/${head.tree.sha}?recursive=1`);
      const have = new Set(tree.tree.map(t => t.path));
      for (const p of dels) if (have.has(base + p) && !files.some(f => f.path === p)) entries.push({ path: base + p, mode: '100644', type: 'blob', sha: null });
    }
    const tree = await g.call('/git/trees', { method: 'POST', body: JSON.stringify({ base_tree: head.tree.sha, tree: entries }) });
    const msg = (String(body.message || '').slice(0, 120) || 'Store update') + ' (from the TEMVÉRA admin)';
    const commit = await g.call('/git/commits', { method: 'POST', body: JSON.stringify({ message: msg, tree: tree.sha, parents: [ref.object.sha] }) });
    const upd = await g.call(`/git/refs/heads/${g.branch}`, { method: 'PATCH', body: JSON.stringify({ sha: commit.sha, force: false }) });
    if (!upd) throw new Error('GitHub refused the update.');
    return json({ ok: true, commit: commit.sha });
  } catch (e) {
    const m = String(e.message || e);
    return json({ error: /422/.test(m) && /fast forward/i.test(m) ? 'Someone else changed the store at the same moment. Press Publish again.' : m }, 400);
  }
}
