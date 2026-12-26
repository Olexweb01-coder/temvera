// Adds the "Before you go" Join-the-family popup to the store data, once. Leaves everything else as it is.
import fs from 'node:fs';
const POP = { id: 'family-leave', type: 'signup', on: 1, kicker: 'Before you go', title: 'Leaving us so soon?', text: 'Let us keep in touch. Join the TEMVÉRA family and we will write when new pieces arrive, when there is an offer worth knowing, and on the days that matter. Never too often, and you can leave whenever you like.', btn: 'Keep me close', link: '', code: '', theme: 'dark', pages: ['all'], from: '2026-12-26T00:00:00+01:00', until: '2036-01-01T00:00:00+01:00', freq: 'daily', delay: 8, trigger: 'exit', countTo: '', img: '', ask: 'both', thanks: 'Welcome to the family. We will be in touch, gently.' };
const files = (process.argv.slice(2).length ? process.argv.slice(2) : ['public/shoppreview/products.js', 'public/products.js']).filter(f => fs.existsSync(f));
let changed = 0;
for (const f of files) {
  const lines = fs.readFileSync(f, 'utf8').split('\n'), i = lines.findIndex(l => l.startsWith('window.TV_SETTINGS='));
  if (i < 0) throw new Error(f + ': store settings line not found');
  const s = JSON.parse(lines[i].slice('window.TV_SETTINGS='.length).replace(/;\s*$/, ''));
  s.popups = Array.isArray(s.popups) ? s.popups : [];
  if (s.popups.some(p => p.id === POP.id)) { console.log(f + ': already has the popup'); continue; }
  s.popups.push(POP);
  lines[i] = 'window.TV_SETTINGS=' + JSON.stringify(s) + ';';
  fs.writeFileSync(f, lines.join('\n')); changed++; console.log(f + ': popup added');
}
process.exit(changed || files.length ? 0 : 1);
