/* Near — what there is close to a place of the plan (fetchNearby in app.js does the looking) and along the road between two of them.
   Along the road only OpenStreetMap is asked, a few boxes around the whole way: little data, good on a phone abroad. Loaded after app.js, before plan.js. */
'use strict';
const Near = (() => {
  // off: how far from the road is still worth it, in metres; cut: into how many pieces a long way is cut (every answer has 40 places at most)
  const WAY = {
    rest: { label: 'จุดพักรถ', icon: '⛽', color: '#5b6bff', q: ['[rest area]', '[highway=services]'], jp: ['道の駅'], off: 700, offJp: 3500, cut: 1, unnamed: true },
    sights: { ...CATS.sights, q: ['[attraction]', '[museum]', '[castle]', '[viewpoint]'], off: 5000, cut: 1 },
    temple: { ...CATS.temple, q: ['[place of worship]'], off: 3000, cut: 2 },
    food: { ...CATS.food, q: ['[restaurant]'], off: 1500, cut: 3 },
    cafe: { ...CATS.cafe, q: ['[cafe]'], off: 1500, cut: 3 },
    shop: { ...CATS.shop, q: ['[mall]', '[department store]'], off: 3000, cut: 1 },
    market: { ...CATS.market, q: ['[marketplace]', '[supermarket]'], off: 1500, cut: 2 },
    mart: { ...CATS.mart, q: ['[convenience store]'], off: 600, cut: 3 },
    fuel: { ...CATS.fuel, q: ['[fuel]'], off: 600, cut: 3, unnamed: true },
    toilet: { ...CATS.toilet, q: ['[toilets]'], off: 600, cut: 2, unnamed: true },
  };
  const MAIN = ['attraction', 'museum', 'castle', 'viewpoint', 'theme_park', 'zoo', 'aquarium'];
  const LEFT = ['JP', 'TH', 'HK', 'MO', 'SG', 'MY', 'ID', 'GB', 'IE', 'AU', 'NZ', 'IN', 'LK', 'NP', 'ZA']; // where one drives on the left
  function ruler(line) { // [[lng, lat]] → where along the way a point is, and how far from it
    const cum = [0];
    for (let i = 1; i < line.length; i++) cum.push(cum[i - 1] + distM(line[i - 1][1], line[i - 1][0], line[i][1], line[i][0]));
    const at = (lat, lng) => {
      const kx = Math.cos((lat * Math.PI) / 180) * 111320, ky = 110540;
      let off = Infinity, m = 0, right = false;
      for (let i = 1; i < line.length; i++) {
        const ax = (line[i - 1][0] - lng) * kx, ay = (line[i - 1][1] - lat) * ky, dx = (line[i][0] - line[i - 1][0]) * kx, dy = (line[i][1] - line[i - 1][1]) * ky, l2 = dx * dx + dy * dy;
        const t = l2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l2)) : 0, d = Math.hypot(ax + t * dx, ay + t * dy);
        if (d < off) { off = d; m = cum[i - 1] + (cum[i] - cum[i - 1]) * t; right = dx * (ay + t * dy) - dy * (ax + t * dx) > 0; } // seen from the car
      }
      return { off, m, right };
    };
    return { all: cum.at(-1), cum, at };
  }
  const cache = new Map();
  async function along(line, cat, cc, gone) { // → the best dozen, in the order one drives past them
    const c = WAY[cat], key = `${cat}|${line[0]}|${line.at(-1)}|${line.length}`;
    if (cache.has(key)) return cache.get(key);
    const r = ruler(line), n = Math.max(1, Math.min(c.cut, Math.ceil(r.all / 25000))), ends = Math.min(2500, r.all * .15), found = [], seen = new Set();
    let bad = 0, asked = 0;
    const ask = async (q, part, off) => {
      const pad = off / 111000 + .003, xs = part.map((p) => p[0]), ys = part.map((p) => p[1]);
      asked++;
      try {
        for (const e of await nominatim({ q, viewbox: [Math.min(...xs) - pad * 1.2, Math.max(...ys) + pad, Math.max(...xs) + pad * 1.2, Math.min(...ys) - pad].join(',') }, gone)) {
          const t = e.extratags || {}, nm = e.namedetails || {}, lat = +e.lat, lng = +e.lon, real = nm['name:th'] || nm['name:en'] || nm.name || e.name || '';
          if ((!real && !c.unnamed) || /^(private|no)$/.test(t.access || '')) continue;
          const w = r.at(lat, lng), id = `${real}|${lat.toFixed(2)},${lng.toFixed(2)}`;
          if (w.off > off || w.m < ends || w.m > r.all - ends || seen.has(id)) continue; // close to either end: that is "near the place" already
          if (cat === 'rest' && !/道の駅/.test(nm.name || e.name) && w.off > 25 && w.right === LEFT.includes(cc)) continue; // on the other side of the motorway: no way in
          seen.add(id);
          const kind = cat === 'rest' ? (/道の駅/.test(nm.name || e.name) ? 'จุดพักรถ มีของฝาก' : 'จุดพักรถ') : KIND_TH[e.type] || c.label;
          found.push({ id: e.osm_type + e.osm_id, name: real || kind, alt: nm.name && nm.name !== real ? nm.name : '', named: !!real, kind, extra: extraInfo(cat, e.type, t), famous: !!(t.wikipedia || t.wikidata), main: MAIN.includes(e.type), lat, lng, off: w.off, m: w.m });
        }
      } catch (e) { if (gone()) throw new Error('stale'); bad++; }
      if (gone()) throw new Error('stale');
    };
    for (let i = 0; i < n; i++) {
      const from = r.cum.findIndex((m) => m >= (r.all * i) / n), to = r.cum.findIndex((m) => m >= (r.all * (i + 1)) / n - 1), part = line.slice(Math.max(0, from - 1), (to < 0 ? line.length : to) + 1);
      for (const q of c.q) await ask(q, part, c.off);
      if (c.jp && cc === 'JP') for (const q of c.jp) await ask(q, part, c.offJp);
    }
    if (bad === asked) throw new Error('no answer');
    const score = (p) => p.famous * 2 + p.main * .5 + p.named * .5 - p.off / c.off, top = [];
    for (const p of found.sort((a, b) => score(b) - score(a))) if (top.length < 12 && !top.some((q) => q.name === p.name && distM(p.lat, p.lng, q.lat, q.lng) < 800)) top.push(p);
    top.sort((a, b) => a.m - b.m);
    if (!bad) cache.set(key, top);
    return top;
  }
  return { WAY, along };
})();