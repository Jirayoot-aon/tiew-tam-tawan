/* Poster — draws a whole trip plan as one picture to save or send: every day in a column, the whole route on a clean map,
   photos of the places around it. Knows nothing about trips: plan.js hands it the data. Loaded after app.js, before plan.js.
   Photos come from the owner's own pins first, otherwise free ones from Wikipedia / Wikimedia Commons (author named on each). */
'use strict';
const Poster = (() => {
  const INK = '#2b2140', PAPER = '#fffaf0', FONT = "'Mali', sans-serif", M = 24; // M: margin around everything
  const WORDS = {
    th: { day: (n) => `วันที่ ${n}`, none: 'ยังว่างอยู่', more: (n) => `+ อีก ${n} ที่`, stay: 'พัก', dist: 'ระยะทาง', about: 'โดยประมาณ', all: 'รวม', km: 'กม.', m: 'ม.', map: 'แผนที่', high: 'ความสูง', pic: 'รูป' },
    en: { day: (n) => `Day ${n}`, none: 'Nothing planned yet', more: (n) => `+ ${n} more`, stay: 'Stay:', dist: 'Distance', about: 'approximate', all: 'Total', km: 'km', m: 'm', map: 'Map', high: 'Elevation', pic: 'Photos' },
  };
  let T = WORDS.th; // the words of the poster itself; place names in the country's own language go with Thai words
  const DEM = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'; // open data, no key: for the shaded mountains
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const root = document.createElement('div');
  root.id = 'poster';
  root.className = 'hidden';
  root.innerHTML = `<div class="ps-top"><b>🖼️ แผนทริปเป็นรูป</b><button class="icon" data-s="close" aria-label="ปิด">✕</button></div>
    <div class="ps-view"><img alt="แผนทริปทั้งหมดในรูปเดียว"></div>
    <div class="ps-foot"><div class="ps-lang" role="group" aria-label="ภาษาของชื่อสถานที่"></div><p class="ps-tip"></p><div class="ps-pics"></div><button class="primary" data-s="save">💾 เซฟรูป</button></div>
    <div class="fm-wait"><div class="fm-plane">🖼️</div><b></b><i><i></i></i></div>`;
  document.body.appendChild(root);
  const $s = (s) => root.querySelector(s), cv = document.createElement('canvas'), g = cv.getContext('2d');
  let O = null; // the poster that is open

  /* ---------------- small drawing helpers ---------------- */
  function rr(x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    g.beginPath();
    g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }
  function box(x, y, w, h, r, fill = PAPER, lw = 4, off = 5) { // sticker: hard shadow, fill, ink edge
    if (off) { rr(x + off, y + off + 1, w, h, r); g.fillStyle = INK; g.fill(); }
    rr(x, y, w, h, r); g.fillStyle = fill; g.fill();
    if (lw) { g.lineWidth = lw; g.strokeStyle = INK; g.stroke(); }
  }
  const font = (size, w = 700) => { g.font = `${w} ${size}px ${FONT}`; };
  const letters = (s) => (typeof Intl.Segmenter === 'function' ? [...new Intl.Segmenter('th').segment(s)].map((x) => x.segment) : [...s]); // Thai vowels stay with their letter
  const words = (s) => (typeof Intl.Segmenter === 'function' ? [...new Intl.Segmenter('th', { granularity: 'word' }).segment(s)].map((x) => x.segment) : s.split(/(\s+)/));
  function cut(s, max) {
    if (g.measureText(s).width <= max) return s;
    const l = letters(s);
    while (l.length && g.measureText(`${l.join('').trimEnd()}…`).width > max) l.pop();
    return `${l.join('').trimEnd()}…`;
  }
  function wrapped(s, max, lines) { // with the font that is set now
    const w = words(s), out = [''];
    for (let i = 0; i < w.length; i++) {
      const now = out[out.length - 1];
      if (!now.trim() || g.measureText((now + w[i]).trimEnd()).width <= max) out[out.length - 1] = (now + w[i]).trimStart();
      else if (out.length < lines) out.push(w[i].trimStart());
      else { out[out.length - 1] = now + w.slice(i).join(''); break; }
    }
    return out.filter((x) => x.trim()).map((x) => cut(x.trimEnd(), max));
  }
  function text(s, x, y, size, { w = 700, fill = INK, align = 'left', edge = 0, ec = INK, max = 0 } = {}) {
    font(size, w); g.textAlign = align; g.textBaseline = 'middle';
    if (max) s = cut(s, max);
    if (edge) { g.lineWidth = edge; g.strokeStyle = ec; g.lineJoin = 'round'; g.strokeText(s, x, y); }
    g.fillStyle = fill; g.fillText(s, x, y);
    return g.measureText(s).width;
  }
  const wide = (s, size, w = 700) => { font(size, w); return g.measureText(s).width; };
  const snug = (s, size, max, least = .78) => Math.max(size * least, Math.min(size, (size * max) / (wide(s, size) || 1))); // a bit smaller before anything is cut off
  function car(x, y, dir, k, c) { // the same little car as in the film
    g.save(); g.translate(x, y); g.scale(dir * k, k);
    g.lineWidth = 2.6; g.strokeStyle = INK; g.lineJoin = 'round';
    g.fillStyle = 'rgba(20,12,50,.25)'; g.beginPath(); g.ellipse(0, 7, 27, 5, 0, 0, 7); g.fill();
    const poly = (...q) => { g.beginPath(); for (let i = 0; i < q.length; i += 2) g[i ? 'lineTo' : 'moveTo'](q[i], q[i + 1]); g.closePath(); };
    rr(-13, -33, 13, 9, 2.5); g.fillStyle = '#b5793f'; g.fill(); g.stroke();
    rr(1, -31, 9, 7, 2); g.fillStyle = '#7be0b5'; g.fill(); g.stroke();
    g.beginPath(); g.moveTo(-26, 0); g.lineTo(-26, -9); g.quadraticCurveTo(-25, -13, -19, -14); g.lineTo(-14, -23); g.lineTo(9, -23); g.lineTo(17, -13); g.quadraticCurveTo(26, -12, 27, -6); g.lineTo(27, 0); g.closePath(); g.fillStyle = c; g.fill(); g.stroke();
    poly(-12, -14, -10, -20, -3, -20, -3, -14); g.fillStyle = '#c9f1ff'; g.lineWidth = 2; g.fill(); g.stroke();
    poly(1, -14, 1, -20, 7.5, -20, 12, -14); g.fill(); g.stroke();
    g.fillStyle = '#ffd84d'; g.beginPath(); g.arc(24, -7, 2.4, 0, 7); g.fill(); g.stroke();
    for (const q of [-15, 15]) { g.fillStyle = INK; g.beginPath(); g.arc(q, 1, 6.5, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(q, 1, 2.6, 0, 7); g.fill(); }
    g.restore();
  }

  /* ---------------- the column with the days ---------------- */
  const COL = 560, GAP = 16, ROW = 36;
  const cardH = (d, k, most) => Math.round(k * (76 + ROW * (Math.max(1, Math.min(d.items.length, most)) + (d.items.length > most ? 1 : 0)) + (d.stay ? 36 : 0)));
  function titleOf(data, max) {
    for (const size of [76, 68, 60]) if (wide(data.name, size) <= max) return { size, lines: [data.name] };
    font(52);
    return { size: 52, lines: wrapped(data.name, max, 2) };
  }
  function chained(list, max, lines) { // a › b › c, only broken between two names
    const out = [''];
    for (let i = 0; i < list.length; i++) {
      const now = out[out.length - 1], next = now ? `${now} › ${list[i]}` : list[i], tail = i < list.length - 1 ? ' ›' : '';
      if (!now || g.measureText(next + tail).width <= max) out[out.length - 1] = next;
      else if (out.length < lines) { out[out.length - 1] += ' ›'; out.push(list[i]); }
      else { out[out.length - 1] = cut(`${now} › …`, max); break; }
    }
    return out.map((x) => cut(x, max));
  }
  function planColumn(data) { // how big the picture must be for every day to fit, and still be readable
    let best = null;
    for (let cols = 1; cols <= 4; cols++) {
      const w = 60 + cols * COL + (cols - 1) * GAP, W = 2400 + (cols - 1) * 480, inner = w - 60, t = titleOf(data, inner);
      const oneRow = wide(data.sub, 44) + 30 + wide(data.dates, 27) + 44 <= inner, skyH = Math.round(34 + t.lines.length * t.size * 1.22 + (oneRow ? 66 : 122) + 34);
      font(27);
      const cities = data.cities.length > 1 ? chained(data.cities, inner, 3) : [], top = M + skyH + 18 + cities.length * 38 + (cities.length ? 12 : 0);
      for (let H = 1600; H <= 2200; H += 40) for (const k of [1, .92, .85, .78]) for (const most of [99, 8, 6, 4, 3, 2, 1]) {
        const cost = (H - 1600) / 65 + (1 - k) * 18 + (cols - 1) * 8 + (99 - most ? 6 + (8 - most) * 2 : 0);
        if (best && cost >= best.cost) continue;
        const room = H - M - 56 - top, at = [];
        let c = 0, y = 0;
        for (const d of data.days) {
          const h = cardH(d, k, most);
          if (y && y + h > room) { c++; y = 0; }
          at.push({ d, c, y, h });
          y += h + GAP * k;
        }
        if (c < cols && at.every((q) => q.y + q.h <= room)) best = { cost, cols, w, W, H, k, most, t, oneRow, skyH, cities, top, at };
      }
    }
    return best || planColumn({ ...data, days: data.days.slice(0, Math.floor(data.days.length * .8)) }); // more days than any picture holds
  }
  function drawColumn(o) {
    const { data, col: c, H } = o, x = M, y = M, w = c.w, full = H - 2 * M, used = c.top - M + Math.max(...c.at.map((q) => q.y + q.h)) + 74, h = used < full - 170 ? used : full, L = x + 30; // a short trip: a short panel
    box(x, y, w, h, 40, PAPER, 5, 7);
    g.save(); rr(x, y, w, h, 40); g.clip(); // sky, sun, clouds and a hill behind the title
    g.fillStyle = '#a9e2ff'; g.fillRect(x, y, w, c.skyH);
    const free = c.t.lines.length === 1 && wide(c.t.lines[0], c.t.size) < w - 210, sx = x + w - (free ? 78 : 66), sy = free ? y + 70 : y + 34 + c.t.lines.length * c.t.size * 1.22 + 34; // the sun: next to the title, or under it when that is long
    g.lineWidth = 4; g.strokeStyle = INK; g.lineCap = 'round';
    for (let a = 0; a < 12; a++) { const q = (a * Math.PI) / 6; g.beginPath(); g.moveTo(sx + Math.cos(q) * 50, sy + Math.sin(q) * 50); g.lineTo(sx + Math.cos(q) * 62, sy + Math.sin(q) * 62); g.stroke(); }
    g.beginPath(); g.arc(sx, sy, 40, 0, 7); g.fillStyle = '#ffd84d'; g.fill(); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.75)';
    for (const [cx, cy, k] of [[.18, .2, 1], [.6, .16, .8], [.42, .62, 1.1], [.86, .7, .9]]) for (const [a, b, r] of [[-26, 6, 18], [0, 0, 26], [28, 6, 19]]) { g.beginPath(); g.arc(x + w * cx + a * k, y + c.skyH * cy + b * k, r * k, 0, 7); g.fill(); }
    g.fillStyle = '#8ee07a'; g.beginPath(); g.moveTo(x, y + c.skyH);
    for (let i = 0; i <= 40; i++) g.lineTo(x + (w * i) / 40, y + c.skyH - 18 - 9 * Math.sin((i / 40) * Math.PI * 2 * Math.max(1, c.cols) + .6));
    g.lineTo(x + w, y + c.skyH); g.closePath(); g.fill(); g.lineWidth = 4; g.stroke();
    g.fillStyle = INK; g.fillRect(x, y + c.skyH - 2, w, 4);
    g.restore();
    let ty = y + 34;
    for (const l of c.t.lines) { text(l, L, ty + c.t.size * .62, c.t.size, { edge: 12, ec: '#fff' }); ty += c.t.size * 1.22; }
    ty += 32;
    const sw = text(data.sub, L, ty, 44, { fill: '#ff5a4d', edge: 10, ec: '#fff' }), dw = wide(data.dates, 27) + 40;
    const [dx, dy] = c.oneRow ? [L + sw + 26, ty] : [L, ty + 56];
    box(dx, dy - 24, dw, 48, 16, '#ffd84d', 3.5, 4); text(data.dates, dx + 20, dy + 2, 27);
    c.cities.forEach((l, i) => text(l, L, M + c.skyH + 18 + 19 + i * 38, 27, { fill: '#5b4b8a' }));

    const k = c.k;
    for (const { d, c: cc, y: dy2, h: dh } of c.at) {
      const cx = L + cc * (COL + GAP), cy = c.top + dy2, pad = 14 * k, in0 = cx + pad, iw = COL - 2 * pad;
      rr(cx, cy, COL, dh, 20 * k); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 3.5; g.strokeStyle = d.c; g.stroke();
      const lab = T.day(d.d), pw = wide(lab, 24 * k) + 28 * k, ph = 44 * k, py = cy + 11 * k;
      box(in0, py, pw, ph, 14 * k, d.c, 3, 0); text(lab, in0 + 14 * k, py + ph / 2 + 5 * k, 24 * k, { fill: '#fff', edge: 4.5 * k });
      const x2 = in0 + pw + 12 * k, km = d.kmTxt && !o.strip.days ? d.kmTxt : '', kw = km ? text(km, in0 + iw, py + ph / 2 + k, 21 * k, { w: 600, align: 'right', fill: '#6b6480' }) + 12 * k : 0;
      const date = text(d.date, x2, py + ph / 2 + k, 22 * k, { w: 600, fill: '#6b6480', max: iw - pw - 12 * k - kw });
      if (d.title) { const tw = Math.max(40, iw - pw - 24 * k - date - kw); text(d.title, x2 + date + 12 * k, py + ph / 2 + k, snug(d.title, 25 * k, tw), { max: tw }); }
      let ry = py + ph + 8 * k + (ROW * k) / 2;
      const list = d.items.slice(0, c.most), more = d.items.length - list.length;
      if (!list.length) text(T.none, in0 + 6 * k, ry, 22 * k, { w: 600, fill: '#9a93ad' });
      for (const it of list) {
        const bx = in0 + 16 * k;
        if (it.no) {
          g.beginPath(); g.arc(bx, ry, 14.5 * k, 0, 7); g.fillStyle = d.c; g.fill(); g.lineWidth = 2.5; g.strokeStyle = INK; g.stroke();
          text(String(it.no), bx, ry + k, (it.no > 99 ? 13 : 17) * k, { fill: '#fff', align: 'center', edge: 3.5 * k });
        } else if (it.ic) text(it.ic, bx, ry, 22 * k, { align: 'center' });
        else { g.beginPath(); g.arc(bx, ry, 5 * k, 0, 7); g.fillStyle = d.c; g.fill(); }
        text(it.t, in0 + 40 * k, ry + k, 24 * k, { w: 600, max: iw - 42 * k });
        ry += ROW * k;
      }
      if (more > 0) { text(T.more(more), in0 + 40 * k, ry, 22 * k, { w: 600, fill: '#9a93ad' }); ry += ROW * k; }
      if (!list.length) ry += ROW * k;
      if (d.stay) { text('🛏️', in0 + 16 * k, ry, 21 * k, { align: 'center' }); text(`${T.stay} ${d.stay}`, in0 + 40 * k, ry + k, 22 * k, { fill: '#6a4fd0', max: iw - 42 * k }); }
    }
    text('☀️ เที่ยวไปตามตะวัน บุกบั่นไปตามลม', L, y + h - 30, 21, { w: 600, fill: '#9a93ad' });
  }

  /* ---------------- the map behind it ---------------- */
  const mx = (lng) => (lng + 180) / 360, my = (lat) => .5 - Math.log(Math.tan(Math.PI / 4 + (clamp(lat, -85, 85) * Math.PI) / 360)) / (2 * Math.PI);
  const latOf = (y) => (Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180) / Math.PI;
  const keyOf = (c) => `${c[0]},${c[1]}`;
  function mainStops(stops) { // leave out what is a flight away from the trip itself (the airport at home, one stop on the way)
    let groups = [];
    for (const s of stops) {
      const near = groups.filter((q) => q.some((t) => distM(t.c[1], t.c[0], s.c[1], s.c[0]) < 3e5));
      groups = [...groups.filter((q) => !near.includes(q)), [...near.flat(), s]];
    }
    const n = (q) => q.filter((s) => s.no).length, top = Math.max(...groups.map(n));
    return groups.filter((q) => n(q) && n(q) >= top * .2).flat().sort((a, b) => stops.indexOf(a) - stops.indexOf(b));
  }
  function aim(o) { // where the map must look so that the whole route has room for photos around it
    const { W, H, area: a, stops, legs } = o, pts = [...stops.map((s) => s.c), ...legs.flatMap((l) => l.pts)];
    let x0 = 9, y0 = 9, x1 = -9, y1 = -9;
    for (const c of pts) { const x = mx(c[0]), y = my(c[1]); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const aw = a.x1 - a.x0, ah = a.y1 - a.y0, dx = Math.max(x1 - x0, 1e-7), dy = Math.max(y1 - y0, 1e-7);
    const world = clamp(Math.min((aw - Math.min(420, aw * .3)) / dx, (ah - 330) / dy), H * 1.01, 1024 * 2 ** (new Set(stops.map((s) => keyOf(s.c))).size > 1 ? 13.4 : 11.3)); // a single place: from further away, to see where it is
    const cx = (x0 + x1) / 2 - ((a.x0 + a.x1) / 2 - W / 2) / world, cy = clamp((y0 + y1) / 2 - ((a.y0 + a.y1) / 2 - H / 2) / world, H / 2 / world, 1 - H / 2 / world);
    o.cam = { world, cx, cy, z: Math.log2(world / 1024) };
    o.px = (c) => [(mx(c[0]) - cx) * world + W / 2, (my(c[1]) - cy) * world + H / 2];
  }
  function mapStyle(z) { // our own map style without the crowd: land, water, mountains, big roads; the names are drawn by us
    const s = map.getStyle(), road = z < 10.5 ? /^(road|bridge)_(motorway|trunk_primary)$/ : z < 12 ? /^(road|bridge)_(motorway|trunk_primary|secondary_tertiary)$/ : /^(road|bridge)_(motorway|trunk_primary|secondary_tertiary|minor|street|motorway_link|link)$/;
    const base = /^(background|park|landcover_(wood|grass|sand|ice)|waterway_river|water|boundary_[23]|aeroway_(fill|runway))$/;
    const look = {
      background: { 'background-color': '#f1f4dd' }, water: { 'fill-color': '#8fd3f5' }, waterway_river: { 'line-color': '#8fd3f5' },
      park: { 'fill-color': '#cdeab4', 'fill-opacity': .55 }, landcover_wood: { 'fill-color': '#cfe8b4', 'fill-opacity': .5 }, landcover_grass: { 'fill-color': '#dff0c4', 'fill-opacity': .5 },
      landcover_sand: { 'fill-color': '#ffe9b5' }, landcover_ice: { 'fill-color': '#ffffff' }, boundary_2: { 'line-color': '#8d7fa8' }, boundary_3: { 'line-color': '#b3aac4' },
    };
    const layers = [];
    for (const l of s.layers) {
      const isRoad = road.test(l.id);
      if ((!isRoad && !base.test(l.id)) || (z > 10 && l.id === 'boundary_3')) continue;
      const q = { ...l, paint: { ...l.paint, ...(look[l.id] || {}) } };
      if (isRoad) q.paint['line-color'] = /motorway/.test(l.id) ? '#f7c77e' : '#ffffff';
      if (l.id === 'water') {
        layers.push({ id: 'hill', type: 'hillshade', source: 'dem', paint: { 'hillshade-exaggeration': .5, 'hillshade-shadow-color': '#5d7a4a', 'hillshade-highlight-color': '#fffef0', 'hillshade-accent-color': '#8aa86a' } }, q,
          { id: 'shore', type: 'line', source: l.source, 'source-layer': l['source-layer'], ...(l.filter ? { filter: l.filter } : {}), paint: { 'line-color': '#5aaedb', 'line-width': 1.2 } });
      } else layers.push(q);
    }
    const sources = { dem: { type: 'raster-dem', tiles: [DEM], encoding: 'terrarium', tileSize: 256, maxzoom: 12 } };
    for (const l of layers) if (l.source && s.sources[l.source]) sources[l.source] = s.sources[l.source];
    return { version: 8, projection: { type: 'mercator' }, sources, layers };
  }
  async function paintMap(o) { // a second, invisible map, just long enough to take its picture
    const { W, H, cam } = o, hold = document.createElement('div'), at = document.createElement('div');
    hold.style.cssText = 'position:fixed;inset:0;overflow:hidden;visibility:hidden;pointer-events:none;z-index:-1';
    at.style.cssText = `position:absolute;left:0;top:0;width:${W / 2}px;height:${H / 2}px`;
    hold.appendChild(at); document.body.appendChild(hold);
    const pic = document.createElement('canvas');
    pic.width = W; pic.height = H;
    const p = pic.getContext('2d');
    p.fillStyle = '#f1f4dd'; p.fillRect(0, 0, W, H);
    o.towns = [];
    let m = null;
    try {
      m = new maplibregl.Map({ container: at, style: mapStyle(cam.z), center: [cam.cx * 360 - 180, latOf(cam.cy)], zoom: cam.z, interactive: false, attributionControl: false, fadeDuration: 0, pixelRatio: 2,
        canvasContextAttributes: { preserveDrawingBuffer: true, antialias: true } });
      o.half = await new Promise((r) => { // true: not everything arrived
        o.stop = r; // closing the poster ends the wait
        m.once('idle', () => r(false));
        m.on('error', (e) => { if (!e.tile) setTimeout(r, 2500, true); }); // no connection; one missing piece of map is no reason to stop
        setTimeout(r, 25000, true);
      });
      if (O !== o) return null;
      p.drawImage(m.getCanvas(), 0, 0, W, H);
      const src = Object.keys(m.getStyle().sources).find((k) => k !== 'dem'), seen = new Set();
      for (const f of m.querySourceFeatures(src, { sourceLayer: 'place' })) {
        const q = f.properties, en = q['name:en'] || q.name_en || q['name:latin'] || q.name, n = { th: q['name:th'] || en, en, lo: q.name || en }, rank = { city: 0, town: 20 }[q.class];
        if (rank === undefined || !en || f.geometry.type !== 'Point' || seen.has(en)) continue;
        seen.add(en);
        o.towns.push({ n, c: f.geometry.coordinates, rank: rank + (q.rank || 15) });
      }
      o.towns.sort((a, b) => a.rank - b.rank);
    } catch { o.half = true; /* no map: the route is still drawn */ } finally {
      try { m?.remove(); } catch { /* already gone */ }
      hold.remove();
    }
    return pic;
  }

  /* ---------------- photos of the places ---------------- */
  const LANG = { JP: 'ja', KR: 'ko', CN: 'zh', TW: 'zh', HK: 'zh', MO: 'zh', VN: 'vi', TH: 'th', FR: 'fr', DE: 'de', AT: 'de', CH: 'de', IT: 'it', ES: 'es', NL: 'nl', CZ: 'cs', TR: 'tr', ID: 'id', PT: 'pt', PL: 'pl', RU: 'ru', SE: 'sv', NO: 'no', FI: 'fi', DK: 'da' };
  const PLAIN = '🍜🍔☕🥐🍦🍺🛏️🏪🛒🛍️👕⛽🏥💊💰🚉🚌🧺📮💆💇🏋️🔧🏫🏢'; // eating, sleeping, shopping: a nearby encyclopedia photo is never the right one
  const DULL = /station|school|universit|college|hospital|airport|company|corporation|broadcast|department store|terminal|incident|murder|earthquake|\bfire\b|siege|battle|constituency|expressway|route \d|駅|停留場|学校|大学|高等|園$|局$|局 |病院|銀行|事件|会社|ビル|マンション|警察|郵便|放送|組合|道路|バイパス|線$|역$|학교|大學|車站|สถานีรถไฟ|โรงเรียน|มหาวิทยาลัย|โรงพยาบาล/i;
  const TOWN = /^(capital|largest)?\s*(city|town|village|municipality|ward|district|prefecture|province|county|region|island country|country|administrative)\b/i, TOWN2 = /(市|区|町|村|県|都|府|郡|地区)$|^(เมือง|อำเภอ|จังหวัด|ตำบล|นคร|เทศบาล)/;
  const COMMON = /^(temple|shrine|lake|mount|mountain|castle|station|park|museum|garden|gardens|onsen|beach|island|japan|bridge|tower|gate|waterfall|falls|gorge|hotel|city|town|market|street|national|observatory|view|point|area|center|centre|river|hill|cave|road|house|hall|square|church|palace|volcano|crater|ropeway|cable|natural|world|fukuoka|tokyo|osaka|kyoto|seoul|taipei)$/;
  const bare = (s) => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, '');
  const tokens = (s) => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/[^a-z]+/).filter((t) => t.length > 3 && !COMMON.test(t));
  const SAME = { mountain: 'mount', volcano: 'mount', waterfall: 'falls', gardens: 'garden', ropeway: 'cable', centre: 'center' };
  const kinds = (s) => (s || '').toLowerCase().split(/[^a-z]+/).filter((t) => /^(temple|shrine|lake|mount|mountain|volcano|castle|station|park|museum|gardens?|onsen|beach|island|bridge|tower|waterfall|falls|gorge|hotel|market|street|river|cave|church|palace|crater|ropeway|cable)$/.test(t)).map((t) => SAME[t] || t);
  const clash = (a, b) => { const p = kinds(a), q = kinds(b); return p.length > 0 && q.length > 0 && !p.some((t) => q.includes(t)); }; // a gorge is not the shrine with the same first name
  const photoFile = (f) => /\.jpe?g$/i.test(f || '') && !/map|logo|locator|location|地図|位置/i.test(f);
  function closeness(x, titles) { // how sure we are that an article is about this place: 100 = the same name
    const n = bare(x.name), mine = tokens(x.name);
    let s = 0;
    for (const t0 of titles) {
      const t = t0.replace(/\s*[(（].*?[)）]\s*/g, ''), b = bare(t);
      if (!b || b === bare(x.city)) continue;
      const [a, c] = b.length < n.length ? [b, n] : [n, b], few = /[a-z]/.test(a) ? 5 : 3;
      if (a === c) s = Math.max(s, 100);
      else if (a.length >= few && c.includes(a) && a.length / c.length > .4) s = Math.max(s, 78);
      const theirs = tokens(t), same = mine.filter((q) => theirs.includes(q)).length;
      if (same && same / mine.length >= .5) s = Math.max(s, clash(x.name, t) ? 15 : 62);
    }
    return s;
  }
  async function wikiPic(x) {
    const [lng, lat] = x.c, plain = PLAIN.includes(x.icon || '-'), local = LANG[x.cc] || 'en', script = /[\u0e00-\u0e7f]/.test(x.name) ? 'th' : /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/.test(x.name) ? local : 'en';
    const api = (lang) => `https://${lang}.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&origin=*`, get = (u) => fetchJSON(u, undefined, 9000).catch(() => null);
    const props = '&prop=pageimages|coordinates|langlinks|description&piprop=name&pilicense=free&lllimit=500&colimit=20';
    const asks = [[script, `&generator=search&gsrlimit=5&gsrsearch=${encodeURIComponent(x.name)}`]];
    if (!plain) for (const l of new Set([local, 'en'])) asks.push([l, `&generator=geosearch&ggscoord=${lat}|${lng}&ggsradius=2500&ggslimit=15`]);
    const found = [];
    for (const [lang, j] of await Promise.all(asks.map(async ([l, q]) => [l, await get(api(l) + q + props)]))) {
      for (const p of j?.query?.pages || []) {
        const at = p.coordinates?.[0], m = at ? distM(lat, lng, at.lat, at.lon) : Infinity;
        if (m > 4e4 || !photoFile(p.pageimage) || TOWN.test(p.description || '') || TOWN2.test((p.description || '').trim())) continue;
        const names = [p.title, ...(p.langlinks || []).filter((l) => /^(th|en|ja|ko|zh)$/.test(l.lang)).map((l) => l.title)];
        if (names.some((t) => TOWN2.test(t))) continue;
        let s = closeness(x, names);
        if (!s && !plain && m < 160 && !names.some((t) => DULL.test(t))) s = 48; // no name in common (another language), but right on the spot
        if (s === 100 || (s && m < 5000)) found.push({ s: s - m / (s === 100 ? 1000 : 250), lang, file: p.pageimage }); // the very same name may be far off: national parks are big
      }
    }
    found.sort((a, b) => b.s - a.s);
    const least = plain ? 70 : 40;
    for (const f of found.filter((q) => q.s >= least).slice(0, 2)) {
      const j = await get(`${api(f.lang)}&titles=${encodeURIComponent(`File:${f.file}`)}&prop=imageinfo&iiprop=extmetadata|url|size&iiextmetadatafilter=Artist|LicenseShortName&iiurlwidth=640`), i = j?.query?.pages?.[0]?.imageinfo?.[0];
      if (i) return picOf(i);
    }
    const mine = tokens(x.name), n = bare(x.name);
    if (plain || (!mine.length && n.length < 3)) return null;
    // no article: photos other travellers took right there and named after it
    const j = await get(`https://commons.wikimedia.org/w/api.php?action=query&format=json&formatversion=2&origin=*&generator=geosearch&ggsnamespace=6&ggscoord=${lat}|${lng}&ggsradius=1500&ggslimit=60&prop=imageinfo&iiprop=extmetadata|url|size&iiextmetadatafilter=Artist|LicenseShortName|ImageDescription&iiurlwidth=640`);
    let best = null;
    for (const p of j?.query?.pages || []) {
      const i = p.imageinfo?.[0], about = `${p.title} ${i?.extmetadata?.ImageDescription?.value || ''}`.replace(/<[^>]*>/g, ' ');
      if (!i || !photoFile(p.title) || i.width < 640) continue;
      const have = tokens(about), hit = mine.length ? mine.filter((t) => have.includes(t)).length / mine.length : bare(about).includes(n) ? 1 : 0;
      const s = hit + (i.width > i.height ? .3 : 0) + (bare(p.title).includes(n) ? .5 : 0) - (clash(x.name, p.title) ? 1 : 0);
      if (hit >= .5 && s > (best?.s || 0)) best = { s, i };
    }
    return best && picOf(best.i);
  }
  function picOf(i) {
    const d = new DOMParser().parseFromString(i.extmetadata?.Artist?.value || '', 'text/html'); // the author's name comes as a link: keep only its text (nothing in it runs)
    const by = d.body.textContent.replace(/\s+/g, ' ').trim().replace(/^https?:\/\/(www\.)?([^/ ]+)\S*/, '$2').replace(/\s*\(?https?:\S*/g, '').slice(0, 40);
    return { url: i.thumburl || i.url, credit: by || 'Wikimedia Commons', lic: i.extmetadata?.LicenseShortName?.value || '' };
  }
  async function load(blob) {
    const img = new Image();
    img.src = URL.createObjectURL(blob);
    try { await img.decode(); return img; } catch { URL.revokeObjectURL(img.src); return null; }
  }
  async function findPics(o, tell) {
    const by = new Map(), order = [], WANT = 14;
    for (const s of o.stops) if (s.no) by.set(s.d, [...(by.get(s.d) || []), s]);
    for (let i = 0; order.length < 40 && [...by.values()].some((l) => l[i]); i++) for (const l of by.values()) if (l[i]) order.push(l[i]); // a few from every day before many from one
    const got = new Map(), used = new Set(), until = Date.now() + 30000;
    let i = 0, seen = 0;
    const work = async () => {
      while (i < order.length && got.size < WANT && Date.now() < until && O === o) {
        const s = order[i++];
        try {
          const mine = await s.own?.();
          const img = mine && await load(mine);
          if (img) got.set(s, { s, img, credit: '', own: true });
          else if (navigator.onLine !== false) {
            const w = await wikiPic({ ...s, name: s.raw || s.name, city: s.rawCity || s.city }); // as it is written in the plan
            if (w && !used.has(w.url)) {
              used.add(w.url);
              const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 12000), r = await fetch(w.url, { signal: ctl.signal }).finally(() => clearTimeout(t)), im = r.ok && await load(await r.blob());
              if (im) got.set(s, { s, img: im, credit: w.credit, lic: w.lic });
            }
          }
        } catch { /* no photo for this one */ }
        tell(++seen / order.length, got.size);
      }
    };
    await Promise.all([work(), work(), work(), work(), work()]);
    return order.filter((s) => got.has(s)).map((s) => ({ ...got.get(s), on: true }));
  }

  /* ---------------- putting it together ---------------- */
  function thin(q, tol) { // screen points: drop what nobody can see
    if (q.length < 3) return q;
    const on = new Uint8Array(q.length), todo = [[0, q.length - 1]];
    on[0] = on[q.length - 1] = 1;
    while (todo.length) {
      const [a, b] = todo.pop(), dx = q[b][0] - q[a][0], dy = q[b][1] - q[a][1], l2 = dx * dx + dy * dy;
      let far = tol, at = 0;
      for (let i = a + 1; i < b; i++) {
        const t = l2 ? clamp(((q[i][0] - q[a][0]) * dx + (q[i][1] - q[a][1]) * dy) / l2, 0, 1) : 0, d = Math.hypot(q[i][0] - q[a][0] - t * dx, q[i][1] - q[a][1] - t * dy);
        if (d > far) { far = d; at = i; }
      }
      if (at) { on[at] = 1; todo.push([a, at], [at, b]); }
    }
    return q.filter((_, i) => on[i]);
  }
  function beside(q, by) { // a little to one side, so that the way there and the way back are both seen
    if (q.length < 2) return q;
    return q.map((p, i) => {
      const a = q[Math.max(0, i - 1)], b = q[Math.min(q.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, k = by * Math.min(1, i / 2, (q.length - 1 - i) / 2);
      return [p[0] + (dy / l) * k, p[1] - (dx / l) * k];
    });
  }
  function along(q, step, fn) { // call fn every `step` pixels with the point and its direction
    let left = step / 2;
    for (let i = 1; i < q.length; i++) {
      const dx = q[i][0] - q[i - 1][0], dy = q[i][1] - q[i - 1][1], l = Math.hypot(dx, dy);
      while (left <= l && l) { fn(q[i - 1][0] + (dx * left) / l, q[i - 1][1] + (dy * left) / l, Math.atan2(dy, dx)); left += step; }
      left -= l;
    }
  }
  const lenOf = (q) => q.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - q[i - 1][0], p[1] - q[i - 1][1]) : 0), 0);
  const hits = (a, b, m = 0) => a.x < b.x + b.w + m && a.x + a.w + m > b.x && a.y < b.y + b.h + m && a.y + a.h + m > b.y;
  function crosses(x0, y0, x1, y1, b) { // does a line go through a box
    let a = 0, z = 1;
    const dx = x1 - x0, dy = y1 - y0;
    for (const [d, e] of [[-dx, x0 - b.x], [dx, b.x + b.w - x0], [-dy, y0 - b.y], [dy, b.y + b.h - y0]]) {
      if (d === 0) { if (e < 0) return false; } else if (d < 0) a = Math.max(a, e / d); else z = Math.min(z, e / d);
    }
    return a < z;
  }
  const crossing = (a, b) => { const s = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])); return s(a[0], a[1], b[0]) !== s(a[0], a[1], b[1]) && s(b[0], b[1], a[0]) !== s(b[0], b[1], a[1]); };
  const NUM = 24, SEG = 42;
  function clusters(o) { // stops that would cover each other become one marker
    const runs = (l) => { // the numbers of one day: 3–5, or 3·7
      const n = [...new Set(l)].sort((a, b) => a - b);
      return n.length === 1 ? String(n[0]) : n[n.length - 1] - n[0] === n.length - 1 ? `${n[0]}–${n[n.length - 1]}` : n.length < 4 ? n.join('·') : `${n[0]}–${n[n.length - 1]}`;
    };
    const size = (c) => {
      const days = new Map();
      for (const s of c.l) if (s.no) days.set(s.d, [...(days.get(s.d) || []), s.no]);
      c.seg = [...(c.l.some((s) => s.air) ? [{ t: '✈️', c: '#fff' }] : []), ...[...days].map(([d, n]) => ({ t: runs(n), c: o.data.days[d - 1].c }))];
      if (c.seg.length > 8) c.seg.splice(7, Infinity, { t: '…', c: '#6b6580' }); // the same hotel every night for weeks
      for (const s of c.seg) s.w = Math.max(SEG, Math.round(wide(s.t, NUM)) + 22);
      const rows = [];
      c.seg.forEach((s, i) => { if (i % 4 === 0) rows.push([]); rows[rows.length - 1].push(s); });
      c.rows = rows;
      c.w = Math.max(...rows.map((r) => r.reduce((t, s) => t + s.w, 0))); c.h = rows.length * SEG;
      const places = c.l.filter((s) => s.no), at = places.length ? places : c.l;
      c.cx = at.reduce((t, s) => t + s.p[0], 0) / at.length; c.cy = at.reduce((t, s) => t + s.p[1], 0) / at.length;
      c.x = c.cx - c.w / 2; c.y = c.cy - c.h / 2;
      return c;
    };
    let all = o.stops.map((s) => size({ l: [s] }));
    for (let again = true; again;) {
      again = false;
      for (let i = 0; i < all.length && !again; i++) for (let j = i + 1; j < all.length; j++) if (hits(all[i], all[j], 2)) { all[i] = size({ l: [...all[i].l, ...all[j].l] }); all.splice(j, 1); again = true; break; }
    }
    return all;
  }
  function draw(o) {
    const { data, W, H, area: A } = o;
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(o.base, 0, 0);
    // the route on the picture
    for (const s of o.stops) s.p = o.px(s.c);
    const ways = o.legs.map((l) => ({ l, c: data.days[l.d - 1].c, q: l.k === 'air' ? l.pts.map(o.px) : beside(thin(l.pts.map(o.px), 1.3), 5) })), marks = clusters(o);
    const C = 10, nx = Math.ceil(W / C), ny = Math.ceil(H / C), cell = new Uint8Array(nx * ny), sat = new Int32Array((nx + 1) * (ny + 1));
    for (const w of ways) if (w.l.k !== 'air') along(w.q, 6, (x, y) => { const i = Math.floor(x / C), j = Math.floor(y / C); if (i >= 0 && j >= 0 && i < nx && j < ny) cell[j * nx + i] = 1; });
    for (let j = 0; j < ny; j++) for (let i = 0, run = 0; i < nx; i++) { run += cell[j * nx + i]; sat[(j + 1) * (nx + 1) + i + 1] = sat[j * (nx + 1) + i + 1] + run; }
    const roads = (b) => { // how much of the route a box would cover
      const x0 = clamp(Math.floor(b.x / C), 0, nx), y0 = clamp(Math.floor(b.y / C), 0, ny), x1 = clamp(Math.ceil((b.x + b.w) / C), 0, nx), y1 = clamp(Math.ceil((b.y + b.h) / C), 0, ny), at = (x, y) => sat[y * (nx + 1) + x];
      return at(x1, y1) - at(x0, y1) - at(x1, y0) + at(x0, y0);
    };
    const inside = (b) => b.x >= A.x0 + 8 && b.y >= A.y0 + 8 && b.x + b.w <= A.x1 - 8 && b.y + b.h <= A.y1 - 8;
    const scale = scaleBar(o), hard = [...marks, scale];

    // one little car a day, on its longest drive
    const cars = [];
    for (const d of data.days) {
      const best = ways.filter((w) => w.l.d === d.d && w.l.k === 'car').map((w) => ({ w, len: lenOf(w.q) })).sort((a, b) => b.len - a.len)[0];
      if (!best || best.len < 190) continue;
      const spots = [];
      along(best.w.q, 14, (x, y, a) => { const b = { x: x - 44, y: y - 56, w: 88, h: 70 }; if (inside(b) && !hard.some((h) => hits(b, h, 6)) && !cars.some((c) => Math.hypot(c.x - x, c.y - y) < 190)) spots.push({ x, y, a, b }); });
      if (!spots.length) continue;
      const s = spots[Math.floor(spots.length / 2)];
      cars.push({ ...s, c: d.c, dir: Math.cos(s.a) < 0 ? -1 : 1 });
      hard.push(s.b);
    }

    // photo cards: as near to their place as there is room, not over the route, the markers or each other
    const cards = [], big = clamp(Math.sqrt(((A.x1 - A.x0) * (A.y1 - A.y0)) / 32), 210, 320);
    const spot = (c, k, others) => {
      const tall = c.p.img.naturalHeight > c.p.img.naturalWidth * 1.15, w = Math.round(big * k * (tall ? .82 : 1)), h = Math.round(w * (tall ? 1 : .62)) + 52, m = c.m; // towers need a taller card
      let best = null;
      const list = [];
      for (let y = A.y0 + 8; y + h <= A.y1 - 8; y += 16) for (let x = A.x0 + 8; x + w <= A.x1 - 8; x += 16) {
        const b = { x, y, w, h }, ex = clamp(m.cx, x, x + w), ey = clamp(m.cy, y, y + h), far = Math.hypot(ex - m.cx, ey - m.cy);
        if (far < 40 || far > 760) continue;
        if (hard.some((q) => hits(b, q, 12)) || others.some((q) => hits(b, q.b, 14))) continue;
        list.push({ b, ex, ey, cost: far + roads(b) * 26 + (far > 420 ? far - 420 : 0) });
      }
      list.sort((a, b) => a.cost - b.cost);
      for (const q of list.slice(0, 500)) {
        if (best && q.cost >= best.cost) break;
        const line = [[m.cx, m.cy], [q.ex, q.ey]];
        for (const t of others) q.cost += (crosses(...line[0], ...line[1], t.b) ? 700 : 0) + (crosses(m.cx, m.cy, q.ex, q.ey, t.b) || !t.m || t.m === m ? 0 : crossing(line, [[t.m.cx, t.m.cy], [t.ex, t.ey]]) ? 320 : 0) + (t.m && crosses(t.m.cx, t.m.cy, t.ex, t.ey, q.b) ? 700 : 0);
        for (const t of marks) if (t !== m && crosses(...line[0], ...line[1], t)) q.cost += 260;
        if (!best || q.cost < best.cost) best = q;
      }
      return best && { ...best, k };
    };
    const limit = 900;
    for (const p of o.pics) {
      if (!p.on || cards.length >= 12) continue;
      const c = { p, m: marks.find((q) => q.l.includes(p.s)) }, perMark = cards.filter((q) => q.m === c.m).length;
      if (perMark >= 3) continue; // three photos hang on this marker already
      const at = [1, .84, .7].reduce((r, k) => r || ((q) => (q && q.cost < limit ? q : null))(spot(c, k, cards)), null);
      if (at) cards.push(Object.assign(c, at));
    }
    for (let round = 0; round < 3; round++) for (const c of cards) { const at = spot(c, c.k, cards.filter((q) => q !== c)); if (at) Object.assign(c, at); }
    for (const c of cards) hard.push(c.b);
    for (const p of o.pics) p.shown = cards.some((c) => c.p === p);

    // names: only where no photo card already tells it
    const names = [], small = 25;
    for (const m of marks) {
      const places = [...new Map(m.l.filter((s) => s.no).map((s) => [s.name, s])).values()], told = cards.filter((c) => c.m === m).map((c) => c.p.s.name), left = places.filter((s) => !told.includes(s.name)), cities = [...new Set(places.map((s) => s.city))];
      let l = [];
      if (!places.length) l = [m.l[0].name];
      else if (places.length <= 2) l = left.map((s) => s.name);
      else if (cities.every(Boolean)) { for (let i = 0; i < cities.length; i += 2) l.push(cities.slice(i, i + 2).join(' · ') + (cities[i + 2] ? ' ·' : '')); } // many places on one spot: say which towns
      else if (left.length) l = [left[0].name, ...(left.length > 1 ? [T.more(left.length - 1)] : [])];
      if (!l.length) continue;
      font(small);
      let best = null, w = 0;
      const narrow = l.length === 1 ? wrapped(l[0], 175, 2) : l;
      for (const [lines, gap] of [[l.map((s) => cut(s, 330)), [8, 32, 66]], [narrow, [8, 32, 66]]].flatMap(([a, b]) => b.map((q) => [a, q]))) {
        if (best && best.l !== lines) break; // it fits as it is
        font(small);
        w = Math.max(...lines.map((s) => g.measureText(s).width)) + 10;
        const h = lines.length * 32 + 4;
        for (const [kx, ky] of [[1, 0], [-1, 0], [0, -1], [0, 1], [1, -1], [1, 1], [-1, -1], [-1, 1], [.5, -1], [.5, 1], [-.5, -1], [-.5, 1]]) {
          const b = { x: m.cx + kx * (m.w / 2 + w / 2 + gap) - w / 2, y: m.cy + ky * (m.h / 2 + h / 2 + gap * .8) - h / 2, w, h };
          if (!inside(b) || hard.some((q) => q !== m && hits(b, q, 2)) || hits(b, m, 0)) continue;
          const cost = gap * 1.2 + roads(b) * 9 + (kx === 1 && !ky ? 0 : 3) + cards.filter((c) => crosses(c.m.cx, c.m.cy, c.ex, c.ey, b)).length * 90;
          if (!best || cost < best.cost) best = { ...b, cost, gap, l: lines };
        }
      }
      if (!best || best.cost > 330) continue; // no room: the number is on the map, the name in the list
      names.push({ m, l: best.l, b: best, align: best.x > m.cx ? 'left' : best.x + best.w < m.cx ? 'right' : 'center' });
      hard.push(best);
    }
    // names of towns, so that one knows where in the world this is
    const told = new Set(o.stops.flatMap((s) => [s.city, s.name]).map(bare)), towns = [];
    for (const t of o.towns) {
      if (towns.length >= 16) break;
      const name = t.n[o.lang], [x, y] = o.px(t.c), w = wide(name, 21, 600), b = { x: x - w / 2 - 4, y: y - 30, w: w + 8, h: 38 };
      if (told.has(bare(name)) || !inside(b) || hard.some((q) => hits(b, q, 6)) || roads(b) > 1) continue;
      towns.push({ name, x, y }); hard.push({ x: b.x - 60, y: b.y - 30, w: b.w + 120, h: b.h + 60 });
    }

    // now the paint
    for (const t of towns) { g.beginPath(); g.arc(t.x, t.y, 4, 0, 7); g.fillStyle = '#7b8568'; g.fill(); text(t.name, t.x, t.y - 16, 21, { w: 600, align: 'center', fill: '#66705a', edge: 5, ec: 'rgba(255,255,255,.85)' }); }
    g.lineCap = g.lineJoin = 'round';
    const trace = (q) => { g.beginPath(); q.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); g.stroke(); };
    for (const w of ways) {
      const air = w.l.k === 'air', guess = !air && w.l.pts.length === 2;
      g.setLineDash(air ? [4, 16] : guess ? [16, 16] : []);
      g.strokeStyle = INK; g.lineWidth = air ? 9 : 14; trace(w.q);
      g.strokeStyle = air ? '#fff' : w.c; g.lineWidth = air ? 4.5 : 8.5; trace(w.q);
      g.setLineDash([]);
    }
    for (const w of ways) {
      if (w.l.k === 'air') continue;
      along(w.q, 120, (x, y, a) => {
        if (marks.some((m) => hits({ x: x - 12, y: y - 12, w: 24, h: 24 }, m, 4)) || cars.some((c) => hits({ x, y, w: 1, h: 1 }, c.b, 6))) return;
        g.save(); g.translate(x, y); g.rotate(a);
        for (const [col, lw] of [[INK, 9], ['#fff', 4.5]]) { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); g.moveTo(-5, -9); g.lineTo(5, 0); g.lineTo(-5, 9); g.stroke(); }
        g.restore();
      });
    }
    for (const c of cards) for (const [col, lw] of [['#fff', 8], [INK, 3.5]]) { g.strokeStyle = col; g.lineWidth = lw; trace([[c.m.cx, c.m.cy], [c.ex, c.ey]]); }
    for (const n of names) if (n.b.gap > 20) for (const [col, lw] of [['#fff', 7], [INK, 3]]) { g.strokeStyle = col; g.lineWidth = lw; trace([[n.m.cx, n.m.cy], [clamp(n.m.cx, n.b.x, n.b.x + n.b.w), clamp(n.m.cy, n.b.y + 4, n.b.y + n.b.h - 4)]]); }
    for (const c of cars) car(c.x, c.y - 6, c.dir, 1.55, c.c);
    for (const m of marks) {
      rr(m.x + 4, m.y + 5, m.w, m.h, 21); g.fillStyle = INK; g.fill();
      g.save(); rr(m.x, m.y, m.w, m.h, 21); g.clip(); g.fillStyle = '#fff'; g.fillRect(m.x, m.y, m.w, m.h);
      m.rows.forEach((r, j) => { let x = m.x; const more = (m.w - r.reduce((t, s) => t + s.w, 0)) / r.length; for (const s of r) { g.fillStyle = s.c; g.fillRect(x, m.y + j * SEG, s.w + more + 1, SEG); text(s.t, x + (s.w + more) / 2, m.y + (j + .5) * SEG + 1, NUM, { align: 'center', fill: '#fff', edge: s.c === '#fff' ? 0 : 5 }); x += s.w + more; } });
      g.restore();
      rr(m.x, m.y, m.w, m.h, 21); g.lineWidth = 4; g.strokeStyle = INK; g.stroke();
    }
    for (const n of names) n.l.forEach((s, i) => text(s, n.align === 'left' ? n.b.x + 5 : n.align === 'right' ? n.b.x + n.b.w - 5 : n.b.x + n.b.w / 2, n.b.y + 18 + i * 32, small, { align: n.align, edge: 8, ec: '#fff' }));
    for (const { p, b } of cards) {
      const ph = b.h - 52, iw = p.img.naturalWidth, ih = p.img.naturalHeight, k = Math.max((b.w - 14) / iw, (ph - 7) / ih), sw = (b.w - 14) / k, sh = (ph - 7) / k;
      box(b.x, b.y, b.w, b.h, 18, '#fff', 4, 5);
      g.save(); rr(b.x + 7, b.y + 7, b.w - 14, ph - 7, 12); g.clip();
      g.drawImage(p.img, (iw - sw) / 2, (ih - sh) * (ih > iw ? .25 : .42), sw, sh, b.x + 7, b.y + 7, b.w - 14, ph - 7);
      const lic = p.lic ? ` · ${p.lic}` : ''; // a long name is cut, the licence never
      if (p.credit) text(cut(p.credit, b.w - 30 - wide(lic, 12.5, 600)) + lic, b.x + b.w - 13, b.y + ph - 10, 12.5, { w: 600, align: 'right', fill: '#fff', edge: 3, ec: 'rgba(30,20,50,.8)' });
      g.restore();
      const cy = b.y + ph + 24, c = data.days[p.s.d - 1].c, nw = Math.max(34, wide(String(p.s.no), 19) + 18);
      rr(b.x + 10, cy - 16, nw, 33, 16.5); g.fillStyle = c; g.fill(); g.lineWidth = 3; g.strokeStyle = INK; g.stroke();
      text(String(p.s.no), b.x + 10 + nw / 2, cy + 1.5, 19, { align: 'center', fill: '#fff', edge: 4 });
      text(p.s.name, b.x + 18 + nw, cy + 1, snug(p.s.name, 22, b.w - nw - 30), { max: b.w - nw - 30 });
    }
    scale.draw();
    drawStrip(o);
    drawColumn(o);
    text(`${T.map} © OpenStreetMap contributors · OpenFreeMap · ${T.high}: Mapzen Terrain Tiles${cards.some((c) => c.p.credit) ? ` · ${T.pic}: Wikimedia Commons` : ''}`, W - M, H - 11, 14.5, { w: 600, align: 'right', fill: '#4a4260', edge: 4, ec: 'rgba(255,255,255,.8)' });
  }
  function scaleBar(o) { // compass and scale, top right
    const mPer = (40075016.7 * Math.cos((latOf(o.cam.cy) * Math.PI) / 180)) / o.cam.world, want = mPer * 170, p10 = 10 ** Math.floor(Math.log10(want)), m = [5, 2, 1].map((k) => k * p10).find((v) => v <= want), len = m / mPer;
    const w = 210, h = 168, x = o.W - M - w, y = M;
    return { x, y, w, h, draw() {
      const cx = x + w / 2, cy = y + 66;
      box(x, y, w, h, 24, 'rgba(255,250,240,.92)', 4, 0);
      for (const [a, c] of [[0, '#ff5a4d'], [Math.PI, '#fff']]) { g.save(); g.translate(cx, cy + 10); g.rotate(a); g.beginPath(); g.moveTo(0, -40); g.lineTo(14, 0); g.lineTo(-14, 0); g.closePath(); g.fillStyle = c; g.fill(); g.lineWidth = 3; g.strokeStyle = INK; g.lineJoin = 'round'; g.stroke(); g.restore(); }
      text('N', cx + 34, cy - 16, 28);
      const sx = cx - len / 2, sy = y + h - 24;
      g.lineWidth = 4; g.strokeStyle = INK; g.lineCap = 'butt';
      g.beginPath(); g.moveTo(sx, sy - 9); g.lineTo(sx, sy + 7); g.moveTo(sx, sy); g.lineTo(sx + len, sy); g.moveTo(sx + len, sy - 9); g.lineTo(sx + len, sy + 7); g.stroke();
      text(m >= 1000 ? `${m / 1000} ${T.km}` : `${m} ${T.m}`, cx, sy - 13, 20, { w: 700, align: 'center', edge: 5, ec: PAPER });
    } };
  }
  const CELL = 168;
  function planStrip(o) { // how far each day goes, along the bottom of the map
    const w = o.W - M - (M + o.col.w + 22), days = o.data.days.length > 1 && 250 + (o.data.days.length + 1) * CELL <= w && o.data.total;
    return { h: o.data.total ? 104 : 0, days: !!days, x: M + o.col.w + 22, w: 250 + (days ? o.data.days.length + 1 : 1) * CELL };
  }
  function drawStrip(o) {
    const { strip: s, data, H, W } = o;
    if (!s.h) return;
    const x = s.x + (W - M - s.x - s.w) / 2, y = H - M - 8 - s.h, cy = y + s.h / 2;
    box(x, y, s.w, s.h, 24, PAPER, 4, 5);
    text(`🛣️ ${T.dist}`, x + 24, cy - 17, 27); text(T.about, x + 24, cy + 19, 22, { w: 600, fill: '#6b6480' });
    let cx = x + 250;
    const cell = (c, a, b, t) => {
      g.beginPath(); g.moveTo(cx, y + 16); g.lineTo(cx, y + s.h - 16); g.lineWidth = 2.5; g.strokeStyle = 'rgba(43,33,64,.18)'; g.stroke();
      const lw = wide(a, 20);
      rr(cx + CELL / 2 - lw / 2 - 12, y + 8, lw + 24, 33, 13); g.fillStyle = c; g.fill(); g.lineWidth = 2.5; g.strokeStyle = INK; g.stroke();
      text(a, cx + CELL / 2, y + 28, 19, { align: 'center', fill: c === '#ffd84d' ? INK : '#fff', edge: c === '#ffd84d' ? 0 : 4 });
      text(b, cx + CELL / 2, y + 60, 24, { align: 'center' }); text(t, cx + CELL / 2, y + 85, 18, { w: 600, align: 'center', fill: '#6b6480', max: CELL - 10 });
      cx += CELL;
    };
    if (s.days) for (const d of data.days) cell(d.c, T.day(d.d), d.km || '–', d.time || ' ');
    cell('#ffd84d', T.all, data.total.km, data.total.time);
  }

  /* ---------------- running it ---------------- */
  const say = (s, part = 0) => { $s('.fm-wait b').textContent = s; $s('.fm-wait > i > i').style.width = `${Math.round(part * 100)}%`; };
  const LANG_AT = 'poster-lang';
  function arrange(o) { // everything that depends on how long the words are
    o.lang = o.data.lang;
    T = WORDS[o.lang === 'en' ? 'en' : 'th'];
    o.col = planColumn(o.data);
    Object.assign(o, { W: o.col.W, H: o.col.H });
    o.strip = planStrip(o);
    o.area = { x0: M + o.col.w + 10, y0: M - 8, x1: o.W - M + 8, y1: o.H - M - (o.strip.h ? o.strip.h + 14 : 6) };
    o.stops = mainStops(o.data.stops);
    const kept = new Set(o.stops.map((s) => keyOf(s.c)));
    o.legs = o.data.legs.filter((l) => kept.has(keyOf(l.pts[0])) && kept.has(keyOf(l.pts[l.pts.length - 1])));
    aim(o);
    for (const p of o.pics) p.s = o.stops.find((s) => s.no === p.s.no) || p.s;
  }
  async function setLang(lang) { // the same poster with the names in another language
    const o = O, old = o.data, view = () => [o.W, o.H, o.cam.world, o.cam.cx, o.cam.cy].join(), was = view();
    o.busy = true;
    root.classList.remove('on', 'big');
    say('กำลังเปลี่ยนภาษา...', .05);
    try {
      const data = await o.prepare(say, () => O !== o, lang);
      if (O !== o) return;
      if (!data) throw new Error('no data');
      o.data = data;
      arrange(o);
      if (view() !== was) { // longer or shorter names: the picture got another size
        say('กำลังวาดแผนที่...', .8);
        const base = await paintMap(o);
        if (O !== o) return;
        o.base.width = o.base.height = 1;
        o.base = base;
      }
      await make(o);
      try { localStorage.setItem(LANG_AT, lang); } catch { /* only for now */ }
    } catch (e) {
      console.error(e);
      if (O !== o) return;
      o.data = old;
      arrange(o);
      toast('เปลี่ยนภาษาไม่สำเร็จ ลองใหม่อีกทีนะ', 3000);
    }
    o.busy = false;
    if (O === o) root.classList.add('on');
  }
  async function open(prepare, onClose) {
    if (O) return;
    const o = O = { prepare, onClose, pics: [] };
    let want = 'th';
    try { want = localStorage.getItem(LANG_AT) || 'th'; } catch { /* blocked */ }
    root.classList.remove('hidden', 'on', 'big');
    say('กำลังเตรียมเส้นทาง...');
    const fonts = Promise.all([600, 700].map((w) => document.fonts?.load(`${w} 24px ${FONT}`, 'กA1'))).catch(() => {});
    try { o.data = await prepare(say, () => O !== o, want); } catch { o.data = null; }
    if (O !== o) return;
    if (!o.data?.stops.some((s) => s.no)) { close(); return void toast('ยังไม่มีที่เที่ยวที่มีตำแหน่ง ใส่ที่เที่ยวลงวันก่อนนะ', 3000); }
    await Promise.race([fonts, new Promise((r) => setTimeout(r, 5000))]);
    try {
      arrange(o);
      let share = 0, seen = 0;
      const tell = () => say(seen ? `กำลังหารูปสถานที่... ได้แล้ว ${seen} รูป` : 'กำลังวาดแผนที่...', .1 + share * .85);
      tell();
      const [base, pics] = await Promise.all([paintMap(o), findPics(o, (p, n) => { share = p; seen = n; if (O === o) tell(); })]);
      if (O !== o) return void pics.forEach((p) => URL.revokeObjectURL(p.img.src));
      Object.assign(o, { base, pics });
      say('กำลังจัดวาง...', .97);
      await new Promise((r) => setTimeout(r, 30));
      await make(o);
      if (O === o) root.classList.add('on');
    } catch (e) {
      console.error(e);
      if (O !== o) return;
      close();
      toast('วาดรูปไม่สำเร็จ ลองใหม่อีกทีนะ', 3500);
    }
  }
  async function make(o) { // draw, and have the file ready before anybody taps save: a phone only shares right after a tap
    draw(o);
    const blob = await new Promise((r) => cv.toBlob(r, 'image/jpeg', .93));
    if (O !== o) return;
    if (!blob) throw new Error('no picture');
    if (o.url) URL.revokeObjectURL(o.url);
    o.file = new File([blob], `${o.data.file}.jpg`, { type: 'image/jpeg' });
    $s('.ps-view img').src = o.url = URL.createObjectURL(blob);
    $s('.ps-lang').innerHTML = `<span>ชื่อสถานที่</span>${o.data.langs.map(([l, t]) => `<button data-s="lang" data-l="${l}" class="${l === o.lang ? 'on' : ''}" aria-pressed="${l === o.lang}" lang="${l === 'lo' ? '' : l}">${esc(t)}</button>`).join('')}`;
    $s('.ps-tip').innerHTML = o.data.miss ? `⚠️ ยังแปลไม่ได้ ${o.data.miss} ชื่อ <br>แตะที่นั้นในแผนแล้วพิมพ์ชื่อใหม่เองได้` : o.half ? '⚠️ แผนที่พื้นหลังโหลดไม่ครบ <br>เน็ตดีๆ แล้วลองกดใหม่อีกที' : o.pics.length ? 'แตะรูปใหญ่เพื่อซูม <br>รูปเล็กไหนไม่ตรงสถานที่ แตะเพื่อเอาออก' : 'แตะรูปเพื่อซูม';
    $s('.ps-pics').innerHTML = o.pics.map((p, i) => (p.on && !p.shown ? '' : `<button data-s="pic" data-i="${i}" class="${p.on ? 'on' : ''}" aria-pressed="${p.on}" style="--c:${o.data.days[p.s.d - 1].c}"><img src="${p.img.src}" alt=""><i>${p.s.no}</i><small>${esc(p.s.name)}</small></button>`)).join(''); // no room for it on the picture: not listed either
  }
  async function save() {
    const file = O?.file;
    if (!file) return;
    // on a phone the share sheet has "Save Image"; a computer just downloads
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file); a.download = file.name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 6e4);
    toast('กำลังเซฟรูป ✓', 2500);
  }
  function close() {
    const o = O;
    if (!o) return;
    O = null;
    o.stop?.();
    root.classList.add('hidden');
    root.classList.remove('on', 'big');
    if (o.url) URL.revokeObjectURL(o.url);
    for (const p of o.pics) URL.revokeObjectURL(p.img.src);
    $s('.ps-view img').removeAttribute('src');
    $s('.ps-pics').innerHTML = '';
    cv.width = cv.height = 1; // phones are short of memory for pictures
    if (o.base) o.base.width = o.base.height = 1;
    o.onClose?.();
  }
  root.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-s]'), a = b?.dataset.s, view = $s('.ps-view');
    if (a === 'close') close();
    else if (a === 'save') save();
    else if (a === 'lang') { if (O?.file && !O.busy && b.dataset.l !== O.lang) setLang(b.dataset.l); }
    else if (a === 'pic' && O?.file && !O.busy) {
      const o = O, p = o.pics[+b.dataset.i], x = $s('.ps-pics').scrollLeft;
      o.busy = true;
      p.on = !p.on;
      b.classList.toggle('on', p.on);
      await new Promise((r) => setTimeout(r, 30)); // show the tap first
      try { await make(o); } catch { toast('วาดรูปไม่สำเร็จ ลองใหม่อีกทีนะ', 3000); }
      o.busy = false;
      if (O === o) $s('.ps-pics').scrollLeft = x;
    } else if (e.target === $s('.ps-view img')) { // zoom in where it was tapped, tap again for the whole picture
      const r = e.target.getBoundingClientRect(), fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height;
      if (root.classList.toggle('big')) { const img = e.target; view.scrollTo(img.offsetWidth * fx - view.clientWidth / 2, img.offsetHeight * fy - view.clientHeight / 2); }
    }
  });
  return { open, close, get state() { return O; } };
})();
