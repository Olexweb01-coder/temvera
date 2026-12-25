/* TEMVÉRA Admin. Edits the store's products.js and photos, then publishes them in one commit. */
'use strict';
const $ = s => document.querySelector(s);
const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const naira = n => '\u20a6' + Number(n || 0).toLocaleString('en-NG');
const clone = o => JSON.parse(JSON.stringify(o));
const BRAND = /^img\/(app-192|app-512|apple-touch|fav-32|icon|wordmark)\./;
const DRAFT = 'tv_admin_draft';

let S = null;            // { base, live, head, data, images }
let orig = '';           // data as last loaded or published (JSON text)
const files = new Map(); // path -> Blob waiting to be published
const dels = new Set();  // paths waiting to be deleted
let tab = 'products', q = '', roomF = '';

// ---------- helpers ----------
let tt;
function toast(m, ms = 3200) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), ms); }
function busy(m) { let b = $('#busy'); if (!m) { b && b.remove(); return; } if (!b) { b = document.createElement('div'); b.id = 'busy'; b.className = 'busy'; document.body.appendChild(b); } b.textContent = m; }
async function api(path, opts = {}) {
  const r = await fetch('/api/' + path, { credentials: 'same-origin', ...opts, headers: { 'x-tv': '1', ...(opts.body ? { 'content-type': 'application/json' } : {}) } });
  let j = {}; try { j = await r.json(); } catch { }
  if (r.status === 401 && path !== 'login') { showLogin(); throw new Error(j.error || 'Please sign in.'); }
  if (!r.ok) throw new Error(j.error || `Something went wrong (${r.status}).`);
  return j;
}
const urls = new Map();
const blobURL = b => { if (!urls.has(b)) urls.set(b, URL.createObjectURL(b)); return urls.get(b); };
const imgURL = p => files.has(p) ? blobURL(files.get(p)) : window.__pending && window.__pending.has(p) ? blobURL(window.__pending.get(p)) : S.live + p + '?v=' + S.head.slice(0, 7);
const dirty = () => JSON.stringify(S.data) !== orig || files.size || dels.size;
function refreshPending() {
  const n = files.size + dels.size, d = JSON.stringify(S.data) !== orig;
  $('#pend').textContent = !d && !n ? 'All changes published' : `Unpublished: ${d ? 'store details' : ''}${d && n ? ' + ' : ''}${n ? n + ' photo change' + (n > 1 ? 's' : '') : ''}`;
  $('#pubBtn').disabled = !dirty();
  try { if (dirty()) localStorage.setItem(DRAFT, JSON.stringify({ head: S.head, data: S.data })); else localStorage.removeItem(DRAFT); } catch { }
}
addEventListener('beforeunload', e => { if (S && (files.size || dels.size)) { e.preventDefault(); e.returnValue = ''; } });
const slug = t => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'piece';
const lagosInput = iso => { const d = new Date(Date.parse(iso) + 3600e3); return isNaN(d) ? '' : d.toISOString().slice(0, 16); };
const fromLagosInput = v => v ? v + ':00+01:00' : '';

// ---------- photos (resized on this device before upload) ----------
async function bitmap(src) {
  const blob = src instanceof Blob ? src : await (await fetch(src, { cache: 'no-store' })).blob();
  try { return await createImageBitmap(blob, { imageOrientation: 'from-image' }); }
  catch { throw new Error('This photo could not be opened. Please use a JPG or PNG photo.'); }
}
async function fit(src, w, h, type = 'image/jpeg', qual = 0.82) {
  const b = await bitmap(src), c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'), s = Math.max(w / b.width, h / b.height), dw = b.width * s, dh = b.height * s;
  x.fillStyle = '#fff'; if (type === 'image/jpeg') x.fillRect(0, 0, w, h);
  x.imageSmoothingQuality = 'high'; x.drawImage(b, (w - dw) / 2, (h - dh) / 2, dw, dh);
  return new Promise(r => c.toBlob(r, type, qual));
}
const pickFiles = multiple => new Promise(res => { const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.multiple = multiple; i.onchange = () => res([...i.files]); i.click(); });

// ---------- sign in ----------
$('#eye').onclick = () => { const i = $('#pw'), show = i.type === 'password'; i.type = show ? 'text' : 'password'; const b = $('#eye'); b.setAttribute('aria-pressed', String(show)); b.setAttribute('aria-label', show ? 'Hide password' : 'Show password'); i.focus(); };
function showLogin() { $('#app').hidden = true; $('#login').hidden = false; $('#pw').focus(); }
$('#lf').onsubmit = async e => {
  e.preventDefault(); $('#lerr').textContent = '';
  try { await api('login', { method: 'POST', body: JSON.stringify({ password: $('#pw').value }) }); $('#pw').value = ''; $('#pw').type = 'password'; await load(); }
  catch (er) { $('#lerr').textContent = er.message; }
};

// ---------- load ----------
async function load() {
  busy('Opening the store…');
  try {
    S = await api('data');
    orig = JSON.stringify(S.data); files.clear(); dels.clear();
    $('#login').hidden = true; $('#app').hidden = false;
    let dr = null; try { dr = JSON.parse(localStorage.getItem(DRAFT) || 'null'); } catch { }
    if (dr && JSON.stringify(dr.data) !== orig) {
      if (confirm(dr.head === S.head ? 'You have unpublished changes from last time. Bring them back?' : 'You have unpublished changes from last time, but the store has changed since. Bring your changes back anyway? (Photos are not kept.)')) S.data = dr.data;
      else localStorage.removeItem(DRAFT);
    }
    render(); refreshPending();
  } catch (e) { if (!$('#login').hidden) return; toast(e.message, 8000); }
  finally { busy(); }
}

// ---------- tabs ----------
$('#tabs').onclick = e => { const b = e.target.closest('button'); if (!b) return; tab = b.dataset.t; [...$('#tabs').children].forEach(x => x.setAttribute('aria-pressed', String(x === b))); render(); };
function render() { ({ products: renderProducts, delivery: renderDelivery, codes: renderCodes, photos: renderPhotos, settings: renderSettings })[tab](); }

// ---------- products ----------
const roomName = id => (S.data.rooms.find(r => r[0] === id) || [, id])[1];
function renderProducts() {
  const all = S.data.all, list = all.filter(p => (!roomF || p.room === roomF) && (!q || (p.name + ' ' + roomName(p.room)).toLowerCase().includes(q)));
  $('#main').innerHTML = `<h2>Products <small style="font-weight:400;color:var(--soft)">(${all.length})</small></h2>
   <div class="bar"><input id="q" type="search" placeholder="Search products" value="${esc(q)}"><select id="rf"><option value="">All rooms</option>${S.data.rooms.map(r => `<option value="${r[0]}"${r[0] === roomF ? ' selected' : ''}>${esc(r[1])}</option>`).join('')}</select><button class="btn" id="addP">Add a product</button></div>
   <p class="note">The order here is the order in the shop (New pieces show first). Tap a product to edit it.</p>
   <div class="plist">${list.map(p => `<button class="pc" data-id="${p.id}"><img src="${imgURL('img/' + p.id + '-s.jpg')}" alt="" loading="lazy"><span class="i"><b>${esc(p.name)}</b><span>${naira(p.price)}${p.was ? ` <s style="color:var(--soft)">${naira(p.was)}</s>` : ''}</span><span>${p.stock === 0 ? '<span class="tag out">Sold out</span>' : p.stock != null ? `<span class="tag">${p.stock} left</span>` : ''}${p.hidden ? '<span class="tag hid">Hidden</span>' : ''}${p.isNew ? '<span class="tag new">New</span>' : ''}<span style="color:var(--soft);font-size:12px">${esc(roomName(p.room))}</span></span></span></button>`).join('') || '<p>No products match.</p>'}</div>`;
  $('#q').oninput = e => { q = e.target.value.toLowerCase(); const pos = e.target.selectionStart; renderProducts(); const i = $('#q'); i.focus(); i.setSelectionRange(pos, pos); };
  $('#rf').onchange = e => { roomF = e.target.value; renderProducts(); };
  $('#addP').onclick = () => editProduct(null);
  $('#main').querySelector('.plist').onclick = e => { const b = e.target.closest('.pc'); if (b) editProduct(b.dataset.id); };
}

function editProduct(id) {
  const isNew = !id, all = S.data.all;
  const p = isNew ? { id: '', room: S.data.rooms[0][0], name: '', price: 0, was: null, line: '', detail: '', sizes: [], isNew: 1, stock: null, hidden: 0, photos: 0 } : clone(all.find(x => x.id === id));
  // photo slots: what shows now, and how to get the full photo when saving
  let slots = [];
  if (!isNew) {
    if (p.photos > 0) for (let i = 1; i <= p.photos; i++) { const path = `img/p/${p.id}-${i}.jpg`; slots.push({ src: imgURL(path), get: () => files.get(path) || imgURL(path) }); }
    else slots.push({ src: imgURL(`img/${p.id}-s.jpg`), get: () => files.get(`img/${p.id}-s.jpg`) || imgURL(`img/${p.id}-s.jpg`) });
  }
  let photosChanged = false;
  const d = $('#dlg');
  const draw = () => {
    d.innerHTML = `<form method="dialog" id="pf"><div class="dh"><h3>${isNew ? 'Add a product' : 'Edit product'}</h3><button class="lnk" value="cancel" formnovalidate>Close</button></div>
    <div class="db">
      <div><label>Photos</label><p class="note" style="margin:6px 0 8px">Up to 6. The first one shows in the shop. Photos are cropped to portrait (3:4).</p>
      <div class="ph" id="ph">${slots.map((s, i) => `<div class="slot"><img src="${s.src}" alt="">${i ? '' : '<span class="first">Main</span>'}<div class="acts"><button type="button" data-mv="${i}" ${i ? '' : 'disabled'} aria-label="Move earlier">&lsaquo;</button><button type="button" data-rm="${i}">Remove</button></div></div>`).join('')}${slots.length < 6 ? '<button type="button" class="add" id="addPh">+ Add photos</button>' : ''}</div></div>
      <label>Name<input name="name" required maxlength="120" value="${esc(p.name)}"></label>
      <div class="row"><label>Room<select name="room">${S.data.rooms.map(r => `<option value="${r[0]}"${r[0] === p.room ? ' selected' : ''}>${esc(r[1])}</option>`).join('')}</select></label>
      <label>Price (₦)<input name="price" type="number" min="1" step="1" inputmode="numeric" required value="${p.price || ''}"></label></div>
      <div class="row"><label>Old price, to show a sale (optional)<input name="was" type="number" min="1" step="1" inputmode="numeric" value="${p.was || ''}"></label>
      <label>Stock (leave empty if you don't count it; 0 = sold out)<input name="stock" type="number" min="0" step="1" inputmode="numeric" value="${p.stock ?? ''}"></label></div>
      <label>Short line (shows under the name)<input name="line" maxlength="140" value="${esc(p.line)}"></label>
      <label>Details<textarea name="detail" rows="4" maxlength="1200">${esc(p.detail)}</textarea></label>
      <label>Sizes, separated by commas (leave empty if none)<input name="sizes" value="${esc((p.sizes || []).join(', '))}" placeholder="S, M, L, XL"></label>
      <label class="chk"><input type="checkbox" name="isNew" ${p.isNew ? 'checked' : ''}> Mark as New</label>
      <label class="chk"><input type="checkbox" name="hidden" ${p.hidden ? 'checked' : ''}> Hide from the shop</label>
    </div>
    <div class="df">${isNew ? '<span></span>' : '<button type="button" class="btn danger" id="delP">Delete</button>'}<div style="display:flex;gap:10px"><button type="button" class="btn ghost" id="upP" ${isNew ? 'hidden' : ''}>Move up</button><button class="btn" value="save" id="saveP">Save</button></div></div></form>`;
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
    const keep = () => { const f = d.querySelector('#pf'); if (!f) return; ['name', 'room', 'price', 'was', 'stock', 'line', 'detail', 'sizes'].forEach(k => p['_' + k] = f.elements[k].value); p._isNew = f.elements.isNew.checked; p._hidden = f.elements.hidden.checked; };
    // keep typed values when redrawing for photo changes
    if (p._name !== undefined) { const f = d.querySelector('#pf'); ['name', 'room', 'price', 'was', 'stock', 'line', 'detail', 'sizes'].forEach(k => f.elements[k].value = p['_' + k]); f.elements.isNew.checked = p._isNew; f.elements.hidden.checked = p._hidden; }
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

// ---------- delivery ----------
function renderDelivery() {
  const D = S.data.settings.delivery;
  $('#main').innerHTML = `<h2>Delivery fees</h2><p class="note">The fee is added at checkout when the customer picks their state. Leave a state empty and checkout says "we confirm on WhatsApp". Enter 0 for free delivery.</p>
   <div class="bar"><input id="all" type="number" min="0" step="1" placeholder="Fee for every empty state (₦)"><button class="btn ghost" id="fill">Fill empty states</button></div>
   <table><thead><tr><th>State</th><th>Fee (₦)</th></tr></thead><tbody>${Object.keys(D).map(k => `<tr><td>${esc(k)}</td><td><input type="number" min="0" step="1" inputmode="numeric" data-s="${esc(k)}" value="${D[k] ?? ''}" placeholder="Confirm on WhatsApp"></td></tr>`).join('')}</tbody></table>`;
  $('#main').querySelector('tbody').oninput = e => { const i = e.target; if (!i.dataset.s) return; D[i.dataset.s] = i.value === '' ? null : Math.max(0, Math.round(+i.value)); refreshPending(); };
  $('#fill').onclick = () => { const v = $('#all').value; if (v === '') return toast('Type a fee first.'); for (const k in D) if (D[k] == null) D[k] = Math.max(0, Math.round(+v)); renderDelivery(); refreshPending(); };
}

// ---------- codes ----------
function renderCodes() {
  const C = S.data.settings.codes;
  $('#main').innerHTML = `<h2>Discount codes</h2><p class="note">Times are Lagos time. A code works from its start until its end, only while "On" is ticked. TEMVERA10 is filled in automatically at checkout while it is active.</p>
   <table><thead><tr><th>Code</th><th>% off</th><th>Starts</th><th>Ends</th><th>On</th><th></th></tr></thead><tbody>${C.map((c, i) => `<tr data-i="${i}"><td><input data-k="code" value="${esc(c.code)}" style="text-transform:uppercase"></td><td><input data-k="percent" type="number" min="1" max="90" value="${c.percent}" style="max-width:80px"></td><td><input data-k="from" type="datetime-local" value="${lagosInput(c.from)}"></td><td><input data-k="until" type="datetime-local" value="${lagosInput(c.until)}"></td><td><input data-k="on" type="checkbox" ${c.on ? 'checked' : ''} style="width:20px;height:20px"></td><td><button class="lnk" data-del="${i}">Remove</button></td></tr>`).join('')}</tbody></table>
   <p><button class="btn ghost" id="addC">Add a code</button></p>`;
  const tb = $('#main').querySelector('tbody');
  tb.oninput = tb.onchange = e => { const i = e.target, tr = i.closest('tr'); if (!tr || !i.dataset.k) return; const c = C[+tr.dataset.i], k = i.dataset.k;
    c[k] = k === 'code' ? i.value.toUpperCase().replace(/[^A-Z0-9]/g, '') : k === 'percent' ? +i.value : k === 'on' ? (i.checked ? 1 : 0) : fromLagosInput(i.value); refreshPending(); };
  tb.onclick = e => { const b = e.target.closest('[data-del]'); if (!b) return; if (!confirm('Remove this code?')) return; C.splice(+b.dataset.del, 1); renderCodes(); refreshPending(); };
  $('#addC').onclick = () => { const now = new Date(Date.now() + 3600e3).toISOString().slice(0, 16); C.push({ code: 'NEWCODE', percent: 10, from: fromLagosInput(now), until: fromLagosInput(new Date(Date.now() + 3600e3 + 30 * 864e5).toISOString().slice(0, 16)), on: 0 }); renderCodes(); refreshPending(); };
}

// ---------- site photos ----------
function renderPhotos() {
  const pid = new Set(S.data.all.map(p => p.id));
  const list = S.images.map(i => i.path).filter(p => !p.startsWith('img/p/') && !BRAND.test(p) && !(p.endsWith('-s.jpg') && pid.has(p.slice(4, -6))));
  $('#main').innerHTML = `<h2>Site photos</h2><p class="note">These are the photos on the home page, Our Story, the Journal and the other pages. Replace one and the new photo is cropped to the same shape, so the layout stays the same. Product photos are changed in Products.</p>
   <div class="sp">${list.map(p => `<figure><img src="${imgURL(p)}" alt="" loading="lazy"><figcaption><span>${esc(p.slice(4))}${files.has(p) ? ' <span class="tag chg">New</span>' : ''}</span><button class="btn ghost" data-p="${esc(p)}" style="padding:6px 12px">Replace</button></figcaption></figure>`).join('')}</div>`;
  $('#main').querySelector('.sp').onclick = async e => {
    const b = e.target.closest('[data-p]'); if (!b) return;
    const path = b.dataset.p, [f] = await pickFiles(false); if (!f) return;
    busy('Preparing photo…');
    try {
      const cur = await bitmap(imgURL(path)), ext = path.split('.').pop().toLowerCase();
      const type = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';
      files.set(path, await fit(f, cur.width, cur.height, type, 0.84)); renderPhotos(); refreshPending(); toast('Replaced. Press Publish when you are ready.');
    } catch (er) { toast(er.message, 6000); } finally { busy(); }
  };
}

// ---------- settings ----------
function renderSettings() {
  const s = S.data.settings;
  $('#main').innerHTML = `<h2>Settings</h2><div class="db" style="padding:0;background:none;max-width:560px">
   <label>WhatsApp number for orders (country code, no +)<input id="wa" value="${esc(s.whatsapp)}" inputmode="numeric"></label>
   <label>Store email<input id="em" type="email" value="${esc(s.email)}"></label>
   <label>Gift wrap fee (₦, 0 = free)<input id="gw" type="number" min="0" step="1" value="${s.giftWrapFee || 0}"></label>
   <label>Show the "Watch the launch film" button until (Lagos time)<input id="fb" type="datetime-local" value="${lagosInput(s.filmButtonUntil)}"></label>
   <p class="note">Launch: ${new Date(s.launchAt).toLocaleString('en-NG', { timeZone: 'Africa/Lagos', dateStyle: 'full', timeStyle: 'short' })} (Lagos). On launch day the premiere plays in full before the store opens.</p>
   <p><button class="btn ghost" id="out">Sign out</button></p></div>`;
  $('#wa').oninput = e => { s.whatsapp = e.target.value.replace(/\D/g, ''); refreshPending(); };
  $('#em').oninput = e => { s.email = e.target.value.trim(); refreshPending(); };
  $('#gw').oninput = e => { s.giftWrapFee = Math.max(0, Math.round(+e.target.value || 0)); refreshPending(); };
  $('#fb').onchange = e => { if (e.target.value) { s.filmButtonUntil = fromLagosInput(e.target.value); refreshPending(); } };
  $('#out').onclick = async () => { if (dirty() && !confirm('You have unpublished changes. Sign out anyway? (Your details are kept on this device; photos are not.)')) return; await api('logout', { method: 'POST' }).catch(() => { }); location.reload(); };
}

// ---------- publish ----------
const toB64 = blob => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(blob); });
$('#pubBtn').onclick = async () => {
  if (!dirty()) return;
  const n = files.size, dn = [...dels].filter(p => !files.has(p)).length;
  if (!confirm(`Publish now?\n\n${JSON.stringify(S.data) !== orig ? '• Store details (products, fees, codes or settings)\n' : ''}${n ? `• ${n} new or replaced photo${n > 1 ? 's' : ''}\n` : ''}${dn ? `• ${dn} photo${dn > 1 ? 's' : ''} removed\n` : ''}\nThe shop shows the changes in about 2 minutes.`)) return;
  busy('Publishing…');
  try {
    const list = [];
    for (const [path, blob] of files) list.push({ path, b64: await toB64(blob) });
    const total = list.reduce((a, f) => a + f.b64.length, 0);
    if (total > 60e6) throw new Error('That is a lot of photos for one publish. Publish about 40 photos at a time.');
    const r = await api('publish', { method: 'POST', body: JSON.stringify({ data: S.data, files: list, deletes: [...dels], message: 'Store update' }) });
    // remember new photo paths so they appear in lists right away
    for (const p of files.keys()) if (!S.images.some(i => i.path === p)) S.images.push({ path: p, size: 0 });
    S.images = S.images.filter(i => !dels.has(i.path) || files.has(i.path));
    S.head = r.commit; orig = JSON.stringify(S.data);
    const keepBlobs = new Map(files); files.clear(); dels.clear();
    // keep showing the new photos from this device until the store has rebuilt
    window.__pending = keepBlobs;
    refreshPending(); render();
    toast('Published. The shop shows the changes in about 2 minutes.', 6000);
  } catch (e) { toast(e.message, 9000); }
  finally { busy(); }
};

// ---------- start ----------
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/admin/sw.js').catch(() => { });
load();
