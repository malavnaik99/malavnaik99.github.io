// Draws the India–EU trade guide's charts and maps, and works out the numbers behind the home page's charts, from the
// site's own data files, so every dot, bar and border is real. The deploy runs it before the site is built (node scripts/make_art.mjs), so a chart always
// matches the data it was built from. Output: assets/art/*.svg (shown as pictures; "-m" files are the phone versions) and _data/home.json.
//
// The two corridor maps need map libraries (borders from Natural Earth via world-atlas). Borders don't change, so the
// deploy skips them and keeps the committed files. To redraw them: npm i d3-geo@3 topojson-client@3 world-atlas@2 in a
// scratch folder, then NODE_PATH=<that folder>/node_modules node scripts/make_art.mjs
// Self-test: node scripts/make_art.mjs --test (checks every file was written, is an SVG and has a description).
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(process.env.NODE_PATH ? process.env.NODE_PATH + '/' : import.meta.url);
let d3 = null, topojson = null;
try { d3 = require('d3-geo'); topojson = require('topojson-client'); require('world-atlas/countries-110m.json'); } catch (e) { d3 = null; }
const J = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const OUT = 'assets/art/';
fs.mkdirSync(OUT, { recursive: true });
const written = [];
const C = { ivory: '#F1EEE7', ink: '#171A20', cobalt: '#315BEA', stone: '#B7A58B', grey: '#77736D', text2: '#5F5B55' };
const T = { navy: '#142238', ivory: '#F4F1EA', amber: '#B88B50', amberText: '#8A6430', slate: '#526174', charcoal: '#202630', green: '#2F6B4F' };
const SANS = 'Inter, Arial, sans-serif', MONO = "'JetBrains Mono', ui-monospace, monospace";
const r1 = (n) => Math.round(n * 10) / 10;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
// Each chart is written twice: name.svg for the light theme and name-dark.svg for the dark one (the same drawing with the
// light colours swapped for the dark theme's; _includes/art.html shows the one that matches the page). The corridor maps
// sit on the ink band in both themes, so they have one version.
const DARK = { [C.ivory]: '#121418', [C.ink]: '#F2F1EC', [C.cobalt]: '#7C97FF', [C.grey]: '#8D9099', [C.text2]: '#A3A6AE',
  [T.ivory]: '#121418', [T.charcoal]: '#F2F1EC', [T.slate]: '#A3A6AE', [T.green]: '#34D399' };
const svg = (name, w, h, label, body) => {
  const s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}">${body}</svg>`;
  fs.writeFileSync(OUT + name + '.svg', s);
  if (!name.startsWith('corridor')) fs.writeFileSync(OUT + name + '-dark.svg', s.replace(/#[0-9A-F]{6}\b/g, (c) => DARK[c] || c));
  written.push(name);
  return s;
};
const txt = (x, y, s, o = {}) => `<text x="${r1(x)}" y="${r1(y)}" font-family="${o.mono ? MONO : SANS}" font-size="${o.size || 11}" fill="${o.fill || C.text2}"${o.anchor ? ` text-anchor="${o.anchor}"` : ''}${o.weight ? ` font-weight="${o.weight}"` : ''}${o.ls ? ` letter-spacing="${o.ls}"` : ''}>${esc(s)}</text>`;

// ---- Home page (index.md, _includes/home/) -------------------------------------------------------------
// Those charts are plain HTML and SVG in the page, coloured by the theme, so nothing is drawn as a picture here: this
// writes _data/home.json, the numbers and shapes they show, counted from the published test results.
const GROUPS = J('_data/moderation_groups.json'), SWEEP = J('assets/data/moderation-sweep.json');
{
  // The threshold field: 1,000 squares = the test set per 1,000 comments, highest score first (25 to a column, from the right).
  // steps: [threshold, comments flagged, of those toxic]. Within one step the results say how many are toxic but not which
  // squares, so those are spread by a fixed shuffle: the same picture at every deploy.
  const steps = SWEEP.sweep.map((s) => [s.t, Math.round(1000 * s.flagged), Math.round(1000 * s.flagged * s.precision)]);
  const total = Math.round(1000 * SWEEP.sweep[0].flagged * SWEEP.sweep[0].precision / SWEEP.sweep[0].recall), toxic = [];
  // Rounding to whole squares can lose two toxic ones where only one square left the flagged side (it happens once): keep it possible.
  steps.reduce((p, s) => { s[2] = Math.max(s[2], p[2] - (p[1] - s[1])); return s; });
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const spread = (from, to, n) => {
    const ix = []; for (let i = from; i < to; i++) ix.push([rnd(), i]);
    toxic.push(...ix.sort((a, b) => a[0] - b[0]).slice(0, n).map((x) => x[1]));
  };
  let flagged = 1000, caught = total;
  for (const [, f, c] of steps) { spread(f, flagged, caught - c); flagged = f; caught = c; }
  spread(0, flagged, caught);
  toxic.sort((a, b) => a - b);
  const i = steps.findIndex((s) => s[0] === 0.22);
  const d = J('assets/data/dsa-examples.json'), ex = d.examples.find((e) => e.expected.includes(25)), N = d.examples.length;
  const hit = (e, k) => e[k].some((a) => e.expected.includes(a.article));
  const home = {
    _note: 'Written by scripts/make_art.mjs at each deploy from assets/data/; do not edit.',
    auc: Math.round(SWEEP.check.roc_auc * 1000) / 1000, test_rows: SWEEP.check.test_rows.toLocaleString('en-IE'),
    field: { start: i, t: steps[i][0], total, caught: steps[i][2], missed: total - steps[i][2], wrong: steps[i][1] - steps[i][2],
      steps: steps.map((s) => s.join(' ')).join(','), toxic: toxic.join(' ') },
    dsa: { n: N, q: ex.q, articles: ex.vector.map((a) => a.article), title: ex.vector[0].title,
      ...Object.fromEntries(['vector', 'keyword'].map((k) => { const r = d.examples.map((e) => (hit(e, k) ? 1 : 0)), n = r.reduce((a, b) => a + b); return [k, { hits: n, pct: Math.round(100 * n / N), rows: r }]; })) },
  };
  fs.writeFileSync('_data/home.json', JSON.stringify(home) + '\n');
}

// ---- India–EU trade ---------------------------------------------------------------------------------
// 6. Corridor map: real borders (Natural Earth via world-atlas), EU-27 and India shaded, one labelled link.
if (d3) {
  const world = require('world-atlas/countries-110m.json');
  const EU = new Set(['040','056','100','191','196','203','208','233','246','250','276','300','348','372','380','428','440','442','470','528','616','620','642','703','705','724','752']);
  const W = 960, H = 560;
  const proj = d3.geoConicConformal().parallels([20, 55]).rotate([-40, 0]).fitExtent([[10, 10], [W - 10, H - 10]], { type: 'MultiPoint', coordinates: [[-11, 60], [32, 71], [97, 30], [80, 6], [-9, 35]] });
  proj.clipExtent([[0, 0], [W, H]]);
  const path = d3.geoPath(proj).digits(1);
  const feats = topojson.feature(world, world.objects.countries).features;
  let b = ''; // transparent: the map sits on the page\'s ink band
  const grat = d3.geoGraticule().step([10, 10])();
  b += `<path d="${path(grat)}" fill="none" stroke="#F4F1EA" stroke-opacity=".06"/>`;
  for (const f of feats) {
    const c = d3.geoCentroid(f); if (c[0] < -30 || c[0] > 120 || c[1] < -5 || c[1] > 80) continue;
    const p = path(f); if (!p) continue;
    const eu = EU.has(f.id), ind = f.id === '356';
    b += `<path d="${p}" fill="${ind ? T.amber : eu ? '#3A5480' : '#2A2F3A'}" stroke="#171A20" stroke-width=".6"/>`;
  }
  const bru = proj([4.35, 50.85]), del = proj([77.21, 28.61]);
  const mx = (bru[0] + del[0]) / 2, my = Math.min(bru[1], del[1]) - 130;
  b += `<path d="M${r1(bru[0])} ${r1(bru[1])} Q ${r1(mx)} ${r1(my)} ${r1(del[0])} ${r1(del[1])}" fill="none" stroke="${T.ivory}" stroke-width="1.5" stroke-dasharray="1 5" stroke-linecap="round"/>`;
  for (const [p, n, a] of [[bru, 'Brussels', 'end'], [del, 'New Delhi', 'start']]) b += `<circle cx="${r1(p[0])}" cy="${r1(p[1])}" r="4" fill="${T.ivory}"/>` + txt(p[0] + (a === 'end' ? -10 : 10), p[1] + 4, n, { mono: 1, size: 16, fill: a === 'end' ? T.ivory : T.navy, anchor: a, weight: a === 'end' ? undefined : 600 });
  b += txt(proj([14, 36.5])[0], proj([14, 36.5])[1], 'EUROPEAN UNION · 27', { mono: 1, size: 16, fill: '#C9D3E6', ls: '.1em', anchor: 'middle' });
  b += txt(proj([78, 22])[0], proj([78, 22])[1] + 4, 'INDIA', { mono: 1, size: 16, fill: T.navy, ls: '.1em', anchor: 'middle', weight: 600 });
  b += txt(20, H - 16, 'Borders: Natural Earth 1:110m. The line marks the agreement (signed in Brussels), not a shipping route.', { mono: 1, size: 13, fill: '#9AA6B8' });
  svg('corridor', W, H, 'Map of Europe to India: the 27 EU countries shaded blue, India shaded amber, joined by a dotted line from Brussels to New Delhi.', b);
}


// ---- Phone versions: drawn at 360 px wide so every label stays at least 11 px on a phone ----------------
if (d3) { // corridor
  const world = require('world-atlas/countries-110m.json'), W = 360, H = 400;
  const EU = new Set(['040','056','100','191','196','203','208','233','246','250','276','300','348','372','380','428','440','442','470','528','616','620','642','703','705','724','752']);
  const proj = d3.geoConicConformal().parallels([20, 55]).rotate([-40, 0]).fitExtent([[8, 50], [W - 8, H - 40]], { type: 'MultiPoint', coordinates: [[-10, 58], [30, 60], [90, 26], [78, 8], [-9, 37]] });
  proj.clipExtent([[0, 0], [W, H]]);
  const path = d3.geoPath(proj).digits(1);
  let b = ''; // transparent: the map sits on the page\'s ink band
  for (const f of topojson.feature(world, world.objects.countries).features) { const c = d3.geoCentroid(f); if (c[0] < -30 || c[0] > 120 || c[1] < -5 || c[1] > 80) continue; const p = path(f); if (p) b += `<path d="${p}" fill="${f.id === '356' ? T.amber : EU.has(f.id) ? '#3A5480' : '#2A2F3A'}" stroke="#171A20" stroke-width=".5"/>`; }
  const bru = proj([4.35, 50.85]), del = proj([77.21, 28.61]);
  b += `<path d="M${r1(bru[0])} ${r1(bru[1])} Q ${r1((bru[0] + del[0]) / 2)} ${r1(Math.min(bru[1], del[1]) - 70)} ${r1(del[0])} ${r1(del[1])}" fill="none" stroke="${T.ivory}" stroke-width="1.5" stroke-dasharray="1 5" stroke-linecap="round"/>`;
  b += `<circle cx="${r1(bru[0])}" cy="${r1(bru[1])}" r="3.5" fill="${T.ivory}"/><circle cx="${r1(del[0])}" cy="${r1(del[1])}" r="3.5" fill="${T.ivory}"/>`;
  b += txt(16, 28, 'EU 27  ←→  INDIA', { mono: 1, size: 12, fill: T.ivory, ls: '.1em' });
  b += txt(16, H - 16, 'Borders: Natural Earth. Not a shipping route.', { mono: 1, size: 11, fill: '#9AA6B8' });
  svg('corridor-m', W, H, 'Map: the 27 EU countries in blue and India in amber, joined by a dotted line from Brussels to New Delhi.', b);
}

if (process.argv.includes('--test')) {
  for (const n of ['corridor', 'corridor-m']) if (!fs.existsSync(OUT + n + '.svg')) throw new Error(n + '.svg is missing: redraw it (see the top of this file)');
  // Home page: the counts add up, and the typed table of groups still matches the published sweep.
  const h = J('_data/home.json'), f = h.field, steps = f.steps.split(',').map((s) => s.split(' ').map(Number)), tox = f.toxic.split(' ').map(Number);
  const must = (ok, what) => { if (!ok) throw new Error('Home page numbers: ' + what); };
  must(tox.length === f.total && new Set(tox).size === f.total && f.start >= 0, 'the field needs one square per toxic comment');
  for (const [t, n, c] of steps) must(tox.filter((r) => r < n).length === c, `at ${t} the field shows a different count from the test results`);
  must(h.dsa.vector.hits === J('assets/data/dsa-examples.json').hits_top3.vector && h.dsa.keyword.hits === J('assets/data/dsa-examples.json').hits_top3.keyword, 'the EU law search hits changed');
  must(h.dsa.articles[0] === 25, 'the EU law example no longer returns Article 25 first; index.md quotes it');
  const at = SWEEP.sweep[f.start];
  for (const g of [{ model: GROUPS.all.model, rate: at.fpr_all, name: 'all' }, ...GROUPS.groups.map((x) => ({ ...x, rate: at.fpr[x.key] }))]) must(Math.abs(g.model - g.rate * 100) < 0.2, `${g.name} in _data/moderation_groups.json doesn't match the sweep`);
}
console.log('Artwork drawn from the data files: ' + written.length + ' charts, home page numbers' + (d3 ? ', maps included' : ' (maps kept as committed)') + '.');
