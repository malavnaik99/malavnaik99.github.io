// Draws the redesign's artwork from the site's own data files, so every dot, bar and border is real.
// Run from the repo root: NODE_PATH=<dir with d3-geo, topojson-client, world-atlas> node docs/redesign/art/make_art.mjs
// (npm i d3-geo@3 topojson-client@3 world-atlas@2 in a scratch folder; nothing here is installed in the repo).
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(process.env.NODE_PATH ? process.env.NODE_PATH + '/' : import.meta.url);
const d3 = require('d3-geo');
const topojson = require('topojson-client');
const J = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const OUT = 'docs/redesign/art/';
const C = { ivory: '#F1EEE7', ink: '#171A20', cobalt: '#315BEA', stone: '#B7A58B', grey: '#77736D', text2: '#5F5B55' };
const T = { navy: '#142238', ivory: '#F4F1EA', amber: '#B88B50', amberText: '#8A6430', slate: '#526174', charcoal: '#202630', green: '#2F6B4F' };
const SANS = 'Inter, Arial, sans-serif', MONO = "'JetBrains Mono', ui-monospace, monospace";
const r1 = (n) => Math.round(n * 10) / 10;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const svg = (name, w, h, label, body) => {
  const s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}">${body}</svg>`;
  fs.writeFileSync(OUT + name + '.svg', s);
  return s;
};
const txt = (x, y, s, o = {}) => `<text x="${r1(x)}" y="${r1(y)}" font-family="${o.mono ? MONO : SANS}" font-size="${o.size || 11}" fill="${o.fill || C.text2}"${o.anchor ? ` text-anchor="${o.anchor}"` : ''}${o.weight ? ` font-weight="${o.weight}"` : ''}${o.ls ? ` letter-spacing="${o.ls}"` : ''}>${esc(s)}</text>`;

// ---- Shared: the Dublinbikes snapshot (_data/sky.json) -------------------------------------------------
const sky = J('_data/sky.json');
const HOUR = sky.hours.length - 1;                    // the snapshot's last hour
const st = sky.stations.map((s, i) => ({ name: s[0], lat: s[1], lon: s[2], cap: s[3], bikes: sky.bikes[i][HOUR] }));
const snapLabel = sky.generated_utc.slice(0, 10);

// 1. The Engineering Signal (home hero): real station positions resolve into an ordered model.
//    Desktop reads left to right; the phone version reads top to bottom, drawn for its own width.
function signal(mobile) {
  const W = mobile ? 360 : 640, H = mobile ? 560 : 440, lon = st.map((s) => s.lon), lat = st.map((s) => s.lat);
  const [x0, x1, y0, y1] = [Math.min(...lon), Math.max(...lon), Math.min(...lat), Math.max(...lat)];
  const kx = (mobile ? 280 : 230) / (x1 - x0), ky = kx * 1.66;           // 1/cos(53.3°) keeps Dublin's shape
  const P = st.map((s) => ({ ...s, x: (mobile ? 40 : 40) + (s.lon - x0) * kx, y: (mobile ? 64 : 110) + (y1 - s.lat) * ky }));
  const sorted = [...P].sort((a, b) => b.bikes - a.bikes);
  const cols = mobile ? 15 : 10, cell = mobile ? 18.6 : 18, gx = mobile ? 40 : 410, gy = mobile ? 352 : 110;
  sorted.forEach((s, i) => { s.gx = gx + (i % cols) * cell; s.gy = gy + Math.floor(i / cols) * cell; });
  const maxB = Math.max(...st.map((s) => s.bikes));
  const pick = sorted.find((s) => s.name === 'Clarendon Row') || sorted[5];
  const gate = mobile ? 300 : 352;
  let b = `<rect width="${W}" height="${H}" fill="${C.ivory}"/>`;
  for (let x = 0; x <= W; x += 32) b += `<line x1="${x}" y1="0" x2="${x}" y2="${H}" stroke="${C.ink}" stroke-opacity=".05"/>`;
  for (let y = 0; y <= H; y += 32) b += `<line x1="0" y1="${y}" x2="${W}" y2="${y}" stroke="${C.ink}" stroke-opacity=".05"/>`;
  if (mobile) {
    b += `<line x1="24" y1="${gate}" x2="${W - 24}" y2="${gate}" stroke="${C.ink}" stroke-width="1.5"/>`;
    for (let x = 30; x < W - 24; x += 12) b += `<line x1="${x}" y1="${gate - 6}" x2="${x}" y2="${gate + 6}" stroke="${C.ink}" stroke-opacity=".35"/>`;
  } else {
    b += `<line x1="${gate}" y1="80" x2="${gate}" y2="${H - 70}" stroke="${C.ink}" stroke-width="1.5"/>`;
    for (let y = 88; y < H - 70; y += 12) b += `<line x1="${gate - 6}" y1="${y}" x2="${gate + 6}" y2="${y}" stroke="${C.ink}" stroke-opacity=".35"/>`;
  }
  for (const s of P) {
    const c = s === pick ? C.cobalt : C.ink, op = s === pick ? 1 : 0.13, sw = s === pick ? 1.6 : 0.6;
    const d = mobile
      ? `M${r1(s.x)} ${r1(s.y)} C ${r1(s.x)} ${gate - 40}, ${r1(s.gx + 6)} ${gate - 40}, ${r1(s.gx + 6)} ${gate} L ${r1(s.gx + 6)} ${r1(s.gy)}`
      : `M${r1(s.x)} ${r1(s.y)} C 300 ${r1(s.y)}, 300 ${r1(s.gy + 6)}, ${gate} ${r1(s.gy + 6)} L ${r1(s.gx)} ${r1(s.gy + 6)}`;
    b += `<path d="${d}" fill="none" stroke="${c}" stroke-opacity="${op}" stroke-width="${sw}"/>`;
  }
  for (const s of P) b += `<circle cx="${r1(s.x)}" cy="${r1(s.y)}" r="${r1(1.6 + 3.2 * s.bikes / maxB)}" fill="${s === pick ? C.cobalt : C.stone}" ${s.bikes ? '' : `fill-opacity="0" stroke="${C.grey}"`}/>`;
  for (const s of sorted) b += `<rect x="${r1(s.gx)}" y="${r1(s.gy)}" width="12" height="12" fill="${s === pick ? C.cobalt : C.ink}" fill-opacity="${s === pick ? 1 : r1(0.08 + 0.8 * s.bikes / maxB)}"/>`;
  const rows = Math.ceil(sorted.length / cols), note = `■ ${pick.name} · ${pick.bikes} bikes`;
  if (mobile) {
    b += txt(24, 30, 'RAW · 113 STATION READINGS', { mono: 1, size: 11, ls: '.08em', fill: C.ink });
    b += `<rect x="20" y="${gate + 16}" width="230" height="20" fill="${C.ivory}"/>` + txt(24, gate + 30, 'VALIDATED · MODELLED, RANKED', { mono: 1, size: 11, ls: '.08em', fill: C.ink });
    b += txt(gx, gy + rows * cell + 22, note, { mono: 1, size: 11, fill: C.cobalt });
  } else {
    b += txt(40, 60, 'RAW · 113 STATION READINGS', { mono: 1, size: 13, ls: '.08em', fill: C.ink });
    b += txt(40, 76, 'positions as collected, Dublin', { mono: 1, size: 12 });
    b += txt(366, 60, 'VALIDATED · MODELLED', { mono: 1, size: 13, ls: '.08em', fill: C.ink });
    b += txt(410, 76, 'one row per station, ranked', { mono: 1, size: 12 });
    b += txt(gx, gy + rows * cell + 22, note, { mono: 1, size: 12, fill: C.cobalt });
    b += txt(40, H - 28, `Data: Dublinbikes snapshot, ${snapLabel}. Each dot is a real station.`, { mono: 1, size: 12 });
  }
  return svg(mobile ? 'signal-m' : 'signal', W, H, 'Dublinbikes station readings, placed at their real positions, pass through a validation line and become an ordered grid, one cell per station.', b);
}
signal(false); signal(true);

// 2. Dublinbikes project: station map with a freshness stamp, from the same snapshot.
{
  const W = 720, H = 360, out = J('assets/data/dublin-outlines.json');
  const kx = 4200, ky = kx * 1.66, lx = -6.318, ty = 53.362;
  const X = (lo) => 30 + (lo - lx) * kx, Y = (la) => 20 + (ty - la) * ky;
  let b = `<rect width="${W}" height="${H}" fill="${C.ink}"/>`;
  for (const [k, lines] of Object.entries(out.lines)) {
    const col = k === 'coast' ? '#8C94A8' : k.includes('liffey') ? C.cobalt : '#5A6070';
    for (const l of lines) b += `<polyline points="${l.map(([la, lo]) => r1(X(lo)) + ',' + r1(Y(la))).join(' ')}" fill="none" stroke="${col}" stroke-width="${k.includes('liffey') ? 2 : 1}" stroke-opacity=".8"/>`;
  }
  for (const s of st) {
    const f = s.cap ? s.bikes / s.cap : 0;
    b += s.bikes ? `<circle cx="${r1(X(s.lon))}" cy="${r1(Y(s.lat))}" r="${r1(2 + 5 * f)}" fill="#E9ECF5" fill-opacity="${r1(0.35 + 0.65 * f)}"/>` : `<circle cx="${r1(X(s.lon))}" cy="${r1(Y(s.lat))}" r="4" fill="none" stroke="${C.stone}" stroke-width="1.4"/>`;
  }
  const empty = st.filter((s) => !s.bikes).length, total = st.reduce((a, s) => a + s.bikes, 0);
  b += `<rect x="${W - 262}" y="20" width="242" height="58" fill="${C.ink}" stroke="${C.stone}"/>`;
  b += txt(W - 250, 42, 'SAVED SNAPSHOT · NOT LIVE', { mono: 1, size: 11, fill: C.stone, ls: '.06em' });
  b += txt(W - 250, 62, `${sky.generated_utc.replace('T', ' ').slice(0, 16)} UTC`, { mono: 1, size: 11, fill: '#E9ECF5' });
  b += txt(30, H - 20, `${total.toLocaleString('en-IE')} bikes · ${st.length} stations · ${empty} empty (rings) · lines © OpenStreetMap contributors`, { mono: 1, size: 10, fill: '#B4BBCB' });
  svg('dublinbikes', W, H, `Map of ${st.length} Dublinbikes stations from a saved snapshot; brighter dots have more bikes free, rings are empty stations.`, b);
}

// 3. Moderation classifier: precision and recall against the flagging threshold (assets/data/moderation-sweep.json).
{
  const m = J('assets/data/moderation-sweep.json'), W = 720, H = 400, L = 60, R = 690, Tp = 60, B = 330;
  const X = (t) => L + (R - L) * t, Y = (v) => B - (B - Tp) * v;
  const line = (k, col, dash) => `<polyline points="${m.sweep.map((p) => r1(X(p.t)) + ',' + r1(Y(p[k]))).join(' ')}" fill="none" stroke="${col}" stroke-width="2"${dash ? ' stroke-dasharray="5 4"' : ''}/>`;
  let b = `<rect width="${W}" height="${H}" fill="${C.ivory}"/>`;
  for (let v = 0; v <= 1.001; v += 0.25) b += `<line x1="${L}" x2="${R}" y1="${Y(v)}" y2="${Y(v)}" stroke="${C.ink}" stroke-opacity=".08"/>` + txt(L - 10, Y(v) + 4, Math.round(v * 100) + '%', { mono: 1, size: 10, anchor: 'end' });
  for (const t of [0, 0.25, 0.5, 0.75, 1]) b += txt(X(t), B + 20, t.toFixed(2), { mono: 1, size: 10, anchor: 'middle' });
  b += txt((L + R) / 2, B + 44, 'flag threshold (model score)', { mono: 1, size: 10, anchor: 'middle' });
  b += line('recall', C.ink) + line('precision', C.cobalt) + line('flagged', C.grey, 1);
  const c = m.check, tx = X(c.review_threshold);
  b += `<line x1="${r1(tx)}" x2="${r1(tx)}" y1="${Tp - 10}" y2="${B}" stroke="${C.cobalt}" stroke-dasharray="2 3"/>`;
  b += txt(tx + 8, Tp - 2, `review threshold ${c.review_threshold.toFixed(2)}: precision ${(c.review_precision * 100).toFixed(1)}%, recall ${(c.review_recall * 100).toFixed(1)}%`, { mono: 1, size: 10, fill: C.cobalt });
  b += txt(L, 28, `EVALUATION · ${c.test_rows.toLocaleString('en-IE')} HELD-OUT COMMENTS · ROC-AUC ${c.roc_auc.toFixed(3)}`, { mono: 1, size: 11, fill: C.ink, ls: '.06em' });
  const lg = [['recall', C.ink], ['precision', C.cobalt], ['share flagged', C.grey]];
  lg.forEach(([n, col], i) => { b += `<line x1="${470 + i * 80}" x2="${486 + i * 80}" y1="24" y2="24" stroke="${col}" stroke-width="2"/>` + txt(490 + i * 80, 28, n, { size: 10 }); });
  svg('moderation', W, H, 'Line chart: as the flag threshold rises, recall falls and precision rises; the chosen review threshold is marked.', b);
}

// 4. Ask the DSA: 93 articles, the three a real test question returned (assets/data/dsa-examples.json).
{
  const d = J('assets/data/dsa-examples.json'), ex = d.examples[0], W = 720, H = 360;
  const hits = (ex.vector || ex.keyword).map((a) => a.article), cols = 31;
  let b = `<rect width="${W}" height="${H}" fill="${C.ivory}"/>`;
  b += txt(40, 40, 'QUESTION', { mono: 1, size: 10, ls: '.08em' }) + txt(40, 62, '“' + ex.q + '”', { size: 15, fill: C.ink });
  b += txt(40, 104, 'REGULATION (EU) 2022/2065 · 93 ARTICLES', { mono: 1, size: 10, ls: '.08em' });
  for (let a = 1; a <= 93; a++) {
    const i = a - 1, x = 40 + (i % cols) * 20.6, y = 116 + Math.floor(i / cols) * 38, on = hits.includes(a), rank = hits.indexOf(a) + 1;
    b += `<rect x="${r1(x)}" y="${y}" width="16" height="28" fill="${on ? C.cobalt : C.ink}" fill-opacity="${on ? 1 : 0.07}"/>`;
    if (on) b += txt(x + 8, y + 18, rank, { mono: 1, size: 10, fill: '#fff', anchor: 'middle' });
  }
  b += txt(40, 254, 'SEMANTIC SEARCH · TOP 3', { mono: 1, size: 10, ls: '.08em' });
  hits.slice(0, 3).forEach((a, i) => { const r = (ex.vector || ex.keyword)[i]; b += txt(40, 278 + i * 20, `${i + 1}  Art. ${a} · ${r.title}`, { size: 12, fill: i ? C.text2 : C.ink }); });
  b += txt(40, H - 14, `Tested on 25 questions: right article in the top 3 for ${d.hits_top3.vector} (vector) vs ${d.hits_top3.keyword} (keyword).`, { mono: 1, size: 10 });
  svg('dsa', W, H, 'The 93 articles of the Digital Services Act as a strip; the three returned for a sample question are highlighted.', b);
}

// 5. Rent: share of take-home pay by county (_data/rent_summary.json).
{
  const r = J('_data/rent_summary.json'), cs = [...r.counties].sort((a, b) => b.share_pct - a.share_pct), W = 720, H = 520;
  let b = `<rect width="${W}" height="${H}" fill="${C.ivory}"/>`;
  b += txt(40, 34, `NEW RENT AS A SHARE OF TYPICAL TAKE-HOME PAY · ${r.latest_label.toUpperCase()}`, { mono: 1, size: 10, fill: C.ink, ls: '.06em' });
  const bw = 520 / 80;
  cs.forEach((c, i) => {
    const y = 52 + i * 17, hl = c.id === 'dublin';
    b += txt(150, y + 10, c.name, { size: 11, anchor: 'end', fill: hl ? C.ink : C.text2, weight: hl ? 600 : 400 });
    b += `<rect x="160" y="${y}" width="${r1(c.share_pct * bw)}" height="11" fill="${hl ? C.cobalt : C.ink}" fill-opacity="${hl ? 1 : 0.55}"/>`;
    b += txt(166 + c.share_pct * bw, y + 10, c.share_pct + '%', { mono: 1, size: 10 });
  });
  b += txt(40, H - 14, `Source: RTB rent register via CSO (data updated ${r.data_updated}); take-home from ${r.earnings_year} earnings.`, { mono: 1, size: 10 });
  svg('rent', W, H, 'Bar chart of new rent as a share of typical take-home pay in each of 26 counties; Dublin is highest.', b);
}

// ---- India–EU trade ---------------------------------------------------------------------------------
const TR = (f) => J('_data/india_eu_trade/' + f + '.json');
// 6. Corridor map: real borders (Natural Earth via world-atlas), EU-27 and India shaded, one labelled link.
{
  const world = require('world-atlas/countries-110m.json');
  const EU = new Set(['040','056','100','191','196','203','208','233','246','250','276','300','348','372','380','428','440','442','470','528','616','620','642','703','705','724','752']);
  const W = 960, H = 560;
  const proj = d3.geoConicConformal().parallels([20, 55]).rotate([-40, 0]).fitExtent([[10, 10], [W - 10, H - 10]], { type: 'MultiPoint', coordinates: [[-11, 60], [32, 71], [97, 30], [80, 6], [-9, 35]] });
  proj.clipExtent([[0, 0], [W, H]]);
  const path = d3.geoPath(proj).digits(1);
  const feats = topojson.feature(world, world.objects.countries).features;
  let b = `<rect width="${W}" height="${H}" fill="${T.navy}"/>`;
  const grat = d3.geoGraticule().step([10, 10])();
  b += `<path d="${path(grat)}" fill="none" stroke="#F4F1EA" stroke-opacity=".06"/>`;
  for (const f of feats) {
    const c = d3.geoCentroid(f); if (c[0] < -30 || c[0] > 120 || c[1] < -5 || c[1] > 80) continue;
    const p = path(f); if (!p) continue;
    const eu = EU.has(f.id), ind = f.id === '356';
    b += `<path d="${p}" fill="${ind ? T.amber : eu ? '#3A5480' : '#1E2F4A'}" stroke="${T.navy}" stroke-width=".6"/>`;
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

// 7. Tariff comparison: today vs negotiated, every row with a number in sectors.json.
{
  const cards = TR('sectors').cards, rows = [];
  for (const c of cards) for (const q of c.rates) if (q.today_pct != null) rows.push({ dir: c.direction, name: c.rates.length > 1 || c.sector === 'all' ? q.label : c.title, ...q });
  const W = 960, rowH = 30, groups = [['in-eu', 'INDIA → EU · EU duty on Indian goods'], ['eu-in', 'EU → INDIA · India’s duty on EU goods']];
  let y = 40, b = '';
  const L = 330, R = 850, X = (v) => L + (R - L) * v / 150;
  for (const [dir, head] of groups) {
    b += txt(20, y, head.toUpperCase(), { mono: 1, size: 11, fill: T.charcoal, ls: '.06em' }); y += 18;
    for (const r of rows.filter((r) => r.dir === dir)) {
      y += rowH;
      b += txt(20, y + 4, r.name, { size: 12, fill: T.charcoal });
      b += `<line x1="${L}" x2="${R}" y1="${y}" y2="${y}" stroke="${T.slate}" stroke-opacity=".15"/>`;
      b += `<line x1="${r1(X(r.after_pct))}" x2="${r1(X(r.today_pct))}" y1="${y}" y2="${y}" stroke="${T.slate}" stroke-width="3" stroke-opacity=".35"/>`;
      b += `<circle cx="${r1(X(r.today_pct))}" cy="${y}" r="5" fill="${T.ivory}" stroke="${T.slate}" stroke-width="1.5"/>`;
      b += `<circle cx="${r1(X(r.after_pct))}" cy="${y}" r="5" fill="${T.green}"/>`;
      b += txt(X(r.today_pct) + (r.today_pct > 120 ? -9 : 9), y - 8, r.duty_today + ' today', { mono: 1, size: 10, fill: T.slate, anchor: r.today_pct > 120 ? 'end' : undefined });
      if (r.after_pct > 0) b += txt(X(r.after_pct) - 9, y + 4, r.duty_after.replace('(within the quota)', 'in quota'), { mono: 1, size: 10, fill: T.green, anchor: 'end' });
    }
    y += 40;
  }
  for (const v of [0, 50, 100, 150]) b += txt(X(v), y - 10, v + '%', { mono: 1, size: 10, fill: T.slate, anchor: 'middle' });
  b += `<circle cx="20" cy="${y + 14}" r="5" fill="${T.ivory}" stroke="${T.slate}" stroke-width="1.5"/>` + txt(30, y + 18, 'headline duty today (upper limit)', { size: 11, fill: T.slate });
  b += `<circle cx="260" cy="${y + 14}" r="5" fill="${T.green}"/>` + txt(270, y + 18, 'negotiated duty once the deal applies — not in force yet', { size: 11, fill: T.slate });
  const H = y + 40;
  svg('tariffs', W, H, 'Dot chart comparing today’s headline duty with the negotiated duty for each product group with a published figure.', `<rect width="${W}" height="${H}" fill="${T.ivory}"/>` + b);
}

// 8. Sector matrix data (rendered as an HTML table in the concepts): real counts from sources.json and sectors.json.
{
  const S = TR('sectors'), src = TR('sources').sources;
  const m = S.sectors.map((s) => {
    const card = (dir) => S.cards.find((c) => c.sector === s.id && c.direction === dir);
    const fmt = (c) => {
      if (!c) return null;
      const q = c.rates[0], more = c.rates.length - 1;
      const rate = !q ? 'Cut; no single rate published' : `${c.rates.length > 1 ? q.label + ': ' : ''}${q.duty_today} → ${q.duty_after.includes('quota') ? q.duty_after.replace('(within the quota)', 'in quota') : q.duty_after.replace(/ \(.*/, '')}${more ? ` (+${more} more)` : ''}`;
      return { rate, timing: c.timing || '' };
    };
    const own = src.filter((x) => x.sectors.includes(s.id));
    return { id: s.id, name: s.name, in_eu: fmt(card('in-eu')), eu_in: fmt(card('eu-in')), resources: own.filter((x) => !x.id.startsWith('fair-')).length, fairs: own.filter((x) => x.id.startsWith('fair-')).length };
  });
  fs.writeFileSync(OUT + 'sector-matrix.json', JSON.stringify(m, null, 1));
}
console.log('done');

// ---- Phone versions: drawn at 360 px wide so every label stays at least 11 px on a phone ----------------
{ // moderation
  const m = J('assets/data/moderation-sweep.json'), W = 360, H = 330, L = 44, R = 344, Tp = 70, B = 270;
  const X = (t) => L + (R - L) * t, Y = (v) => B - (B - Tp) * v, c = m.check;
  const line = (k, col, dash) => `<polyline points="${m.sweep.map((p) => r1(X(p.t)) + ',' + r1(Y(p[k]))).join(' ')}" fill="none" stroke="${col}" stroke-width="2"${dash ? ' stroke-dasharray="5 4"' : ''}/>`;
  let b = `<rect width="${W}" height="${H}" fill="${C.ivory}"/>`;
  for (const v of [0, 0.5, 1]) b += `<line x1="${L}" x2="${R}" y1="${Y(v)}" y2="${Y(v)}" stroke="${C.ink}" stroke-opacity=".08"/>` + txt(L - 6, Y(v) + 4, Math.round(v * 100) + '%', { mono: 1, size: 11, anchor: 'end' });
  for (const t of [0, 0.5, 1]) b += txt(X(t), B + 18, t.toFixed(1), { mono: 1, size: 11, anchor: 'middle' });
  b += line('recall', C.ink) + line('precision', C.cobalt) + line('flagged', C.grey, 1);
  const tx = X(c.review_threshold);
  b += `<line x1="${r1(tx)}" x2="${r1(tx)}" y1="${Tp}" y2="${B}" stroke="${C.cobalt}" stroke-dasharray="2 3"/>`;
  b += txt(16, 22, `${c.test_rows.toLocaleString('en-IE')} HELD-OUT COMMENTS`, { mono: 1, size: 11, fill: C.ink });
  b += txt(16, 42, `threshold ${c.review_threshold.toFixed(2)} → precision ${(c.review_precision * 100).toFixed(1)}%, recall ${(c.review_recall * 100).toFixed(1)}%`, { mono: 1, size: 11, fill: C.cobalt });
  [['recall', C.ink], ['precision', C.cobalt], ['flagged', C.grey]].forEach(([n, col], i) => { b += `<line x1="${16 + i * 110}" x2="${32 + i * 110}" y1="${H - 22}" y2="${H - 22}" stroke="${col}" stroke-width="2"/>` + txt(38 + i * 110, H - 18, n, { size: 12 }); });
  svg('moderation-m', W, H, 'Line chart: as the flag threshold rises, recall falls and precision rises; the chosen review threshold is marked.', b);
}
{ // bikes
  const out = J('assets/data/dublin-outlines.json'), W = 360, H = 330, kx = 3300, ky = kx * 1.66, lx = -6.312, ty = 53.366;
  const X = (lo) => 10 + (lo - lx) * kx, Y = (la) => 70 + (ty - la) * ky;
  let b = `<rect width="${W}" height="${H}" fill="${C.ink}"/>`;
  for (const [k, lines] of Object.entries(out.lines)) for (const l of lines) b += `<polyline points="${l.map(([la, lo]) => r1(X(lo)) + ',' + r1(Y(la))).join(' ')}" fill="none" stroke="${k.includes('liffey') ? C.cobalt : '#5A6070'}" stroke-width="${k.includes('liffey') ? 2 : 1}"/>`;
  for (const s of st) { const f = s.cap ? s.bikes / s.cap : 0; b += s.bikes ? `<circle cx="${r1(X(s.lon))}" cy="${r1(Y(s.lat))}" r="${r1(1.5 + 3.5 * f)}" fill="#E9ECF5" fill-opacity="${r1(0.35 + 0.65 * f)}"/>` : `<circle cx="${r1(X(s.lon))}" cy="${r1(Y(s.lat))}" r="3" fill="none" stroke="${C.stone}" stroke-width="1.3"/>`; }
  b += `<rect x="0" y="0" width="${W}" height="44" fill="${C.ink}"/>` + txt(16, 27, `SNAPSHOT · ${sky.generated_utc.slice(0, 16).replace('T', ' ')} UTC · NOT LIVE`, { mono: 1, size: 11, fill: C.stone });
  b += `<rect x="0" y="${H - 36}" width="${W}" height="36" fill="${C.ink}"/>` + txt(16, H - 14, `${st.length} stations · rings = empty · © OpenStreetMap`, { mono: 1, size: 11, fill: '#B4BBCB' });
  svg('dublinbikes-m', W, H, 'Map of Dublinbikes stations from a saved snapshot; rings are empty stations.', b);
}
{ // tariffs: one block per product group, label above its line
  const cards = TR('sectors').cards, rows = [];
  for (const c of cards) for (const q of c.rates) if (q.today_pct != null) rows.push({ dir: c.direction, name: c.rates.length > 1 ? q.label : c.title, ...q });
  const W = 360, L = 16, R = 300, X = (v) => L + (R - L) * v / 150;
  let y = 10, b = '';
  for (const [dir, head] of [['in-eu', 'INDIA → EU · EU DUTY'], ['eu-in', 'EU → INDIA · INDIA’S DUTY']]) {
    y += 36; b += txt(L, y, head, { mono: 1, size: 11, fill: T.charcoal, ls: '.06em' }); y += 8;
    for (const r of rows.filter((r) => r.dir === dir)) {
      y += 46;
      b += txt(L, y - 14, r.name.replace(' (bread, biscuits, pasta, chocolate)', ''), { size: 13, fill: T.charcoal });
      b += `<line x1="${L}" x2="${R}" y1="${y}" y2="${y}" stroke="${T.slate}" stroke-opacity=".15"/><line x1="${r1(X(r.after_pct))}" x2="${r1(X(r.today_pct))}" y1="${y}" y2="${y}" stroke="${T.slate}" stroke-width="3" stroke-opacity=".35"/>`;
      b += `<circle cx="${r1(X(r.today_pct))}" cy="${y}" r="5" fill="${T.ivory}" stroke="${T.slate}" stroke-width="1.5"/><circle cx="${r1(X(r.after_pct))}" cy="${y}" r="5" fill="${T.green}"/>`;
      b += txt(W - 8, y + 4, `${r.today_pct}→${r.after_pct}%`, { mono: 1, size: 11, fill: T.slate, anchor: 'end' });
    }
  }
  y += 34; b += txt(L, y, '○ today (upper limit)   ● negotiated, not in force', { size: 12, fill: T.slate });
  const H = y + 16;
  svg('tariffs-m', W, H, 'Dot chart comparing today’s headline duty with the negotiated duty for each product group with a published figure.', `<rect width="${W}" height="${H}" fill="${T.ivory}"/>` + b);
}
{ // corridor
  const world = require('world-atlas/countries-110m.json'), W = 360, H = 400;
  const EU = new Set(['040','056','100','191','196','203','208','233','246','250','276','300','348','372','380','428','440','442','470','528','616','620','642','703','705','724','752']);
  const proj = d3.geoConicConformal().parallels([20, 55]).rotate([-40, 0]).fitExtent([[8, 50], [W - 8, H - 40]], { type: 'MultiPoint', coordinates: [[-10, 58], [30, 60], [90, 26], [78, 8], [-9, 37]] });
  proj.clipExtent([[0, 0], [W, H]]);
  const path = d3.geoPath(proj).digits(1);
  let b = `<rect width="${W}" height="${H}" fill="${T.navy}"/>`;
  for (const f of topojson.feature(world, world.objects.countries).features) { const c = d3.geoCentroid(f); if (c[0] < -30 || c[0] > 120 || c[1] < -5 || c[1] > 80) continue; const p = path(f); if (p) b += `<path d="${p}" fill="${f.id === '356' ? T.amber : EU.has(f.id) ? '#3A5480' : '#1E2F4A'}" stroke="${T.navy}" stroke-width=".5"/>`; }
  const bru = proj([4.35, 50.85]), del = proj([77.21, 28.61]);
  b += `<path d="M${r1(bru[0])} ${r1(bru[1])} Q ${r1((bru[0] + del[0]) / 2)} ${r1(Math.min(bru[1], del[1]) - 70)} ${r1(del[0])} ${r1(del[1])}" fill="none" stroke="${T.ivory}" stroke-width="1.5" stroke-dasharray="1 5" stroke-linecap="round"/>`;
  b += `<circle cx="${r1(bru[0])}" cy="${r1(bru[1])}" r="3.5" fill="${T.ivory}"/><circle cx="${r1(del[0])}" cy="${r1(del[1])}" r="3.5" fill="${T.ivory}"/>`;
  b += txt(16, 28, 'EU 27  ←→  INDIA', { mono: 1, size: 12, fill: T.ivory, ls: '.1em' });
  b += txt(16, H - 16, 'Borders: Natural Earth. Not a shipping route.', { mono: 1, size: 11, fill: '#9AA6B8' });
  svg('corridor-m', W, H, 'Map: the 27 EU countries in blue and India in amber, joined by a dotted line from Brussels to New Delhi.', b);
}

{ // rent, drawn at 360 px for narrow columns and phones
  const r = J('_data/rent_summary.json'), cs = [...r.counties].sort((a, b) => b.share_pct - a.share_pct), W = 360, H = 60 + cs.length * 18 + 50;
  let b = `<rect width="${W}" height="${H}" fill="${C.ivory}"/>`;
  b += txt(0, 18, 'RENT ÷ TAKE-HOME PAY', { mono: 1, size: 11, fill: C.ink, ls: '.06em' }) + txt(0, 36, r.latest_label + ', new tenancies', { mono: 1, size: 11 });
  const bw = 210 / 75;
  cs.forEach((c, i) => {
    const y = 52 + i * 18, hl = c.id === 'dublin';
    b += txt(96, y + 11, c.name, { size: 12, anchor: 'end', fill: hl ? C.ink : C.text2, weight: hl ? 600 : 400 });
    b += `<rect x="104" y="${y + 2}" width="${r1(c.share_pct * bw)}" height="11" fill="${hl ? C.cobalt : C.ink}" fill-opacity="${hl ? 1 : 0.55}"/>`;
    b += txt(110 + c.share_pct * bw, y + 12, c.share_pct + '%', { mono: 1, size: 11 });
  });
  b += txt(0, H - 26, 'Source: RTB rents via CSO, updated', { mono: 1, size: 11 }) + txt(0, H - 10, `${r.data_updated}; take-home: ${r.earnings_year} pay.`, { mono: 1, size: 11 });
  svg('rent-m', W, H, 'Bar chart of new rent as a share of typical take-home pay in each of 26 counties; Dublin is highest at ' + cs[0].share_pct + '%.', b);
}
console.log('phone versions done');

