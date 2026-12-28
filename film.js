/* Film — plays a trip on the map like a little movie (plane there, car along the roads, plane home) and records it as a clip.
   Everything is painted on one canvas: the map picture first, then the route, the vehicle and the labels. What you see is
   exactly what is recorded. Knows nothing about trips: plan.js hands it the legs. Loaded after app.js, before plan.js. */
'use strict';
const Film = (() => {
  const INK = '#2b2140', PAPER = '#ffffff', FONT = "'Mali', sans-serif";
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const smooth = (t) => t * t * (3 - 2 * t);
  const wrap = (d) => ((d + 540) % 360 + 360) % 360 - 180;
  const root = document.createElement('div');
  root.id = 'film';
  root.className = 'hidden';
  root.innerHTML = `<canvas></canvas><div class="fm-wait"><div class="fm-plane">✈️</div><b></b><i><i></i></i></div>
    <button class="icon fm-x" data-f="close" aria-label="ปิด">✕</button>
    <div class="fm-end hidden"><div class="row"><button class="ghost" data-f="again">🔁 เล่นอีก</button><button class="primary" data-f="save">💾 เซฟคลิป</button><button class="ghost" data-f="next"></button></div><p></p></div>`;
  document.body.appendChild(root);
  const $f = (s) => root.querySelector(s), cv = $f('canvas'), ctx = cv.getContext('2d');
  let F = null; // the film that is open

  /* ---------------- paths ---------------- */
  const mercY = (lat) => .5 - Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) / (2 * Math.PI); // 0 = top of the flat world, 1 = bottom
  const latOf = (y) => (Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180) / Math.PI;
  function pathOf(pts, tol) { // drop points nobody can see, then measure
    let keep = pts;
    if (pts.length > 60) {
      const on = new Uint8Array(pts.length), todo = [[0, pts.length - 1]], kx = Math.cos((pts[0][1] * Math.PI) / 180);
      on[0] = on[pts.length - 1] = 1;
      while (todo.length) {
        const [a, b] = todo.pop(), ax = pts[a][0] * kx, ay = pts[a][1], dx = pts[b][0] * kx - ax, dy = pts[b][1] - ay, l2 = dx * dx + dy * dy;
        let far = tol, at = 0;
        for (let i = a + 1; i < b; i++) {
          const px = pts[i][0] * kx - ax, py = pts[i][1] - ay, t = l2 ? clamp((px * dx + py * dy) / l2, 0, 1) : 0, d = Math.hypot(px - t * dx, py - t * dy);
          if (d > far) { far = d; at = i; }
        }
        if (at) { on[at] = 1; todo.push([a, at], [at, b]); }
      }
      keep = pts.filter((_, i) => on[i]);
    }
    const cum = [0];
    for (let i = 1; i < keep.length; i++) cum.push(cum[i - 1] + distM(keep[i - 1][1], keep[i - 1][0], keep[i][1], keep[i][0]));
    const my = keep.map((c) => mercY(c[1])), run = [0]; // the same path on the flat map: how far south, and how long so far
    for (let i = 1; i < keep.length; i++) run.push(run[i - 1] + Math.hypot((keep[i][0] - keep[i - 1][0]) / 360, my[i] - my[i - 1]));
    return { pts: keep, cum, len: cum[cum.length - 1] || 1, my, run };
  }
  function at(p, f) { // the point at a fraction of the way, and the index just before it
    const want = clamp(f, 0, 1) * p.len;
    let a = 0, b = p.cum.length - 1;
    while (b - a > 1) { const m = (a + b) >> 1; if (p.cum[m] <= want) a = m; else b = m; }
    const t = p.cum[b] > p.cum[a] ? (want - p.cum[a]) / (p.cum[b] - p.cum[a]) : 0;
    return { i: a, c: [p.pts[a][0] + (p.pts[b][0] - p.pts[a][0]) * t, p.pts[a][1] + (p.pts[b][1] - p.pts[a][1]) * t] };
  }
  function boxOf(pts) {
    let [w, s] = pts[0], e = w, n = s;
    for (const [x, y] of pts) { w = Math.min(w, x); e = Math.max(e, x); s = Math.min(s, y); n = Math.max(n, y); }
    return { c: [(w + e) / 2, (s + n) / 2], dx: Math.max(e - w, 1e-4), dy: Math.max(n - s, 1e-4) };
  }
  const zoomFor = (b, W, H) => Math.min(Math.log2((W * 360) / (512 * b.dx)), Math.log2((H * 360 * Math.cos((b.c[1] * Math.PI) / 180)) / (512 * b.dy)));

  /* ---------------- script: what happens when ---------------- */
  function script(data, W, H) {
    const { legs } = data, acts = [], roads = legs.filter((l) => l.k !== 'air');
    const dayZ = {};
    for (const d of new Set(roads.map((l) => l.d))) dayZ[d] = clamp(zoomFor(boxOf(roads.filter((l) => l.d === d).flatMap((l) => l.pts)), W, H * .6) + .35, 5, 12.5);
    const n = Math.max(1, roads.length), one = data.oneDay; // a single day has time to look around, a whole trip has to hurry
    const budget = one ? clamp(4 + n * 2.2, 6, 30) : clamp(5 + n * .9, 6, 24), weight = roads.reduce((s, l) => s + Math.sqrt(l.m), 0) || 1, dwell = one ? clamp(12 / n, .5, 1) : clamp(7 / n, .15, .45);
    if (!legs.length) for (const [k, dur, z] of [['intro', 2, 12.5], ['rest', 2.4, 13.5]]) acts.push({ k, dur, z, c: data.spot.c, d: data.spot.d, pitch: 35 }); // a day that stays in one place
    const near = (l) => (one ? clamp(zoomFor(boxOf(l.pts), W, H * .6) + .35, dayZ[l.d], Math.min(dayZ[l.d] + 2.5, 13.5)) : dayZ[l.d]); // short hops from closer by, when there is time for it
    legs.forEach((l, i) => {
      const next = legs[i + 1], air = l.k === 'air';
      const p = pathOf(l.pts, air ? 0 : 430 / (512 * 2 ** near(l)));
      const z = air ? clamp(Math.log2((40075e3 * W) / (512 * 1.5 * p.len)), 1.1, 5.4) : near(l);
      if (!i) acts.push({ k: 'intro', dur: 2, c: l.pts[0], z: air ? z + 1.3 : z, d: l.d, pitch: air ? 0 : 35 });
      acts.push({ k: l.k, l, p, z, d: l.d, dur: air ? clamp(2.6 + p.len / 4e6, 2.8, 5) : clamp((budget * Math.sqrt(l.m)) / weight, .45, 4.5) });
      const up = next?.k === 'air'; // about to take off: get some height first
      acts.push({ k: 'stop', up, l, d: l.d, c: l.pts[l.pts.length - 1], dur: up ? .9 : air ? 1 : dwell, pitch: up || !next ? 0 : 35,
        z: !next ? (air ? z + 1.3 : z) : up ? clamp(Math.log2((40075e3 * W) / (512 * 1.5 * pathOf(next.pts, 0).len)), 1.1, 5.4) + 1.3 : near(next) });
    });
    const all = (roads.length ? roads : legs).flatMap((l) => l.pts), box = boxOf(all.length ? all : [data.spot.c]);
    const z = clamp(zoomFor(box, W * .78, Math.max(160, H - 430)), 1.1, 12), c = z > 5.5 ? [box.c[0], latOf(mercY(box.c[1]) + 80 / (512 * 2 ** z))] : box.c; // a bit higher up: the numbers cover the lower part
    acts.push({ k: 'outro', dur: 3.4, d: 0, c, z, pitch: 0 });
    let t = 0;
    for (const a of acts) { a.t0 = t; t += a.dur; }
    return { acts, total: t };
  }
  function look(a, u) { // where the camera wants to be during an act
    if (!a.p) return { c: a.c, z: a.z, pitch: a.pitch || 0 };
    const f = go(a, u);
    return { c: at(a.p, Math.min(1, f + (a.k === 'air' ? .03 : 0))).c, z: a.k === 'air' ? a.z + 1.3 * Math.abs(2 * f - 1) ** 3 : a.z, pitch: a.k === 'air' ? 0 : 35 };
  }
  const go = (a, u) => (a.k === 'air' ? smooth(u) : (u + smooth(u)) / 2); // time → how far along

  /* ---------------- painting ---------------- */
  function rr(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function card(x, y, w, h, r, fill = PAPER) {
    rr(x + 2.5, y + 3, w, h, r); ctx.fillStyle = INK; ctx.fill();
    rr(x, y, w, h, r); ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke();
  }
  function cut(s, max) { // shorten to fit, on whole characters (Thai vowels stay with their letter)
    if (ctx.measureText(s).width <= max) return s;
    const g = typeof Intl.Segmenter === 'function' ? [...new Intl.Segmenter('th').segment(s)].map((x) => x.segment) : [...s];
    while (g.length && ctx.measureText(`${g.join('')}…`).width > max) g.pop();
    return `${g.join('')}…`;
  }
  function text(s, x, y, size, { w = 700, fill = INK, align = 'left', edge = 0, max = 0 } = {}) {
    ctx.font = `${w} ${size}px ${FONT}`; ctx.textAlign = align; ctx.textBaseline = 'middle';
    if (max) s = cut(s, max);
    if (edge) { ctx.lineWidth = edge; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.strokeText(s, x, y); }
    ctx.fillStyle = fill; ctx.fillText(s, x, y);
    return ctx.measureText(s).width;
  }
  const hiddenSide = (c) => { try { return map.transform.isLocationOccluded(new maplibregl.LngLat(c[0], c[1])); } catch { return false; } };
  function line(p, upTo, l, globe) {
    const tip = upTo < 1 && at(p, upTo), pts = tip ? [...p.pts.slice(0, tip.i + 1), tip.c] : p.pts, S = 512 * 2 ** F.cam.z;
    // only what is on the screen: zoomed in, a flight is tens of thousands of pixels long and its dashes choke the canvas
    const M = 40, x0 = -M, y0 = -M, x1 = F.W + M, y1 = F.H + M, bits = [];
    let from = null, run = 0, bit = null, py = 0;
    for (let i = 0; i < pts.length; i++) {
      let c = pts[i];
      const y = tip && i > tip.i ? mercY(c[1]) : p.my[i], b4 = pts[i - 1], y4 = py;
      py = y;
      if (globe && hiddenSide(c)) { from = bit = null; continue; }
      if (!globe) { // the camera leans north: what lies far behind it would be drawn upside down in front of us, so cut the line there
        const out = y > F.south, was = i > 0 && y4 > F.south;
        if (out && (was || !i)) { from = bit = null; continue; }
        const k = out || was ? (F.south - y4) / (y - y4) : 0, cutAt = k && [b4[0] + (c[0] - b4[0]) * k, latOf(F.south)];
        if (was) { from = map.project(cutAt); bit = null; }
        if (out) c = cutAt;
        run = i ? (p.run[i - 1] + (was ? k * Math.hypot((pts[i][0] - b4[0]) / 360, y - y4) : 0)) * S : 0;
      }
      const q = map.project(c);
      if (from) {
        const dx = q.x - from.x, dy = q.y - from.y, len = Math.hypot(dx, dy);
        let a = 0, b = 1;
        for (const [d, e] of [[-dx, from.x - x0], [dx, x1 - from.x], [-dy, from.y - y0], [dy, y1 - from.y]]) {
          if (d === 0) { if (e < 0) b = -1; } else if (d < 0) a = Math.max(a, e / d); else b = Math.min(b, e / d);
        }
        if (a <= b) {
          if (!bit || a > 0) bits.push(bit = { off: run + len * a, xy: [[from.x + dx * a, from.y + dy * a]] });
          bit.xy.push([from.x + dx * b, from.y + dy * b]);
          if (b < 1) bit = null;
        } else bit = null;
        run += len;
      }
      from = q;
    }
    ctx.lineCap = ctx.lineJoin = 'round';
    const air = l.k === 'air';
    ctx.setLineDash(air ? [6, 14] : []);
    for (const [col, w] of [[INK, air ? 6 : 8], [air ? '#fff' : F.data.days[l.d].c, air ? 3 : 4.5]]) {
      ctx.strokeStyle = col; ctx.lineWidth = w;
      for (const { off, xy } of bits) { ctx.lineDashOffset = off % 20; ctx.beginPath(); xy.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y)); ctx.stroke(); }
    }
    ctx.setLineDash([]);
  }
  const poly = (...xy) => { ctx.beginPath(); for (let i = 0; i < xy.length; i += 2) ctx[i ? 'lineTo' : 'moveTo'](xy[i], xy[i + 1]); ctx.closePath(); };
  function plane(x, y, ang, lift) { // seen from above, nose to the right
    const s = 1 + .3 * lift;
    const body = (shade) => {
      const fs = (c) => { ctx.fillStyle = shade || c; ctx.fill(); if (!shade) ctx.stroke(); };
      ctx.lineWidth = 2.6; ctx.strokeStyle = INK; ctx.lineJoin = 'round';
      poly(8, 0, -9, -31, -17, -31, -8, 0, -17, 31, -9, 31); fs('#ffd84d');
      poly(-19, 0, -27, -13, -33, -13, -28, 0, -33, 13, -27, 13); fs('#ff6b6b');
      ctx.beginPath(); ctx.moveTo(-30, -3); ctx.quadraticCurveTo(-24, -7, 14, -7); ctx.quadraticCurveTo(30, -6, 32, 0); ctx.quadraticCurveTo(30, 6, 14, 7); ctx.quadraticCurveTo(-24, 7, -30, 3); ctx.closePath(); fs('#fff');
      if (shade) return;
      ctx.beginPath(); ctx.moveTo(20, -5); ctx.quadraticCurveTo(26, 0, 20, 5); ctx.quadraticCurveTo(24, 0, 20, -5); ctx.fillStyle = '#3aa0ff'; ctx.lineWidth = 2; ctx.fill(); ctx.stroke();
      ctx.fillStyle = INK; for (const q of [-12, -5, 2, 9]) { ctx.beginPath(); ctx.arc(q, 0, 1.4, 0, 7); ctx.fill(); }
    };
    ctx.save(); ctx.translate(x + 6 * lift, y + 6 + 20 * lift); ctx.rotate(ang); ctx.scale(.9, .9); body('rgba(20,12,50,.28)'); ctx.restore();
    ctx.save(); ctx.translate(x, y - 6 * lift); ctx.rotate(ang); ctx.scale(s, s); body(); ctx.restore();
  }
  function car(x, y, dir, tilt, t, c) { // seen from the side, with the bags on the roof
    ctx.save();
    ctx.translate(x, y - 4); ctx.rotate(tilt); ctx.scale(dir, 1);
    ctx.fillStyle = 'rgba(20,12,50,.28)'; ctx.beginPath(); ctx.ellipse(0, 6, 27, 5, 0, 0, 7); ctx.fill();
    ctx.translate(0, -Math.abs(Math.sin(t * 13)) * 2);
    ctx.lineWidth = 2.6; ctx.strokeStyle = INK; ctx.lineJoin = 'round';
    rr(-13, -33, 13, 9, 2.5); ctx.fillStyle = '#b5793f'; ctx.fill(); ctx.stroke();
    rr(1, -31, 9, 7, 2); ctx.fillStyle = '#7be0b5'; ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-26, 0); ctx.lineTo(-26, -9); ctx.quadraticCurveTo(-25, -13, -19, -14); ctx.lineTo(-14, -23); ctx.lineTo(9, -23); ctx.lineTo(17, -13); ctx.quadraticCurveTo(26, -12, 27, -6); ctx.lineTo(27, 0); ctx.closePath(); ctx.fillStyle = c; ctx.fill(); ctx.stroke();
    poly(-12, -14, -10, -20, -3, -20, -3, -14); ctx.fillStyle = '#c9f1ff'; ctx.lineWidth = 2; ctx.fill(); ctx.stroke();
    poly(1, -14, 1, -20, 7.5, -20, 12, -14); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffd84d'; ctx.beginPath(); ctx.arc(24, -7, 2.4, 0, 7); ctx.fill(); ctx.stroke();
    for (const q of [-15, 15]) {
      ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(q, 1, 6.5, 0, 7); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(q, 1, 2.6, t * 14, t * 14 + 4.4); ctx.stroke(); ctx.strokeStyle = INK;
    }
    ctx.restore();
  }
  function walker(x, y, dir, t) {
    ctx.save(); ctx.translate(x, y - 14 - Math.abs(Math.sin(t * 9)) * 3);
    ctx.beginPath(); ctx.arc(0, 0, 17, 0, 7); ctx.fillStyle = PAPER; ctx.fill(); ctx.lineWidth = 2.6; ctx.strokeStyle = INK; ctx.stroke();
    ctx.scale(-dir, 1); ctx.font = '21px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = INK; ctx.fillText('🚶', 0, 1.5);
    ctx.restore();
  }
  function marker(s, age, globe) {
    if (globe ? hiddenSide(s.c) : mercY(s.c[1]) > F.south) return;
    const q = map.project(s.c), k = age < .35 ? 1 + .5 * Math.sin((age / .35) * Math.PI) : 1, r = (s.no ? 13 : 7) * k;
    ctx.beginPath(); ctx.arc(q.x + 1.5, q.y + 2, r, 0, 7); ctx.fillStyle = INK; ctx.fill();
    ctx.beginPath(); ctx.arc(q.x, q.y, r, 0, 7); ctx.fillStyle = s.no ? s.col : '#fff'; ctx.fill(); ctx.lineWidth = 2.6; ctx.strokeStyle = INK; ctx.stroke();
    if (s.no) text(String(s.no), q.x, q.y + 1, 13, { fill: '#fff', align: 'center', edge: 3 });
  }
  function bubble(s, age, W) {
    if (!s.name || age > 1.5 || hiddenSide(s.c)) return;
    const q = map.project(s.c);
    ctx.save();
    ctx.globalAlpha = clamp((1.5 - age) / .3, 0, 1);
    ctx.font = `700 14px ${FONT}`;
    const name = cut(s.name, W - 70), w = ctx.measureText(name).width + 24, x = clamp(q.x - w / 2, 10, W - w - 12), y = q.y - 84 + 10 * clamp(1 - age / .2, 0, 1);
    card(x, y, w, 30, 13); text(name, x + 12, y + 16, 14);
    ctx.restore();
  }

  function frame(f, dt) {
    const { W, H, data, acts, cam } = f;
    f.t = Math.min(f.total, f.t + dt);
    const a = acts.findLast((x) => x.t0 <= f.t), u = clamp((f.t - a.t0) / a.dur, 0, 1), want = look(a, u);
    // the camera glides after what it should be looking at
    const last1 = a.k === 'outro', kc = 1 - Math.exp(-dt / (last1 ? .3 : .26)), kz = 1 - Math.exp(-dt / (last1 ? .7 : .5)); // at the end: get there first, then come down
    cam.lng += wrap(want.c[0] - cam.lng) * kc; cam.lat += (want.c[1] - cam.lat) * kc;
    cam.z += (want.z - cam.z) * kz; cam.pitch += (want.pitch - cam.pitch) * kz;
    map.jumpTo({ center: [cam.lng, cam.lat], zoom: cam.z, pitch: cam.pitch, bearing: 0 });
    map.redraw(); // now, so that the picture can be copied before the browser clears it
    const globe = cam.z < 5.5;
    f.south = globe ? Infinity : mercY(cam.lat) + (1.8 * H) / (512 * 2 ** cam.z);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = f.sky; ctx.fillRect(0, 0, cv.width, cv.height);
    if (globe) { ctx.fillStyle = '#fff'; for (const [x, y, r] of f.stars) { ctx.beginPath(); ctx.arc(x * cv.width, y * cv.height, r * f.k, 0, 7); ctx.fill(); } }
    ctx.drawImage(map.getCanvas(), 0, 0, cv.width, cv.height);
    ctx.setTransform(f.k, 0, 0, f.k, 0, 0);

    let road = 0;
    for (const x of acts) {
      if (!x.p || x.t0 > f.t) continue;
      const g = x === a ? go(a, u) : 1;
      line(x.p, g, x.l, globe);
      if (x.k !== 'air') road += x.l.m * g;
    }
    const seen = f.stops.filter((s) => s.t <= f.t);
    for (const s of seen) marker(s, f.t - s.t, globe);
    if (a.p || a.k === 'stop') { // the vehicle waits at the stop, then goes on
      const m = a.p ? a : acts[acts.indexOf(a) - 1], g = a.p ? go(a, u) : 1;
      const q = map.project(at(m.p, g).c), e = m.k === 'air' ? .01 : .03, q1 = map.project(at(m.p, Math.max(0, g - e)).c), q2 = map.project(at(m.p, Math.min(1, g + e)).c), dx = q2.x - q1.x, dy = q2.y - q1.y;
      if (Math.abs(dx) > 1.5) f.dir = dx > 0 ? 1 : -1;
      if (m.k === 'air') plane(q.x, q.y, Math.atan2(dy, dx), Math.sin(Math.PI * g));
      else if (m.k === 'car') {
        const tilt = clamp(Math.atan2(dy, Math.max(Math.abs(dx), .01)), -.45, .45) * f.dir;
        f.tilt += (tilt - f.tilt) * (1 - Math.exp(-dt / .15));
        car(q.x, q.y, f.dir, a.p ? f.tilt : 0, a.p ? f.t : 0, data.days[m.d].c);
      } else walker(q.x, q.y, f.dir, a.p ? f.t : 0);
    }
    const last = seen[seen.length - 1];
    if (last && a.k !== 'outro') bubble(last, f.t - last.t, W);

    // title and day
    const top = f.top, day = data.days[a.d || acts[acts.length - 2].d], name = data.name;
    ctx.font = `700 17px ${FONT}`;
    const sub = a.k === 'intro' || a.k === 'outro' ? data.sub : day.label, w1 = ctx.measureText(cut(name, W - 110)).width;
    ctx.font = `600 13px ${FONT}`;
    const cw = Math.max(w1, ctx.measureText(sub).width + 16) + 28;
    card(12, top, cw, 54, 16);
    text(name, 26, top + 19, 17, { max: W - 110 });
    ctx.beginPath(); ctx.arc(31, top + 39, 5, 0, 7); ctx.fillStyle = a.k === 'intro' || a.k === 'outro' ? '#ffd84d' : day.c; ctx.fill(); ctx.lineWidth = 2; ctx.stroke();
    text(sub, 42, top + 40, 13, { w: 600 });

    // how far along we are
    const by = H - f.bottom - 34, bw = W - 28;
    rr(14, by, bw, 11, 5.5); ctx.fillStyle = PAPER; ctx.fill();
    ctx.save(); ctx.clip();
    for (const x of acts) if (x.t0 < f.t) { ctx.fillStyle = x.k === 'air' ? '#8fd3ff' : x.d ? data.days[x.d].c : '#ffd84d'; ctx.fillRect(14 + (bw * x.t0) / f.total, by, (bw * Math.min(x.dur, f.t - x.t0)) / f.total + 1, 11); }
    ctx.restore();
    rr(14, by, bw, 11, 5.5); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke();
    text(`${data.map} © OpenStreetMap · OpenFreeMap`, 16, by + 23, 10, { w: 600, fill: '#fff', edge: 3 });
    if (W >= 350) text('☀️ เที่ยวไปตามตะวัน', W - 16, by + 23, 10, { w: 600, fill: '#fff', edge: 3, align: 'right' });
    if (road > 0 && a.k !== 'outro') { const s = `🛣️ ${Math.round(road / 1000)} ${data.km}`; ctx.font = `700 14px ${FONT}`; const w = ctx.measureText(s).width + 22; card(14, by - 42, w, 30, 13); text(s, 25, by - 26, 14); }
    if (a.k === 'outro') { // the trip in numbers
      const n = data.stats.length, cy = by - 222 + 26 * (1 - smooth(clamp(u * 5, 0, 1))), w = Math.min(W - 28, 420), x0 = (W - w) / 2;
      ctx.globalAlpha = clamp(u * 5, 0, 1);
      card(x0, cy, w, 84, 20, '#fffaf0');
      data.stats.forEach(([ic, v, l], i) => { const x = x0 + (w * (i + .5)) / n; ctx.font = '19px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = INK; ctx.fillText(ic, x, cy + 20); text(v, x, cy + 44, 16, { align: 'center' }); text(l, x, cy + 66, 11, { w: 600, align: 'center' }); });
      ctx.globalAlpha = 1;
    }
    if (f.t < .35) { ctx.fillStyle = `rgba(27,20,70,${1 - f.t / .35})`; ctx.fillRect(0, 0, W, H); }
  }

  /* ---------------- recording ---------------- */
  const KINDS = ['video/mp4;codecs=avc1.640028', 'video/mp4;codecs=avc1.4d0028', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
  function record(f) {
    f.rec = null;
    if (typeof MediaRecorder !== 'function' || !cv.captureStream) return;
    for (const mimeType of KINDS) {
      if (!MediaRecorder.isTypeSupported(mimeType)) continue;
      try {
        const stream = cv.captureStream(30), rec = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 7e6 }), bits = [];
        rec.ondataavailable = (e) => { if (e.data.size) bits.push(e.data); };
        f.done = new Promise((res) => {
          rec.onstop = () => { stream.getTracks().forEach((t) => t.stop()); const type = mimeType.split(';')[0]; res(bits.length ? new File(bits, `${f.data.file}.${type.endsWith('mp4') ? 'mp4' : 'webm'}`, { type }) : null); };
          rec.onerror = () => res(null);
        });
        rec.start();
        f.rec = rec;
        return;
      } catch { /* try the next kind */ }
    }
  }
  async function save() {
    const file = F?.file;
    if (!file) return;
    // on a phone the share sheet has "Save Video"; a computer just downloads
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file); a.download = file.name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 6e4);
    toast('กำลังเซฟคลิป ✓', 2500);
  }

  /* ---------------- running it ---------------- */
  const say = (s, part = 0) => { $f('.fm-wait b').textContent = s; $f('.fm-wait > i > i').style.width = `${Math.round(part * 100)}%`; };
  async function rested(ms) { // until the map pieces for this spot are in
    const until = Date.now() + ms;
    map.redraw();
    do await new Promise((r) => setTimeout(r, 40)); while (!map.areTilesLoaded() && Date.now() < until);
    map.redraw(); // draw them once: the first time is the slow one
  }
  async function play(prepare, onClose) {
    if (F) return;
    const f = F = { onClose, ratio: map.getPixelRatio(), keep: maplibregl.config?.MAX_TILE_CACHE_ZOOM_LEVELS };
    if (f.keep) maplibregl.config.MAX_TILE_CACHE_ZOOM_LEVELS = 24; // hold on to the map pieces fetched beforehand, or the film stutters
    root.classList.remove('hidden', 'on');
    $f('.fm-end').classList.add('hidden');
    say('กำลังเตรียมเส้นทาง...');
    document.fonts?.load(`700 17px ${FONT}`, 'กA').catch(() => {});
    f.top = Math.max(10, Math.round($f('.fm-x').getBoundingClientRect().top));
    f.bottom = parseFloat(getComputedStyle($f('.fm-end')).paddingBottom) || 0; // the safe area below
    try { f.data = await prepare(say, () => F !== f); } catch { f.data = null; }
    if (F !== f) return;
    if (!f.data?.legs.length && !f.data?.spot) { close(); return void toast('ยังไม่มีเส้นทางให้เล่น ใส่ที่เที่ยวลงวันก่อนนะ', 3000); }
    const box = map.getContainer();
    f.W = box.clientWidth; f.H = box.clientHeight;
    let k = 720 / Math.min(f.W, f.H);
    if (k * Math.max(f.W, f.H) > 1600) k = 1600 / Math.max(f.W, f.H);
    cv.width = Math.round((f.W * k) / 2) * 2; cv.height = Math.round((f.H * k) / 2) * 2; // video sizes must be even
    f.k = cv.width / f.W;
    map.setPixelRatio(Math.min(2, f.ratio)); // smoother on phones, and the clip is no sharper than this anyway
    Object.assign(f, script(f.data, f.W, f.H));
    f.stops = f.acts.filter((a) => a.k === 'stop').map((a) => ({ t: a.t0, c: a.c, no: a.l.no, name: a.l.name, col: f.data.days[a.d].c }));
    if (f.data.from) f.stops.unshift({ t: .5, c: f.acts[0].c, ...f.data.from, col: f.data.days[f.acts[0].d].c });
    f.sky = ctx.createRadialGradient(cv.width / 2, cv.height * .42, 0, cv.width / 2, cv.height * .42, cv.height * .75);
    f.sky.addColorStop(0, '#4b3fa8'); f.sky.addColorStop(.45, '#2a2275'); f.sky.addColorStop(1, '#1b1446');
    f.stars = Array.from({ length: 46 }, (_, i) => [(i * .618034) % 1, (i * .754878 + .13) % 1, .7 + (i % 3) * .5]);
    // visit the main places once, so the map pictures are already there when the film runs
    const first = f.acts[0], abroad = f.acts.some((a) => a.k === 'air'), days = new Set();
    f.open = abroad ? clamp(first.z, 1.3, 1.8) : Math.max(1.3, first.z - 3); // a trip near home needs no globe
    const spots = [{ c: first.c, z: f.open, pitch: 0 }];
    if (!abroad) spots.push({ c: first.c, z: first.z - 1.5, pitch: 0 });
    f.acts.forEach((a, i) => {
      if (a.up) spots.push({ c: a.c, z: (a.z + f.acts[i - 1].z) / 2, pitch: 0 }, look(a, 1)); // the climb before a flight goes through every size of map in a second
      if (a.k === 'air') spots.push(look(a, 0), look(a, .3), look(a, .55), look(a, 1));
      else if (a.p && (f.data.oneDay || !days.has(a.d))) { days.add(a.d); spots.push(look(a, 0)); }
      if (a.p && a.k !== 'air' && a.dur > 1.2) spots.push(look(a, .55));
      if (a.k === 'outro' || a.k === 'rest') spots.push(look(a, 1));
    });
    const until = Date.now() + 11000, list = spots.slice(0, 26);
    for (let i = 0; i < list.length && Date.now() < until; i++) {
      say('กำลังเตรียมแผนที่...', i / list.length);
      map.jumpTo({ center: list[i].c, zoom: list[i].z, pitch: list[i].pitch, bearing: 0 });
      await rested(1300);
      if (F !== f) return;
    }
    run(f);
  }
  async function run(f) {
    Object.assign(f, { t: 0, dir: 1, tilt: 0, file: null, cam: { lng: f.acts[0].c[0], lat: f.acts[0].c[1], z: f.open, pitch: 0 }, real: 0 });
    $f('.fm-end').classList.add('hidden');
    try { f.lock = await navigator.wakeLock?.request('screen'); } catch { /* not allowed: fine */ }
    if (F !== f) return;
    frame(f, 0);
    root.classList.add('on');
    record(f);
    let before = performance.now();
    const step = (now) => {
      if (F !== f) return;
      f.raf = requestAnimationFrame(step); // ask first: the map's own redraw is then cancelled by ours, not done twice
      const dt = clamp((now - before) / 1000, 0, .25); // a slow phone skips pictures, it does not play slower
      f.real += Math.min(1, (now - before) / 1000);
      before = now;
      frame(f, dt);
      if (f.t >= f.total) { cancelAnimationFrame(f.raf); end(f); }
    };
    f.raf = requestAnimationFrame(step);
  }
  async function end(f) {
    f.lock?.release?.().catch(() => {});
    const sec = Math.round(f.real);
    if (f.rec) {
      await new Promise((r) => setTimeout(r, 250)); // let the last picture in
      if (F !== f) return;
      if (f.rec.state !== 'inactive') f.rec.stop();
      f.file = await Promise.race([f.done, new Promise((r) => setTimeout(r, 8000, null))]);
      if (F !== f) return;
    }
    $f('[data-f=save]').classList.toggle('hidden', !f.file);
    $f('[data-f=next]').classList.toggle('hidden', !f.data.next);
    $f('[data-f=next]').textContent = f.data.next?.label || '';
    $f('.fm-end p').textContent = !f.file ? 'เครื่องนี้อัดคลิปในแอปไม่ได้ ใช้อัดหน้าจอแล้วกดเล่นอีกทีแทนได้'
      : matchMedia('(pointer: coarse)').matches ? `คลิป ${sec} วินาที · กดเซฟแล้วเลือก “บันทึกวิดีโอ”` : `คลิป ${sec} วินาที · ${(f.file.size / 1e6).toFixed(1)} MB`;
    $f('.fm-end').classList.remove('hidden');
  }
  function close() {
    const f = F;
    if (!f) return;
    F = null;
    cancelAnimationFrame(f.raf);
    f.lock?.release?.().catch(() => {});
    if (f.rec && f.rec.state !== 'inactive') f.rec.stop();
    root.classList.add('hidden');
    root.classList.remove('on');
    if (f.keep) maplibregl.config.MAX_TILE_CACHE_ZOOM_LEVELS = f.keep;
    map.setPixelRatio(f.ratio);
    map.jumpTo({ pitch: 0 });
    f.onClose?.();
  }
  root.addEventListener('click', (e) => {
    const a = e.target.closest('[data-f]')?.dataset.f;
    if (a === 'close') close();
    else if (a === 'save') save();
    else if (a === 'again' && F) run(F);
    else if (a === 'next' && F) { const { go } = F.data.next; close(); go(); }
  });
  document.addEventListener('visibilitychange', () => { // the film stands still while the app is away, so the clip must too
    const r = F?.rec;
    if (document.hidden && r?.state === 'recording') r.pause();
    else if (!document.hidden && r?.state === 'paused') r.resume();
  });
  addEventListener('resize', () => { if (F?.W && map.getContainer().clientWidth !== F.W) close(); }); // turned the phone
  return { play, close, get state() { return F; } };
})();
