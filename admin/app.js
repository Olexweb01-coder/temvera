/* TEMVÉRA Store Manager.
   Orders, enquiries, subscribers and alerts come from the free Cloudflare database (D1).
   Products, prices, codes, delivery fees, popups and photos are files in GitHub, saved with Publish. */
'use strict';
const $ = s => document.querySelector(s);
const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const naira = n => '\u20a6' + Number(n || 0).toLocaleString('en-NG');
const clone = o => JSON.parse(JSON.stringify(o));
const BRAND = /^img\/(app-192|app-512|apple-touch|fav-32|icon|wordmark)\./;
const DRAFT = 'tv_admin_draft';
const EDIT = ['products', 'stock', 'codes', 'delivery', 'popups', 'photos', 'store'];
const STATUSES = [['new', 'New'], ['confirmed', 'Confirmed'], ['paid', 'Paid'], ['shipped', 'Shipped'], ['delivered', 'Delivered'], ['cancelled', 'Cancelled']];
const PERM_LABEL = { orders: 'Orders', customers: 'Customers', enquiries: 'Enquiries', subscribers: 'Email family list', campaigns: 'Newsletters (special-day emails)', products: 'Products and photos', stock: 'Stock levels only', codes: 'Discount codes', delivery: 'Delivery fees', popups: 'Popups and announcements', photos: 'Site photos', store: 'Store settings', activity: 'Activity log' };
const KIND_ICON = { order: '🛍️', status: '📦', enquiry: '💬', subscriber: '✉️', campaign: '📅', stock: '⚠️', publish: '✨', staff: '👤' };
const KIND_LINK = { order: 'orders', status: 'orders', enquiry: 'enquiries', subscriber: 'subscribers', campaign: 'campaigns', stock: 'products', publish: 'activity', staff: 'staff' };

let ME = null, PREFS = null, EMAIL_READY = false;
let S = null, orig = '';
const files = new Map(), dels = new Set();
let view = 'dashboard', lastFeed = 0, unread = 0, counts = {};
const can = p => ME && (ME.role === 'owner' || (ME.perms || []).includes(p));
const canEdit = () => EDIT.some(can);

// ---------- helpers ----------
let tt;
function toast(m, ms = 3200) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), ms); }
function busy(m) { let b = $('#busy'); if (!m) { b && b.remove(); return; } if (!b) { b = document.createElement('div'); b.id = 'busy'; b.className = 'busy'; document.body.appendChild(b); } b.textContent = m; }
async function api(path, opts = {}) {
  const r = await fetch('/api/' + path, { credentials: 'same-origin', ...opts, headers: { 'x-tv': '1', ...(opts.body ? { 'content-type': 'application/json' } : {}) } });
  let j = {}; try { j = await r.json(); } catch { }
  if (r.status === 401 && path !== 'login') { showLogin(); throw new Error(j.error || 'Please sign in.'); }
  if (r.status === 403 && j.mustChange) { showChange(); throw new Error(j.error); }
  if (!r.ok) throw new Error(j.error || `Something went wrong (${r.status}).`);
  return j;
}
const post = (path, body) => api(path, { method: 'POST', body: JSON.stringify(body) });
const ago = t => { const s = (Date.now() - t) / 1000; if (s < 60) return 'just now'; if (s < 3600) return Math.floor(s / 60) + ' min ago'; if (s < 86400) return Math.floor(s / 3600) + ' h ago'; if (s < 7 * 86400) return Math.floor(s / 86400) + ' d ago'; return new Date(t).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' }); };
const when = t => new Date(t).toLocaleString('en-NG', { timeZone: 'Africa/Lagos', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
const slug = t => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'item';
const lagosInput = iso => { const d = new Date(Date.parse(iso) + 3600e3); return isNaN(d) ? '' : d.toISOString().slice(0, 16); };
const fromLagosInput = v => v ? v + ':00+01:00' : '';
const urls = new Map();
const blobURL = b => { if (!urls.has(b)) urls.set(b, URL.createObjectURL(b)); return urls.get(b); };
const imgURL = p => files.has(p) ? blobURL(files.get(p)) : window.__pending && window.__pending.has(p) ? blobURL(window.__pending.get(p)) : (S ? S.live : '/shoppreview/') + p + (S ? '?v=' + S.head.slice(0, 7) : '');
const dirty = () => !!S && (JSON.stringify(S.data) !== orig || files.size || dels.size);
document.addEventListener('click', e => { const b = e.target.closest('[data-eye]'); if (!b) return; const i = document.getElementById(b.dataset.eye), show = i.type === 'password'; i.type = show ? 'text' : 'password'; b.setAttribute('aria-pressed', String(show)); b.setAttribute('aria-label', show ? 'Hide password' : 'Show password'); i.focus(); });
addEventListener('beforeunload', e => { if (files.size || dels.size) { e.preventDefault(); e.returnValue = ''; } });

// chime for new orders and enquiries (plays after you have clicked once on the page)
let AC = null;
addEventListener('pointerdown', () => { if (!AC) try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch { } }, { once: true });
function chime() {
  if (!AC || !PREFS || !PREFS.sound) return;
  const t = AC.currentTime;
  [[880, 0], [1320, .12], [1760, .24]].forEach(([f, d]) => { const o = AC.createOscillator(), g = AC.createGain(); o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0, t + d); g.gain.linearRampToValueAtTime(.18, t + d + .02); g.gain.exponentialRampToValueAtTime(.001, t + d + .6); o.connect(g).connect(AC.destination); o.start(t + d); o.stop(t + d + .65); });
}

// ---------- photos (resized on this device before upload) ----------
async function bitmap(src) {
  const blob = src instanceof Blob ? src : await (await fetch(src, { cache: 'no-store' })).blob();
  try { return await createImageBitmap(blob, { imageOrientation: 'from-image' }); }
  catch { throw new Error('This photo could not be opened. Please use a JPG or PNG photo.'); }
}
async function fit(src, w, h, type = 'image/jpeg', qual = 0.82) {
  const b = await bitmap(src), c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'), s = Math.max(w / b.width, h / b.height), dw = b.width * s, dh = b.height * s;
  if (type === 'image/jpeg') { x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); }
  x.imageSmoothingQuality = 'high'; x.drawImage(b, (w - dw) / 2, (h - dh) / 2, dw, dh);
  return new Promise(r => c.toBlob(r, type, qual));
}
const pickFiles = multiple => new Promise(res => { const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.multiple = multiple; i.onchange = () => res([...i.files]); i.click(); });

// ---------- sign in ----------
function showLogin() { stopPoll(); ['#app', '#change'].forEach(s => $(s).hidden = true); $('#login').hidden = false; setTimeout(() => ($('#em').value ? $('#pw') : $('#em')).focus(), 50); }
function showChange() { ['#app', '#login'].forEach(s => $(s).hidden = true); $('#change').hidden = false; $('#cp0').focus(); }
$('#lf').onsubmit = async e => {
  e.preventDefault(); $('#lerr').textContent = '';
  const btn = e.target.querySelector('button[type=submit]'); btn.disabled = true;
  try { const r = await post('login', { email: $('#em').value.trim(), password: $('#pw').value }); $('#pw').value = ''; $('#pw').type = 'password'; if (r.mustChange) showChange(); else await start(); }
  catch (er) { $('#lerr').textContent = er.message; } finally { btn.disabled = false; }
};
$('#cf').onsubmit = async e => {
  e.preventDefault(); $('#cerr').textContent = '';
  try { await post('me', { action: 'password', current: $('#cp0').value, next: $('#cp1').value }); toast('Password saved. Please sign in with your new password.', 5000); $('#cp0').value = $('#cp1').value = ''; showLogin(); }
  catch (er) { $('#cerr').textContent = er.message; }
};

// ---------- navigation ----------
const I = {
  dashboard: '<path d="M3 13h8V3H3zM13 21h8V11h-8zM3 21h8v-6H3zM13 9h8V3h-8z"/>', orders: '<path d="M6 7h12l-1 13H7z"/><path d="M9 7a3 3 0 0 1 6 0"/>', customers: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5"/><circle cx="17.5" cy="9" r="2.5"/><path d="M16 14.6c2.6.1 4.6 1.9 5.3 4.9"/>',
  enquiries: '<path d="M4 5h16v11H8l-4 4z"/>', subscribers: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>', products: '<path d="M4 7l8-4 8 4v10l-8 4-8-4z"/><path d="M4 7l8 4 8-4M12 11v10"/>',
  codes: '<path d="M20 12l-8 8-9-9V3h8z"/><circle cx="7.5" cy="7.5" r="1.5"/>', delivery: '<path d="M2 6h12v10H2zM14 10h4l3 3v3h-7z"/><circle cx="6" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>', popups: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M8 14h8"/>',
  photos: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 17l-5-5-9 8"/>', staff: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4.4 4.2-7 8-7s7 2.6 8 7"/>', activity: '<path d="M3 12h4l3-8 4 16 3-8h4"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  campaigns: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/><path d="M12 13l1 2 2 .3-1.5 1.4.4 2-1.9-1-1.9 1 .4-2L9 15.3l2-.3z"/>',
  account: '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
};
const NAV = [
  ['Overview', [['dashboard', 'Dashboard', null]]],
  ['Sales', [['orders', 'Orders', 'orders'], ['customers', 'Customers', 'customers'], ['enquiries', 'Enquiries', 'enquiries'], ['subscribers', 'Email family', 'subscribers'], ['campaigns', 'Newsletters', 'campaigns']]],
  ['Catalogue', [['products', 'Products', ['products', 'stock']], ['codes', 'Discount codes', 'codes'], ['delivery', 'Delivery fees', 'delivery']]],
  ['Website', [['popups', 'Popups & announcements', 'popups'], ['photos', 'Site photos', 'photos']]],
  ['Team', [['staff', 'Staff', 'owner'], ['activity', 'Activity', 'activity']]],
  ['You', [['settings', 'Settings', null], ['account', 'My account', null]]],
];
const allowed = p => p === null || (p === 'owner' ? ME.role === 'owner' : Array.isArray(p) ? p.some(can) : can(p));
const TITLES = Object.fromEntries(NAV.flatMap(g => g[1].map(x => [x[0], x[1]])));
function drawNav() {
  $('#nav').innerHTML = NAV.map(([g, items]) => { const v = items.filter(x => allowed(x[2])); return v.length ? `<div class="ng">${g}</div>` + v.map(([id, label]) => `<a class="ni" href="#${id}" data-v="${id}"${id === view ? ' aria-current="page"' : ''}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${I[id]}</svg>${label}${counts[id] ? `<span class="cnt">${counts[id]}</span>` : ''}</a>`).join('') : ''; }).join('');
}
function go() {
  const v = (location.hash.slice(1).split('?')[0]) || 'dashboard', item = NAV.flatMap(g => g[1]).find(x => x[0] === v);
  view = item && allowed(item[2]) ? v : 'dashboard';
  $('#title').textContent = TITLES[view]; document.title = TITLES[view] + ' | TEMVÉRA Store Manager';
  drawNav(); $('#side').classList.remove('open'); $('#scrim').classList.remove('on');
  const m = $('#main'); m.classList.remove('swap'); void m.offsetWidth; m.classList.add('swap');
  render();
}
addEventListener('hashchange', go);
$('#hamb').onclick = () => { $('#side').classList.add('open'); $('#scrim').classList.add('on'); };
$('#scrim').onclick = () => { $('#side').classList.remove('open'); $('#scrim').classList.remove('on'); };
$('#out').onclick = async () => { if (dirty() && !confirm('You have unpublished changes. Sign out anyway? (Details stay saved on this device; new photos do not.)')) return; await post('logout', {}).catch(() => { }); location.hash = ''; location.reload(); };
const qp = k => new URLSearchParams(location.hash.split('?')[1] || '').get(k);

async function render() {
  const fn = { dashboard: rDash, orders: rOrders, customers: rCustomers, enquiries: rEnquiries, subscribers: rSubs, campaigns: rCamps, products: rProducts, codes: rCodes, delivery: rDelivery, popups: rPopups, photos: rPhotos, staff: rStaff, activity: rActivity, settings: rSettings, account: rAccount }[view];
  try { await fn(); } catch (e) { $('#main').innerHTML = `<div class="empty">${esc(e.message)}</div>`; }
}
async function needStore() {
  if (S) return;
  busy('Opening the store…');
  try {
    S = await api('data'); orig = JSON.stringify(S.data);
    let dr = null; try { dr = JSON.parse(localStorage.getItem(DRAFT) || 'null'); } catch { }
    if (dr && JSON.stringify(dr.data) !== orig && confirm(dr.head === S.head ? 'You have unpublished changes from last time. Bring them back?' : 'You have unpublished changes from last time, but the store has changed since. Bring your changes back anyway? (Photos are not kept.)')) S.data = dr.data;
    else localStorage.removeItem(DRAFT);
    $('#pubBox').hidden = false; refreshPending();
  } finally { busy(); }
}
function refreshPending() {
  if (!S) return;
  const n = files.size + dels.size, d = JSON.stringify(S.data) !== orig;
  $('#pend').textContent = !d && !n ? 'All published' : `Unpublished: ${d ? 'store details' : ''}${d && n ? ' + ' : ''}${n ? n + ' photo' + (n > 1 ? 's' : '') : ''}`;
  $('#pubBtn').disabled = !dirty();
  try { if (dirty()) localStorage.setItem(DRAFT, JSON.stringify({ head: S.head, data: S.data })); else localStorage.removeItem(DRAFT); } catch { }
}

// ---------- start ----------
async function start() {
  busy('Opening…');
  try {
    const r = await api('me'); ME = r.user; PREFS = r.prefs; EMAIL_READY = r.emailReady;
    if (ME.mustChange) { busy(); return showChange(); }
    $('#login').hidden = $('#change').hidden = true; $('#app').hidden = false;
    $('#meName').textContent = ME.role === 'owner' ? 'Owner' : ME.name; $('#meRole').textContent = ME.role === 'owner' ? 'Full access' : 'Staff'; $('#av').textContent = ($('#meName').textContent[0] || 'T').toUpperCase();
    if (canEdit()) await needStore().catch(e => toast(e.message, 8000));
    go(); startPoll();
  } catch (e) { if ($('#app').hidden && $('#change').hidden) { showLogin(); if (!/sign in/i.test(e.message)) $('#lerr').textContent = e.message; } }
  finally { busy(); }
}

// ---------- alerts: bell, sound, polling ----------
let pollT = null;
function stopPoll() { clearInterval(pollT); pollT = null; }
function startPoll() { stopPoll(); poll(true); pollT = setInterval(poll, 25000); }
async function poll(first) {
  try {
    const r = await api(`feed?since=${lastFeed}&limit=30`);
    unread = r.unread; drawBell();
    if (r.items.length) {
      const fresh = r.items.filter(a => a.id > lastFeed);
      lastFeed = Math.max(lastFeed, ...r.items.map(a => a.id));
      if (!first && fresh.length) {
        $('#bell').classList.remove('ring'); void $('#bell').offsetWidth; $('#bell').classList.add('ring');
        if (fresh.some(a => a.kind === 'order' || a.kind === 'enquiry')) chime();
        toast(`${KIND_ICON[fresh[0].kind] || '•'} ${fresh[0].title}`, 5000);
        if (['dashboard', 'orders', 'enquiries', 'subscribers', 'activity'].includes(view) && !$('#dlg').open) render();
      }
    }
    if (can('orders') || can('enquiries')) { const d = await api('dashboard'); counts = { orders: d.open || 0, enquiries: d.enquiries || 0 }; drawNav(); }
  } catch { }
}
function drawBell() { const d = $('#unread'); d.hidden = !unread; d.textContent = unread > 99 ? '99+' : unread; }
const feedItem = (a, isNew) => `<a class="fi${isNew ? ' new' : ''}" href="#${KIND_LINK[a.kind] || 'activity'}"><span class="ic">${KIND_ICON[a.kind] || '•'}</span><span><b>${esc(a.title)}</b>${a.detail ? `<p>${esc(a.detail)}</p>` : ''}<time>${ago(a.created)}${a.actor ? ' · ' + esc(a.actor) : ''}</time></span></a>`;
$('#bell').onclick = async () => {
  const p = $('#feedpanel'); p.hidden = !p.hidden; $('#bell').setAttribute('aria-expanded', String(!p.hidden));
  if (p.hidden) return;
  $('#fpList').innerHTML = '<p class="note" style="padding:16px">Loading…</p>';
  try { const r = await api('feed?limit=20'); $('#fpList').innerHTML = r.items.map(a => feedItem(a, a.id > r.seen)).join('') || '<p class="note" style="padding:16px">Nothing yet. New orders, enquiries and changes appear here.</p>'; }
  catch (e) { $('#fpList').innerHTML = `<p class="note" style="padding:16px">${esc(e.message)}</p>`; }
};
$('#markRead').onclick = async () => { await post('feed', { seen: lastFeed }).catch(() => { }); unread = 0; drawBell(); $('#fpList').querySelectorAll('.fi.new').forEach(x => x.classList.remove('new')); };
document.addEventListener('click', e => { const p = $('#feedpanel'); if (!p.hidden && !e.target.closest('#feedpanel,#bell')) { p.hidden = true; $('#bell').setAttribute('aria-expanded', 'false'); } if (e.target.closest('.fi')) p.hidden = true; });

// count-up numbers on the dashboard
function countUp(root) { root.querySelectorAll('[data-n]').forEach(el => { const end = +el.dataset.n, money = el.dataset.money, t0 = performance.now(); const step = t => { const k = Math.min(1, (t - t0) / 900), v = Math.round(end * (1 - Math.pow(1 - k, 3))); el.textContent = money ? naira(v) : v.toLocaleString('en-NG'); if (k < 1) requestAnimationFrame(step); }; requestAnimationFrame(step); }); }

// ---------- dashboard ----------
async function rDash() {
  const d = await api('dashboard'), m = $('#main');
  const low = S ? S.data.all.filter(p => !p.hidden && p.stock != null && p.stock <= S.data.settings.lowStock) : [];
  const hello = new Date().toLocaleString('en-NG', { timeZone: 'Africa/Lagos', hour: 'numeric', hour12: false });
  const greet = +hello < 12 ? 'Good morning' : +hello < 17 ? 'Good afternoon' : 'Good evening';
  let days = '';
  if (d.byDay) {
    const map = Object.fromEntries(d.byDay.map(x => [x.d, x])), today = Math.floor((Date.now() + 3600e3) / 864e5), arr = [];
    for (let i = 13; i >= 0; i--) arr.push(map[today - i] || { d: today - i, n: 0, v: 0 });
    const max = Math.max(1, ...arr.map(x => x.v || 0));
    days = `<div class="panel"><h3>Orders, last 14 days <small class="note" style="margin:0">value</small></h3><div class="chart">${arr.map((x, i) => `<div class="c" title="${new Date(x.d * 864e5).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })}: ${x.n} order(s), ${naira(x.v)}"><div class="b" style="height:${Math.max(2, (x.v || 0) / max * 100)}%;animation-delay:${i * 40}ms"></div><span>${new Date(x.d * 864e5).getUTCDate()}</span></div>`).join('')}</div></div>`;
  }
  m.innerHTML = `<h2>${greet}${ME.role === 'owner' ? '' : ', ' + esc(ME.name.split(' ')[0])}.</h2>
  <div class="tiles">
    ${d.today ? `<a class="tile hot" href="#orders" style="animation-delay:0ms"><small>Today</small><div class="big" data-n="${d.today.v}" data-money="1">₦0</div><div class="sub">${d.today.n} order${d.today.n === 1 ? '' : 's'}</div></a>
    <a class="tile" href="#orders?status=new" style="animation-delay:60ms"><small>To handle</small><div class="big" data-n="${d.open}">0</div><div class="sub">new, confirmed or paid</div></a>
    <a class="tile" href="#orders" style="animation-delay:120ms"><small>Last 7 days</small><div class="big" data-n="${d.week.v}" data-money="1">₦0</div><div class="sub">${d.week.n} orders</div></a>
    <a class="tile" href="#orders" style="animation-delay:180ms"><small>Last 30 days</small><div class="big" data-n="${d.month.v}" data-money="1">₦0</div><div class="sub">${d.month.n} orders</div></a>` : ''}
    ${d.enquiries != null ? `<a class="tile" href="#enquiries" style="animation-delay:240ms"><small>New enquiries</small><div class="big" data-n="${d.enquiries}">0</div><div class="sub">waiting for a reply</div></a>` : ''}
    ${d.subscribers ? `<a class="tile" href="#subscribers" style="animation-delay:300ms"><small>Email family</small><div class="big" data-n="${d.subscribers.n || 0}">0</div><div class="sub">+${d.subscribers.week || 0} this week</div></a>` : ''}
    ${S ? `<a class="tile" href="#products" style="animation-delay:360ms"><small>Low stock</small><div class="big" data-n="${low.length}">0</div><div class="sub">at ${S.data.settings.lowStock} or fewer left</div></a>` : ''}
  </div>
  <div class="grid2"><div>${days}
    ${d.recent ? `<div class="panel"><h3>Latest orders <a class="lnk" href="#orders">All orders</a></h3><div class="list">${d.recent.map(o => `<a class="row" href="#orders?open=${o.id}"><span class="m"><b>${esc(o.name)}</b><small>${o.id} · ${esc(o.state)} · ${ago(o.created)}</small></span><span class="r">${naira(o.total)}<br><span class="st ${o.test ? 'test' : o.status}">${o.test ? 'test' : o.status}</span></span></a>`).join('') || '<p class="note">No orders yet. They appear here the moment a customer sends one on WhatsApp.</p>'}</div></div>` : ''}
  </div><div>
    ${d.top && d.top.length ? `<div class="panel"><h3>Best sellers, 30 days</h3><div class="list">${d.top.map(([n, q]) => `<div class="row" style="cursor:default"><span class="m"><b>${esc(n)}</b></span><span class="r">${q} sold</span></div>`).join('')}</div></div>` : ''}
    ${d.states && d.states.length ? `<div class="panel"><h3>Top states, 30 days</h3><div class="list">${d.states.map(s => `<div class="row" style="cursor:default"><span class="m"><b>${esc(s.state)}</b></span><span class="r">${s.n} order${s.n === 1 ? '' : 's'}</span></div>`).join('')}</div></div>` : ''}
    ${low.length ? `<div class="panel"><h3>Running low <a class="lnk" href="#products?low=1">See all</a></h3><div class="list">${low.slice(0, 6).map(p => `<div class="row" style="cursor:default"><span class="m"><b>${esc(p.name)}</b></span><span class="r"><span class="tag ${p.stock ? 'low' : 'out'}">${p.stock ? p.stock + ' left' : 'Sold out'}</span></span></div>`).join('')}</div></div>` : ''}
    <div class="panel"><h3>Latest activity <a class="lnk" href="#activity">All</a></h3><div class="list">${d.activity.map(a => feedItem(a, false)).join('') || '<p class="note">Nothing yet.</p>'}</div></div>
  </div></div>`;
  countUp(m);
}

// ---------- orders ----------
let OF = 'all', OQ = '';
async function rOrders() {
  const phone = qp('phone'), status = qp('status'); if (status) OF = status;
  const r = await api('orders' + (phone ? `?phone=${encodeURIComponent(phone)}` : '')), list = r.orders;
  const cnt = Object.fromEntries(STATUSES.map(([s]) => [s, list.filter(o => o.status === s && !o.test).length]));
  const show = list.filter(o => (OF === 'all' || (OF === 'test' ? o.test : o.status === OF && !o.test)) && (!OQ || (o.id + o.name + o.phone).toLowerCase().includes(OQ)));
  $('#main').innerHTML = `${phone ? `<p class="note">Showing orders from ${esc(phone)}. <a class="lnk" href="#orders">Show all</a></p>` : ''}
   <p class="note">Every order a customer sends on WhatsApp is recorded here. Confirm it with them on WhatsApp, then move it along: Confirmed, Paid, Shipped, Delivered.</p>
   <div class="chips">${[['all', 'All', list.filter(o => !o.test).length], ...STATUSES.map(([s, l]) => [s, l, cnt[s]]), ['test', 'Test', list.filter(o => o.test).length]].map(([s, l, n]) => `<button class="chip" data-f="${s}" aria-pressed="${OF === s}">${l}<b>${n}</b></button>`).join('')}</div>
   <div class="bar"><input id="oq" type="search" placeholder="Search by name, phone or order number" value="${esc(OQ)}"></div>
   ${show.length ? `<table><thead><tr><th>Order</th><th>Customer</th><th>State</th><th>Total</th><th>Status</th><th>When</th></tr></thead><tbody>${show.map(o => `<tr class="click" data-id="${o.id}"><td><b>${o.id}</b></td><td>${esc(o.name)}<br><small class="note">${esc(o.phone)}</small></td><td>${esc(o.state)}</td><td>${naira(o.total)}</td><td><span class="st ${o.test ? 'test' : o.status}">${o.test ? 'test' : o.status}</span></td><td>${ago(o.created)}</td></tr>`).join('')}</tbody></table>` : '<div class="empty">No orders here yet.</div>'}`;
  $('#main').querySelector('.chips').onclick = e => { const b = e.target.closest('[data-f]'); if (b) { OF = b.dataset.f; if (status) history.replaceState(null, '', '#orders'); rOrders(); } };
  $('#oq').oninput = e => { OQ = e.target.value.toLowerCase(); const p = e.target.selectionStart; rOrders().then(() => { const i = $('#oq'); i.focus(); i.setSelectionRange(p, p); }); };
  const tb = $('#main').querySelector('tbody'); if (tb) tb.onclick = e => { const tr = e.target.closest('tr[data-id]'); if (tr) openOrder(list.find(o => o.id === tr.dataset.id)); };
  const open = qp('open'); if (open) { const o = list.find(x => x.id === open); history.replaceState(null, '', '#orders'); if (o) openOrder(o); }
}
function openOrder(o) {
  const d = $('#dlg'), P = S ? Object.fromEntries(S.data.all.map(p => [p.id, p])) : {};
  const wa = `https://wa.me/${o.phone.replace(/\D/g, '').replace(/^0/, '234')}?text=${encodeURIComponent(`Hello ${o.name.split(' ')[0]}, this is TEMVÉRA about your order ${o.id}. `)}`;
  const stockKey = 'tv_stock_done_' + o.id, stockDone = localStorage.getItem(stockKey);
  const tracked = o.items.filter(i => P[i.id] && P[i.id].stock != null);
  d.innerHTML = `<form method="dialog"><div class="dh"><h3>Order ${o.id} ${o.test ? '<span class="st test">test</span>' : ''}</h3><button class="lnk" value="x">Close</button></div><div class="db">
    <div class="kv"><span>Customer</span><b>${esc(o.name)}</b><span>Phone</span><span style="color:inherit">${esc(o.phone)} &nbsp; <a class="lnk" href="${wa}" target="_blank" rel="noopener">WhatsApp</a> <a class="lnk" href="tel:${esc(o.phone)}">Call</a></span>${o.email ? `<span>Email</span><span style="color:inherit">${esc(o.email)} &nbsp; <a class="lnk" href="mailto:${esc(o.email)}">Write</a></span>` : ''}<span>Deliver to</span><span style="color:inherit">${esc(o.address)}, ${esc(o.state)}</span><span>Placed</span><span style="color:inherit">${when(o.created)}</span>${o.note ? `<span>Gift note</span><span style="color:inherit">${esc(o.note)}</span>` : ''}${o.extra ? `<span>Customer note</span><span style="color:inherit">${esc(o.extra)}</span>` : ''}</div>
    <div class="items">${o.items.map(i => `<div class="it">${P[i.id] ? `<img src="${imgURL('img/' + i.id + '-s.jpg')}" alt="">` : '<img alt="">'}<div class="m"><b>${esc(i.name)}</b><br><small>${i.q} × ${naira(i.price)}${i.size ? ' · size ' + esc(i.size) : ''}</small></div><b>${naira(i.price * i.q)}</b></div>`).join('')}</div>
    <div class="sum"><div><span>Subtotal</span><span>${naira(o.subtotal)}</span></div>${o.discount ? `<div><span>${esc(o.code)}</span><span>−${naira(o.discount)}</span></div>` : ''}<div><span>Delivery</span><span>${o.delivery == null ? 'to confirm' : naira(o.delivery)}</span></div>${o.wrap ? '<div><span>Gift wrap</span><span>yes</span></div>' : ''}<div class="tot"><span>Total</span><span>${naira(o.total)}${o.delivery == null ? ' + delivery' : ''}</span></div></div>
    <label>Status</label><div class="stbtns">${STATUSES.map(([s, l]) => `<button type="button" class="chip" data-s="${s}" aria-pressed="${o.status === s}">${l}</button>`).join('')}</div>${o.email ? '<p class="note" style="margin:-6px 0 0">Changing the status emails the customer, if that status is switched on in Settings, Emails to customers.</p>' : ''}
    <label>Private note for the team<textarea id="onote" rows="2" maxlength="1000">${esc(o.staff_note || '')}</textarea></label>
    ${tracked.length && (can('stock') || can('products')) ? `<div class="panel" style="margin:0"><b>Stock</b><p class="note" style="margin:6px 0 10px">${stockDone ? 'Stock was already reduced for this order on this device.' : 'When the order is confirmed, reduce stock for its pieces. You then Publish to update the shop.'}</p><button type="button" class="btn ghost sm" id="ostock" ${stockDone ? 'disabled' : ''}>Reduce stock: ${tracked.map(i => `${esc(i.name)} −${i.q}`).join(', ')}</button></div>` : ''}
  </div><div class="df"><span></span><button type="button" class="btn" id="osave">Save</button></div></form>`;
  let st = o.status;
  d.querySelector('.stbtns').onclick = e => { const b = e.target.closest('[data-s]'); if (!b) return; st = b.dataset.s; d.querySelectorAll('.stbtns .chip').forEach(x => x.setAttribute('aria-pressed', String(x === b))); };
  d.querySelector('#osave').onclick = async () => { try { const r = await post('orders', { id: o.id, status: st, staff_note: $('#onote').value }); d.close(); toast(r.emailed ? 'Order saved. The customer was emailed.' : r.mailError ? 'Order saved, but the email to the customer failed: ' + r.mailError : 'Order saved.', r.mailError ? 8000 : 3500); render(); } catch (e) { toast(e.message, 6000); } };
  const sb = d.querySelector('#ostock'); if (sb) sb.onclick = () => { for (const i of tracked) { const p = S.data.all.find(x => x.id === i.id); p.stock = Math.max(0, p.stock - i.q); } localStorage.setItem(stockKey, '1'); refreshPending(); sb.disabled = true; toast('Stock reduced. Press Publish to update the shop.'); };
  d.showModal();
}

// ---------- customers ----------
async function rCustomers() {
  const r = await api('customers');
  $('#main').innerHTML = `<p class="note">Built from orders: one line per phone number. Spent counts orders marked Paid, Shipped or Delivered.</p>${r.customers.length ? `<table><thead><tr><th>Customer</th><th>State</th><th>Orders</th><th>Spent</th><th>Last order</th></tr></thead><tbody>${r.customers.map(c => `<tr class="click" data-p="${esc(c.phone)}"><td><b>${esc(c.name)}</b><br><small class="note">${esc(c.phone)}</small></td><td>${esc(c.state)}</td><td>${c.orders}</td><td>${naira(c.spent)}</td><td>${ago(c.last)}</td></tr>`).join('')}</tbody></table>` : '<div class="empty">No customers yet.</div>'}`;
  const tb = $('#main').querySelector('tbody'); if (tb) tb.onclick = e => { const tr = e.target.closest('tr'); if (tr) location.hash = 'orders?phone=' + encodeURIComponent(tr.dataset.p); };
}

// ---------- enquiries ----------
let EF = 'new';
async function rEnquiries() {
  const r = await api('enquiries'), list = r.enquiries.filter(e => EF === 'all' || e.status === EF);
  const n = s => r.enquiries.filter(e => e.status === s).length;
  $('#main').innerHTML = `<p class="note">Messages from the Talk to Us page. The customer also sends them to you on WhatsApp or email, so reply there, then mark them here.</p>
  <div class="chips">${[['new', 'New', n('new')], ['replied', 'Replied', n('replied')], ['closed', 'Closed', n('closed')], ['all', 'All', r.enquiries.length]].map(([s, l, c]) => `<button class="chip" data-f="${s}" aria-pressed="${EF === s}">${l}<b>${c}</b></button>`).join('')}</div>
  ${list.length ? `<div class="panel"><div class="list">${list.map(e => `<button class="row" data-id="${e.id}"><span class="m"><b>${esc(e.name)}${e.topic ? ' · ' + esc(e.topic) : ''}</b><small>${esc(e.message)}</small></span><span class="r">${ago(e.created)}<br><span class="st ${e.status}">${e.status}</span></span></button>`).join('')}</div></div>` : '<div class="empty">Nothing here.</div>'}`;
  $('#main').querySelector('.chips').onclick = e => { const b = e.target.closest('[data-f]'); if (b) { EF = b.dataset.f; rEnquiries(); } };
  const L = $('#main').querySelector('.list'); if (L) L.onclick = ev => { const b = ev.target.closest('[data-id]'); if (!b) return; const e = r.enquiries.find(x => x.id === +b.dataset.id), d = $('#dlg');
    d.innerHTML = `<form method="dialog"><div class="dh"><h3>${esc(e.name)}</h3><button class="lnk" value="x">Close</button></div><div class="db"><div class="kv"><span>About</span><span style="color:inherit">${esc(e.topic || '—')}</span><span>Sent</span><span style="color:inherit">${when(e.created)}${e.via ? ' by ' + (e.via === 'wa' ? 'WhatsApp' : 'email') : ''}</span></div><div class="panel" style="margin:0;white-space:pre-line">${esc(e.message)}</div>
    <label>Status</label><div class="stbtns">${['new', 'replied', 'closed'].map(s => `<button type="button" class="chip" data-s="${s}" aria-pressed="${e.status === s}">${s[0].toUpperCase() + s.slice(1)}</button>`).join('')}</div>
    <label>Private note<textarea id="enote" rows="2">${esc(e.staff_note || '')}</textarea></label></div><div class="df"><span></span><button type="button" class="btn" id="esave">Save</button></div></form>`;
    let st = e.status; d.querySelector('.stbtns').onclick = x => { const b2 = x.target.closest('[data-s]'); if (!b2) return; st = b2.dataset.s; d.querySelectorAll('.stbtns .chip').forEach(y => y.setAttribute('aria-pressed', String(y === b2))); };
    d.querySelector('#esave').onclick = async () => { try { await post('enquiries', { id: e.id, status: st, staff_note: $('#enote').value }); d.close(); toast('Saved.'); rEnquiries(); poll(); } catch (er) { toast(er.message); } };
    d.showModal(); };
}

// ---------- email family (sign-ups) ----------
let SF = 'confirmed', SQ = '';
const SSTAT = { confirmed: 'Member', pending: 'Waiting to confirm', unsubscribed: 'Unsubscribed' };
async function rSubs() {
  const r = await api('subscribers'), L = r.subscribers, st = r.stats || {};
  const n = k => L.filter(x => x.status === k).length;
  const show = L.filter(x => (SF === 'all' || x.status === SF) && (!SQ || [x.email, x.phone, x.name].join(' ').toLowerCase().includes(SQ)));
  const f = r.settings;
  $('#main').innerHTML = `${r.ready ? '' : '<div class="warnbox">Emails to the family cannot go out yet: Resend is not set up in Cloudflare. Sign-ups are still saved.</div>'}
  <p class="note">People who asked to hear from TEMVÉRA: from the sign-up popup, the box at the bottom of every page, or checkout. They join straight away and get a welcome email from us at once. A WhatsApp number is optional.</p>
  <div class="tiles fam">
   <div class="tile"><small>Members by email</small><div class="big" data-n="${st.emails || 0}">0</div><div class="sub">+${st.week || 0} this week</div></div>
   <div class="tile"><small>With a WhatsApp number</small><div class="big" data-n="${st.phones || 0}">0</div><div class="sub">optional on sign-up</div></div>
   <div class="tile"><small>Unsubscribed</small><div class="big" data-n="${st.left || 0}">0</div><div class="sub">never emailed again</div></div>
  </div>
  ${f ? `<div class="panel"><h3>How often we write</h3><p class="note">Every newsletter you plan goes out on its own date, however many fall in one week. These settings cover the emails that go out by themselves.</p>
   <form id="famf" class="famset">
    <label>Usual send time (Lagos)<input name="time" type="time" value="${esc(f.time)}" style="max-width:220px"></label>
    <div class="sw"><span><b>Welcome email</b><br><small class="note">Goes out the moment someone confirms.</small></span><input type="checkbox" name="welcomeOn" ${f.welcomeOn ? 'checked' : ''}></div>
    <label>Welcome gift code in that email (optional, must exist in Discount codes)<input name="welcomeCode" maxlength="20" value="${esc(f.welcomeCode)}" placeholder="FAMILY5" style="text-transform:uppercase"></label>
    <div class="sw"><span><b>"New in the house" emails</b><br><small class="note">Sent by itself when pieces marked New arrive, with their photos.</small></span><input type="checkbox" name="newinOn" ${f.newinOn ? 'checked' : ''}></div>
    <div class="row2"><label>At most once every<select name="newinEvery">${[7, 14, 21, 30].map(d => `<option value="${d}"${f.newinEvery === d ? ' selected' : ''}>${d} days</option>`).join('')}</select></label>
    <label>Only when at least<select name="newinMin">${[1, 2, 3, 4].map(d => `<option value="${d}"${f.newinMin === d ? ' selected' : ''}>${d} new piece${d > 1 ? 's' : ''}</option>`).join('')}</select></label></div>
    <div class="sw"><span><b>"One year with us" email</b><br><small class="note">A thank-you on the day each member has been with us for a year.</small></span><input type="checkbox" name="yearOn" ${f.yearOn ? 'checked' : ''}></div>
    <div class="bar" style="justify-content:flex-end;margin:4px 0 0"><button class="btn">Save</button></div>
   </form></div>` : ''}
  <div class="chips">${[['confirmed', 'Members', n('confirmed')], ['unsubscribed', 'Unsubscribed', n('unsubscribed')], ['all', 'All', L.length]].map(([k, l, c]) => `<button class="chip" data-f="${k}" aria-pressed="${SF === k}">${l}<b>${c}</b></button>`).join('')}</div>
  <div class="bar"><input id="sq" type="search" placeholder="Search by email, number or name" value="${esc(SQ)}"><a class="btn ghost" href="/api/subscribers?csv=1">Download list (CSV)</a></div>
  ${show.length ? `<table><thead><tr><th>Email</th><th>WhatsApp</th><th>From</th><th>Joined</th><th>Status</th><th></th></tr></thead><tbody>${show.map(x => `<tr><td><b>${esc(x.email || '—')}</b>${x.name ? `<br><small class="note">${esc(x.name)}</small>` : ''}</td><td>${x.phone ? `<a class="lnk" href="https://wa.me/${esc(x.phone.replace(/^0/, '234'))}" target="_blank" rel="noopener">${esc(x.phone)}</a>` : '<span class="note">—</span>'}</td><td>${esc(x.source || '')}</td><td>${ago(x.confirmed || x.created)}</td><td><span class="st ${x.status === 'confirmed' ? 'delivered' : x.status === 'pending' ? 'new' : 'cancelled'}">${SSTAT[x.status] || x.status}</span></td><td><button class="lnk" data-del="${x.id}">Remove</button></td></tr>`).join('')}</tbody></table>` : `<div class="empty">${L.length ? 'Nobody here.' : 'No one yet. Sign-ups from the website appear here.'}</div>`}`;
  countUp($('#main'));
  $('#main').querySelector('.chips').onclick = e => { const b = e.target.closest('[data-f]'); if (b) { SF = b.dataset.f; rSubs(); } };
  $('#sq').oninput = e => { SQ = e.target.value.toLowerCase(); const p = e.target.selectionStart; rSubs().then(() => { const i = $('#sq'); i.focus(); i.setSelectionRange(p, p); }); };
  const ff = $('#famf'); if (ff) ff.onsubmit = async e => { e.preventDefault(); const el = ff.elements; try { await post('campaigns', { action: 'settings', settings: { time: el.time.value, welcomeOn: el.welcomeOn.checked, welcomeCode: el.welcomeCode.value, newinOn: el.newinOn.checked, newinEvery: +el.newinEvery.value, newinMin: +el.newinMin.value, yearOn: el.yearOn.checked } }); toast('Saved.'); } catch (er) { toast(er.message, 6000); } };
  const tb = $('#main').querySelector('tbody'); if (tb) tb.onclick = async e => { const b = e.target.closest('[data-del]'); if (!b || !confirm('Remove this person from the family list? They will not get any more newsletters.')) return; try { await post('subscribers', { action: 'delete', id: +b.dataset.del }); rSubs(); } catch (er) { toast(er.message); } };
}

// ---------- newsletters (special days, new in) ----------
const CGROUP = { global: 'Gifting days', nigeria: 'Nigerian days', faith: 'Faith celebrations', temvera: 'TEMVÉRA days', custom: 'Your own' };
const CSTAT = { planned: ['sched', 'Planned'], off: ['off', 'Paused'], ready: ['live', 'Ready to send'], sent: ['delivered', 'Sent'], skipped: ['ended', 'Skipped'], missed: ['ended', 'Missed'] };
const isSent = c => c.status === 'queued' && c.sent_at && c.sent_at <= Date.now() + 120e3;
const lagosDay = () => new Date(Date.now() + 3600e3).toISOString().slice(0, 10);
const dayDiff = d => Math.round((Date.parse(d + 'T00:00:00Z') - Date.parse(lagosDay() + 'T00:00:00Z')) / 864e5);
const nice = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en-NG', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
let CF = 'upcoming', CD = null;
async function rCamps() {
  const r = CD = await api('campaigns'), f = r.settings, today = lagosDay();
  const state = c => c.status === 'planned' && !c.on ? 'off' : c.status === 'queued' ? (isSent(c) ? 'sent' : 'ready') : c.status;
  const L = r.campaigns.filter(c => CF === 'upcoming' ? c.send >= today && !isSent(c) && c.status !== 'skipped' : CF === 'sent' ? isSent(c) || ['skipped', 'missed'].includes(c.status) : c.group === CF);
  const next = r.campaigns.find(c => c.on && (c.status === 'planned' || (c.status === 'queued' && !isSent(c))) && c.send >= today);
  const months = {}; for (const c of L) (months[c.send.slice(0, 7)] = months[c.send.slice(0, 7)] || []).push(c);
  $('#main').innerHTML = `${r.ready ? '' : '<div class="warnbox">Newsletters cannot go out yet: Resend is not set up in Cloudflare.</div>'}${r.cron ? '' : '<div class="warnbox">The weekly sender is not connected yet, so planned emails do not go out by themselves. Follow "Weekly newsletter sender" in the setup guide (CLOUDFLARE.md).</div>'}
  <p class="note">Emails for the days that matter, already written in TEMVÉRA's voice. Each one goes out by itself on its send date and time, to everyone in the Email family, however many fall in the same week. Every Monday you get one alert listing the emails going out in the days ahead, so there is time to change the words, choose the pieces, pause or skip any of them.</p>
  ${next ? `<div class="nextup"><div><small>Next to go out</small><h3>${esc(next.subject)}</h3><p>${esc(next.occasion)} · ${nice(next.send)} at ${esc(next.time)} · to ${r.stats.emails || 0} member${r.stats.emails === 1 ? '' : 's'}</p></div><div class="nu-c"><b data-n="${Math.max(0, dayDiff(next.send))}">0</b><span>day${dayDiff(next.send) === 1 ? '' : 's'}</span></div><button class="btn gold" data-ed="${next.id}">Open</button></div>` : ''}
  <div class="bar cbar"><div class="chips" style="margin:0;flex:1">${[['upcoming', 'Coming up'], ...Object.entries(CGROUP), ['sent', 'Sent and skipped']].map(([k, l]) => `<button class="chip" data-f="${k}" aria-pressed="${CF === k}">${l}</button>`).join('')}</div><button class="btn" id="newCamp">New email</button></div>
  ${L.length ? Object.entries(months).map(([m, list]) => `<div class="cal"><h4>${new Date(m + '-15T12:00:00Z').toLocaleDateString('en-NG', { month: 'long', year: 'numeric', timeZone: 'UTC' })}</h4><div class="panel"><div class="list">${list.map(c => { const [k, l] = CSTAT[state(c)] || ['off', c.status]; const dd = dayDiff(c.send); return `<button class="row cr" data-ed="${c.id}"><span class="cd"><b>${c.send.slice(8)}</b><small>${new Date(c.send + 'T12:00:00Z').toLocaleDateString('en-NG', { weekday: 'short', timeZone: 'UTC' })}</small></span><span class="m"><b>${esc(c.subject)}</b><small>${esc(c.occasion)}${c.day && c.day !== c.send ? ` (on ${nice(c.day).replace(/ \d{4}$/, '')})` : ''} · ${CGROUP[c.group] || 'Your own'}${c.confirm ? ' · <i class="flag">check the date</i>' : ''}</small></span><span class="r">${(c.status === 'planned' || state(c) === 'ready') && c.on && dd >= 0 && dd <= 3 ? `<span class="soon">${dd === 0 ? 'today' : 'in ' + dd + 'd'}</span>` : ''}<span class="st ${k}">${l}</span></span></button>`; }).join('')}</div></div></div>`).join('') : '<div class="empty">Nothing here.</div>'}`;
  countUp($('#main'));
  $('#main').querySelector('.chips').onclick = e => { const b = e.target.closest('[data-f]'); if (b) { CF = b.dataset.f; rCamps(); } };
  $('#main').onclick = e => { const b = e.target.closest('[data-ed]'); if (b) editCamp(r.campaigns.find(c => c.id === b.dataset.ed)); };
  $('#newCamp').onclick = () => { const d = new Date(Date.now() + 3600e3 + 7 * 864e5).toISOString().slice(0, 10); editCamp({ id: '', group: 'custom', occasion: '', day: d, send: d, time: f.time, subject: '', preheader: '', heading: '', body: '', code: '', btn: 'Visit the shop', link: '/shop', products: [], on: 1, status: 'planned' }); };
  const open = qp('open'); if (open) { history.replaceState(null, '', '#campaigns'); const c = r.campaigns.find(x => x.id === open); if (c) editCamp(c); }
}
async function previewHTML(c) {
  const res = await fetch('/api/campaigns', { method: 'POST', credentials: 'same-origin', headers: { 'x-tv': '1', 'content-type': 'application/json' }, body: JSON.stringify({ action: 'preview', campaign: c }) });
  if (!res.ok) { let j = {}; try { j = await res.json(); } catch { } throw new Error(j.error || 'Preview failed.'); }
  return res.text();
}
function editCamp(c0) {
  const c = clone(c0), d = $('#dlg'), locked = isSent(c), P = CD.products, isNew = !c.id;
  c.products = c.products || [];
  d.classList.add('wide');
  d.innerHTML = `<form method="dialog" id="cf"><div class="dh"><h3>${isNew ? 'New email' : esc(c.occasion || 'Email')}</h3><button class="lnk" value="cancel" formnovalidate>Close</button></div><div class="db ced">
   <div class="cform">
    ${locked ? `<div class="okbox">Sent to the family${c.sent_at ? ' on ' + when(c.sent_at) : ''}. It can no longer be changed.</div>` : ''}
    ${c.status === 'queued' && !locked ? `<div class="okbox">Ready: it goes out on ${nice(c.send)} at ${esc(c.time)}. Anything you change and save replaces it.</div>` : ''}
    ${c.confirm ? '<div class="warnbox">This day follows the moon. Check the date when it is announced and move the send date if needed.</div>' : ''}
    <label>Name of the day<input name="occasion" maxlength="80" value="${esc(c.occasion)}" placeholder="Mid-year sale"></label>
    <div class="row2"><label>Send on<input name="send" type="date" value="${esc(c.send)}" required></label><label>At (Lagos time)<input name="time" type="time" value="${esc(c.time)}"></label></div>
    <label>Subject line<input name="subject" maxlength="150" value="${esc(c.subject)}" required></label>
    <label>Preview text <span class="hint">(the grey line inboxes show after the subject)</span><input name="preheader" maxlength="150" value="${esc(c.preheader)}"></label>
    <label>Headline<input name="heading" maxlength="120" value="${esc(c.heading)}" required></label>
    <label>Message <span class="hint">(a blank line starts a new paragraph; the email greets each person by name)</span><textarea name="body" rows="7" maxlength="3000">${esc(c.body)}</textarea></label>
    <div class="row2"><label>Discount code to show (optional)<input name="code" maxlength="20" value="${esc(c.code)}" style="text-transform:uppercase"></label><label>Button text<input name="btn" maxlength="40" value="${esc(c.btn)}"></label></div>
    <label>Button goes to<input name="link" value="${esc(c.link)}" placeholder="/shop or /shop#fragrance"></label>
    <div><label>Pieces to show (up to 4) <span class="hint">None chosen: the newest pieces are shown.</span></label><input id="pq" type="search" placeholder="Search pieces" style="margin:6px 0"><div class="picks" id="picks"></div></div>
    <label class="chk"><input type="checkbox" name="on" ${c.on ? 'checked' : ''}> Send this email</label>
    <div class="testrow"><input id="tto" type="email" placeholder="Your email for a test" value="${esc(localStorage.getItem('tv_test_to') || '')}"><button type="button" class="btn ghost sm" id="ctest">Send me a test</button></div>
   </div>
   <div class="cprev"><div class="ph"><span>Preview</span><span class="hint" id="pvst"></span></div><div class="pin"><div class="inbox"><b>TEMVÉRA</b><span id="ib"></span></div><iframe id="cpv" title="Email preview" sandbox=""></iframe></div></div>
  </div><div class="df">${locked || isNew ? '<span></span>' : `<span style="display:flex;gap:8px;flex-wrap:wrap">${c.status === 'skipped' || c.status === 'missed' ? '<button type="button" class="btn ghost" id="crest">Put back on the calendar</button>' : '<button type="button" class="btn ghost" id="cskip">Skip this one</button>'}${c.group === 'custom' ? '<button type="button" class="btn danger" id="cdel">Delete</button>' : ''}<button type="button" class="btn ghost" id="cnow">Send now</button></span>`}${locked ? '' : '<button class="btn" value="save">Save</button>'}</div></form>`;
  const f = d.querySelector('#cf'), el = f.elements;
  if (locked) f.querySelectorAll('input,textarea,select').forEach(x => { if (x.id !== 'tto') x.disabled = true; });
  const val = () => ({ ...c, occasion: el.occasion.value, send: el.send.value, day: c.group === 'custom' ? el.send.value : c.day, time: el.time.value, subject: el.subject.value, preheader: el.preheader.value, heading: el.heading.value, body: el.body.value, code: el.code.value.toUpperCase(), btn: el.btn.value, link: el.link.value, products: c.products, on: el.on.checked ? 1 : 0 });
  const drawPicks = () => {
    const q = $('#pq').value.toLowerCase(), list = P.filter(p => c.products.includes(p.id) || !q || p.name.toLowerCase().includes(q)).sort((a, b) => c.products.includes(b.id) - c.products.includes(a.id) || b.isNew - a.isNew).slice(0, 24);
    $('#picks').innerHTML = list.map(p => `<label class="pick${c.products.includes(p.id) ? ' on' : ''}"><input type="checkbox" value="${p.id}" ${c.products.includes(p.id) ? 'checked' : ''} ${locked ? 'disabled' : ''}><img src="${imgURL('img/' + p.id + '-s.jpg')}" alt=""><span>${esc(p.name)}<small>${naira(p.price)}${p.isNew ? ' · new' : ''}</small></span></label>`).join('') || '<p class="note">No pieces found.</p>';
  };
  let pt; const refresh = () => { clearTimeout(pt); $('#pvst').textContent = 'updating…'; pt = setTimeout(async () => { const v = val(); $('#ib').innerHTML = `<b>${esc(v.subject || 'Subject')}</b> ${esc(v.preheader)}`; try { $('#cpv').srcdoc = await previewHTML(v); $('#pvst').textContent = 'as a member will see it'; } catch (e) { $('#pvst').textContent = e.message; } }, 350); };
  $('#pq').oninput = drawPicks;
  $('#picks').onchange = e => { const id = e.target.value; if (e.target.checked) { if (c.products.length >= 4) { e.target.checked = false; toast('Up to 4 pieces.'); return; } c.products.push(id); } else c.products = c.products.filter(x => x !== id); drawPicks(); refresh(); };
  f.oninput = e => { if (e.target.id !== 'pq' && e.target.id !== 'tto') refresh(); };
  drawPicks(); refresh();
  d.querySelector('#ctest').onclick = async () => { const to = $('#tto').value.trim(); localStorage.setItem('tv_test_to', to); try { busy('Sending a test…'); await post('campaigns', { action: 'test', campaign: val(), to }); toast('Test sent to ' + to + '.'); } catch (e) { toast(e.message, 6000); } finally { busy(); } };
  const act = async (a, msg, ask) => { if (ask && !confirm(ask)) return; try { busy('One moment…'); await post('campaigns', { action: a, id: c.id }); d.close(); toast(msg); rCamps(); } catch (e) { toast(e.message, 6000); } finally { busy(); } };
  const b = id => d.querySelector(id);
  b('#cskip') && (b('#cskip').onclick = () => act('skip', 'Skipped. It will not go out.', 'Skip this email? It will not go out this time.'));
  b('#crest') && (b('#crest').onclick = async () => { await act('restore', 'Back on the calendar.'); });
  b('#cdel') && (b('#cdel').onclick = () => act('delete', 'Deleted.', 'Delete this email?'));
  b('#cnow') && (b('#cnow').onclick = async () => { if (!confirm(`Send "${el.subject.value}" to the whole family now?`)) return; try { busy('Sending…'); await post('campaigns', { action: 'save', campaign: val() }); await post('campaigns', { action: 'sendnow', id: c.id }); d.close(); toast('Sent to the family.'); rCamps(); } catch (e) { toast(e.message, 7000); } finally { busy(); } });
  f.onsubmit = async e => { if (e.submitter && e.submitter.value === 'cancel') return; e.preventDefault(); try { await post('campaigns', { action: 'save', campaign: val() }); d.close(); toast('Saved.'); rCamps(); } catch (er) { toast(er.message, 6000); } };
  d.addEventListener('close', () => d.classList.remove('wide'), { once: true });
  d.showModal();
}

// ---------- products ----------
let q = '', roomF = '', lowF = false;
const roomName = id => (S.data.rooms.find(r => r[0] === id) || [, id])[1];
async function rProducts() {
  await needStore(); if (qp('low')) lowF = true;
  const all = S.data.all, lim = S.data.settings.lowStock;
  const list = all.filter(p => (!roomF || p.room === roomF) && (!lowF || (p.stock != null && p.stock <= lim)) && (!q || (p.name + ' ' + roomName(p.room)).toLowerCase().includes(q)));
  $('#main').innerHTML = `<div class="bar"><input id="q" type="search" placeholder="Search products" value="${esc(q)}"><select id="rf"><option value="">All rooms</option>${S.data.rooms.map(r => `<option value="${r[0]}"${r[0] === roomF ? ' selected' : ''}>${esc(r[1])}</option>`).join('')}</select><button class="chip" id="lowF" aria-pressed="${lowF}">Low stock</button>${can('products') ? '<button class="btn" id="addP">Add a product</button>' : ''}</div>
   <p class="note">${all.length} products. The order here is the order in the shop (New pieces show first). ${can('products') ? 'Tap a product to edit it.' : 'You can change stock levels.'}</p>
   <div class="plist">${list.map((p, i) => `<button class="pc" data-id="${p.id}" style="--i:${i}"><span class="imw"><img src="${imgURL('img/' + p.id + '-s.jpg')}" alt="" loading="lazy"></span><span class="i"><b>${esc(p.name)}</b><span>${naira(p.price)}${p.was ? ` <s style="color:var(--soft)">${naira(p.was)}</s>` : ''}</span><span>${p.stock === 0 ? '<span class="tag out">Sold out</span>' : p.stock != null ? `<span class="tag${p.stock <= lim ? ' low' : ''}">${p.stock} left</span>` : ''}${p.hidden ? '<span class="tag hid">Hidden</span>' : ''}${p.isNew ? '<span class="tag new">New</span>' : ''}<span style="color:var(--soft);font-size:12px">${esc(roomName(p.room))}</span></span></span></button>`).join('') || '<p>No products match.</p>'}</div>`;
  $('#q').oninput = e => { q = e.target.value.toLowerCase(); const pos = e.target.selectionStart; rProducts().then(() => { const i = $('#q'); i.focus(); i.setSelectionRange(pos, pos); }); };
  $('#rf').onchange = e => { roomF = e.target.value; rProducts(); };
  $('#lowF').onclick = () => { lowF = !lowF; history.replaceState(null, '', '#products'); rProducts(); };
  if ($('#addP')) $('#addP').onclick = () => editProduct(null);
  $('#main').querySelector('.plist').onclick = e => { const b = e.target.closest('.pc'); if (b) (can('products') ? editProduct : editStock)(b.dataset.id); };
}
function editStock(id) {
  const p = S.data.all.find(x => x.id === id), d = $('#dlg');
  d.innerHTML = `<form method="dialog"><div class="dh"><h3>${esc(p.name)}</h3><button class="lnk" value="x">Close</button></div><div class="db"><label>Stock (empty if you don't count it; 0 = sold out)<input id="stk" type="number" min="0" step="1" value="${p.stock ?? ''}"></label></div><div class="df"><span></span><button type="button" class="btn" id="stkS">Save</button></div></form>`;
  d.querySelector('#stkS').onclick = () => { const v = $('#stk').value.trim(); p.stock = v === '' ? null : Math.max(0, Math.round(+v)); d.close(); rProducts(); refreshPending(); toast('Saved. Press Publish when ready.'); };
  d.showModal();
}
function editProduct(id) {
  const isNew = !id;
  const p = isNew ? { id: '', room: S.data.rooms[0][0], name: '', price: 0, was: null, line: '', detail: '', sizes: [], isNew: 1, stock: null, hidden: 0, photos: 0 } : clone(S.data.all.find(x => x.id === id));
  let slots = [];
  if (!isNew) {
    if (p.photos > 0) for (let i = 1; i <= p.photos; i++) { const path = `img/p/${p.id}-${i}.jpg`; slots.push({ src: imgURL(path), get: () => files.get(path) || imgURL(path) }); }
    else slots.push({ src: imgURL(`img/${p.id}-s.jpg`), get: () => files.get(`img/${p.id}-s.jpg`) || imgURL(`img/${p.id}-s.jpg`) });
  }
  let photosChanged = false;
  const d = $('#dlg'), F = ['name', 'room', 'price', 'was', 'stock', 'line', 'detail', 'sizes'];
  const keep = () => { const f = d.querySelector('#pf'); if (!f) return; F.forEach(k => p['_' + k] = f.elements[k].value); p._isNew = f.elements.isNew.checked; p._hidden = f.elements.hidden.checked; };
  const draw = () => {
    d.innerHTML = `<form method="dialog" id="pf"><div class="dh"><h3>${isNew ? 'Add a product' : 'Edit product'}</h3><button class="lnk" value="cancel" formnovalidate>Close</button></div>
    <div class="db">
      <div><label>Photos</label><p class="note" style="margin:6px 0 8px">Up to 6. The first one shows in the shop. Photos are cropped to portrait (3:4).</p>
      <div class="ph" id="ph">${slots.map((s, i) => `<div class="slot"><img src="${s.src}" alt="">${i ? '' : '<span class="first">Main</span>'}<div class="acts"><button type="button" data-mv="${i}" ${i ? '' : 'disabled'} aria-label="Move earlier">&lsaquo;</button><button type="button" data-rm="${i}">Remove</button></div></div>`).join('')}${slots.length < 6 ? '<button type="button" class="add" id="addPh">+ Add photos</button>' : ''}</div></div>
      <label>Name<input name="name" required maxlength="120" value="${esc(p.name)}"></label>
      <div class="row2"><label>Room<select name="room">${S.data.rooms.map(r => `<option value="${r[0]}"${r[0] === p.room ? ' selected' : ''}>${esc(r[1])}</option>`).join('')}</select></label>
      <label>Price (₦)<input name="price" type="number" min="1" step="1" inputmode="numeric" required value="${p.price || ''}"></label></div>
      <div class="row2"><label>Old price, to show a sale (optional)<input name="was" type="number" min="1" step="1" inputmode="numeric" value="${p.was || ''}"></label>
      <label>Stock (empty if you don't count it; 0 = sold out)<input name="stock" type="number" min="0" step="1" inputmode="numeric" value="${p.stock ?? ''}"></label></div>
      <label>Short line (shows under the name)<input name="line" maxlength="140" value="${esc(p.line)}"></label>
      <label>Details<textarea name="detail" rows="4" maxlength="1200">${esc(p.detail)}</textarea></label>
      <label>Sizes, separated by commas (empty if none)<input name="sizes" value="${esc((p.sizes || []).join(', '))}" placeholder="S, M, L, XL"></label>
      <label class="chk"><input type="checkbox" name="isNew" ${p.isNew ? 'checked' : ''}> Mark as New</label>
      <label class="chk"><input type="checkbox" name="hidden" ${p.hidden ? 'checked' : ''}> Hide from the shop</label>
    </div>
    <div class="df">${isNew ? '<span></span>' : '<button type="button" class="btn danger" id="delP">Delete</button>'}<div style="display:flex;gap:10px"><button type="button" class="btn ghost" id="upP" ${isNew ? 'hidden' : ''}>Move up</button><button class="btn" value="save" id="saveP">Save</button></div></div></form>`;
    if (p._name !== undefined) { const f = d.querySelector('#pf'); F.forEach(k => f.elements[k].value = p['_' + k]); f.elements.isNew.checked = p._isNew; f.elements.hidden.checked = p._hidden; }
    d.querySelector('#ph').onclick = async e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.id === 'addPh') {
        const fs = (await pickFiles(true)).slice(0, 6 - slots.length); if (!fs.length) return;
        busy('Preparing photos…');
        try { for (const f of fs) { const large = await fit(f, 1200, 1600); slots.push({ src: URL.createObjectURL(large), get: () => large }); } photosChanged = true; }
        catch (er) { toast(er.message, 6000); } finally { busy(); }
      } else if (b.dataset.rm) { slots.splice(+b.dataset.rm, 1); photosChanged = true; }
      else if (b.dataset.mv) { const i = +b.dataset.mv; [slots[i - 1], slots[i]] = [slots[i], slots[i - 1]]; photosChanged = true; }
      keep(); draw();
    };
    const del = d.querySelector('#delP');
    if (del) del.onclick = () => {
      if (!confirm(`Delete "${p.name}" from the store? Its photos are removed when you publish.`)) return;
      S.data.all = S.data.all.filter(x => x.id !== p.id);
      for (let i = 1; i <= 8; i++) { const pa = `img/p/${p.id}-${i}.jpg`; files.delete(pa); dels.add(pa); }
      files.delete(`img/${p.id}-s.jpg`); dels.add(`img/${p.id}-s.jpg`);
      d.close(); render(); refreshPending(); toast('Deleted. Publish to remove it from the shop.');
    };
    const up = d.querySelector('#upP');
    if (up) up.onclick = () => { const i = S.data.all.findIndex(x => x.id === p.id); if (i > 0) { [S.data.all[i - 1], S.data.all[i]] = [S.data.all[i], S.data.all[i - 1]]; render(); refreshPending(); toast('Moved up one place.'); } };
    d.querySelector('#pf').onsubmit = async e => {
      if (e.submitter && e.submitter.value === 'cancel') return;
      e.preventDefault();
      const f = e.target, v = k => f.elements[k].value.trim(), int = k => v(k) === '' ? null : Math.round(+v(k));
      if (!v('name')) return toast('Please give the product a name.');
      if (!(int('price') > 0)) return toast('Please enter a price.');
      if (!slots.length) return toast('Please add at least one photo.');
      const was = int('was');
      Object.assign(p, { name: v('name'), room: v('room'), price: int('price'), was: was && was > int('price') ? was : null, stock: int('stock'), line: v('line'), detail: v('detail'), sizes: v('sizes') ? v('sizes').split(',').map(s => s.trim()).filter(Boolean).slice(0, 20) : [], isNew: f.elements.isNew.checked ? 1 : 0, hidden: f.elements.hidden.checked ? 1 : 0 });
      Object.keys(p).filter(k => k.startsWith('_')).forEach(k => delete p[k]);
      if (isNew) { let base = slug(p.name), id2 = base, n = 2; while (S.data.all.some(x => x.id === id2)) id2 = `${base}-${n++}`; p.id = id2; }
      if (photosChanged || isNew) {
        busy('Saving photos…');
        try {
          const big = [];
          for (const s of slots) big.push(await fit(await s.get(), 1200, 1600));
          const card = await fit(big[0], 700, 933);
          for (let i = 1; i <= Math.max(p.photos, 8); i++) { const pa = `img/p/${p.id}-${i}.jpg`; if (i <= big.length) { files.set(pa, big[i - 1]); dels.delete(pa); } else { files.delete(pa); if (i <= p.photos) dels.add(pa); } }
          files.set(`img/${p.id}-s.jpg`, card); dels.delete(`img/${p.id}-s.jpg`);
          p.photos = big.length;
        } catch (er) { busy(); return toast(er.message, 6000); }
        busy();
      }
      if (isNew) S.data.all.unshift(p); else S.data.all[S.data.all.findIndex(x => x.id === p.id)] = p;
      d.close(); render(); refreshPending(); toast('Saved. Press Publish when you are ready.');
    };
  };
  draw(); d.showModal();
}

// ---------- discount codes ----------
async function rCodes() {
  await needStore(); const C = S.data.settings.codes;
  $('#main').innerHTML = `<p class="note">Times are Lagos time. A code works from its start until its end, only while "On" is ticked. TEMVERA10 is filled in automatically at checkout while it is active.</p>
   <table><thead><tr><th>Code</th><th>% off</th><th>Starts</th><th>Ends</th><th>On</th><th></th></tr></thead><tbody>${C.map((c, i) => `<tr data-i="${i}"><td><input data-k="code" value="${esc(c.code)}" style="text-transform:uppercase"></td><td><input data-k="percent" type="number" min="1" max="90" value="${c.percent}" style="max-width:80px"></td><td><input data-k="from" type="datetime-local" value="${lagosInput(c.from)}"></td><td><input data-k="until" type="datetime-local" value="${lagosInput(c.until)}"></td><td><input data-k="on" type="checkbox" ${c.on ? 'checked' : ''} style="width:20px;height:20px"></td><td><button class="lnk" data-del="${i}">Remove</button></td></tr>`).join('')}</tbody></table>
   <p><button class="btn ghost" id="addC">Add a code</button></p>`;
  const tb = $('#main').querySelector('tbody');
  tb.oninput = tb.onchange = e => { const i = e.target, tr = i.closest('tr'); if (!tr || !i.dataset.k) return; const c = C[+tr.dataset.i], k = i.dataset.k; c[k] = k === 'code' ? i.value.toUpperCase().replace(/[^A-Z0-9]/g, '') : k === 'percent' ? +i.value : k === 'on' ? (i.checked ? 1 : 0) : fromLagosInput(i.value); refreshPending(); };
  tb.onclick = e => { const b = e.target.closest('[data-del]'); if (!b || !confirm('Remove this code?')) return; C.splice(+b.dataset.del, 1); rCodes(); refreshPending(); };
  $('#addC').onclick = () => { const n = new Date(Date.now() + 3600e3).toISOString().slice(0, 16); C.push({ code: 'NEWCODE', percent: 10, from: fromLagosInput(n), until: fromLagosInput(new Date(Date.now() + 3600e3 + 30 * 864e5).toISOString().slice(0, 16)), on: 0 }); rCodes(); refreshPending(); };
}

// ---------- delivery ----------
async function rDelivery() {
  await needStore(); const D = S.data.settings.delivery;
  $('#main').innerHTML = `<p class="note">The fee is added at checkout when the customer picks their state. Leave a state empty and checkout says "we confirm on WhatsApp". Enter 0 for free delivery.</p>
   <div class="bar"><input id="all" type="number" min="0" step="1" placeholder="Fee for every empty state (₦)"><button class="btn ghost" id="fill">Fill empty states</button></div>
   <table><thead><tr><th>State</th><th>Fee (₦)</th></tr></thead><tbody>${Object.keys(D).map(k => `<tr><td>${esc(k)}</td><td><input type="number" min="0" step="1" inputmode="numeric" data-s="${esc(k)}" value="${D[k] ?? ''}" placeholder="Confirm on WhatsApp"></td></tr>`).join('')}</tbody></table>`;
  $('#main').querySelector('tbody').oninput = e => { const i = e.target; if (!i.dataset.s) return; D[i.dataset.s] = i.value === '' ? null : Math.max(0, Math.round(+i.value)); refreshPending(); };
  $('#fill').onclick = () => { const v = $('#all').value; if (v === '') return toast('Type a fee first.'); for (const k in D) if (D[k] == null) D[k] = Math.max(0, Math.round(+v)); rDelivery(); refreshPending(); };
}

// ---------- popups & announcements ----------
const PTYPE = { center: 'Centre popup', bar: 'Top announcement bar', corner: 'Corner slide-in', signup: 'Email/phone sign-up' };
const PAGES = [['all', 'Every page'], ['home', 'Home'], ['shop', 'Shop'], ['story', 'Our Story'], ['journal', 'Journal'], ['talk', 'Talk to Us']];
const pstate = p => { const t = Date.now(); return !p.on ? ['off', 'Off'] : t < Date.parse(p.from) ? ['sched', 'Scheduled'] : t >= Date.parse(p.until) ? ['ended', 'Ended'] : ['live', 'Live now']; };
async function rPopups() {
  await needStore(); const L = S.data.settings.popups;
  $('#main').innerHTML = `<div class="bar"><p class="note" style="margin:0;flex:1">Announcements on the website: sales, Black Friday, new arrivals, sign-ups. Each runs between its start and end date, on the pages you choose. Changes go live when you Publish.</p><button class="btn" id="addPop">New popup</button></div>
  ${L.length ? `<div class="panel"><div class="list">${L.map((p, i) => { const [c, l] = pstate(p); return `<button class="row" data-i="${i}"><span class="m"><b>${esc(p.title || '(no title)')}</b><small>${PTYPE[p.type]} · ${when(p.from)} to ${when(p.until)} · ${(p.pages || ['all']).map(x => (PAGES.find(y => y[0] === x) || [, x])[1]).join(', ')}</small></span><span class="r"><span class="st ${c}">${l}</span></span></button>`; }).join('')}</div></div>` : '<div class="empty">No popups yet. Create one for your next announcement.</div>'}`;
  $('#addPop').onclick = () => editPopup(-1);
  const li = $('#main').querySelector('.list'); if (li) li.onclick = e => { const b = e.target.closest('[data-i]'); if (b) editPopup(+b.dataset.i); };
}
function editPopup(i) {
  const L = S.data.settings.popups, isNew = i < 0, n = new Date(Date.now() + 3600e3).toISOString().slice(0, 16);
  const p = isNew ? { id: 'p' + Date.now().toString(36), type: 'center', on: 1, title: '', kicker: '', text: '', btn: 'Shop now', link: 'shop.html', code: '', theme: 'dark', pages: ['all'], from: fromLagosInput(n), until: fromLagosInput(new Date(Date.now() + 3600e3 + 7 * 864e5).toISOString().slice(0, 16)), freq: 'daily', delay: 4, countTo: '', img: '', ask: 'both', thanks: '' } : clone(L[i]);
  let newImg = null;
  const d = $('#dlg');
  d.innerHTML = `<form method="dialog" id="popf"><div class="dh"><h3>${isNew ? 'New popup' : 'Edit popup'}</h3><button class="lnk" value="cancel" formnovalidate>Close</button></div><div class="db">
   <div class="row2"><label>Type<select name="type">${Object.entries(PTYPE).map(([k, v]) => `<option value="${k}"${p.type === k ? ' selected' : ''}>${v}</option>`).join('')}</select></label>
   <label>Look<select name="theme">${[['dark', 'Dark and gold'], ['light', 'Light'], ['gold', 'Gold']].map(([k, v]) => `<option value="${k}"${p.theme === k ? ' selected' : ''}>${v}</option>`).join('')}</select></label></div>
   <div class="pv" id="pv"></div>
   <label data-for="center signup corner">Small line above the title (optional)<input name="kicker" maxlength="60" value="${esc(p.kicker || '')}" placeholder="BLACK FRIDAY"></label>
   <label>Title<input name="title" maxlength="120" value="${esc(p.title)}" placeholder="Up to 30% off this weekend"></label>
   <label>Text (optional)<textarea name="text" rows="2" maxlength="400">${esc(p.text)}</textarea></label>
   <div class="row2"><label>Button text (optional)<input name="btn" maxlength="40" value="${esc(p.btn)}"></label><label data-for="center bar corner">Button goes to<input name="link" value="${esc(p.link)}" placeholder="shop.html or https://…"></label></div>
   <div class="row2"><label>Discount code to show (optional)<input name="code" maxlength="20" value="${esc(p.code)}" style="text-transform:uppercase"></label><label data-for="bar">Countdown to (optional, Lagos time)<input name="countTo" type="datetime-local" value="${p.countTo ? lagosInput(p.countTo) : ''}"></label></div>
   <div data-for="signup" class="row2"><label>Ask for<select name="ask">${[['both', 'Email, WhatsApp number optional'], ['email', 'Email only'], ['phone', 'WhatsApp number only']].map(([k, v]) => `<option value="${k}"${p.ask === k ? ' selected' : ''}>${v}</option>`).join('')}</select></label><label>Thank-you message<input name="thanks" maxlength="200" value="${esc(p.thanks || '')}" placeholder="You are on the list. Here is your code:"></label></div>
   <div data-for="center signup corner"><label>Picture (optional)</label><div style="display:flex;gap:10px;align-items:center;margin-top:6px"><button type="button" class="btn ghost sm" id="popImg">${p.img ? 'Replace picture' : 'Add picture'}</button>${p.img ? '<button type="button" class="lnk" id="popImgX">Remove picture</button>' : ''}</div></div>
   <div class="row2"><label>Starts (Lagos time)<input name="from" type="datetime-local" value="${lagosInput(p.from)}"></label><label>Ends (Lagos time)<input name="until" type="datetime-local" value="${lagosInput(p.until)}"></label></div>
   <div><label>Show on</label><div class="perms" style="margin-top:6px">${PAGES.map(([k, v]) => `<label class="chk"><input type="checkbox" name="pg" value="${k}" ${(p.pages || []).includes(k) ? 'checked' : ''}> ${v}</label>`).join('')}</div></div>
   <div class="row2"><label data-for="center signup corner">How often each visitor sees it<select name="freq">${[['once', 'Once only'], ['daily', 'Once a day'], ['session', 'Once per visit'], ['every', 'Every page view']].map(([k, v]) => `<option value="${k}"${p.freq === k ? ' selected' : ''}>${v}</option>`).join('')}</select></label><label data-for="center signup corner">Appears after (seconds)<input name="delay" type="number" min="0" max="60" value="${p.delay ?? 4}"></label></div>
   <label data-for="signup">When it appears<select name="trigger"><option value="delay"${p.trigger !== 'exit' ? ' selected' : ''}>After the seconds above</option><option value="exit"${p.trigger === 'exit' ? ' selected' : ''}>When they are about to leave (after browsing for the seconds above)</option></select><span class="hint">On a computer: when the mouse heads for the close button or address bar. On a phone: when they swipe quickly back up the page. People who have already joined never see it.</span></label>
   <label class="chk"><input type="checkbox" name="on" ${p.on ? 'checked' : ''}> Turned on</label>
  </div><div class="df">${isNew ? '<span></span>' : '<button type="button" class="btn danger" id="popDel">Delete</button>'}<button class="btn" value="save">Save</button></div></form>`;
  const f = d.querySelector('#popf'), v = k => f.elements[k] ? f.elements[k].value : '';
  const imgSrc = () => newImg ? blobURL(newImg) : p.img ? imgURL(p.img) : '';
  const sync = () => {
    const t = v('type'); d.querySelectorAll('[data-for]').forEach(x => x.hidden = !x.dataset.for.split(' ').includes(t));
    const th = 't-' + v('theme'), code = v('code').toUpperCase(), im = imgSrc();
    $('#pv').innerHTML = t === 'bar' ? `<div class="barp ${th}"><b>${esc(v('title') || 'Your announcement')}</b> ${esc(v('text'))} ${v('countTo') ? '<b>02d 10:24:33</b>' : ''} ${code ? `<span class="pcode">${esc(code)}</span>` : ''} ${v('btn') ? `<u>${esc(v('btn'))} ›</u>` : ''}</div>`
      : `<div class="card-p ${th}${im && t !== 'corner' ? ' img' : ''}" style="${t === 'corner' ? 'max-width:330px' : ''}">${im ? `<div class="pi" style="background-image:url('${im}')"></div>` : ''}<div class="pb">${v('kicker') ? `<small style="letter-spacing:.2em;font-weight:700;opacity:.7">${esc(v('kicker'))}</small>` : ''}<h4>${esc(v('title') || 'Your title')}</h4>${v('text') ? `<p>${esc(v('text'))}</p>` : ''}${t === 'signup' ? '<div style="background:#fff;color:#888;border-radius:8px;padding:8px 10px;font-size:13px">Your email</div>' : ''}${code && t !== 'signup' ? `<span class="pcode">${esc(code)}</span>` : ''}${v('btn') ? `<span class="pbtn">${esc(v('btn'))}</span>` : ''}</div></div>`;
  };
  f.oninput = f.onchange = sync; sync();
  d.querySelector('#popImg') && (d.querySelector('#popImg').onclick = async () => { const [fl] = await pickFiles(false); if (!fl) return; busy('Preparing picture…'); try { newImg = await fit(fl, 1200, 1200); sync(); } catch (e) { toast(e.message); } finally { busy(); } });
  d.querySelector('#popImgX') && (d.querySelector('#popImgX').onclick = () => { if (p.img) { dels.add(p.img); files.delete(p.img); } p.img = ''; newImg = null; sync(); });
  const del = d.querySelector('#popDel'); if (del) del.onclick = () => { if (!confirm('Delete this popup?')) return; if (p.img) { dels.add(p.img); files.delete(p.img); } L.splice(i, 1); d.close(); rPopups(); refreshPending(); };
  f.onsubmit = e => {
    if (e.submitter && e.submitter.value === 'cancel') return;
    e.preventDefault();
    if (!v('title').trim()) return toast('Please add a title.');
    const pages = [...f.querySelectorAll('input[name=pg]:checked')].map(x => x.value);
    if (!pages.length) return toast('Choose at least one page.');
    if (!v('from') || !v('until') || Date.parse(fromLagosInput(v('until'))) <= Date.parse(fromLagosInput(v('from')))) return toast('The end must be after the start.');
    const link = v('link').trim();
    if (link && !/^(https:\/\/|\/|[a-z0-9-]+\.html|#)/i.test(link)) return toast('The button link must start with https:// or be a page like shop.html.');
    Object.assign(p, { type: v('type'), theme: v('theme'), kicker: v('kicker').trim(), title: v('title').trim(), text: v('text').trim(), btn: v('btn').trim(), link, code: v('code').trim().toUpperCase(), countTo: v('countTo') ? fromLagosInput(v('countTo')) : '', ask: v('ask'), thanks: v('thanks').trim(), from: fromLagosInput(v('from')), until: fromLagosInput(v('until')), pages: pages.includes('all') ? ['all'] : pages, freq: v('freq'), delay: Math.max(0, Math.min(60, +v('delay') || 0)), trigger: v('type') === 'signup' ? v('trigger') : undefined, on: f.elements.on.checked ? 1 : 0 });
    if (newImg) { p.img = `img/pop/${p.id}.jpg`; files.set(p.img, newImg); dels.delete(p.img); }
    if (isNew) L.unshift(p); else L[i] = p;
    d.close(); rPopups(); refreshPending(); toast('Saved. Press Publish to put it on the website.');
  };
  d.showModal();
}

// ---------- site photos ----------
async function rPhotos() {
  await needStore();
  const pid = new Set(S.data.all.map(p => p.id));
  const list = S.images.map(i => i.path).filter(p => !p.startsWith('img/p/') && !p.startsWith('img/pop/') && !BRAND.test(p) && !(p.endsWith('-s.jpg') && pid.has(p.slice(4, -6))));
  $('#main').innerHTML = `<p class="note">The photos on the home page, Our Story, the Journal and the other pages. Replace one and the new photo is cropped to the same shape, so the layout stays the same. Product photos are changed in Products.</p>
   <div class="sp">${list.map((p, i) => `<figure style="animation-delay:${Math.min(i, 20) * 25}ms"><img src="${imgURL(p)}" alt="" loading="lazy"><figcaption><span>${esc(p.slice(4))}${files.has(p) ? ' <span class="tag chg">New</span>' : ''}</span><button class="btn ghost sm" data-p="${esc(p)}">Replace</button></figcaption></figure>`).join('')}</div>`;
  $('#main').querySelector('.sp').onclick = async e => {
    const b = e.target.closest('[data-p]'); if (!b) return;
    const path = b.dataset.p, [f] = await pickFiles(false); if (!f) return;
    busy('Preparing photo…');
    try {
      const cur = await bitmap(imgURL(path)), ext = path.split('.').pop().toLowerCase();
      const type = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';
      files.set(path, await fit(f, cur.width, cur.height, type, 0.84)); rPhotos(); refreshPending(); toast('Replaced. Press Publish when you are ready.');
    } catch (er) { toast(er.message, 6000); } finally { busy(); }
  };
}

// ---------- staff (owner) ----------
async function rStaff() {
  const r = await api('staff');
  $('#main').innerHTML = `<div class="bar"><p class="note" style="margin:0;flex:1">Up to 5 staff logins. You choose what each person can see and change. New staff get a temporary password; you can ask them to choose their own at first sign-in.</p><button class="btn" id="addS" ${r.staff.length >= 5 ? 'disabled' : ''}>Add staff</button></div>
   ${r.staff.length ? `<table><thead><tr><th>Name</th><th>Access</th><th>Last sign-in</th><th>Status</th></tr></thead><tbody>${r.staff.map(s => `<tr class="click" data-id="${s.id}"><td><b>${esc(s.name)}</b><br><small class="note">${esc(s.email)}</small></td><td>${s.perms.map(p => PERM_LABEL[p] || p).join(', ') || 'None'}</td><td>${s.last_login ? ago(s.last_login) : 'Never'}</td><td><span class="st ${s.active ? 'live' : 'off'}">${s.active ? (s.must_change ? 'Must set password' : 'Active') : 'Disabled'}</span></td></tr>`).join('')}</tbody></table>` : '<div class="empty">No staff yet. Only you (the owner) can sign in.</div>'}`;
  $('#addS').onclick = () => staffDlg(null, r.perms);
  const tb = $('#main').querySelector('tbody'); if (tb) tb.onclick = e => { const tr = e.target.closest('tr[data-id]'); if (tr) staffDlg(r.staff.find(s => s.id === +tr.dataset.id), r.perms); };
}
function showTemp(name, temp) {
  const d = $('#dlg');
  d.innerHTML = `<form method="dialog"><div class="dh"><h3>Temporary password for ${esc(name)}</h3><button class="lnk" value="x">Close</button></div><div class="db"><p class="note">Share it with them privately (in person, or a call). It is shown only once.</p><div class="temp" id="tmp">${esc(temp)}</div><button type="button" class="btn ghost" id="cpy">Copy</button><p class="note">They sign in at temvera.shop/admin with their email and this password.</p></div></form>`;
  d.querySelector('#cpy').onclick = () => { navigator.clipboard.writeText(temp).then(() => toast('Copied.')).catch(() => toast('Select the password and copy it.')); };
  d.showModal();
}
function staffDlg(s, perms) {
  const d = $('#dlg'), isNew = !s;
  d.innerHTML = `<form method="dialog" id="sf"><div class="dh"><h3>${isNew ? 'Add staff' : esc(s.name)}</h3><button class="lnk" value="cancel" formnovalidate>Close</button></div><div class="db">
   <div class="row2"><label>Name<input name="name" required maxlength="80" value="${esc(s ? s.name : '')}"></label><label>Email (their sign-in)<input name="email" type="email" ${isNew ? 'required' : 'disabled'} value="${esc(s ? s.email : '')}"></label></div>
   <div><label>What they can use</label><div class="perms" style="margin-top:8px">${perms.map(p => `<label class="chk"><input type="checkbox" name="perm" value="${p}" ${s && s.perms.includes(p) ? 'checked' : ''}> ${PERM_LABEL[p] || p}</label>`).join('')}</div><p class="note" style="margin-top:8px">Staff never see Staff, and can't change the owner password.</p></div>
   ${isNew ? '<label class="chk"><input type="checkbox" name="must" checked> Ask them to choose their own password at first sign-in</label>' : `<label class="chk"><input type="checkbox" name="active" ${s.active ? 'checked' : ''}> Can sign in</label>`}
  </div><div class="df">${isNew ? '<span></span>' : `<div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn danger" id="sDel">Remove</button><button type="button" class="btn ghost" id="sReset">New temporary password</button></div>`}<button class="btn" value="save">${isNew ? 'Create login' : 'Save'}</button></div></form>`;
  const f = d.querySelector('#sf'), P = () => [...f.querySelectorAll('input[name=perm]:checked')].map(x => x.value);
  f.onsubmit = async e => {
    if (e.submitter && e.submitter.value === 'cancel') return;
    e.preventDefault();
    try {
      if (isNew) { const r = await post('staff', { action: 'create', name: f.elements.name.value, email: f.elements.email.value, perms: P(), mustChange: f.elements.must.checked }); showTemp(f.elements.name.value, r.temp); }
      else { await post('staff', { action: 'update', id: s.id, name: f.elements.name.value, perms: P(), active: f.elements.active.checked }); d.close(); toast('Saved.'); }
      rStaff();
    } catch (er) { toast(er.message, 6000); }
  };
  if (!isNew) {
    d.querySelector('#sDel').onclick = async () => { if (!confirm(`Remove ${s.name}? They will no longer be able to sign in.`)) return; await post('staff', { action: 'delete', id: s.id }); d.close(); rStaff(); toast('Removed.'); };
    d.querySelector('#sReset').onclick = async () => { const must = confirm('Ask them to choose their own password after signing in with the new temporary one?\n\nOK = yes, Cancel = no, they can keep it'); try { const r = await post('staff', { action: 'reset', id: s.id, mustChange: must }); showTemp(s.name, r.temp); rStaff(); } catch (e) { toast(e.message); } };
  }
  d.showModal();
}

// ---------- activity ----------
async function rActivity() {
  const r = await api('feed?limit=100');
  $('#main').innerHTML = `<p class="note">Everything that happened: orders, status changes, enquiries, sign-ups, publishes and staff changes.</p><div class="panel" style="padding:0">${r.items.map(a => feedItem(a, a.id > r.seen)).join('') || '<p class="note" style="padding:16px">Nothing yet.</p>'}</div>`;
  if (r.items.length) { await post('feed', { seen: r.items[0].id }).catch(() => { }); unread = 0; drawBell(); }
}

// ---------- settings ----------
async function rSettings() {
  const pushOK = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  let sub = null; if (pushOK) { try { const reg = await navigator.serviceWorker.ready; sub = await reg.pushManager.getSubscription(); } catch { } }
  const KINDS = [['order', 'New orders', 'orders'], ['enquiry', 'New enquiries', 'enquiries'], ['subscriber', 'New family members', 'subscribers'], ['campaign', 'Newsletters: reminders, sent, skipped', 'campaigns'], ['stock', 'Low stock', 'stock'], ['status', 'Order status changes', 'orders'], ['publish', 'Website updates (publishes)', null], ['staff', 'Staff changes', 'owner']];
  const vis = KINDS.filter(k => k[2] === null || (k[2] === 'owner' ? ME.role === 'owner' : can(k[2]) || (k[2] === 'stock' && can('products'))));
  const st = S && can('store') ? S.data.settings : null;
  $('#main').innerHTML = `
  <div class="panel"><h3>Alerts on this device</h3>
   <p class="note">${pushOK ? (sub ? 'This device gets alerts, even when the admin is closed.' : 'Get a phone or computer alert for new orders and enquiries, even when the admin is closed.') + (/iPhone|iPad/.test(navigator.userAgent) && !navigator.standalone ? ' On iPhone, first add the admin to your Home Screen (Share, then Add to Home Screen), then open it from there.' : '') : 'This browser cannot receive alerts. Use Chrome, Edge or Safari, and on iPhone add the admin to your Home Screen first.'}</p>
   <div class="bar">${pushOK ? (sub ? '<button class="btn ghost" id="pushOff">Turn off on this device</button><button class="btn ghost" id="pushTest">Send a test alert</button>' : '<button class="btn" id="pushOn">Turn on alerts on this device</button>') : ''}</div>
   <div class="sw"><span>Play a sound for new orders and enquiries while the admin is open</span><input type="checkbox" id="snd" ${PREFS.sound ? 'checked' : ''}></div></div>
  <div class="panel"><h3>What to alert me about</h3>
   <table><thead><tr><th></th><th>Phone/computer</th><th>Email</th></tr></thead><tbody>${vis.map(([k, l]) => `<tr><td>${l}</td><td><input type="checkbox" data-c="push" data-k="${k}" ${PREFS.push[k] ? 'checked' : ''} style="width:20px;height:20px"></td><td><input type="checkbox" data-c="email" data-k="${k}" ${PREFS.email[k] ? 'checked' : ''} style="width:20px;height:20px"></td></tr>`).join('')}</tbody></table>
   ${ME.role === 'owner' ? `<label style="margin-top:12px">Send my email alerts to<input id="alertEmail" type="email" value="${esc(PREFS.alertEmail || '')}" placeholder="deborah@example.com"></label>` : `<p class="note" style="margin-top:10px">Email alerts go to ${esc(ME.email)}.</p>`}
   <p class="note" style="margin-top:10px">${EMAIL_READY ? 'Email alerts are set up.' : 'Email alerts are not set up yet (setup guide, section 2c). Phone and computer alerts work without them.'} Each address that gets alerts must be verified once in Cloudflare (Email Service, Destination addresses): Cloudflare sends it a confirmation link.</p>
   <button class="btn" id="savePrefs">Save alert settings</button></div>
  ${can('store') ? '<div class="panel" id="cmail"><h3>Emails to customers</h3><p class="note">Loading…</p></div>' : ''}
  ${st ? `<div class="panel"><h3>Store</h3><div class="db" style="padding:0">
   <div class="row2"><label>WhatsApp number for orders (country code, no +)<input id="wa" value="${esc(st.whatsapp)}" inputmode="numeric"></label><label>Store email<input id="sem" type="email" value="${esc(st.email)}"></label></div>
   <div class="row3"><label>Gift wrap fee (₦, 0 = free)<input id="gw" type="number" min="0" step="1" value="${st.giftWrapFee || 0}"></label><label>Low-stock alert at (pieces left)<input id="lowS" type="number" min="0" step="1" value="${st.lowStock}"></label><label>"Watch the launch film" button until<input id="fb" type="datetime-local" value="${lagosInput(st.filmButtonUntil)}"></label></div>
   <p class="note">Launch: ${new Date(st.launchAt).toLocaleString('en-NG', { timeZone: 'Africa/Lagos', dateStyle: 'full', timeStyle: 'short' })} (Lagos). On launch day the premiere plays in full before the store opens. These changes go live when you Publish.</p></div></div>` : ''}`;
  const M = $('#main');
  if (can('store')) api('mail').then(cfg => {
    const L = [['received', 'Order received (right after checkout)'], ['confirmed', 'Order confirmed'], ['paid', 'Payment received'], ['shipped', 'On its way'], ['delivered', 'Delivered'], ['cancelled', 'Cancelled']];
    $('#cmail').innerHTML = `<h3>Emails to customers</h3><p class="note">${cfg.customerReady ? 'Set up. Customers who give their email at checkout get a branded email for each step switched on below.' : 'Not set up yet: customer emails use a free Resend account (setup guide, section 2d). Checkout already asks for an optional email.'} Resend's free plan sends up to 100 emails a day.</p>
     ${L.map(([k, l]) => `<div class="sw"><span>${l}</span><input type="checkbox" data-cm="${k}" ${cfg.customer[k] ? 'checked' : ''}></div>`).join('')}
     <div class="bar" style="margin-top:14px"><button class="btn" id="cmSave">Save</button><input id="cmTo" type="email" placeholder="Send a sample email to…" value="${esc(PREFS.alertEmail || ME.email || '')}"><select id="cmKind">${L.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select><button class="btn ghost" id="cmTest" ${cfg.customerReady ? '' : 'disabled'}>Send sample</button></div>`;
    $('#cmSave').onclick = async () => { const c = {}; $('#cmail').querySelectorAll('[data-cm]').forEach(x => c[x.dataset.cm] = x.checked ? 1 : 0); try { await post('mail', { action: 'save', customer: c }); toast('Saved.'); } catch (e) { toast(e.message); } };
    $('#cmTest').onclick = async () => { try { await post('mail', { action: 'test', to: $('#cmTo').value.trim(), kind: $('#cmKind').value }); toast('Sample sent. Check the inbox (and spam) in a minute.', 5000); } catch (e) { toast(e.message, 7000); } };
  }).catch(e => { $('#cmail').innerHTML = `<h3>Emails to customers</h3><p class="note">${esc(e.message)}</p>`; });
  M.querySelector('#snd').onchange = e => { PREFS.sound = e.target.checked ? 1 : 0; };
  M.querySelector('tbody').onchange = e => { const i = e.target; if (i.dataset.c) PREFS[i.dataset.c][i.dataset.k] = i.checked ? 1 : 0; };
  M.querySelector('#savePrefs').onclick = async () => { if ($('#alertEmail')) PREFS.alertEmail = $('#alertEmail').value.trim(); try { await post('me', { action: 'prefs', prefs: PREFS }); toast('Alert settings saved.'); } catch (e) { toast(e.message); } };
  if ($('#pushOn')) $('#pushOn').onclick = async () => {
    try {
      if (await Notification.requestPermission() !== 'granted') return toast('Alerts were not allowed. You can allow them in the browser settings.', 6000);
      const { key } = await api('push'), reg = await navigator.serviceWorker.ready;
      const raw = Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((key.length + 3) % 4)), c => c.charCodeAt(0));
      const s2 = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: raw });
      await post('push', { action: 'subscribe', endpoint: s2.endpoint }); toast('Alerts are on for this device.'); rSettings();
    } catch (e) { toast('Could not turn on alerts: ' + e.message, 7000); }
  };
  if ($('#pushOff')) $('#pushOff').onclick = async () => { try { await post('push', { action: 'unsubscribe', endpoint: sub.endpoint }); await sub.unsubscribe(); toast('Alerts are off for this device.'); rSettings(); } catch (e) { toast(e.message); } };
  if ($('#pushTest')) $('#pushTest').onclick = async () => { try { await post('push', { action: 'test' }); toast('Test alert sent. It should arrive in a few seconds.'); } catch (e) { toast(e.message); } };
  if (st) {
    $('#wa').oninput = e => { st.whatsapp = e.target.value.replace(/\D/g, ''); refreshPending(); };
    $('#sem').oninput = e => { st.email = e.target.value.trim(); refreshPending(); };
    $('#gw').oninput = e => { st.giftWrapFee = Math.max(0, Math.round(+e.target.value || 0)); refreshPending(); };
    $('#lowS').oninput = e => { st.lowStock = Math.max(0, Math.round(+e.target.value || 0)); refreshPending(); };
    $('#fb').onchange = e => { if (e.target.value) { st.filmButtonUntil = fromLagosInput(e.target.value); refreshPending(); } };
  }
}

// ---------- my account ----------
async function rAccount() {
  $('#main').innerHTML = ME.role === 'owner' ? `<div class="panel"><h3>Owner</h3><p class="note">You have full access. Your password is the ADMIN_PASSWORD setting in Cloudflare (temvera project, Settings, Variables and Secrets). Change it there, then redeploy; everyone signed in as owner is signed out.</p><p class="note">To install this app: on a phone, use "Add to Home Screen"; on a computer, the install icon in the address bar.</p></div>`
    : `<div class="panel"><h3>${esc(ME.name)}</h3><p class="note">${esc(ME.email)} · You can use: ${(ME.perms || []).map(p => PERM_LABEL[p] || p).join(', ') || 'nothing yet'}.</p></div>
    <div class="panel"><h3>Change your password</h3><form id="acf" class="db" style="padding:0;max-width:420px">
    <label for="ap0">Current password</label><div class="pwrap"><input type="password" id="ap0" autocomplete="current-password" required><button type="button" class="eye" data-eye="ap0" aria-label="Show password" aria-pressed="false"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/><path class="sl" d="M4 4l16 16"/></svg></button></div>
    <label for="ap1">New password (at least 10 characters)</label><div class="pwrap"><input type="password" id="ap1" autocomplete="new-password" required minlength="10"><button type="button" class="eye" data-eye="ap1" aria-label="Show password" aria-pressed="false"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/><path class="sl" d="M4 4l16 16"/></svg></button></div>
    <button class="btn" type="submit">Change password</button></form></div>`;
  const f = $('#acf'); if (f) f.onsubmit = async e => { e.preventDefault(); try { await post('me', { action: 'password', current: $('#ap0').value, next: $('#ap1').value }); toast('Password changed. Please sign in again.', 5000); setTimeout(() => location.reload(), 1500); } catch (er) { toast(er.message, 6000); } };
}

// ---------- publish ----------
const toB64 = blob => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(blob); });
$('#pubBtn').onclick = async () => {
  if (!dirty()) return;
  const n = files.size, dn = [...dels].filter(p => !files.has(p)).length;
  if (!confirm(`Publish now?\n\n${JSON.stringify(S.data) !== orig ? '• Store details (products, prices, fees, codes, popups or settings)\n' : ''}${n ? `• ${n} new or replaced photo${n > 1 ? 's' : ''}\n` : ''}${dn ? `• ${dn} photo${dn > 1 ? 's' : ''} removed\n` : ''}\nThe website shows the changes in about 2 minutes.`)) return;
  busy('Publishing…');
  try {
    const list = [];
    for (const [path, blob] of files) list.push({ path, b64: await toB64(blob) });
    if (list.reduce((a, f) => a + f.b64.length, 0) > 60e6) throw new Error('That is a lot of photos for one publish. Publish about 40 photos at a time.');
    const r = await post('publish', { data: S.data, files: list, deletes: [...dels] });
    for (const p of files.keys()) if (!S.images.some(i => i.path === p)) S.images.push({ path: p, size: 0 });
    S.images = S.images.filter(i => !dels.has(i.path) || files.has(i.path));
    S.head = r.commit; orig = JSON.stringify(S.data);
    window.__pending = new Map([...(window.__pending || []), ...files]); files.clear(); dels.clear();
    refreshPending(); render(); busy();
    const b = document.createElement('div'); b.className = 'done-burst'; b.innerHTML = '<div><svg viewBox="0 0 52 52" fill="none" stroke="#f3dfa0" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><circle cx="26" cy="26" r="23" stroke-opacity=".3"/><path d="M15 27l7 7 15-16"/></svg>Published. Live in about 2 minutes.</div>';
    document.body.appendChild(b); setTimeout(() => b.remove(), 2200); poll();
  } catch (e) { toast(e.message, 9000); }
  finally { busy(); }
};

// ---------- go ----------
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/admin/sw.js').catch(() => { });
start();
