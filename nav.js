/* Keeping the app up to date, the "like Google Maps" look, and directions on our own map.
   APP_VER must match the number in sw.js (the deploy script checks). Loaded after app.js, before plan.js. */
'use strict';
const APP_VER = 40;

/* ---------------- updates: phones keep the old page in memory, so ask the site which version is live ---------------- */
const Updates = (() => {
  const born = Date.now();
  let hiddenAt = 0;
  const bar = document.createElement('button');
  bar.id = 'updBar';
  bar.className = 'hidden';
  bar.textContent = '🔄 มีเวอร์ชันใหม่ แตะเพื่ออัปเดต';
  document.body.appendChild(bar);
  const busy = () => !sheet.classList.contains('hidden') || !$('#pickBar').classList.contains('hidden') || !$('#viewer').classList.contains('hidden')
    || ['planning', 'naving'].some((c) => document.body.classList.contains(c)) || pendingPhotos.length > 0
    || !!document.querySelector('#game:not(.hidden), #arrived:not(.hidden)') || !!$('#q').value.trim() || !!document.querySelector('.maplibregl-popup');
  async function apply(ver) {
    toast('<span class="spin">🔄</span> กำลังอัปเดตแอป...', 0);
    sessionStorage.setItem('upd-tried', ver);
    const own = [...document.querySelectorAll('script[src], link[rel=stylesheet]')].map((n) => n.src || n.href).filter((u) => u.startsWith(location.origin));
    await Promise.allSettled([location.pathname, ...own, 'shops-worker.js'].map((u) => fetch(u, { cache: 'reload' })));
    location.reload();
  }
  async function check(manual) {
    let live = 0;
    try { live = +((await (await fetch(`sw.js?v=${Date.now()}`, { cache: 'no-store' })).text()).match(/trip-v(\d+)/) || [])[1] || 0; } catch { /* offline */ }
    if (!live) { if (manual) toast('เช็กไม่ได้ ลองต่อเน็ตแล้วกดใหม่นะ', 3000); return; }
    if (live <= APP_VER) { if (manual) toast(`ใช้เวอร์ชันล่าสุดแล้ว ✓ (${APP_VER})`, 2500); return; }
    if (manual) return apply(live);
    const fresh = Date.now() - born < 10000 || (hiddenAt && Date.now() - hiddenAt < 3000);
    if (fresh && !busy() && sessionStorage.getItem('upd-tried') !== String(live)) return apply(live);
    bar.onclick = () => apply(live);
    bar.classList.remove('hidden');
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { hiddenAt = Date.now(); check(); } });
  check();
  return { check };
})();

/* ---------------- short guide: what to do first ---------------- */
const Help = (() => {
  const step = (n, c, title, text, act) => `<div class="card hp" style="--c:${c}"><span class="hp-n">${n}</span><div><b>${title}</b><ol>${text.map((t) => `<li>${t}</li>`).join('')}</ol>${act}</div></div>`;
  const key = (ic, t) => `<div><span>${ic}</span>${t}</div>`;
  function open() {
    stopSpin();
    closeSheet();
    current = { pin: null, photos: [], urls: [] };
    body.innerHTML = `
      <div class="head"><div class="ttl"><div class="big">📖 เริ่มใช้ยังไง</div><div class="sub">แค่ 3 ขั้น ไม่ต้องทำครบก็ได้</div></div>
        <button class="icon" data-act="close" aria-label="ปิด">✕</button></div>
      ${step(1, '#8fd3ff', 'ก่อนไป: วางแผน', ['ตั้งชื่อทริป แล้วกด 🗓️ ใส่วันไป–กลับ', 'แตะ 🚗 เส้นทาง ค้นที่ที่อยากไป แตะดูบนแผนที่ แล้วกดเพิ่ม', 'แตะชื่อที่นั้น เลือกว่าจะไปวันไหน', 'ใน 🗓️ รายวัน กด ✨ ดูที่ใกล้ๆ หรือ 🛣️ ดูที่น่าแวะระหว่างทาง', 'กด 🗺️ แผนสรุป ดูเส้นทางทั้งทริป', 'กด ▶ เล่นทริป ดูเป็นคลิปทั้งทริปหรือทีละวัน แล้วเซฟได้', 'กด 🖼️ เซฟแผนทั้งทริปเป็นรูป เลือกภาษาชื่อสถานที่ได้ เก็บไว้ดูหรือส่งให้เพื่อน', 'จองอะไรไว้แล้ว ใส่ใน 🎫 การจอง พร้อมราคา'], '<button class="primary" data-act="newTrip">✈️ เริ่มทริปแรก</button>')}
      ${step(2, '#ffd84d', 'ถึงแล้ว: ปักหมุด', ['ที่ที่อยู่ในแผน: เปิดแอปตอนอยู่ที่นั่น หมุดปักให้เอง', 'ที่อื่น: กดปุ่มแดง 📍 ปักหมุดที่ฉันอยู่ แล้วเลือกชื่อร้าน', 'ที่นั้นจะเข้าแผนวันนั้นให้เอง แล้วเลือกได้ว่าเป็นลำดับที่เท่าไหร่', 'ใส่รูป: กด 📷 ข้างชื่อที่นั้นในแผน หรือแตะหมุด', 'แตะหมุด แล้วจดเงินที่จ่ายได้เลย', 'ไปกันหลายคน: เปิดแผน แตะ 💰 ค่าใช้จ่าย ใส่ชื่อเพื่อน แล้วแอปคิดให้ว่าใครต้องโอนให้ใคร'], '<button class="primary" data-h="pin">📍 ลองปักหมุดตรงนี้</button>')}
      ${step(3, '#7be0b5', 'กลับมา: ดูย้อนหลัง', ['พอเลยวันกลับ ทริปจะย้ายไป 📖 Last Trip เอง', 'กดเข้าไปดูรูป เส้นทาง และเงินที่ใช้', 'กด 📚 สำรองข้อมูลเก็บไว้ เพราะรูปอยู่ในมือถือเครื่องนี้เท่านั้น'], '<button class="ghost" data-h="list">📖 เปิด Last Trip</button>')}
      <h3>🔎 อยากหาร้าน</h3>
      <p class="hp-p">พิมพ์ชื่อในช่องค้นหา หรือซูมแผนที่เข้าไปใกล้ๆ แล้ว<b>แตะร้าน</b> จะมีปุ่มไปยังไง ดูรีวิว และปักหมุด</p>
      <h3>📋 เอาร้านจาก Google Maps มาใส่</h3>
      <p class="hp-p">${COPY_HOW} ข้างช่องค้นหา</p>
      <h3>🔘 ปุ่มบนหน้าจอ</h3>
      <div class="card hp-keys">${key('✈️', 'Next Trip: ทริปที่จะไป และแพลน')}${key('📖', 'Last Trip: ทริปที่เที่ยวจบแล้ว')}${key('📚', 'ทุกทริป ทุกหมุด และสำรองข้อมูล')}${key('🎯', 'ปักหมุดที่อื่น โดยเลื่อนแผนที่ไปหา')}${key('🎮', 'เกมจับภูตตามที่เที่ยว')}${key('📷', 'ปักหมุดจากรูปเก่า')}${key('🎨', 'สลับแผนที่ แบบ Google / การ์ตูน')}${key('<b class="hp-g">G</b>', 'เปิดตรงนี้ใน Google Maps')}${key('❓', 'เปิดคู่มือนี้อีกครั้ง')}</div>`;
    showSheet();
  }
  document.addEventListener('click', (e) => {
    const h = e.target.closest?.('[data-h]')?.dataset.h;
    if (h === 'pin') { closeSheet(); $('#btnPinHere').click(); }
    if (h === 'list') openList('last');
  });
  function button() {
    const b = document.createElement('button');
    b.type = 'button'; b.id = 'btnHelp'; b.textContent = '❓';
    b.title = b.ariaLabel = 'วิธีใช้';
    b.addEventListener('click', open);
    return b;
  }
  return { open, button };
})();

/* ---------------- map look: 'google' (clean) or 'cartoon' ---------------- */
const Look = (() => {
  const KEY = 'map-look';
  let look = localStorage.getItem(KEY) || 'google', saved = null;
  const FIXED = {
    background: { 'background-color': '#f8f6f3' }, water: { 'fill-color': '#90daee' }, waterway_river: { 'line-color': '#90daee' }, waterway_other: { 'line-color': '#90daee' },
    park: { 'fill-color': '#c8ecce', 'fill-opacity': 0.9 }, landcover_wood: { 'fill-color': '#c8ecce' }, landcover_grass: { 'fill-color': '#d3f0d6' },
    landcover_sand: { 'fill-color': '#f7eecb' }, landcover_ice: { 'fill-color': '#ffffff' }, landuse_residential: { 'fill-color': 'rgba(240,238,234,0.6)' },
    landuse_pitch: { 'fill-color': '#c3ecc9' }, landuse_track: { 'fill-color': '#c3ecc9' }, landuse_cemetery: { 'fill-color': '#dcead9' },
    landuse_hospital: { 'fill-color': '#fbeaea' }, landuse_school: { 'fill-color': '#f1eee4' }, building: { 'fill-color': '#e8e5df' },
    'building-3d': { 'fill-extrusion-color': '#e8e5df', 'fill-extrusion-opacity': 0.55 },
    'highway-name-minor': { 'text-color': '#5f6b7a' }, 'highway-name-major': { 'text-color': '#4b5768' },
  };
  const road = (id) => { // road colours by class, casing = outline
    if (!/^(road|bridge|tunnel)_/.test(id) || /pattern|arrow|shield/.test(id)) return null;
    const edge = /casing/.test(id);
    if (/rail/.test(id)) return '#c6cad0';
    if (/motorway/.test(id)) return edge ? '#7892b0' : '#9db6d0';
    if (/trunk|primary/.test(id)) return edge ? '#9fb2c6' : '#b9c8d8';
    if (/secondary|_link/.test(id)) return edge ? '#b7c3d0' : '#cdd7e2';
    return edge ? '#cbd2da' : '#dfe4ea';
  };
  function icons() { // round Google-style markers: white rim, soft shadow
    const S = 2, R = 13 * S, W = (R + 4 * S) * 2;
    for (const [k, [icon, color]] of [...Object.entries(PLACE_KIND), ['other', ['📍', '#94a3b8']]]) {
      if (map.hasImage(`gk-${k}`)) continue;
      const c = document.createElement('canvas'); c.width = c.height = W;
      const g = c.getContext('2d');
      g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 3 * S; g.shadowOffsetY = S;
      g.beginPath(); g.arc(W / 2, W / 2, R, 0, 7); g.fillStyle = '#fff'; g.fill();
      g.shadowColor = 'transparent';
      g.beginPath(); g.arc(W / 2, W / 2, R - 1.8 * S, 0, 7); g.fillStyle = color; g.fill();
      g.font = `${14 * S}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(icon, W / 2, W / 2 + S);
      map.addImage(`gk-${k}`, g.getImageData(0, 0, W, W), { pixelRatio: S });
    }
  }
  function wanted() {
    const out = [];
    for (const l of map.getStyle().layers) {
      const fixed = FIXED[l.id], c = l.type === 'line' && !fixed ? road(l.id) : null;
      if (fixed) for (const [p, v] of Object.entries(fixed)) out.push([l.id, p, v]);
      if (c) out.push([l.id, 'line-color', c]);
    }
    if (map.getLayer('shops-dot')) out.push(['shops-dot', 'circle-stroke-color', '#ffffff']);
    return out;
  }
  function apply() {
    if (!map.getLayer('water')) return;
    const list = wanted();
    if (!saved) saved = list.map(([id, p]) => [id, p, map.getPaintProperty(id, p)]);
    for (const [id, p, v] of look === 'google' ? list : saved) { try { map.setPaintProperty(id, p, v); } catch { /* style changed upstream */ } }
    try {
      icons();
      for (const id of ['places', 'shops']) {
        if (!map.getLayer(id)) continue;
        const v = map.getLayoutProperty(id, 'icon-image');
        map.setLayoutProperty(id, 'icon-image', ['concat', look === 'google' ? 'gk-' : 'pk-', v[2]]);
      }
    } catch { /* keep the icons we have */ }
    btn.textContent = look === 'google' ? '🎨' : '🗺️';
    btn.title = btn.ariaLabel = look === 'google' ? 'เปลี่ยนเป็นแผนที่การ์ตูน' : 'เปลี่ยนเป็นแผนที่แบบ Google';
  }
  const btn = document.createElement('button'), g = document.createElement('button');
  btn.type = g.type = 'button';
  btn.id = 'btnLook'; g.id = 'btnG';
  btn.addEventListener('click', () => {
    look = look === 'google' ? 'cartoon' : 'google';
    localStorage.setItem(KEY, look);
    apply();
    toast(look === 'google' ? '🗺️ แผนที่แบบสะอาดตา' : '🎨 แผนที่การ์ตูน', 1500);
  });
  g.innerHTML = '<b>G</b>';
  g.title = g.ariaLabel = 'เปิดตรงนี้ใน Google Maps';
  g.addEventListener('click', () => { // our zoom levels are one lower than Google's
    const c = map.getCenter();
    window.open(`https://www.google.com/maps/@${c.lat.toFixed(6)},${c.lng.toFixed(6)},${Math.min(20, map.getZoom() + 1).toFixed(1)}z`, '_blank', 'noopener');
  });
  map.addControl({ onAdd: () => { const d = document.createElement('div'); d.className = 'maplibregl-ctrl maplibregl-ctrl-group'; d.append(btn, g, Help.button()); return d; }, onRemove() {} }, 'top-right');
  map.on('style.load', apply); // after app.js has added its layers
  if (map.getLayer('water')) apply();
  return { get: () => look };
})();

/* ---------------- directions on our map (free OpenStreetMap routing by FOSSGIS) ---------------- */
const Nav = (() => {
  const MODES = {
    car: ['🚗', 'ขับรถ', 'routed-car/route/v1/driving', 'driving'],
    foot: ['🚶', 'เดิน', 'routed-foot/route/v1/foot', 'walking'],
    bike: ['🚲', 'จักรยาน', 'routed-bike/route/v1/bike', 'bicycling'],
  };
  let N = null, marks = [];
  const box = document.createElement('div');
  box.id = 'nav';
  box.className = 'hidden';
  document.body.appendChild(box);
  const mins = (s) => { const m = Math.max(1, Math.round(s / 60)); return m < 60 ? `${m} นาที` : `${Math.floor(m / 60)} ชม.${m % 60 ? ` ${m % 60} นาที` : ''}`; };
  function wipe() {
    for (const l of ['nav-line', 'nav-casing']) if (map.getLayer(l)) map.removeLayer(l);
    if (map.getSource('nav')) map.removeSource('nav');
  }
  function close() {
    N = null;
    wipe();
    marks.forEach((m) => m.remove());
    marks = [];
    box.classList.add('hidden');
    document.body.classList.remove('naving');
  }
  function panel(html) {
    const g = `https://www.google.com/maps/dir/?api=1${N.from ? `&origin=${N.from.lat},${N.from.lng}` : ''}&destination=${N.lat},${N.lng}`;
    box.innerHTML = `<div class="nav-h"><b>🧭 ไป ${esc(N.name || 'จุดหมาย')}</b><button class="icon sm" data-nv="close" aria-label="ปิดเส้นทาง">✕</button></div>
      <div class="nav-m">${Object.entries(MODES).map(([k, [ic, l]]) => `<button data-nv="${k}" class="${k === N.mode ? 'on' : ''}">${ic} ${l}</button>`).join('')}</div>
      <div class="nav-r">${html}</div>
      <div class="row"><a class="chip" target="_blank" rel="noopener" href="${g}&travelmode=${MODES[N.mode][3]}">▶️ นำทางใน Google Maps</a><a class="chip" target="_blank" rel="noopener" href="${g}&travelmode=transit">🚆 รถสาธารณะ</a></div>`;
    box.classList.remove('hidden');
  }
  async function load(mode) {
    const n = N;
    n.mode = mode;
    if (!n.from) return panel('<p class="muted">หาตำแหน่งเราไม่เจอ เปิดสิทธิ์ตำแหน่งให้แอปก่อน หรือกดดูใน Google Maps ด้านล่าง</p>');
    panel('<p class="muted"><span class="spin">🧭</span> กำลังหาเส้นทาง...</p>');
    const pt = (p) => `${p.lng.toFixed(6)},${p.lat.toFixed(6)}`;
    try {
      const r = (n.got[mode] ||= await fetchJSON(`https://routing.openstreetmap.de/${MODES[mode][2]}/${pt(n.from)};${pt(n)}?overview=full&geometries=geojson`, undefined, 15000));
      if (N !== n || n.mode !== mode) return;
      if (r.code !== 'Ok' || !r.routes?.[0] || r.waypoints.some((w) => w.distance > 3000)) throw new Error('no route');
      const { distance, duration, geometry } = r.routes[0];
      wipe();
      map.addSource('nav', { type: 'geojson', data: { type: 'Feature', properties: {}, geometry } });
      const layout = { 'line-cap': 'round', 'line-join': 'round' }, under = ['shops-dot', 'shops', 'places'].find((l) => map.getLayer(l));
      map.addLayer({ id: 'nav-casing', type: 'line', source: 'nav', layout, paint: { 'line-color': '#0b4fb3', 'line-width': 9 } }, under);
      map.addLayer({ id: 'nav-line', type: 'line', source: 'nav', layout, paint: { 'line-color': '#4a90ff', 'line-width': 5.5 } }, under);
      panel(`<div class="nav-t">${mins(duration)} <small>${esc(fmtDist(distance))}</small></div><p class="note">เวลาโดยประมาณ${mode === 'car' ? ' ไม่รวมรถติด' : ''} · เส้นทาง © OpenStreetMap / FOSSGIS</p>`);
      const b = geometry.coordinates.reduce((acc, c) => acc.extend(c), new maplibregl.LngLatBounds(pt(n.from).split(',').map(Number), pt(n).split(',').map(Number)));
      map.fitBounds(b, { padding: { top: 140, bottom: box.offsetHeight + 60, left: 50, right: 70 }, maxZoom: 17, duration: 900 });
    } catch {
      if (N !== n || n.mode !== mode) return;
      delete n.got[mode];
      wipe();
      panel('<p class="muted">หาเส้นทางนี้ไม่ได้ (ข้ามทะเล ไกลเกินไป หรือเน็ตไม่ดี) ลองเปลี่ยนวิธีเดินทาง หรือดูใน Google Maps</p>');
    }
  }
  async function open(lat, lng, name) {
    stopSpin();
    closeSheet();
    clearRoute(); // also closes an older route of ours
    document.querySelectorAll('.maplibregl-popup-close-button').forEach((b) => b.click());
    const n = N = { lat, lng, name, from: null, got: {}, mode: 'car' };
    document.body.classList.add('naving');
    panel('<p class="muted"><span class="spin">📡</span> กำลังหาตำแหน่งเรา...</p>');
    try { n.from = await getPosition(); } catch { n.from = here; }
    if (N !== n) return;
    const mk = (cls, txt, p, anchor) => { const e = document.createElement('div'); e.className = cls; e.textContent = txt; marks.push(new maplibregl.Marker({ element: e, anchor }).setLngLat([p.lng, p.lat]).addTo(map)); };
    mk('search-pin', '📌', n, 'bottom');
    if (n.from) mk('nav-me', '', n.from, 'center');
    load(n.from && distM(n.from.lat, n.from.lng, lat, lng) < 1200 ? 'foot' : 'car');
  }
  box.addEventListener('click', (e) => {
    const b = e.target.closest('[data-nv]');
    if (!b) return;
    if (b.dataset.nv === 'close') close(); else if (N && b.dataset.nv !== N.mode) load(b.dataset.nv);
  });
  document.addEventListener('click', (e) => {
    const b = e.target.closest?.('[data-nav]');
    if (!b) return;
    const [lat, lng] = b.dataset.nav.split(',').map(Number);
    open(lat, lng, b.dataset.name);
  }, true);
  return { open, close, chip: (lat, lng, name) => `<button class="chip" data-nav="${+lat},${+lng}" data-name="${esc(name)}">🧭 ไปยังไง</button>` };
})();

/* ---------------- "zoom in to see shops" hint and the one-time what's-new card ---------------- */
(() => {
  const hint = document.createElement('button');
  hint.id = 'zoomHint';
  hint.className = 'hidden';
  hint.textContent = '🏪 แตะเพื่อซูมดูร้านแถวนี้';
  hint.addEventListener('click', () => { stopSpin(); map.easeTo({ zoom: 16, duration: 900 }); });
  document.body.appendChild(hint);
  const sync = () => { const z = map.getZoom(); hint.classList.toggle('hidden', z < 10 || z >= SHOPS_ZOOM); };
  map.on('zoomend', sync);
  map.on('moveend', sync);

  if (localStorage.getItem('seen-ver') === String(APP_VER)) return;
  const n = document.createElement('div');
  n.id = 'news';
  n.innerHTML = `<b>✨ ของใหม่ในแอป</b>
    <ul><li>✨ ในแผนดูได้ว่าใกล้ๆ มีอะไร และ 🛣️ ระหว่างทางมีอะไรน่าแวะ กดใส่แผนได้เลย</li><li>💰 แถบค่าใช้จ่าย ใส่ชื่อเพื่อน จดว่าใครจ่ายอะไร แล้วแอปบอกว่าใครต้องโอนให้ใคร เพิ่มหัวข้อเองได้ด้วย</li><li>🏷️ เลือกได้ว่าที่นั่นคืออะไร ทั้งตอนปักหมุดและในแผน เช่น โรงแรม ร้านอาหาร สถานีรถไฟ</li><li>📍 กดปักหมุดที่ฉันอยู่ ชื่อที่ใกล้ๆ อ่านออกแล้ว ถ้าเคยปักที่นั่น แอปจะถามก่อน</li><li>📋 วางรหัสจาก Google Maps แล้วแอปจะถามชื่อที่นั่นก่อน จะได้ไม่หยิบชื่อของที่ข้างๆ มา</li><li>❓ งงตรงไหน กดปุ่มนี้มุมขวาบน มีคู่มือสั้นๆ</li></ul>
    <div class="row"><button class="primary" data-n="help">📖 ดูวิธีใช้</button><button class="ghost" data-n="near">🏪 ร้านแถวฉัน</button><button class="ghost" data-n="ok">ปิด</button></div>`;
  n.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-n]');
    if (!b) return;
    localStorage.setItem('seen-ver', APP_VER);
    n.remove();
    if (b.dataset.n === 'help') return Help.open();
    if (b.dataset.n !== 'near') return;
    stopSpin();
    toast('<span class="spin">📡</span> กำลังหาตำแหน่ง...', 0);
    try { const p = await getPosition(); toast('', 1); map.flyTo({ center: [p.lng, p.lat], zoom: 16.5, speed: 2 }); } catch { toast('หาตำแหน่งไม่ได้ ลองค้นชื่อย่านแล้วซูมเข้าไปแทนนะ', 3500); }
  });
  document.body.appendChild(n);
})();
