import { json, authed, can, gh, storeBase, b64ToText, parseData } from './_lib.js';
const EDIT = ['products', 'stock', 'codes', 'delivery', 'popups', 'photos', 'store'];
// Returns the store's current data and the list of photos, straight from GitHub.
export async function onRequestGet({ request, env }) {
  const u = await authed(request, env);
  if (!u) return json({ error: 'Please sign in.' }, 401);
  if (u.mustChange) return json({ error: 'Please set your own password first.' }, 403);
  if (!EDIT.some(p => can(u, p))) return json({ error: 'You do not have access to the store details.' }, 403);
  try {
    const g = gh(env), base = await storeBase(g);
    const ref = await g.call(`/git/ref/heads/${g.branch}`);
    const file = await g.call(`/contents/${base}products.js?ref=${ref.object.sha}`);
    if (!file) return json({ error: `No ${base}products.js in the repo.` }, 500);
    const tree = await g.call(`/git/trees/${ref.object.sha}?recursive=1`);
    const images = tree.tree.filter(t => t.type === 'blob' && t.path.startsWith(base + 'img/') && /\.(jpe?g|png|webp)$/i.test(t.path))
      .map(t => ({ path: t.path.slice(base.length), size: t.size }));
    return json({ base, head: ref.object.sha, data: parseData(b64ToText(file.content)), images, live: base === 'public/' ? '/' : '/shoppreview/' });
  } catch (e) { return json({ error: String(e.message || e) }, 502); }
}
