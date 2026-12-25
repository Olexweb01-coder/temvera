import { json, safeEqual, configProblem, ownerSession, makeSession, cookie, sameSite, db, one, run, hashPw, now } from './_lib.js';
// Owner: leave the email empty and use ADMIN_PASSWORD. Staff: their email and password.
export async function onRequestPost({ request, env }) {
  if (!sameSite(request)) return json({ error: 'Not allowed.' }, 403);
  const problem = configProblem(env);
  if (problem) return json({ error: problem }, 500);
  let b = {};
  try { b = await request.json(); } catch { }
  const email = String(b.email || '').trim().toLowerCase(), pw = String(b.password || '');
  const slow = () => new Promise(r => setTimeout(r, 1200)); // slows down guessing
  if (!email) {
    if (!safeEqual(pw, env.ADMIN_PASSWORD)) { await slow(); return json({ error: 'That password is not right.' }, 401); }
    return json({ ok: true }, 200, { 'set-cookie': cookie(await ownerSession(env), 43200) });
  }
  let D;
  try { D = await db(env); } catch (e) { return json({ error: e.message }, 500); }
  const s = await one(D, 'SELECT * FROM staff WHERE email=?', email);
  if (!s || !s.active || !safeEqual((await hashPw(pw, s.salt)).hash, s.hash)) { await slow(); return json({ error: 'That email or password is not right.' }, 401); }
  await run(D, 'UPDATE staff SET last_login=? WHERE id=?', now(), s.id);
  return json({ ok: true, mustChange: !!s.must_change }, 200, { 'set-cookie': cookie(await makeSession(env, s.id, s.pwv), 43200) });
}
