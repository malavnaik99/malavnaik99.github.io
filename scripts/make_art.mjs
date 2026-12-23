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
const TR = (f) => J('_data/india_eu_trade/' + f + '.json');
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

// 7. Tariff comparison: today, year 1 (where given), the final duty and when it's reached, for every row with a number in sectors.json.
const part = (r) => (r.duty_after.includes('about') ? ' (about' + r.duty_after.split('(about')[1] : ''); // a cut that reaches only some lines says so in the row's name
const when = (r) => (r.full_from.includes(' to ') ? r.full_from : 'from ' + r.full_from);
{
  const cards = TR('sectors').cards, rows = [];
  for (const c of cards) for (const q of c.rates) if (q.today_pct != null) rows.push({ dir: c.direction, name: (c.rates.length > 1 || c.sector === 'all' ? q.label : c.title) + part(q), ...q });
  const W = 960, rowH = 26, groups = [['in-eu', 'INDIA → EU · EU duty on Indian goods'], ['eu-in', 'EU → INDIA · India’s duty on EU goods']];
  let y = 40, b = '';
  const L = 330, R = 790, X = (v) => L + (R - L) * v / 150;
  for (const [dir, head] of groups) {
    b += txt(20, y, head.toUpperCase(), { mono: 1, size: 11, fill: T.charcoal, ls: '.06em' }); y += 18;
    for (const r of rows.filter((r) => r.dir === dir)) {
      y += rowH;
      b += txt(20, y + 4, r.name, { size: 12, fill: T.charcoal });
      b += `<line x1="${L}" x2="${R}" y1="${y}" y2="${y}" stroke="${T.slate}" stroke-opacity=".15"/>`;
      b += `<line x1="${r1(X(r.after_pct))}" x2="${r1(X(r.today_pct))}" y1="${y}" y2="${y}" stroke="${T.slate}" stroke-width="3" stroke-opacity=".35"/>`;
      b += `<circle cx="${r1(X(r.today_pct))}" cy="${y}" r="5" fill="${T.ivory}" stroke="${T.slate}" stroke-width="1.5"/>`;
      b += `<circle cx="${r1(X(r.after_pct))}" cy="${y}" r="5" fill="${T.green}"/>`;
      if (r.year1 && r.year1_pct < r.today_pct) b += `<circle cx="${r1(X(r.year1_pct))}" cy="${y}" r="4" fill="${T.slate}"/>` + (r.today_pct - r.year1_pct > 25 ? txt(X(r.year1_pct), y - 8, r.year1.replace('up to ', '') + ' yr 1', { mono: 1, size: 10, fill: T.slate, anchor: 'middle' }) : '');
      b += txt(W - 8, y + 4, when(r), { mono: 1, size: 10, fill: T.charcoal, anchor: 'end' });
      b += txt(X(r.today_pct) + (r.today_pct > 120 ? -9 : 9), y - 8, r.duty_today + ' today', { mono: 1, size: 10, fill: T.slate, anchor: r.today_pct > 120 ? 'end' : undefined });
      if (r.after_pct > 0) b += txt(X(r.after_pct) - 9, y + 4, r.duty_after.replace(' (within the quota)', ''), { mono: 1, size: 10, fill: T.green, anchor: 'end' });
    }
    y += 40;
  }
  for (const v of [0, 50, 100, 150]) b += txt(X(v), y - 10, v + '%', { mono: 1, size: 10, fill: T.slate, anchor: 'middle' });
  b += `<circle cx="20" cy="${y + 14}" r="5" fill="${T.ivory}" stroke="${T.slate}" stroke-width="1.5"/>` + txt(30, y + 18, 'highest duty today', { size: 11, fill: T.slate });
  b += `<circle cx="170" cy="${y + 14}" r="4" fill="${T.slate}"/>` + txt(180, y + 18, 'year 1', { size: 11, fill: T.slate });
  b += `<circle cx="260" cy="${y + 14}" r="5" fill="${T.green}"/>` + txt(270, y + 18, 'final negotiated duty, reached when the right-hand column says. Not in force yet', { size: 11, fill: T.slate });
  const H = y + 40;
  svg('tariffs', W, H, 'Dot chart comparing today’s highest duty with the final negotiated duty, and when it is reached, for each product group.', `<rect width="${W}" height="${H}" fill="${T.ivory}"/>` + b);
}


// ---- Phone versions: drawn at 360 px wide so every label stays at least 11 px on a phone ----------------
{ // tariffs: one block per product group, label above its line
  const cards = TR('sectors').cards, rows = [];
  for (const c of cards) for (const q of c.rates) if (q.today_pct != null) rows.push({ dir: c.direction, name: (c.rates.length > 1 ? q.label : c.title) + part(q), ...q });
  const W = 360, L = 16, R = 300, X = (v) => L + (R - L) * v / 150;
  let y = 10, b = '';
  for (const [dir, head] of [['in-eu', 'INDIA → EU · EU DUTY'], ['eu-in', 'EU → INDIA · INDIA’S DUTY']]) {
    y += 36; b += txt(L, y, head, { mono: 1, size: 11, fill: T.charcoal, ls: '.06em' }); y += 8;
    for (const r of rows.filter((r) => r.dir === dir)) {
      y += 60;
      b += txt(L, y - 14, r.name.replace(' (bread, biscuits, pasta, chocolate)', ''), { size: 13, fill: T.charcoal });
      b += `<line x1="${L}" x2="${R}" y1="${y}" y2="${y}" stroke="${T.slate}" stroke-opacity=".15"/><line x1="${r1(X(r.after_pct))}" x2="${r1(X(r.today_pct))}" y1="${y}" y2="${y}" stroke="${T.slate}" stroke-width="3" stroke-opacity=".35"/>`;
      b += `<circle cx="${r1(X(r.today_pct))}" cy="${y}" r="5" fill="${T.ivory}" stroke="${T.slate}" stroke-width="1.5"/><circle cx="${r1(X(r.after_pct))}" cy="${y}" r="5" fill="${T.green}"/>`;
      b += txt(W - 8, y + 4, `${r.today_pct}→${r.after_pct}%`, { mono: 1, size: 11, fill: T.slate, anchor: 'end' });
      b += txt(L, y + 18, (r.year1 && r.year1_pct < r.today_pct ? `year 1: ${r.year1.replace('up to ', '')} · ` : '') + 'final: ' + when(r), { size: 11, fill: T.slate });
    }
  }
  y += 40; b += txt(L, y, '○ highest today   ● final duty, not in force yet', { size: 12, fill: T.slate });
  const H = y + 16;
  svg('tariffs-m', W, H, 'Dot chart comparing today’s highest duty with the final negotiated duty, and when it is reached, for each product group.', `<rect width="${W}" height="${H}" fill="${T.ivory}"/>` + b);
}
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
  const hTyped = fs.readFileSync('_includes/trade/page.html', 'utf8').match(/name="tariffs" w=960 h=(\d+)/)[1], hReal = fs.readFileSync(OUT + 'tariffs.svg', 'utf8').match(/height="(\d+)"/)[1];
  if (hTyped !== hReal) throw new Error(`tariffs.svg is ${hReal} high: put h=${hReal} in _includes/trade/page.html (now h=${hTyped})`);
  for (const n of ['tariffs', 'tariffs-m']) {
    const t = fs.readFileSync(OUT + n + '.svg', 'utf8');
    if (!fs.existsSync(OUT + n + '-dark.svg')) throw new Error(n + '-dark.svg is missing');
    if (!written.includes(n) || !t.startsWith('<svg') || !/aria-label="[^"]{20,}"/.test(t) || /NaN|undefined/.test(t)) throw new Error(n + '.svg is missing, empty or broken');
  }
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
