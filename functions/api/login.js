import { json, safeEqual, configProblem, makeSession, cookie, sameSite } from './_lib.js';
export async function onRequestPost({ request, env }) {
  if (!sameSite(request)) return json({ error: 'Not allowed.' }, 403);
  const problem = configProblem(env);
  if (problem) return json({ error: problem }, 500);
  let body = {};
  try { body = await request.json(); } catch { }
  if (!safeEqual(body.password || '', env.ADMIN_PASSWORD)) {
    await new Promise(r => setTimeout(r, 1500)); // slows down guessing
    return json({ error: 'That password is not right.' }, 401);
  }
  return json({ ok: true }, 200, { 'set-cookie': cookie(await makeSession(env), 43200) });
}
