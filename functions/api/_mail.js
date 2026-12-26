// TEMVÉRA email family: the special-day calendar and the email designs.
// Plain JavaScript with no outside packages, so the Store Manager preview can use the same file.

const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const naira = n => '₦' + Number(n || 0).toLocaleString('en-NG');
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
const addDays = (s, n) => { const d = new Date(s + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return ymd(d); };

// ---------- dates that move each year ----------
function easter(y) { // Anonymous Gregorian algorithm
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3),
    h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451),
    mo = Math.floor((h + l - 7 * m + 114) / 31), da = ((h + l - 7 * m + 114) % 31) + 1;
  return `${y}-${pad(mo)}-${pad(da)}`;
}
function nthWeekday(y, month, weekday, n) { const d = new Date(Date.UTC(y, month - 1, 1)); while (d.getUTCDay() !== weekday) d.setUTCDate(d.getUTCDate() + 1); d.setUTCDate(d.getUTCDate() + 7 * (n - 1)); return ymd(d); }
// Eid follows the moon: these are expected dates; the calendar asks you to confirm them each year.
const EID = { 2027: ['2027-03-10', '2027-05-17'], 2028: ['2028-02-27', '2028-05-05'], 2029: ['2029-02-15', '2029-04-24'], 2030: ['2030-02-05', '2030-04-13'] };

// ---------- the calendar: occasion day, send day, and the words ----------
const wd = d => ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][new Date(d + 'T12:00:00Z').getUTCDay()];
const ord = n => ['first', 'second', 'third', 'fourth', 'fifth'][n - 1] || n + 'th';
// group: global | nigeria | faith | temvera
export function seedYear(y) {
  const E = easter(y), fixed = (m, d) => `${y}-${pad(m)}-${pad(d)}`;
  const list = [
    { key: 'valentine', group: 'global', occasion: "Valentine's Day", day: fixed(2, 14), ahead: 7,
      subject: 'For the one who stays', preheader: "Valentine's gifts, wrapped by hand with your note.",
      heading: 'Love, kept close.', body: `Valentine's Day is on ${wd(fixed(2, 14))} the 14th. Choose something that lasts: a scent they will wear for years, gold that never leaves their wrist. Every gift is wrapped by hand, with your note written inside.\n\nOrder by the 10th for delivery in time.` },
    { key: 'mothers', group: 'global', occasion: "Mother's Day (Mothering Sunday)", day: addDays(E, -21), ahead: 7,
      subject: 'For the woman who made home', preheader: 'Mothering Sunday is coming. Gifts she will keep.',
      heading: 'For her, who made home.', body: 'Mothering Sunday is a week away. Say thank you with something as lasting as her love: fragrance, soft wear, a piece of gold she will reach for every day.\n\nWe wrap every gift by hand and write your note for you.' },
    { key: 'fathers', group: 'global', occasion: "Father's Day", day: nthWeekday(y, 6, 0, 3), ahead: 7,
      subject: 'For the man who showed up', preheader: "Father's Day gifts that he will actually use.",
      heading: 'For the one who always showed up.', body: "Father's Day is next Sunday. A bold scent, a well-made bag, something he will carry with him. Simple, lasting, and wrapped with your words." },
    { key: 'blackfriday', group: 'global', occasion: 'Black Friday', day: nthWeekday(y, 11, 4, 4), offset: 1, ahead: 0,
      subject: 'Black Friday at TEMVÉRA', preheader: 'Our once-a-year offer starts now.',
      heading: 'Once a year. Starting now.', body: 'Our Black Friday offer is live today. The pieces you have been saving for, at a price that only comes once a year.\n\nWhen a piece is gone, it is gone.' },
    { key: 'christmas-gifts', group: 'global', occasion: 'Christmas gift guide', day: fixed(12, 25), ahead: 13,
      subject: 'The Christmas gift guide', preheader: 'Gifts for everyone on your list, wrapped by us.',
      heading: 'Gifts for everyone you love.', body: 'Christmas is close. We have gathered the pieces our family loves giving most, for her, for him, for the home.\n\nOrder by the 20th for delivery before Christmas. Every gift is wrapped by hand.' },
    { key: 'christmas', group: 'global', occasion: 'Christmas Day', day: fixed(12, 25), ahead: 0,
      subject: 'Merry Christmas from TEMVÉRA', preheader: 'Thank you for being part of our family this year.',
      heading: 'Merry Christmas.', body: 'From all of us at TEMVÉRA: thank you for being part of our family this year. May your home be full, your table be warm, and your people close.' },
    { key: 'boxing', group: 'global', occasion: 'Boxing Day', day: fixed(12, 26), ahead: 0,
      subject: 'Boxing Day: a little something for you', preheader: 'Treat yourself today.',
      heading: 'Now, something for you.', body: 'You spent the season giving. Today, choose something for yourself. Our Boxing Day picks are waiting.' },
    { key: 'newyear', group: 'global', occasion: 'New Year', day: fixed(1, 1), ahead: 0,
      subject: `Happy New Year from TEMVÉRA`, preheader: 'A new year, made to stay.',
      heading: 'A new year, made to stay.', body: 'Happy New Year from all of us at TEMVÉRA. Here is to a year of things that last: good people, good habits, and pieces you will love for years.' },
    { key: 'children', group: 'nigeria', occasion: "Children's Day", day: fixed(5, 27), ahead: 6,
      subject: "For the little ones on Children's Day", preheader: "Children's Day is on the 27th.",
      heading: 'For the little ones.', body: "Children's Day is on the 27th. Celebrate the children in your life with something special, wrapped with care." },
    { key: 'democracy', group: 'nigeria', occasion: 'Democracy Day', day: fixed(6, 12), ahead: 0,
      subject: 'Happy Democracy Day', preheader: 'Celebrating the freedom to build.',
      heading: 'Happy Democracy Day.', body: 'Today we celebrate the freedom to speak, to build and to dream. From our house to yours, happy Democracy Day.' },
    { key: 'independence', group: 'nigeria', occasion: 'Independence Day', day: fixed(10, 1), ahead: 0,
      subject: 'Happy Independence Day, Nigeria', preheader: 'Proudly Nigerian, made to stay.',
      heading: 'Happy Independence Day.', body: 'Proudly Nigerian, and made to stay. Today we celebrate the country that inspires everything we do. Happy Independence Day from the TEMVÉRA family.' },
    { key: 'easter', group: 'faith', occasion: 'Easter', day: E, ahead: 7,
      subject: 'Easter is coming', preheader: 'Gifts and new pieces for Easter Sunday.',
      heading: 'New life, new pieces.', body: 'Easter Sunday is a week away. Whether you are dressing for church or gifting the people you love, our Easter picks are ready, wrapped by hand.' },
  ];
  if (EID[y]) list.push(
    { key: 'eid-fitr', group: 'faith', occasion: 'Eid al-Fitr', day: EID[y][0], ahead: 5, confirm: true,
      subject: 'Eid Mubarak from TEMVÉRA', preheader: 'Gifts for Eid, wrapped with care.',
      heading: 'Eid Mubarak.', body: 'As Ramadan comes to an end, we wish you and your family a joyful Eid. Gifts for loved ones are ready and wrapped by hand.' },
    { key: 'eid-adha', group: 'faith', occasion: 'Eid al-Adha', day: EID[y][1], ahead: 6, confirm: true,
      subject: 'Eid al-Adha Mubarak', preheader: 'Wishing you a blessed Eid.',
      heading: 'Eid Mubarak.', body: 'Wishing you and your family a blessed Eid al-Adha. If you are gifting, our picks are ready and wrapped with care.' });
  list.push({ key: 'anniversary', group: 'temvera', occasion: y === 2027 ? 'Doors open' : `TEMVÉRA's ${ord(y - 2027)} birthday`, day: fixed(1, 9), ahead: 0,
    subject: y === 2027 ? 'The doors are open' : 'We are celebrating, and so are you', preheader: y === 2027 ? 'TEMVÉRA is open. Come in.' : 'A thank-you from TEMVÉRA.',
    heading: y === 2027 ? 'The doors are open.' : 'Thank you for staying.', body: y === 2027 ? 'TEMVÉRA is open. Six rooms of pieces chosen to last: fragrance, wear, jewellery, bags and shoes, skin, and living. You were here first, so here is a gift: 10% off with TEMVERA10 until the end of January.' : 'Another year of TEMVÉRA, and you were part of it. Thank you for staying with us. Here is a little thank-you from our house to yours.',
    code: y === 2027 ? 'TEMVERA10' : '' });
  return list.filter(c => y > 2027 || (c.offset ? addDays(c.day, c.offset) : c.day) >= '2027-01-09').map(c => {
    const day = c.offset ? addDays(c.day, c.offset) : c.day;
    return { id: `${c.key}-${y}`, key: c.key, group: c.group, occasion: c.occasion, day, send: addDays(day, -(c.ahead || 0)), time: c.key === 'anniversary' && y === 2027 ? '12:30' : '10:00', subject: c.subject, preheader: c.preheader, heading: c.heading, body: c.body, code: c.code || '', btn: 'Visit the shop', link: '/shop', products: [], on: 1, confirm: c.confirm ? 1 : 0, status: 'planned' };
  });
}

// ---------- email designs ----------
const shell = (inner, foot, pre) => `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"></head><body style="margin:0;padding:0;background:#efe8dc">${pre ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(pre)}</div>` : ''}<div style="max-width:600px;margin:0 auto;padding:24px 14px">
<div style="background:#14110d;border-radius:20px 20px 0 0;padding:26px 28px;text-align:center"><span style="font:600 22px Georgia,serif;letter-spacing:.42em;color:#e2c27f;padding-left:.42em">TEMVÉRA</span></div>
<div style="background:#f7f2ea;border-radius:0 0 20px 20px;padding:30px 28px;color:#14110d;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.6">${inner}</div>
<div style="text-align:center;font:12px/1.6 Arial,sans-serif;color:#8a7f6e;margin:18px 8px 0">${foot}</div></div></body></html>`;
const button = (text, url) => `<a href="${esc(url)}" style="display:inline-block;background:#14110d;color:#f4ead8;text-decoration:none;padding:13px 26px;border-radius:999px;font-weight:700;font-size:15px">${esc(text)}</a>`;
const paras = t => String(t || '').split(/\n\s*\n/).map(p => `<p style="margin:0 0 14px">${esc(p).replace(/\n/g, '<br>')}</p>`).join('');
const productsGrid = (list, site) => !list || !list.length ? '' : `<table role="presentation" style="width:100%;border-collapse:collapse;margin:8px 0 18px"><tr>${list.slice(0, 4).map((p, i) => `${i === 2 ? '</tr><tr>' : ''}<td style="width:50%;padding:6px;vertical-align:top"><a href="${esc(site.base + 'shop#p-' + p.id)}" style="text-decoration:none;color:#14110d"><img src="${esc(p.img)}" alt="${esc(p.name)}" width="256" style="width:100%;height:auto;border-radius:12px;display:block;background:#e9e1d3"><span style="display:block;font:600 15px Georgia,serif;margin:8px 0 2px">${esc(p.name)}</span><span style="font-size:14px;color:#6f665a">${naira(p.price)}</span></a></td>`).join('')}</tr></table>`;
const codeChip = code => code ? `<p style="margin:6px 0 20px"><span style="display:inline-block;border:2px dashed #b8914a;border-radius:12px;padding:10px 18px;font:700 20px Arial,sans-serif;letter-spacing:.16em;color:#14110d">${esc(code)}</span></p>` : '';
const footer = (site, unsub) => `TEMVÉRA · <a href="${esc(site.base)}" style="color:#8a7f6e">temvera.shop</a> · <a href="https://wa.me/${esc(site.whatsapp)}" style="color:#8a7f6e">WhatsApp</a><br>You are receiving this because you joined the TEMVÉRA family.<br><a href="${unsub}" style="color:#8a7f6e">Unsubscribe</a>`;
// greet: Resend fills {{{contact.first_name|there}}} for each person in a broadcast
export function newsletter(c, products, site, opts = {}) {
  const greet = opts.name ? esc(opts.name) : '{{{contact.first_name|there}}}';
  const link = /^https?:/.test(c.link || '') ? c.link : site.base + String(c.link || '/shop').replace(/^\//, '');
  return shell(`<p style="margin:0 0 6px;color:#8a6a35;font-size:12px;letter-spacing:.2em;font-weight:700">${esc((c.occasion || 'FROM OUR HOUSE').toUpperCase())}</p>
<h1 style="font:600 32px/1.1 Georgia,serif;margin:0 0 16px;letter-spacing:-.01em">${esc(c.heading)}</h1>
<p style="margin:0 0 14px">Hello ${greet},</p>${paras(c.body)}${codeChip(c.code)}${productsGrid(products, site)}
<p style="margin:10px 0 0">${button(c.btn || 'Visit the shop', link)}</p>`, footer(site, opts.unsub || '{{{RESEND_UNSUBSCRIBE_URL}}}'), c.preheader);
}
export function welcomeMail(name, code, products, site, unsub) {
  return shell(`<p style="margin:0 0 6px;color:#8a6a35;font-size:12px;letter-spacing:.2em;font-weight:700">WELCOME</p><h1 style="font:600 32px/1.1 Georgia,serif;margin:0 0 16px">You are in. Welcome to the family.</h1><p style="margin:0 0 14px">Hello ${esc(name || 'there')},</p><p style="margin:0 0 14px">Thank you for joining TEMVÉRA. We are a house of six rooms, fragrance, wear, jewellery, bags and shoes, skin and living, filled with pieces chosen to stay with you for years.</p><p style="margin:0 0 14px">We will write when something new arrives, when there is an offer worth knowing about, and on the days that matter.</p>${code ? `<p style="margin:0 0 4px">A welcome gift for your first order:</p>${codeChip(code)}` : ''}${productsGrid(products, site)}<p style="margin:10px 0 18px">${button('Explore the house', site.base + 'shop')}</p><p style="margin:0;font-size:13px;color:#6f665a">Did not sign up for this? Tap Unsubscribe below and you will not hear from us again.</p>`,
    footer(site, unsub), 'You are in. Welcome to the TEMVÉRA family.');
}
export function yearMail(name, products, site, unsub) {
  return shell(`<p style="margin:0 0 6px;color:#8a6a35;font-size:12px;letter-spacing:.2em;font-weight:700">ONE YEAR TOGETHER</p><h1 style="font:600 32px/1.1 Georgia,serif;margin:0 0 16px">A year ago today, you joined us.</h1><p style="margin:0 0 14px">Hello ${esc(name || 'there')},</p><p style="margin:0 0 14px">It has been one year since you joined the TEMVÉRA family. Thank you for staying with us. Here is what is new in the house since then.</p>${productsGrid(products, site)}<p style="margin:10px 0 0">${button('See what is new', site.base + 'shop')}</p>`,
    footer(site, unsub), 'One year in the TEMVÉRA family.');
}
export const NEWIN = { key: 'newin', group: 'temvera', occasion: 'New in the house', subject: 'New in the house', preheader: 'Fresh pieces just arrived at TEMVÉRA.', heading: 'Just arrived.', body: 'New pieces have arrived in the house. Here are a few we think you will love. When they are gone, they are gone.', btn: 'See what is new', link: '/shop' };
