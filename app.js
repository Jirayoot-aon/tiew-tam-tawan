/* เที่ยวไปตามตะวัน บุกบั่นไปตามลม — travel pins with photos, nearby places, currency and directions.
   Free version: OpenStreetMap data, everything stored on the phone (IndexedDB). */
'use strict';

const $ = (s) => document.querySelector(s);
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------------- storage (IndexedDB) ---------------- */
let db;
function openDB() {
  return new Promise((res, rej) => {
    const r = indexedDB.open('travel-pins', 3);
    r.onupgradeneeded = (ev) => {
      const d = r.result;
      if (ev.oldVersion < 1) {
        d.createObjectStore('pins', { keyPath: 'id' });
        d.createObjectStore('photos', { keyPath: 'id' }).createIndex('pinId', 'pinId');
      }
      if (ev.oldVersion < 2) {
        d.createObjectStore('expenses', { keyPath: 'id' }).createIndex('pinId', 'pinId');
        d.createObjectStore('trips', { keyPath: 'id' });
      }
      if (ev.oldVersion < 3) d.createObjectStore('areas', { keyPath: 'id' }); // boundaries of places we've been (map colouring)
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
const store = (name, mode = 'readonly') => db.transaction(name, mode).objectStore(name);
const done = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const dbAll = (s) => done(store(s).getAll());
const dbGet = (s, k) => done(store(s).get(k));
const dbPut = (s, v) => done(store(s, 'readwrite').put(v));
const dbDel = (s, k) => done(store(s, 'readwrite').delete(k));
const photosOf = (pinId) => done(store('photos').index('pinId').getAll(pinId)).then((a) => a.sort((x, y) => x.created - y.created));
const expensesOf = (pinId) => done(store('expenses').index('pinId').getAll(pinId)).then((a) => a.sort((x, y) => x.created - y.created));
// The trip new pins go into (picked in the pin sheet or the trip book).
const activeTrip = { get: () => localStorage.getItem('activeTrip') || '', set: (id) => { localStorage.setItem('activeTrip', id || ''); localStorage.setItem('activeSince', localToday()); } };
/* Next Trip = planned or under way, Last Trip = the day after its return date has come. Worked out from the dates, nothing is moved. */
function localToday() { const d = new Date(), p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; }
const tripEnded = (t) => !!t.plan?.end && t.plan.end < localToday();
const tripOn = (t) => !!t.plan?.start && t.plan.start <= localToday() && !tripEnded(t);
const splitTrips = (trips) => ({
  next: trips.filter((t) => !tripEnded(t)).sort((a, b) => (a.plan?.start || '9').localeCompare(b.plan?.start || '9') || b.created - a.created),
  last: trips.filter(tripEnded).sort((a, b) => b.plan.end.localeCompare(a.plan.end)),
});
const tripWhen = (t) => (!t.plan?.start ? 'ยังไม่ใส่วัน' : tripEnded(t) ? 'จบแล้ว' : tripOn(t) ? 'กำลังเที่ยว' : `อีก ${Math.round((Date.parse(t.plan.start) - Date.parse(localToday())) / 864e5)} วัน`);

/* ---------------- small helpers ---------------- */
let toastTimer;
function toast(msg, ms = 2200) {
  const t = $('#toast');
  t.innerHTML = msg;
  t.classList.remove('hidden');
  clearTimeout(toastTimer);
  if (ms) toastTimer = setTimeout(() => t.classList.add('hidden'), ms);
}
function distM(lat1, lng1, lat2, lng2) {
  const R = 6371000, r = (x) => (x * Math.PI) / 180;
  const a = Math.sin(r(lat2 - lat1) / 2) ** 2 + Math.cos(r(lat1)) * Math.cos(r(lat2)) * Math.sin(r(lng2 - lng1) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}
const fmtDist = (m) => (m < 1000 ? `${Math.round(m / 10) * 10} ม.` : `${(m / 1000).toFixed(1)} กม.`);
function travelHint(m) {
  const road = m * 1.3; // straight line → rough street distance
  if (road < 2500) return `เดินราว ${Math.max(1, Math.round(road / 75))} นาที`;
  return `รถราว ${Math.max(3, Math.round(road / 350))} นาที`;
}
const fmtDate = (t) => new Date(t).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' });
const flag = (cc) => (cc && cc.length === 2 ? String.fromCodePoint(...[...cc.toUpperCase()].map((c) => 0x1f1a5 + c.charCodeAt(0))) : '🌐');

const gmapsDir = (lat, lng, mode) => `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=${mode}`;
const gmapsReview = (name, area) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([name, area].filter(Boolean).join(' '))}`;
function travelChips(lat, lng) {
  return [
    ['walking', '🚶 เดิน'],
    ['transit', '🚆 รถไฟ/รถเมล์'],
    ['driving', '🚗 รถ/แท็กซี่'],
    ['bicycling', '🚲 จักรยาน'],
  ].map(([m, l]) => `<a class="chip" target="_blank" rel="noopener" href="${gmapsDir(lat, lng, m)}">${l}</a>`).join('');
}

async function fetchJSON(url, opts, timeoutMs = 20000) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await fetch(url, { ...opts, signal: ctl.signal });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.json();
  } finally { clearTimeout(t); }
}

/* ---------------- map ---------------- */
const map = new maplibregl.Map({
  container: 'map',
  style: 'https://tiles.openfreemap.org/styles/liberty',
  center: [100.5, 13.75],
  zoom: 1.6,
  attributionControl: { compact: true },
});
// Candy colours for a cartoon-looking map.
const CARTOON = {
  background: ['background-color', '#fff4d6'],
  water: ['fill-color', '#6ec6ff'],
  waterway_river: ['line-color', '#6ec6ff'],
  waterway_other: ['line-color', '#6ec6ff'],
  park: ['fill-color', '#a8e6a1'],
  landcover_wood: ['fill-color', '#8fd98b'],
  landcover_grass: ['fill-color', '#c4f0b5'],
  landcover_sand: ['fill-color', '#ffe59e'],
  landcover_ice: ['fill-color', '#ffffff'],
  landuse_residential: ['fill-color', '#ffe9d6'],
};
map.on('style.load', () => {
  map.setProjection({ type: 'globe' });
  for (const [id, [prop, val]] of Object.entries(CARTOON)) {
    if (map.getLayer(id)) { try { map.setPaintProperty(id, prop, val); } catch { /* layer type changed upstream */ } }
  }
  try { addPlacesLayer(); } catch { /* base style changed: keep its own POIs */ }
  try { addVisitedLayers(); } catch { /* ignore */ }
});

// Google-Maps-like place icons: every named shop/restaurant/hotel... from the map tiles, shown from street
// level, Thai name first, coloured by kind, tappable. Replaces the style's sparse poi_r* layers.
const NAME_TH_FIRST = ['coalesce', ['get', 'name:th'], ['get', 'name:en'], ['get', 'name_en'], ['get', 'name']];
const POI_TH = {
  restaurant: 'ร้านอาหาร', fast_food: 'ฟาสต์ฟู้ด', cafe: 'คาเฟ่', bar: 'บาร์', beer: 'ผับ/บาร์', ice_cream: 'ไอศกรีม',
  bakery: 'เบเกอรี่', lodging: 'ที่พัก', shop: 'ร้านค้า', grocery: 'ร้านสะดวกซื้อ/ของชำ', clothing_store: 'ร้านเสื้อผ้า',
  fuel: 'ปั๊มน้ำมัน', hospital: 'โรงพยาบาล/คลินิก', pharmacy: 'ร้านขายยา', bank: 'ธนาคาร/ATM', attraction: 'ที่เที่ยว',
  museum: 'พิพิธภัณฑ์', place_of_worship: 'วัด/ศาสนสถาน', park: 'สวน', railway: 'สถานีรถไฟ', bus: 'ป้ายรถเมล์',
  convenience: 'ร้านสะดวกซื้อ', supermarket: 'ซูเปอร์มาร์เก็ต', marketplace: 'ตลาด', hotel: 'โรงแรม', hostel: 'โฮสเทล',
  guest_house: 'เกสต์เฮาส์', post: 'ไปรษณีย์', police: 'ตำรวจ', school: 'โรงเรียน', college: 'มหาวิทยาลัย/วิทยาลัย',
  library: 'ห้องสมุด', laundry: 'ร้านซักผ้า', office: 'สำนักงาน', zoo: 'สวนสัตว์', stadium: 'สนามกีฬา',
};
// [icon, colour, priority (lower = drawn first when space is tight)] per OpenMapTiles poi class/subclass
const PLACE_KIND = {
  restaurant: ['🍜', '#ff5a7a', 1], fast_food: ['🍔', '#ff5a7a', 1], food_court: ['🍜', '#ff5a7a', 1],
  cafe: ['☕', '#b0703a', 1], bakery: ['🥐', '#b0703a', 2], ice_cream: ['🍦', '#ff8fb8', 2],
  bar: ['🍺', '#e08a2c', 3], beer: ['🍺', '#e08a2c', 3], pub: ['🍺', '#e08a2c', 3],
  attraction: ['🏛️', '#2bb673', 0], museum: ['🏛️', '#2bb673', 0], castle: ['🏯', '#2bb673', 0], zoo: ['🦒', '#2bb673', 0],
  aquarium: ['🐠', '#2bb673', 0], viewpoint: ['🌄', '#2bb673', 0], place_of_worship: ['🛕', '#2bb673', 1], park: ['🌳', '#3aa655', 2],
  lodging: ['🛏️', '#8a6bff', 1], hotel: ['🛏️', '#8a6bff', 1],
  grocery: ['🏪', '#1fa463', 1], convenience: ['🏪', '#1fa463', 1], supermarket: ['🛒', '#1fa463', 1], marketplace: ['🧺', '#e08a2c', 1],
  shop: ['🛍️', '#3b82f6', 3], clothing_store: ['👕', '#3b82f6', 3], mall: ['🛍️', '#3b82f6', 1], department_store: ['🛍️', '#3b82f6', 1],
  fuel: ['⛽', '#5b6bff', 1], hospital: ['🏥', '#e53935', 1], pharmacy: ['💊', '#e53935', 1], clinic: ['🏥', '#e53935', 2],
  bank: ['💰', '#c99a00', 2], atm: ['💰', '#c99a00', 2], post: ['📮', '#64748b', 4], police: ['👮', '#334155', 3],
  railway: ['🚉', '#0ea5e9', 1], bus: ['🚌', '#0ea5e9', 4], ferry_terminal: ['⛴️', '#0ea5e9', 2], laundry: ['🧺', '#64748b', 5],
  // kinds that only come from the extra shop data (shops-worker.js)
  spa: ['💆', '#d65db1', 3], beauty: ['💇', '#d65db1', 4], gym: ['🏋️', '#ff8a3d', 4], fun: ['🎭', '#d65db1', 2], pet: ['🐾', '#b0703a', 5],
  garage: ['🔧', '#64748b', 5], school: ['🏫', '#64748b', 5], service: ['🏢', '#94a3b8', 6],
};
const PLACE_HIDE = ['office', 'parking', 'veterinary', 'pitch', 'toll_booth', 'cemetery', 'school', 'college', 'library', 'town_hall', 'golf', 'stadium', 'information', 'entrance', 'bicycle', 'car', 'campsite', 'swimming', 'fitness_centre'];
const KIND_KEYS = Object.keys(PLACE_KIND);

function addPlaceIcons() {
  const S = 2, R = 15 * S, W = (R + 3 * S) * 2; // cartoon sticker: coloured circle, thick ink outline, emoji
  const draw = (icon, color) => {
    const c = document.createElement('canvas'); c.width = c.height = W;
    const g = c.getContext('2d');
    g.beginPath(); g.arc(W / 2 + S, W / 2 + 1.5 * S, R, 0, 7); g.fillStyle = '#2b2140'; g.fill(); // hard shadow
    g.beginPath(); g.arc(W / 2, W / 2, R, 0, 7); g.fillStyle = color; g.fill();
    g.lineWidth = 2.5 * S; g.strokeStyle = '#2b2140'; g.stroke();
    g.font = `${17 * S}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(icon, W / 2, W / 2 + S);
    return g.getImageData(0, 0, W, W);
  };
  for (const [k, [icon, color]] of Object.entries(PLACE_KIND)) if (!map.hasImage(`pk-${k}`)) map.addImage(`pk-${k}`, draw(icon, color), { pixelRatio: S });
  if (!map.hasImage('pk-other')) map.addImage('pk-other', draw('📍', '#ffffff'), { pixelRatio: S });
}

function addPlacesLayer() {
  const base = map.getLayer('poi_r1');
  if (!base || map.getLayer('places')) return;
  addPlaceIcons();
  const kindExpr = ['case',
    ['in', ['get', 'subclass'], ['literal', KIND_KEYS]], ['get', 'subclass'],
    ['in', ['get', 'class'], ['literal', KIND_KEYS]], ['get', 'class'], 'other'];
  const prioExpr = ['match', kindExpr, ...Object.entries(PLACE_KIND).flatMap(([k, v]) => [k, v[2]]), 6];
  ['poi_r1', 'poi_r7', 'poi_r20'].forEach((id) => map.getLayer(id) && map.setLayoutProperty(id, 'visibility', 'none'));
  for (const id of ['label_city', 'label_city_capital', 'label_town', 'label_village', 'label_other', 'label_country_1', 'label_country_2', 'label_country_3', 'label_state']) {
    if (map.getLayer(id)) map.setLayoutProperty(id, 'text-field', ['coalesce', ['get', 'name:th'], ['get', 'name:latin'], ['get', 'name']]);
  }
  map.addLayer({
    id: 'places', type: 'symbol', source: base.source, 'source-layer': 'poi', minzoom: 14,
    filter: ['all', ['match', ['geometry-type'], ['Point', 'MultiPoint'], true, false], ['has', 'name'],
      ['!', ['in', ['get', 'class'], ['literal', PLACE_HIDE]]]],
    layout: {
      'icon-image': ['concat', 'pk-', kindExpr],
      'icon-size': ['interpolate', ['linear'], ['zoom'], 14, 0.62, 16, 0.8, 18, 0.95],
      'text-field': ['step', ['zoom'], ['case', ['<=', prioExpr, 1], NAME_TH_FIRST, ''], 15.5, NAME_TH_FIRST],
      'text-font': ['Noto Sans Bold'],
      'text-size': ['interpolate', ['linear'], ['zoom'], 14, 10.5, 17, 13],
      'text-anchor': 'top', 'text-offset': [0, 1.05], 'text-max-width': 8,
      'text-optional': true, // icon still shows when the name doesn't fit, like Google Maps
      'symbol-sort-key': ['+', ['*', prioExpr, 100], ['coalesce', ['get', 'rank'], 50]],
      'icon-padding': 1, 'text-padding': 1,
    },
    paint: {
      'text-color': ['match', kindExpr, ...Object.entries(PLACE_KIND).flatMap(([k, v]) => [k, v[1] === '#ffffff' ? '#334155' : v[1]]), '#334155'],
      'text-halo-color': '#ffffff', 'text-halo-width': 1.8,
    },
  }, map.getLayer('poi_transit') ? 'poi_transit' : undefined);
  try { addShopsLayer(); } catch { /* keep the plain places */ }
}

// Street level: OpenStreetMap + Overture places merged into one layer. Until its tiles arrive (or if they
// can't be loaded) the plain 'places' layer stays on.
const SHOPS_ZOOM = 15;
Shops.init({ kinds: Object.fromEntries(Object.entries(PLACE_KIND).map(([k, v]) => [k, v[2]])), hide: PLACE_HIDE, labels: POI_TH });
function addShopsLayer() {
  if (map.getLayer('shops')) return;
  map.addSource('shops', { type: 'vector', tiles: ['shops://{z}/{x}/{y}'], minzoom: 14, maxzoom: 14,
    attribution: '<a href="https://docs.overturemaps.org/attribution/" target="_blank" rel="noopener">© Overture Maps Foundation</a>' });
  map.addLayer({
    id: 'shops', type: 'symbol', source: 'shops', 'source-layer': 'shops', minzoom: SHOPS_ZOOM,
    filter: ['<=', ['get', 'm'], ['zoom']],
    layout: {
      'icon-image': ['concat', 'pk-', ['get', 'k']],
      'icon-size': ['interpolate', ['linear'], ['zoom'], 15, 0.68, 16, 0.8, 18, 0.95],
      'text-field': ['get', 'n'], 'text-font': ['Noto Sans Bold'],
      'text-size': ['interpolate', ['linear'], ['zoom'], 15, 11, 17, 13],
      'text-anchor': 'top', 'text-offset': [0, 1.05], 'text-max-width': 8, 'text-optional': true,
      'symbol-sort-key': ['get', 'c'], 'icon-padding': 1, 'text-padding': 1,
    },
    paint: {
      'text-color': ['match', ['get', 'k'], ...Object.entries(PLACE_KIND).flatMap(([k, v]) => [k, v[1]]), '#334155'],
      'text-halo-color': '#ffffff', 'text-halo-width': 1.8,
    },
  }, 'places');
  // small dots for the places whose icon doesn't fit, so nothing silently disappears
  map.addLayer({
    id: 'shops-dot', type: 'circle', source: 'shops', 'source-layer': 'shops', minzoom: SHOPS_ZOOM,
    filter: ['<=', ['get', 'm'], ['+', ['zoom'], 1]],
    paint: {
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 15, 2.6, 17, 4.5, 19, 6],
      'circle-color': ['match', ['get', 'k'], ...Object.entries(PLACE_KIND).flatMap(([k, v]) => [k, v[1]]), '#94a3b8'],
      'circle-stroke-color': '#2b2140', 'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 15, 0.8, 18, 1.5],
    },
  }, 'shops');
  let plainOn = true;
  const sync = () => {
    if (!map.getLayer('shops')) return;
    const on = !(map.getZoom() >= SHOPS_ZOOM && map.isSourceLoaded('shops') && map.querySourceFeatures('shops', { sourceLayer: 'shops' }).length);
    if (on !== plainOn) { plainOn = on; map.setLayerZoomRange('places', 14, on ? 24 : SHOPS_ZOOM); }
  };
  map.on('sourcedata', (e) => { if (e.sourceId === 'shops' && e.isSourceLoaded) sync(); });
  map.on('idle', sync);
}

for (const id of ['places', 'shops']) {
  map.on('mouseenter', id, () => { map.getCanvas().style.cursor = 'pointer'; });
  map.on('mouseleave', id, () => { map.getCanvas().style.cursor = ''; });
}
map.on('click', 'places', (e) => {
  const f = e.features?.[0];
  if (!f || map.queryRenderedFeatures(e.point, { layers: ['shops'].filter((l) => map.getLayer(l)) }).length) return;
  const p = f.properties;
  const [lng, lat] = f.geometry.coordinates;
  const name = p['name:th'] || p['name:en'] || p.name_en || p.name;
  placePopup({ name, local: p.name && p.name !== name ? p.name : '', icon: (PLACE_KIND[p.subclass] || PLACE_KIND[p.class])?.[0], kind: POI_TH[p.subclass] || POI_TH[p.class] || '', lat, lng });
});
map.on('click', async (e) => {
  if (!map.getLayer('shops') || map.getZoom() < SHOPS_ZOOM) return;
  let f = map.queryRenderedFeatures(e.point, { layers: ['shops'] })[0];
  if (!f) { // a dot is smaller than a finger: take the closest one around the tap
    const { x, y } = e.point, off = (q) => { const p = map.project(q.geometry.coordinates); return Math.hypot(p.x - x, p.y - y); };
    f = map.queryRenderedFeatures([[x - 14, y - 14], [x + 14, y + 14]], { layers: ['shops-dot'] }).sort((a, b) => off(a) - off(b))[0];
  }
  if (!f) return;
  const [lng, lat] = f.geometry.coordinates;
  let s = { n: f.properties.n, k: f.properties.k, lat, lng };
  try { s = await Shops.detail(f.properties.r); } catch { /* name and position are enough */ }
  placePopup(shopPlace(s));
});
// a place from Shops → the shape used by search results and popups
const readFirst = (n, alt) => (alt && !PlaceNames.readableOnly(n) && PlaceNames.readableOnly(alt) ? [alt, n] : [n, alt || '']); // the name we can read, then the one on the sign
const shopPlace = (s) => ({
  name: readFirst(s.n, s.alt)[0], local: readFirst(s.n, s.alt)[1], lat: s.lat, lng: s.lng, kind: s.s || '', icon: PLACE_KIND[s.k]?.[0] || '📍', city: s.city || '', cc: s.cc || '',
  addr: [s.a, s.city].filter(Boolean).join(', '), phone: s.t || '', web: /^https?:\/\//i.test(s.w || '') ? s.w : '', dist: s.dist,
  sub: [s.s, [s.a, s.city].filter(Boolean).join(', ')].filter(Boolean).join(' · '),
});
function placePopup(r) {
  const { name, local, kind, lat, lng } = r;
  const d = here ? distM(here.lat, here.lng, lat, lng) : null;
  const el = document.createElement('div');
  el.className = 'pop';
  el.innerHTML = `<div class="pop-nm">${esc(name)}</div>${local ? `<div class="pop-alt">${esc(local)}</div>` : ''}
    <div class="pop-meta">${esc([kind, d != null ? `${fmtDist(d)} · ${travelHint(d)}` : ''].filter(Boolean).join(' · '))}${r.addr ? `<br>${esc(r.addr)}` : ''}</div>
    <div class="row">
      <a class="chip" target="_blank" rel="noopener" href="https://www.google.com/maps/search/${encodeURIComponent(local || name)}/@${lat},${lng},18z">⭐ ดาว/รีวิว</a>
      ${Nav.chip(lat, lng, name)}
      <button class="chip" data-pop-pin>📍 ปัก</button>
      <button class="chip" data-pop-plan>⭐ เก็บเข้าแพลน</button>
      ${r.phone ? `<a class="chip" href="tel:${esc(r.phone.replace(/[^\d+]/g, ''))}">📞 โทร</a>` : ''}
      ${r.web ? `<a class="chip" target="_blank" rel="noopener noreferrer" href="${esc(r.web)}">🌐 เว็บ/เพจ</a>` : ''}
    </div>`;
  const popup = new maplibregl.Popup({ offset: 14, maxWidth: '260px' }).setLngLat([lng, lat]).setDOMContent(el).addTo(map);
  el.querySelector('[data-pop-pin]').addEventListener('click', () => { popup.remove(); createPin(lat, lng, name, { icon: r.icon }); });
  el.querySelector('[data-pop-plan]').addEventListener('click', () => { popup.remove(); Plan.quickSave({ sub: kind, ...r, icon: r.icon || '📍' }); });
}
map.addControl(new maplibregl.NavigationControl({ showZoom: false, visualizePitch: true }), 'top-right');
// Follows you as you move and draws the blue dot. Its own button stays silent when a fix is slow, refused or already there, so ours (aroundNow) stands in its place.
const geo = new maplibregl.GeolocateControl({
  positionOptions: { enableHighAccuracy: true, maximumAge: 5000 },
  trackUserLocation: true, showAccuracyCircle: true, fitBoundsOptions: { maxZoom: 16 },
});
const aroundBtn = document.createElement('button');
Object.assign(aroundBtn, { type: 'button', className: 'maplibregl-ctrl-geolocate', title: 'แถวนี้มีอะไร', ariaLabel: 'แถวนี้มีอะไร', innerHTML: '<span class="maplibregl-ctrl-icon" aria-hidden="true"></span>' });
aroundBtn.addEventListener('click', () => aroundNow());
map.addControl({ onAdd() { const d = document.createElement('div'); d.className = 'maplibregl-ctrl maplibregl-ctrl-group'; d.append(aroundBtn); return d; }, onRemove() {} }, 'top-right');
map.addControl(geo, 'top-right');
geo._container.classList.add('hidden');

// Slowly spin the globe until the user touches it.
let spinning = true;
function spin() {
  if (!spinning) return;
  if (map.getZoom() < 3 && !map.isMoving()) {
    const c = map.getCenter();
    c.lng -= 0.12;
    map.jumpTo({ center: c });
  }
  requestAnimationFrame(spin);
}
const stopSpin = () => { spinning = false; };
['mousedown', 'touchstart', 'wheel'].forEach((ev) => map.getCanvasContainer().addEventListener(ev, stopSpin, { passive: true }));

const pinMarkers = new Map();
async function addPinMarker(pin) {
  pinMarkers.get(pin.id)?.remove();
  const el = document.createElement('div');
  el.className = 'pin';
  const first = (await photosOf(pin.id))[0];
  el.innerHTML = first ? `<img src="${URL.createObjectURL(first.thumb)}" alt="">` : `<span>${esc(pin.icon || '📍')}</span>`;
  el.addEventListener('click', (e) => { e.stopPropagation(); stopSpin(); openPin(pin.id); });
  pinMarkers.set(pin.id, new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat([pin.lng, pin.lat]).addTo(map));
}
async function updateCount() {
  const n = (await dbAll('pins')).length;
  $('#pinCount').textContent = n ? `· ${n} ที่` : '';
  $('#hello').classList.toggle('hidden', n > 0 || !sheet.classList.contains('hidden'));
  await syncTrips();
}
// the two trip buttons, and which trip new pins go into once a trip is over
async function syncTrips() {
  const trips = await dbAll('trips'), now = trips.find((t) => t.id === activeTrip.get());
  // chosen again after it ended (adding old photos, say) → leave it alone
  if (now && tripEnded(now) && (localStorage.getItem('activeSince') || '') <= now.plan.end) {
    activeTrip.set('');
    toast(`🎉 จบทริป “${esc(now.name)}” แล้ว เก็บไว้ที่ Last Trip ให้แล้วนะ`, 4000);
  }
  const { next, last } = splitTrips(trips);
  if (!activeTrip.get()) { const on = next.find(tripOn); if (on) activeTrip.set(on.id); }
  $('#btnNext small').textContent = next[0] ? `${tripWhen(next[0])} · ${next[0].name}` : 'วางแผนทริปใหม่';
  $('#btnLast small').textContent = last[0] ? `${last.length} ทริป · ${last[0].name}` : 'ยังไม่มีทริปที่จบ';
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && db) syncTrips(); });

/* ---------------- creating pins ---------------- */
function getPosition() {
  return new Promise((res, rej) => {
    if (!navigator.geolocation) return rej(new Error('no-geo'));
    navigator.geolocation.getCurrentPosition(
      (p) => { res({ lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy }); hereIs(p.coords.latitude, p.coords.longitude); },
      rej,
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 10000 }
    );
  });
}

async function reverseGeocode(lat, lng) {
  const j = await nomiQueued(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=18&namedetails=1&accept-language=th,en`);
  const a = j.address || {}, n = j.namedetails || {};
  // A name in kanji/hangul etc. is hard to read: fall back to the district name, which comes in Thai/English.
  const readable = (s) => s && /[฀-๿a-zA-Z]/.test(s);
  const area = [a.suburb, a.quarter, a.neighbourhood, a.city_district, a.city, a.town].find(readable);
  return {
    name: n['name:th'] || n['name:en'] || (readable(j.name) ? j.name : area) || j.name || a.tourism || a.amenity || a.attraction || a.road || a.neighbourhood || a.suburb || a.city || a.town || a.village || (j.display_name || '').split(',')[0] || 'สถานที่ใหม่',
    area: a.city || a.town || a.village || a.county || a.state || '',
    road: [a.road, a.neighbourhood, a.quarter, a.suburb, a.city_district].find(readable) || '',
    country: a.country || '',
    cc: (a.country_code || '').toUpperCase(),
  };
}

// Photos waiting for a place (old photos without GPS): attached to the next pin made by search or 🎯.
let pendingPhotos = [];
function setPending(list) {
  pendingPhotos = list;
  $('#pendingBar').classList.toggle('hidden', !list.length);
  $('#pendingText').textContent = `📷 มีรูปรอใส่ ${list.length} รูป — ค้นหาชื่อที่ หรือกด 🎯 เลือกบนแผนที่ แล้วปักหมุด`;
}

async function fillPin({ id, lat, lng }) { // the city and country of a pin that is already saved
  const { area, road, country, cc } = await reverseGeocode(lat, lng), p = await dbGet('pins', id);
  if (!p) return;
  const more = { area: area || p.area, road, country, cc: cc || p.cc }, other = more.cc !== p.cc;
  await dbPut('pins', Object.assign(p, more));
  if (current?.pin?.id !== id) return;
  Object.assign(current.pin, more);
  if (other && !body.contains(document.activeElement)) openPin(id); // money, language and emergency numbers go by country
}
async function readableLater({ id, name, lat, lng, cc }) { // picked before its name was translated: do it now, and keep the name on the sign
  let want = 'th';
  try { want = localStorage.getItem('poster-lang') || 'th'; } catch { /* blocked */ }
  const N = await PlaceNames.get([{ kind: 'place', name, lat, lng, cc }], want === 'lo' ? 'th' : want), s = N?.of('place', name), pin = await dbGet('pins', id);
  if (!pin || pin.name !== name || !s || s === name || !PlaceNames.readableOnly(s)) return; // gone, or renamed by hand
  Object.assign(pin, { name: s, local: name });
  await dbPut('pins', pin);
  await Plan.pinRenamed(pin);
  if (current?.pin?.id !== id) return;
  Object.assign(current.pin, { name: s, local: name });
  if (!body.contains(document.activeElement)) openPin(id);
}
async function samePin(pin, named) { // a pin that is already there for this very place; the shop next door is another place
  const bare = (s) => (s || '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ''), mine = [pin.name, pin.local].map(bare).filter(Boolean);
  return (await dbAll('pins')).map((p) => ({ p, d: distM(pin.lat, pin.lng, p.lat, p.lng) }))
    .filter(({ p, d }) => (d <= 150 && [p.name, p.local].map(bare).some((s) => s && mine.includes(s))) || (!named && d <= 25)).sort((a, b) => a.d - b.d)[0]?.p;
}
async function askTwin(old) { // → true: make a second one all the same
  const t = old.tripId && await dbGet('trips', old.tripId), n = (await photosOf(old.id)).length, on = new Date(old.created);
  const day = on.toDateString() === new Date().toDateString() ? `วันนี้ ${on.toTimeString().slice(0, 5)} น.` : fmtDate(old.created);
  closeSheet();
  toast('', 1);
  body.innerHTML = `<div class="head"><div class="ttl"><div class="big">📍 เคยปักที่นี่แล้วนะ</div><div class="sub">ใช้หมุดเดิม หรือปักเพิ่มอีกอันก็ได้</div></div><button class="icon" data-twin="no" aria-label="ยกเลิก">✕</button></div>
    <div class="card" style="margin:12px 0"><b>${esc(old.name)}</b>${old.local ? `<div class="pl-sign">🪧 ${esc(old.local)}</div>` : ''}<div class="muted">ปักไว้ ${day}${t ? ` · 📖 ${esc(t.name)}` : ''}${n ? ` · 📷 ${n} รูป` : ''}</div></div>
    <button class="primary ask-go" data-twin="old">📍 เปิดหมุดเดิม</button>
    <button class="ghost ask-go" data-twin="new" style="margin-top:8px">＋ ปักเพิ่มอีกหมุด</button>`;
  showSheet();
  map.flyTo({ center: [old.lng, old.lat], zoom: 16, speed: 1.6, offset: [0, -innerHeight * 0.25] });
  return new Promise((r) => {
    body.onclick = (e) => {
      const a = e.target.closest('[data-twin]')?.dataset.twin;
      if (!a) return;
      body.onclick = null;
      closeSheet();
      if (a === 'old') openPin(old.id);
      r(a === 'new');
    };
  });
}
async function createPin(lat, lng, knownName, opts = {}) {
  const pin = { id: opts.id || uid(), lat, lng, created: opts.created || Date.now(), name: 'สถานที่ใหม่', area: '', country: '', cc: '', note: '', tripId: opts.tripId ?? activeTrip.get(), ...(opts.local ? { local: opts.local } : {}), ...(untyped(opts.icon) ? {} : { icon: opts.icon }) };
  if (opts.known) { // a place from the plan: save it at once, the phone may go back into the pocket or have no signal
    Object.assign(pin, opts.known, { name: knownName });
    await dbPut('pins', pin);
    await addPinMarker(pin);
    updateCount();
    fillPin(pin).catch(() => {}).then(() => markVisited(pin)); // offline: tried again when the app next starts
    return pin;
  }
  toast('<span class="spin">🌏</span> กำลังดูว่าที่นี่คือที่ไหน...', 0);
  try { Object.assign(pin, await reverseGeocode(lat, lng)); } catch { /* offline: keep defaults */ }
  if (knownName) pin.name = knownName; // pinned from a map icon / search: keep the place's own name
  if (!opts.quiet) { const old = await samePin(pin, !!knownName); if (old) { if (!(await askTwin(old))) return null; if (knownName && old.local && pin.name === old.local) Object.assign(pin, { name: old.name, local: old.local }); } } // the same place goes by the same name
  await dbPut('pins', pin);
  const photos = opts.photos || (pendingPhotos.length ? pendingPhotos : null);
  if (!opts.photos && photos) setPending([]);
  if (photos) { await savePhotosTo(pin.id, photos); markVisited(pin); }
  await addPinMarker(pin);
  updateCount();
  if (opts.quiet) return pin;
  toast(photos ? `ปักหมุดพร้อมรูป ${photos.length} รูปแล้ว 📍` : 'ปักหมุดแล้ว 📍');
  map.flyTo({ center: [lng, lat], zoom: 15, speed: 1.4 });
  openPin(pin.id);
  Plan.joinPlan(pin, { taken: photos?.find((p) => p.taken)?.taken }).catch(() => {}).then(() => { if (!PlaceNames.readableOnly(pin.name)) return readableLater(pin); }).catch(() => {});
  return pin;
}

/* "Where is this?" — free map data often has no shop name on the exact spot, so before pinning,
   let the user type a name, tap a quick label, or pick a named place within ~300 m. */
/* What kind of place it is: chosen by the owner, on a pin and in a plan. The icon is what is stored; the first nine are always in view. */
const TYPES = [['🏛️', 'สถานที่ท่องเที่ยว'], ['🍜', 'ร้านอาหาร'], ['☕', 'คาเฟ่'], ['🛏️', 'โรงแรม/ที่พัก'], ['🛕', 'วัด/ศาลเจ้า'], ['🛍️', 'ช้อปปิ้ง'], ['🌄', 'จุดชมวิว'], ['🚉', 'สถานีรถไฟ'], ['✈️', 'สนามบิน'],
  ['🏯', 'ปราสาท'], ['🖼️', 'พิพิธภัณฑ์'], ['🌳', 'สวน/ธรรมชาติ'], ['⛰️', 'ภูเขา'], ['🏖️', 'ทะเล/ชายหาด'], ['♨️', 'ออนเซ็น'], ['🎡', 'สวนสนุก'], ['🐠', 'สวนสัตว์/อควาเรียม'], ['📸', 'จุดถ่ายรูป'],
  ['🍰', 'ของหวาน/เบเกอรี่'], ['🍺', 'บาร์/ร้านนั่งชิล'], ['🧺', 'ตลาด'], ['🏪', 'ร้านสะดวกซื้อ'], ['🚌', 'รถบัส/ขนส่ง'], ['⛴️', 'ท่าเรือ'], ['🚗', 'เช่ารถ/ที่จอดรถ'], ['⛽', 'ปั๊ม/จุดพักรถ'], ['💰', 'แลกเงิน/ATM'], ['🏥', 'โรงพยาบาล/ร้านยา'], ['🏠', 'บ้านเพื่อน'], ['🔖', 'อื่นๆ']];
const TYPE_LIKE = { '🍔': '🍜', '🥐': '🍰', '🍦': '🍰', '🛒': '🏪', '👕': '🛍️', '💊': '🏥', '🦒': '🐠', '🏝️': '🏖️' }; // finer icons from the map data
const untyped = (icon) => !icon || ['📍', '🎯', '📝'].includes(icon);
const typeName = (icon) => (untyped(icon) ? '' : TYPES.find(([i]) => i === (TYPE_LIKE[icon] || icon))?.[1] || '');
function typePicker(icon) { // radio buttons called "ptype"
  const at = untyped(icon) ? -1 : TYPES.findIndex(([i]) => i === (TYPE_LIKE[icon] || icon));
  return `<div class="exp-cats ptypes ${at > 8 ? 'open' : ''}" role="radiogroup" aria-label="ที่นี่คืออะไร">${TYPES.map(([i, l], k) => `<label><input type="radio" name="ptype" value="${i}" ${k === at ? 'checked' : ''}><span>${i} ${l}</span></label>`).join('')}<button type="button" class="pt-more" data-ptmore>＋ ดูทั้งหมด</button></div>`;
}
document.addEventListener('click', (e) => { e.target.closest?.('[data-ptmore]')?.parentElement.classList.add('open'); });
async function nearNames(lat, lng) {
  const [sh, ph] = await Promise.allSettled([Shops.near(lat, lng, 300),
    fetchJSON(`https://photon.komoot.io/reverse?lat=${lat.toFixed(6)}&lon=${lng.toFixed(6)}&limit=25&radius=0.3&lang=en`, undefined, 8000)]);
  if (sh.status === 'rejected' && ph.status === 'rejected') throw ph.reason;
  const seen = new Set(), out = [];
  for (const s of sh.value || []) {
    if (seen.has(s.n)) continue;
    seen.add(s.n);
    if (s.alt) seen.add(s.alt);
    const [name, local] = readFirst(s.n, s.alt);
    out.push({ name, local, lat: s.lat, lng: s.lng, icon: PLACE_KIND[s.k]?.[0] || '📍', kind: s.s, d: s.dist, city: s.city || '', cc: s.cc || '' });
  }
  for (const f of ph.value?.features || []) {
    const p = f.properties, [x, y] = f.geometry.coordinates, nm = (p.name || '').trim();
    if (!nm || ['highway', 'place', 'boundary', 'landuse', 'railway'].includes(p.osm_key) || seen.has(nm)) continue;
    seen.add(nm);
    out.push({ name: nm, lat: y, lng: x, icon: RES_IC[p.osm_value] || '📍', kind: KIND_TH[p.osm_value] || '', d: distM(lat, lng, y, x) });
  }
  return out.sort((a, b) => a.d - b.d).slice(0, 25);
}
/* Text shared or copied from Google Maps: "Shop name\naddress\nhttps://maps.app.goo.gl/…" or a long link.
   Long links carry the position; short links can't be opened from here, so only the name is used. */
function parseShared(...parts) {
  const all = parts.filter(Boolean).join('\n');
  const urls = all.match(/https?:\/\/\S+/g) || [];
  let co = null;
  for (const u of urls) if ((co = parseCoords(u))) break;
  if (!co) co = parseCoords((all.match(/-?\d{1,2}\.\d{3,}\s*,\s*-?\d{1,3}\.\d{3,}/) || [''])[0]);
  const lines = all.replace(/https?:\/\/\S+/g, '').split('\n').map((s) => s.trim().replace(/^["“]|["”]$/g, '')).filter(Boolean)
    .filter((s) => !/^-?\d{1,2}\.\d+\s*,/.test(s));
  const name = (co && co.name) || lines[0] || '';
  return { name: name.slice(0, 80), lat: co?.lat, lng: co?.lng, hasLink: urls.length > 0 };
}
async function pinFromShared(text) {
  const s = parseShared(text);
  if (s.lat != null) return askPlaceName(s.lat, s.lng, null, { name: s.name });
  if (!s.name) return toast('ไม่เจอชื่อหรือตำแหน่งในข้อความที่แชร์มา', 3500);
  toast('<span class="spin">📡</span> กำลังหาตำแหน่ง...', 0);
  try {
    const p = await getPosition();
    toast('', 1);
    askPlaceName(p.lat, p.lng, p.acc, { name: s.name, note: '📌 ปักตรงที่เราอยู่ตอนนี้ — ถ้าไม่ได้อยู่ที่ร้าน กด ✕ แล้วค้นชื่อร้านด้านบนแทน' });
  } catch {
    $('#q').value = s.name;
    $('#searchForm').requestSubmit();
    toast('หาตำแหน่งไม่ได้ เลยค้นชื่อร้านให้แทน', 3500);
  }
}
const ASK_KEY = 'ask-pending';
let askBack = null; // visibilitychange handler of the open "ปักหมุดตรงนี้" sheet
document.addEventListener('visibilitychange', () => askBack?.());
function askPlaceName(lat, lng, acc, opts = {}) {
  closeSheet();
  searchMarker?.remove();
  const mk = document.createElement('div');
  mk.className = 'search-pin'; mk.textContent = '📌';
  searchMarker = new maplibregl.Marker({ element: mk, anchor: 'bottom' }).setLngLat([lng, lat]).addTo(map);
  let road = '', list = [];
  body.innerHTML = `
    <div class="head"><div class="ttl"><div class="big">📍 ปักหมุดตรงนี้</div>
      <div class="sub">${acc ? `GPS แม่น ±${Math.round(acc)} ม. · ` : ''}<span id="askWhere">กำลังดูว่าแถวไหน...</span></div></div>
      <button class="icon" data-ask="cancel" aria-label="ยกเลิก">✕</button></div>
    <h3>✏️ ที่นี่ชื่ออะไร</h3>
    ${opts.note ? `<p class="card hint ask-note">${esc(opts.note)}</p>` : ''}
    <input id="askName" class="ask-name" value="${esc(opts.name || '')}" placeholder="พิมพ์เอง เช่น ส้มตำป้าแดง, จุดแวะริมทาง" enterkeyhint="done">
    <button class="ask-pastebig hidden" id="askPasteBig" data-ask="paste">📋 วางชื่อร้านที่คัดลอกมา<small>แตะตรงนี้เลย</small></button>
    <h3>🏷️ ที่นี่คืออะไร <small>(ไม่เลือกก็ได้)</small></h3>
    ${typePicker(opts.icon)}
    <button class="primary ask-go" data-ask="go">📍 ปักหมุด</button>
    <div class="ask-g">
      <a class="chip" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${lat.toFixed(6)},${lng.toFixed(6)}">🗺️ ดูชื่อร้านใน Google Maps</a>
      <button class="chip" data-ask="paste">📋 วางจาก Google Maps</button>
    </div>
    <p class="note">ใน Google Maps แตะร้าน → <b>แชร์</b> → ${/Android/i.test(navigator.userAgent) ? 'เลือกแอป “เที่ยวไปตามตะวัน” ได้เลย หรือ' : ''} <b>คัดลอก</b> แล้วกลับมากด 📋 วาง</p>
    <h3>🏪 หรือแตะเลือกที่ใกล้ๆ <small>(ในระยะ 300 ม.)</small></h3>
    <div id="askNear"><p class="muted"><span class="spin">🔎</span> กำลังหาชื่อสถานที่แถวนี้...</p></div>
    <p class="note">ไม่เจอชื่อร้าน? เป็นเรื่องปกติของแผนที่ฟรี พิมพ์ชื่อเองได้เลย แก้ชื่อทีหลังได้ตลอดในหน้าหมุด</p>`;
  showSheet();
  sheet.classList.add('half', 'asking');
  // after showSheet (it resets the padding, which would cancel a running flight); keep the 📌 above the sheet
  map.flyTo({ center: [lng, lat], zoom: 17, speed: 1.6, offset: [0, -innerHeight * 0.25] });
  // remember this half-made pin: if the phone closes the app while we're in Google Maps, reopen it on return
  localStorage.setItem(ASK_KEY, JSON.stringify({ lat, lng, acc, name: opts.name || '', t: Date.now() }));
  const nameEl = $('#askName');
  // back from Google Maps (or any other app): put a big paste button right under the name box
  const showBack = () => {
    const b = $('#askPasteBig');
    if (!b || nameEl.value.trim()) return;
    b.classList.remove('hidden');
    sheet.classList.remove('mini');
    body.scrollTop = 0;
    toast('กลับมาแล้ว 👋 แตะ 📋 เพื่อวางชื่อร้าน', 3000);
  };
  let left = false;
  askBack = () => {
    if (document.visibilityState === 'hidden') left = true;
    else if (left) { left = false; showBack(); }
  };
  if (opts.back) setTimeout(showBack, 400);
  const picked = () => body.querySelector('[name=ptype]:checked')?.value || '';
  let known = null; // what the map says is on this spot
  const alikeType = (p, t) => (TYPE_LIKE[p.icon] || p.icon) === t;
  const auto = () => { // the name when nothing was typed: a place of the chosen kind right here, else the kind and the street
    const t = picked(), p = t && !untyped(t) && list.find((q) => q.d <= 40 && alikeType(q, t));
    return p ? { p, name: p.show || p.name } : { name: t && !untyped(t) ? `${typeName(t)}${road ? ` แถว ${road}` : ''}` : '', shown: known?.name || '' };
  };
  const hintName = () => { const a = auto(), n = a.name || a.shown; if (n) nameEl.placeholder = `พิมพ์เอง หรือเว้นว่างจะใช้ “${n}”`; };
  const go = () => {
    const name = nameEl.value.trim(), a = auto();
    if (name || !a.p) return done(lat, lng, name || a.name);
    done(a.p.lat, a.p.lng, a.name, signName(a.p), a.p.icon);
  };
  const done = (la, ln, name, local, icon) => {
    const t = picked();
    icon = t || (untyped(icon) ? '' : icon) || ''; body.onclick = null; searchMarker?.remove(); searchMarker = null; closeSheet(); createPin(la, ln, name || null, { local, icon });
  };
  body.onclick = (e) => {
    const a = e.target.closest('[data-ask]'), n = e.target.closest('[data-near]');
    if (n) { const p = list[+n.dataset.near]; done(p.lat, p.lng, p.show || p.name, signName(p), p.icon); }
    else if (a?.dataset.ask === 'go') go();
    else if (a?.dataset.ask === 'paste') pasteShared();
    else if (a?.dataset.ask === 'cancel') { searchMarker?.remove(); searchMarker = null; body.onclick = null; closeSheet(); }
  };
  nameEl.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
  body.querySelector('.ptypes').addEventListener('change', () => { hintName(); if (list.length) drawNear(); });
  // pasting a whole Google Maps share into the box works too
  nameEl.addEventListener('paste', (e) => {
    const t = e.clipboardData?.getData('text') || '';
    if (!/https?:\/\/|\n/.test(t) && !plusIn(t)) return;
    e.preventDefault();
    useShared(t);
  });
  async function pasteShared() {
    let t = '';
    try { t = await navigator.clipboard.readText(); } catch { /* blocked: fall back to long-press paste */ }
    if (!t.trim()) { nameEl.focus(); return toast('กดค้างในช่องชื่อ แล้วเลือก “วาง” ได้เลย', 3500); }
    useShared(t);
  }
  async function useShared(t) {
    const s = parseShared(t), code = s.lat == null && plusIn(t);
    if (code) {
      toast('<span class="spin">🔎</span> กำลังถอดรหัส...', 0);
      let p;
      try { p = await spotFromPlus(t, undefined, [{ lat, lng, name: 'หมุดนี้' }]); if (p.options) p = p.options[0]; } catch { p = { why: 'ถอดรหัสไม่ได้ ลองอีกครั้งนะ' }; }
      if (!document.body.contains(nameEl)) return toast('', 1);
      if (p.why) return toast(esc(p.why), 4000);
      toast('', 1);
      Object.assign(s, { lat: p.lat, lng: p.lng, name: '' });
      if (distM(lat, lng, s.lat, s.lng) <= 15) return toast('หมุดอยู่ตรงนั้นแล้ว พิมพ์ชื่อได้เลย', 2500);
    }
    if (s.lat != null && distM(lat, lng, s.lat, s.lng) > 15) { // the link has the shop's real position: move the 📌 there
      body.onclick = null;
      return askPlaceName(s.lat, s.lng, null, { name: s.name, icon: picked(), note: `📌 ย้ายหมุดไปตามตำแหน่งในลิงก์ (ห่างจากเดิม ${Math.round(distM(lat, lng, s.lat, s.lng))} ม.)` });
    }
    if (s.name) { nameEl.value = s.name; $('#askPasteBig')?.classList.add('hidden'); toast('ใส่ชื่อจาก Google Maps แล้ว ✨ กด 📍 ปักหมุด ได้เลย'); }
    else toast('ไม่เจอชื่อในข้อความที่วาง ลองคัดลอกใหม่อีกครั้ง', 3500);
  }
  const signName = (p) => (p.show ? p.name : p.local && !PlaceNames.readableOnly(p.local) ? p.local : ''); // what the sign at the door says
  const whereCC = reverseGeocode(lat, lng).then((r) => {
    road = r.road || '';
    const w = $('#askWhere');
    if (w) w.textContent = [r.road, r.area].filter(Boolean).join(', ') || `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
    if (document.body.contains(nameEl)) nameEl.placeholder = `พิมพ์เอง หรือเว้นว่างจะใช้ “${r.name}”`;
    known = r;
    hintName();
    return r.cc;
  }).catch(() => { const w = $('#askWhere'); if (w) w.textContent = `${lat.toFixed(5)}, ${lng.toFixed(5)}`; });
  const box = $('#askNear'), drawNear = () => {
    const t = picked(), order = list.map((p, i) => [p, i]);
    if (t && !untyped(t)) order.sort((a, b) => alikeType(b[0], t) - alikeType(a[0], t)); // the chosen kind first
    box.innerHTML = list.length ? order.map(([p, i]) => `<button class="res" data-near="${i}"><span class="res-ic">${p.icon}</span>
      <span><div class="res-nm">${esc(p.show || p.name)}</div>${signName(p) ? `<div class="pl-sign">${esc(signName(p))}</div>` : ''}<div class="res-sub">${p.d < 15 ? 'ตรงนี้เลย' : `ห่าง ${Math.round(p.d)} ม.`}${p.kind ? ` · ${esc(p.kind)}` : ''}</div></span></button>`).join('')
      : '<p class="muted">แถวนี้ไม่มีชื่อในแผนที่ฟรี — พิมพ์ชื่อเองด้านบนได้เลย</p>';
  };
  nearNames(lat, lng).then(async (l) => {
    if (!box.isConnected) return;
    list = l;
    drawNear();
    // names in letters we cannot read: the closest ones get one we can
    const odd = l.filter((p) => !PlaceNames.readableOnly(p.name)).slice(0, 12), cc = odd.length ? await whereCC : '', want = localStorage.getItem('poster-lang') || 'th';
    if (!odd.length || !box.isConnected) return;
    const N = await PlaceNames.get(odd.map((p) => ({ kind: 'place', name: p.name, lat: p.lat, lng: p.lng, cc: p.cc || cc })), want === 'lo' ? 'th' : want, undefined, () => !box.isConnected).catch(() => null);
    if (!N || !box.isConnected) return;
    for (const p of odd) { const s = N.of('place', p.name); if (s !== p.name && PlaceNames.readableOnly(s)) p.show = s; }
    drawNear();
  }).catch(() => { if (box.isConnected) box.innerHTML = '<p class="muted">โหลดรายชื่อไม่ได้ (เน็ตไม่ดี?) พิมพ์ชื่อเองได้เลย</p>'; });
}

// photos: [{file, taken}] → resized and stored under the pin
async function savePhotosTo(pinId, photos) {
  let ok = 0;
  for (const [i, p] of photos.entries()) {
    toast(`<span class="spin">📷</span> กำลังบันทึกรูป ${i + 1}/${photos.length}`, 0);
    try {
      await dbPut('photos', { id: uid(), pinId, created: p.taken || Date.now(), blob: await resizeImage(p.file, 2000, 0.86), thumb: await resizeImage(p.file, 400, 0.8) });
      ok++;
    } catch { /* unreadable file: skip */ }
  }
  return ok;
}

/* ---------------- EXIF: GPS + date taken from a JPEG ---------------- */
async function readExif(file) {
  try {
    const buf = await file.slice(0, 256 * 1024).arrayBuffer();
    const v = new DataView(buf);
    if (v.getUint16(0) !== 0xffd8) return null; // not a JPEG
    let o = 2;
    while (o + 4 < v.byteLength) {
      const marker = v.getUint16(o), len = v.getUint16(o + 2);
      if (marker === 0xffe1 && v.getUint32(o + 4) === 0x45786966) return parseTiff(v, o + 10); // "Exif"
      if ((marker & 0xff00) !== 0xff00 || marker === 0xffda) break;
      o += 2 + len;
    }
  } catch { /* corrupt or unreadable */ }
  return null;
}
function parseTiff(v, t) {
  const le = v.getUint16(t) === 0x4949;
  const u16 = (p) => v.getUint16(t + p, le), u32 = (p) => v.getUint32(t + p, le);
  const ifd = (off) => {
    const out = {}, n = u16(off);
    for (let i = 0; i < n; i++) {
      const e = off + 2 + i * 12, tag = u16(e), type = u16(e + 2), cnt = u32(e + 4);
      const ptr = (type === 2 && cnt <= 4) || (type === 3 && cnt <= 2) || (type === 4 && cnt <= 1) ? e + 8 : u32(e + 8);
      if (type === 2) out[tag] = String.fromCharCode(...new Uint8Array(v.buffer, v.byteOffset + t + ptr, Math.max(0, cnt - 1)));
      else if (type === 5) out[tag] = Array.from({ length: cnt }, (_, k) => u32(ptr + k * 8) / (u32(ptr + k * 8 + 4) || 1));
      else if (type === 3) out[tag] = u16(e + 8);
      else if (type === 4) out[tag] = u32(e + 8);
    }
    return out;
  };
  const ifd0 = ifd(u32(4));
  const res = {};
  if (ifd0[0x8825]) {
    const g = ifd(ifd0[0x8825]);
    const dms = (a) => a && a[0] + (a[1] || 0) / 60 + (a[2] || 0) / 3600;
    const lat = dms(g[2]), lng = dms(g[4]);
    if (lat && lng && !(lat === 0 && lng === 0)) {
      res.lat = (g[1] === 'S' ? -1 : 1) * lat;
      res.lng = (g[3] === 'W' ? -1 : 1) * lng;
    }
  }
  const ex = ifd0[0x8769] ? ifd(ifd0[0x8769]) : {};
  const ds = ex[0x9003] || ifd0[0x0132]; // "2024:12:01 14:03:22"
  if (ds) { const d = new Date(ds.trim().replace(/^(\d+):(\d+):(\d+)[ T]/, '$1-$2-$3T')); if (!isNaN(d)) res.taken = d.getTime(); }
  return res;
}

// "📷 ปักหมุดจากรูปเก่า": photos with GPS become pins (nearby photos share one pin); the rest wait for a place.
async function pinsFromPhotos(files) {
  stopSpin();
  closeSheet();
  toast('<span class="spin">🔎</span> กำลังอ่านพิกัดในรูป...', 0);
  const items = [];
  for (const file of files) items.push({ file, ...(await readExif(file) || {}) });
  const withGps = items.filter((p) => p.lat != null), noGps = items.filter((p) => p.lat == null);
  const groups = [];
  for (const p of withGps.sort((a, b) => (a.taken || 0) - (b.taken || 0))) {
    const g = groups.find((x) => distM(x.lat, x.lng, p.lat, p.lng) < 250);
    if (g) g.photos.push(p); else groups.push({ lat: p.lat, lng: p.lng, photos: [p] });
  }
  const pins = [];
  for (const g of groups) pins.push(await createPin(g.lat, g.lng, null, { photos: g.photos, created: g.photos[0].taken, quiet: true }));
  if (pins.length === 1) {
    map.flyTo({ center: [pins[0].lng, pins[0].lat], zoom: 15, speed: 1.4 });
    openPin(pins[0].id);
  } else if (pins.length > 1) {
    const b = new maplibregl.LngLatBounds();
    pins.forEach((p) => b.extend([p.lng, p.lat]));
    map.fitBounds(b, { padding: 70, maxZoom: 14 });
  }
  if (noGps.length) setPending([...pendingPhotos, ...noGps]);
  const msg = [pins.length ? `ปักหมุดจากรูปแล้ว ${pins.length} ที่ (${withGps.length} รูป) 📍` : '',
    noGps.length ? `${noGps.length} รูปไม่มีพิกัด — ค้นหาชื่อที่ หรือกด 🎯 เพื่อเลือกที่ให้รูปพวกนี้` : ''].filter(Boolean).join('<br>');
  toast(msg, 6000);
}

/* ---------------- search box ---------------- */
// While typing: our own pins + Photon (made for search-as-you-type, forgives typos/half words).
// On Enter / 🔎: Nominatim too (better Thai names; it forbids search-as-you-type). Pasted coords/links pin directly.
const results = $('#results');
let searchSeq = 0, searchMarker = null, searchHits = [], typeTimer = null;
const ZOOM_OUT_TYPES = ['city', 'town', 'administrative', 'state', 'country', 'island', 'county', 'district', 'province', 'region', 'municipality'];

// "13.7437, 100.4889", "13.7437 100.4889", or a Google/Apple/OSM maps link with coordinates in it
function parseCoords(q) {
  const s = q.trim().replace(/^\((.*)\)$/, '$1');
  const ok = (lat, lng) => Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0);
  let m = s.match(/^(-?\d{1,2}\.\d+)\s*[, ]\s*(-?\d{1,3}\.\d+)$/);
  if (m && ok(+m[1], +m[2])) return { lat: +m[1], lng: +m[2], name: '' };
  m = s.match(/^(\d{1,2})°\s*(\d{1,2})['′’]\s*([\d.]+)["″”]\s*([NS])[\s,]+(\d{1,3})°\s*(\d{1,2})['′’]\s*([\d.]+)["″”]\s*([EW])$/i); // 13°44'37.3"N 100°29'20.0"E
  if (m) { const v = (i) => (+m[i] + m[i + 1] / 60 + m[i + 2] / 3600) * (/[SW]/i.test(m[i + 3]) ? -1 : 1); if (ok(v(1), v(5))) return { lat: v(1), lng: v(5), name: '' }; }
  if (!/^https?:\/\//i.test(s)) return null;
  let name = '';
  try { name = decodeURIComponent((s.match(/\/place\/([^/@]+)/) || [])[1] || '').replace(/\+/g, ' '); } catch { /* bad escape */ }
  m = s.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/) // exact place position in long Google links
    || s.match(/[?&](?:q|query|ll|destination|daddr|center|mlat)=(-?\d+\.\d+)(?:,|%2C|&mlon=)(-?\d+\.\d+)/i)
    || s.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/)
    || s.match(/#map=\d+\/(-?\d+\.\d+)\/(-?\d+\.\d+)/);
  return m && ok(+m[1], +m[2]) ? { lat: +m[1], lng: +m[2], name } : null;
}
const isShortLink = (q) => /^https?:\/\/(maps\.app\.goo\.gl|goo\.gl\/maps)\//i.test(q.trim());

/* Plus Codes ("XF5R+8C กรุงเทพมหานคร"): one tap copies them from any place page in Google Maps, and they decode without a server.
   Short ones only say where inside a 1° square, so the town written after them (or the map on screen) tells which square. */
const OLC = '23456789CFGHJMPQRVWX';
function plusIn(text) {
  const t = text.replace(/https?:\/\/\S+/g, ' '), m = t.match(/(?:^|[\s,(])((?:[2-9CFGHJMPQRVWX]{2}){2,4}\+[2-9CFGHJMPQRVWX]{2,3})(?=$|[\s,)])/i);
  if (!m) return m;
  const at = t.split('\n').find((l) => l.includes(m[1])).replace(m[1], ' ').trim(), rest = at || t.replace(m[1], ' ').trim(); // the shop's own name may be on another line
  const parts = rest.split(/[,、()\n]/.test(rest) ? /[,、()\n]+/ : /\s+/).map((s) => s.trim()).filter((s) => s && !/^(ประเทศ.*|ญี่ปุ่น|japan|ไทย|thailand)$/i.test(s));
  return { code: m[1].toUpperCase(), near: parts.join(' '), parts };
}
function olcDecode(code) { // middle of the square
  const c = code.replace('+', '');
  let lat = -90, lng = -180, step = 20;
  for (let i = 0; i + 1 < Math.min(10, c.length); i += 2) { lat += OLC.indexOf(c[i]) * step; lng += OLC.indexOf(c[i + 1]) * step; if (i + 3 < Math.min(10, c.length)) step /= 20; }
  if (c.length < 11) return { lat: lat + step / 2, lng: lng + step / 2 };
  const v = OLC.indexOf(c[10]);
  return { lat: lat + (Math.floor(v / 4) + 0.5) * (step / 5), lng: lng + ((v % 4) + 0.5) * (step / 4) };
}
function olcNear(code, ref) { // put back the digits a short code leaves out, choosing the square closest to ref
  const cut = 8 - code.indexOf('+'), res = 20 ** (2 - cut / 2);
  let a = ref.lat + 90, b = ref.lng + 180, pre = '';
  for (let i = 0, s = 20; i < cut; i += 2, s /= 20) { pre += OLC[Math.floor(a / s)] + OLC[Math.floor(b / s)]; a %= s; b %= s; }
  const p = olcDecode(pre + code);
  if (ref.lat + res / 2 < p.lat) p.lat -= res; else if (ref.lat - res / 2 > p.lat) p.lat += res;
  if (ref.lng + res / 2 < p.lng) p.lng -= res; else if (ref.lng - res / 2 > p.lng) p.lng += res;
  return p;
}
/* refs: places we already know are on this trip, [{ lat, lng, name }].
   → { lat, lng, sub } when sure; { options: [{ lat, lng, label, m, ref }] } when it could be more than one spot; { why } when lost */
async function spotFromPlus(text, isStale = () => false, refs = []) {
  const { code, near, parts } = plusIn(text);
  if (code.indexOf('+') === 8) return { ...olcDecode(code), sub: code };
  const byRef = (p) => refs.map((ref) => ({ ref, m: distM(p.lat, p.lng, ref.lat, ref.lng) })).sort((a, b) => a.m - b.m)[0];
  const spots = []; // squares found so far; two ways to the same square count once
  const add = (ref, label, sure) => {
    const p = olcNear(code, ref), old = spots.find((q) => distM(q.lat, q.lng, p.lat, p.lng) < 50);
    if (old) { old.sure ||= sure; old.votes++; } else spots.push({ ...p, label, sure, votes: 1 });
  };
  const done = (s) => ({ lat: s.lat, lng: s.lng, sub: `${code}${s.label ? ` · แถว ${s.label}` : ''}` });
  const unsure = async () => {
    if (refs.length && !spots.some((s) => s.sure)) { // nobody knows the town: the spots around the rest of the trip that this code fits, by the name of their town
      const around = [];
      for (const r of refs) for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) {
        const p = olcNear(code, { lat: r.lat + a, lng: r.lng + b }), m = byRef(p).m;
        if (m < 1.3e5 && ![...spots, ...around].some((q) => distM(q.lat, q.lng, p.lat, p.lng) < 50)) around.push({ ...p, m });
      }
      for (const p of around.sort((a, b) => a.m - b.m).slice(0, 5)) {
        try { const g = await nomiQueued(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${p.lat}&lon=${p.lng}&zoom=10&accept-language=th,en`, isStale), d = g.address || {}, town = d.city || d.town || d.village || d.county; if (town) spots.push({ ...p, label: town, sure: false, votes: 1 }); } catch (e) { if (e.message === 'stale') throw e; spots.push({ ...p, label: byRef(p).ref.name, sure: false, votes: 1 }); } // no town: in the sea
      }
    }
    if (!spots.length) return { why: near ? `หาเมือง “${near}” ไม่เจอ ลองพิมพ์ชื่อเมืองเป็นภาษาอังกฤษต่อท้ายรหัสแทน` : 'รหัสนี้ต้องมีชื่อเมืองต่อท้าย เช่น “XF5R+8C กรุงเทพ” พิมพ์ชื่อเมืองเพิ่มได้เลย' };
    return { options: spots.map((s) => ({ ...s, ...byRef(s) })).sort((a, b) => (a.m ?? 0) - (b.m ?? 0)).slice(0, 4).map(({ lat, lng, label, m, ref }) => ({ lat, lng, label, m, ref, sub: code })) };
  };
  if (!near) {
    if (refs.length) return unsure();
    const ref = map.getZoom() >= 9 ? map.getCenter() : here;
    return ref ? { ...olcNear(code, ref), sub: `${code} · แถวที่แผนที่เปิดอยู่` } : unsure();
  }
  const settle = () => { // enough to go on?
    const sure = spots.filter((s) => s.sure);
    if (sure.length === 1) return done(sure[0]);
    if (sure.length < 2 || !refs.length) return null;
    const by = sure.map((s) => ({ s, m: byRef(s).m })).sort((a, b) => a.m - b.m);
    return by[0].m < 4e4 && by[1].m > 8e4 ? done(by[0].s) : null; // two towns with one name: the one this trip goes to
  };
  // the first word is the town itself, the others say which province it is in
  const [own, ...around] = await PlaceNames.towns(parts).catch(() => []), zone = around.flat();
  if (isStale()) throw new Error('stale');
  const close = (t, l, far) => l.some((o) => distM(t.lat, t.lng, o.lat, o.lng) < far);
  for (const t of own || []) if (zone.length ? close(t, zone, 1.5e5) : close(t, refs, 1.5e5)) add(t, t.name, true);
  let r = settle();
  if (r) return r;
  const spans = (q) => { const [s, n, x, y] = q.box.map(Number); return Math.max(n - s, y - x); };
  for (const q of [...new Set([near, parts.slice(0, 2).join(' '), parts[0], parts.slice(1).join(' ')])].filter(Boolean)) {
    if (spots.some((s) => s.sure) && q !== near) break;
    const own1 = q === near || q.startsWith(parts[0]), town = (await nominatimSearch(q, isStale)).find((x) => x.zoomOut && x.box && spans(x) < 1);
    if (town) add(town, [town.name, town.city].filter((x, i, l) => x && l.indexOf(x) === i).join(', '), q === near || (own1 && (zone.length ? close(town, zone, 1.5e5) : false)));
    if ((r = settle())) return r;
  }
  for (const t of own || []) add(t, t.name, false);
  for (const z of zone) if (refs.length ? close(z, refs, 3e5) : spots.length === 0) add(z, z.name, false);
  if (refs.length) { // the province and the places of this trip point to the same square: good enough
    const best = spots.map((s) => ({ s, m: byRef(s).m })).filter((x) => x.m < 4e4 && x.s.votes > 1);
    if (best.length === 1 && spots.length === 1) return done(best[0].s);
  } else if (spots.length === 1) return { ...done(spots[0]), sub: `${done(spots[0]).sub} · ⚠️ เช็กบนแผนที่ก่อนว่าถูกที่ไหม` };
  return unsure();
}const COPY_HOW = 'ใน Google Maps แตะร้าน → เลื่อนลงหารหัสแบบ <b>XF5R+8C</b> → แตะเพื่อคัดลอก → กลับมากด 📋';

async function photonSearch(q) {
  const c = map.getCenter();
  const j = await fetchJSON(`https://photon.komoot.io/api/?${new URLSearchParams({ q, limit: 8, lang: 'en', lat: c.lat.toFixed(3), lon: c.lng.toFixed(3) })}`, undefined, 8000); // without lang a phone set to Thai gets names in Japanese
  return (j.features || []).map((f) => {
    const p = f.properties, [lng, lat] = f.geometry.coordinates;
    const where = [p.district || p.locality, p.city || p.county, p.state, p.country].filter(Boolean);
    const e = p.extent; // [minLon, maxLat, maxLon, minLat]
    return {
      name: p.name || where[0] || q, local: '', lat, lng, city: p.city || p.county || p.state || '', cc: (p.countrycode || '').toUpperCase(),
      icon: RES_IC[p.osm_value] || '📍',
      sub: [KIND_TH[p.osm_value] || '', [...new Set(where)].slice(0, 3).join(', ')].filter(Boolean).join(' · '),
      box: e ? [e[3], e[1], e[0], e[2]] : null, zoomOut: ZOOM_OUT_TYPES.includes(p.osm_value) || ZOOM_OUT_TYPES.includes(p.type),
    };
  });
}
async function nominatimSearch(q, isStale) {
  const b = map.getBounds(); // prefer places near what's on screen, but search the whole world
  const list = await nomiQueued('https://nominatim.openstreetmap.org/search?' + new URLSearchParams({
    format: 'jsonv2', q, limit: 8, namedetails: 1, addressdetails: 1, 'accept-language': 'th,en',
    viewbox: [b.getWest(), b.getNorth(), b.getEast(), b.getSouth()].map((x) => Math.max(-180, Math.min(180, x)).toFixed(4)).join(','),
  }), isStale);
  return list.map((r) => {
    const n = r.namedetails || {}, a = r.address || {};
    const name = n['name:th'] || n['name:en'] || r.name || r.display_name.split(',')[0];
    const where = [a.suburb || a.city_district, a.city || a.town || a.village || a.county, a.state, a.country].filter(Boolean);
    return {
      name, local: [n.name, r.name].find((s) => s && s !== name) || '', lat: +r.lat, lng: +r.lon, city: a.city || a.town || a.village || a.county || a.state || '', cc: (a.country_code || '').toUpperCase(),
      icon: RES_IC[r.type] || RES_IC[r.category] || '📍',
      sub: [KIND_TH[r.type] || '', [...new Set(where)].slice(0, 3).join(', ')].filter(Boolean).join(' · '),
      box: r.boundingbox, zoomOut: ZOOM_OUT_TYPES.includes(r.type) || r.addresstype === 'city',
    };
  });
}
// Nominatim first (Thai names), then Photon's extras that aren't the same place
function mergePlaces(a, b) {
  const out = [...a];
  for (const p of b) {
    if (!out.some((o) => distM(o.lat, o.lng, p.lat, p.lng) < 60 || (distM(o.lat, o.lng, p.lat, p.lng) < 400
      && [o.name, o.local].some((n) => n && n.toLowerCase() === p.name.toLowerCase())))) out.push(p);
  }
  return out.slice(0, 12);
}
const RES_IC = { restaurant: '🍜', fast_food: '🍔', cafe: '☕', hotel: '🛏️', hostel: '🛏️', guest_house: '🛏️', museum: '🏛️', attraction: '🏛️',
  place_of_worship: '🛕', temple: '🛕', park: '🌳', viewpoint: '🌄', station: '🚉', mall: '🛍️', marketplace: '🧺', city: '🏙️', town: '🏘️',
  village: '🏡', administrative: '🗺️', aerodrome: '✈️', beach: '🏖️', peak: '⛰️', island: '🏝️', zoo: '🦒', aquarium: '🐠' };

// Shops by name around the part of the map on screen (or around us when zoomed out)
async function shopHits(q, deep) {
  const c = map.getCenter(), at = map.getZoom() >= 11 ? c : here;
  try { return (await Shops.search(q, (at || c).lat, (at || c).lng, at ? (deep ? 2 : 1) : 0)).map(shopPlace); } catch { return []; }
}
// Nearby shops first, unless the text is the name of a city/country
function withShops(shops, places, n = 5) {
  if (!shops.length) return places;
  for (const p of places) p.local ||= shops.find((s) => s.local && s.name === p.name && distM(s.lat, s.lng, p.lat, p.lng) < 60)?.local || ''; // the name on the sign
  const fresh = shops.filter((s) => !places.some((p) => distM(s.lat, s.lng, p.lat, p.lng) < 60 && (p.name === s.name || p.name === s.local))).slice(0, n)
    .map((s) => ({ ...s, sub: [s.dist != null ? `ห่าง ${fmtDist(s.dist)}` : '', s.sub].filter(Boolean).join(' · '), planSub: s.sub }));
  return places[0]?.zoomOut ? [...places, ...fresh] : [...fresh, ...places];
}
async function ownPinHits(q) {
  const s = q.trim().toLowerCase();
  if (!s) return [];
  return (await dbAll('pins')).filter((p) => [p.name, p.area, p.country, p.note].some((x) => (x || '').toLowerCase().includes(s))).slice(0, 5);
}
const spotHit = (co) => ({ name: co.name || 'จุดจาก Google Maps', noName: !co.name, local: '', lat: co.lat, lng: co.lng, sub: co.sub || `${co.lat.toFixed(5)}, ${co.lng.toFixed(5)}`, icon: '🎯' });
function renderResults(pins, places, state, q = '') {
  const co = parseCoords(q);
  searchHits = co ? [spotHit(co), ...places] : places;
  const rows = [];
  if (co) {
    rows.push('<div class="res-head">🎯 จากพิกัด/ลิงก์ที่วาง</div>');
    rows.push(`<button class="res" data-resplace="0"><span class="res-ic">🎯</span><span><div class="res-nm">${esc(searchHits[0].name)}</div>
      <div class="res-sub">${esc(searchHits[0].sub)} · แตะเพื่อไปดูและปักหมุด</div></span></button>`);
  } else if (isShortLink(q)) {
    rows.push(`<p class="muted">ลิงก์แชร์แบบสั้นของ Google แอปเปิดดูข้างในไม่ได้ 😢 ใช้รหัสร้านแทนนะ<br>${COPY_HOW}</p>`);
  }
  const off = co ? 1 : 0;
  if (pins.length) {
    rows.push('<div class="res-head">📍 หมุดของเรา</div>');
    pins.forEach((p) => rows.push(`<button class="res" data-respin="${esc(p.id)}"><span class="res-ic">${flag(p.cc) || '📍'}</span>
      <span><div class="res-nm">${esc(p.name)}</div><div class="res-sub">${esc([p.area, p.country].filter(Boolean).join(', '))}</div></span></button>`));
  }
  if (places.length) {
    rows.push('<div class="res-head">🌏 สถานที่</div>');
    places.forEach((r, i) => rows.push(`<button class="res" data-resplace="${i + off}"><span class="res-ic">${r.icon}</span>
      <span><div class="res-nm">${esc(r.name)}</div><div class="res-sub">${esc(r.sub)}</div></span></button>`));
  }
  if (state === 'loading') rows.push('<p class="muted"><span class="spin">🔎</span> กำลังค้นหา...</p>');
  else if (state === 'error' && !places.length) rows.push('<p class="muted">ค้นไม่ได้ (เน็ตไม่ดี?) ลองอีกครั้งนะ</p>');
  else if (state === 'typing' && !co) rows.push('<p class="muted">ยังไม่เจอ? กด 🔎 หรือ Enter ให้ค้นละเอียดขึ้น</p>');
  else if (state === 'done' && !places.length && !co && !isShortLink(q)) rows.push('<p class="muted">ไม่เจอในข้อมูลแผนที่ฟรี ลองพิมพ์ชื่อภาษาอังกฤษ หรือเติมชื่อเมือง</p>');
  if (q.trim() && !co && !isShortLink(q)) {
    const c = map.getCenter();
    rows.push(`<a class="res res-g" target="_blank" rel="noopener" href="https://www.google.com/maps/search/${encodeURIComponent(q.trim())}/@${c.lat.toFixed(4)},${c.lng.toFixed(4)},14z">
      <span class="res-ic">🔎</span><span><div class="res-nm">ค้น “${esc(q.trim())}” ใน Google Maps</div>
      <div class="res-sub">แตะร้าน → แตะรหัสแบบ XF5R+8C เพื่อคัดลอก → กลับมากด 📋</div></span></a>`);
  }
  results.innerHTML = rows.join('');
  results.classList.toggle('hidden', !rows.length);
}

$('#q').addEventListener('input', async (e) => {
  const seq = ++searchSeq;
  // "Shop name https://maps.app.goo.gl/…" pasted from a Google Maps share: the short link can't be read, search the name
  if (/https?:\/\/(maps\.app\.goo\.gl|goo\.gl\/maps)\/\S*/i.test(e.target.value)) {
    const rest = e.target.value.replace(/https?:\/\/\S+/g, ' ').replace(/\s+/g, ' ').trim();
    if (rest) e.target.value = rest;
  }
  const q = e.target.value;
  clearTimeout(typeTimer);
  if (!q.trim()) { results.classList.add('hidden'); return; }
  if (plusIn(q)) { typeTimer = setTimeout(() => { if (seq === searchSeq) goPlus(q); }, 700); return; }
  const pins = await ownPinHits(q);
  if (seq !== searchSeq) return;
  const quiet = parseCoords(q) || isShortLink(q) || q.trim().length < 2;
  renderResults(pins, [], quiet ? 'done' : 'loading', q);
  if (quiet) return;
  typeTimer = setTimeout(async () => {
    const shops = shopHits(q.trim()), far = photonSearch(q.trim()).catch(() => []);
    const first = await Promise.race([far, new Promise((r) => { setTimeout(r, 2500, []); })]); // don't let one slow source hold up the other
    const quick = await Promise.race([shops, new Promise((r) => { setTimeout(r, 300, null); })]);
    if (seq !== searchSeq) return;
    renderResults(pins, withShops(quick || [], first), quick ? 'typing' : 'loading', q);
    if (quick) return;
    const all = withShops(await shops, await far);
    if (seq === searchSeq) renderResults(pins, all, 'typing', q);
  }, 350);
});
$('#q').addEventListener('focus', () => { stopSpin(); if ($('#q').value.trim() && results.innerHTML) results.classList.remove('hidden'); });
$('#searchForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const q = $('#q').value.trim();
  if (!q) return;
  const seq = ++searchSeq;
  clearTimeout(typeTimer);
  if (plusIn(q)) return goPlus(q);
  const pins = await ownPinHits(q);
  const co = parseCoords(q);
  if (co) { renderResults(pins, [], 'done', q); showSearchPlace(searchHits[0]); results.classList.add('hidden'); $('#q').blur(); return; }
  if (isShortLink(q)) { renderResults(pins, [], 'done', q); return; }
  renderResults(pins, [], 'loading', q);
  const [nomi, pho, shops] = await Promise.allSettled([nominatimSearch(q, () => seq !== searchSeq), photonSearch(q), shopHits(q, true)]);
  if (seq !== searchSeq) return;
  const places = withShops(shops.value || [], mergePlaces(nomi.value || [], pho.value || []), 8);
  renderResults(pins, places, nomi.status === 'rejected' && pho.status === 'rejected' ? 'error' : 'done', q);
});
async function goPlus(q) {
  const seq = ++searchSeq;
  results.innerHTML = '<p class="muted"><span class="spin">🔎</span> กำลังถอดรหัส Google Maps...</p>';
  results.classList.remove('hidden');
  let s;
  try { s = await spotFromPlus(q, () => seq !== searchSeq); } catch { s = { why: 'ถอดรหัสไม่ได้ (เน็ตไม่ดี?) ลองกด 🔎 อีกครั้งนะ' }; }
  if (seq !== searchSeq) return;
  if (s.why) { results.innerHTML = `<p class="muted">${esc(s.why)}</p>`; return; }
  if (s.options) { // could be more than one place: let the owner say which
    searchHits = s.options.map((o) => ({ ...spotHit(o), name: `แถว ${o.label}` , noName: true }));
    results.innerHTML = `<div class="res-head">⚠️ รหัสนี้เป็นไปได้มากกว่าหนึ่งที่ แตะดูทีละอัน</div>${searchHits.map((h, i) => `<button class="res" data-resplace="${i}"><span class="res-ic">🎯</span><span><div class="res-nm">${esc(h.name)}</div><div class="res-sub">${esc(h.sub)}</div></span></button>`).join('')}`;
    return;
  }
  results.classList.add('hidden');
  $('#q').blur();
  showSearchPlace(spotHit(s));
}
// 📋 next to the search box: whatever was copied in Google Maps (code, link, coordinates or a name)
$('#qPaste').addEventListener('click', async () => {
  stopSpin();
  let t = '';
  try { t = (await navigator.clipboard.readText()).trim(); } catch { /* blocked: fall back to long-press paste */ }
  if (!t) { $('#q').focus(); return toast(`ยังไม่มีอะไรให้วาง<br><small>${COPY_HOW}</small>`, 6000); }
  if (t.includes('#trip=')) return Plan.openLink(t); // a trip link
  const s = parseShared(t.slice(0, 2000));
  $('#q').value = t.slice(0, 2000).replace(/\s+/g, ' ');
  if (s.lat != null) { searchSeq++; results.classList.add('hidden'); return showSearchPlace(spotHit(s)); }
  if (s.hasLink && !plusIn(t)) $('#q').dispatchEvent(new Event('input')); else $('#searchForm').requestSubmit();
});
document.addEventListener('click', (e) => {
  if (!e.target.closest('.search, .results')) results.classList.add('hidden');
});
results.addEventListener('click', async (e) => {
  const pinBtn = e.target.closest('[data-respin]');
  const placeBtn = e.target.closest('[data-resplace]');
  if (!pinBtn && !placeBtn) return;
  results.classList.add('hidden');
  $('#q').blur();
  if (pinBtn) {
    const p = await dbGet('pins', pinBtn.dataset.respin);
    map.flyTo({ center: [p.lng, p.lat], zoom: 15, speed: 1.4 });
    openPin(p.id);
    return;
  }
  showSearchPlace(searchHits[+placeBtn.dataset.resplace]);
});

function showSearchPlace(r) {
  closeSheet();
  searchMarker?.remove();
  if (r.zoomOut && r.box) {
    const [s, n, w, e] = r.box.map(Number);
    map.fitBounds([[w, s], [e, n]], { padding: 40, maxZoom: 13 });
  } else map.flyTo({ center: [r.lng, r.lat], zoom: 16, speed: 1.4 });
  const el = document.createElement('div');
  el.className = 'pop';
  const nPend = pendingPhotos.length;
  el.innerHTML = `<div class="pop-nm">${esc(r.name)}</div>${r.local ? `<div class="pop-alt">${esc(r.local)}</div>` : ''}
    <div class="pop-meta">${esc(r.sub)}</div>
    <div class="row">
      <button class="chip" data-sp-pin style="background:var(--sun)">📍 ปักหมุด${nPend ? ` + ใส่ ${nPend} รูป` : ''}</button>
      <button class="chip" data-sp-plan>⭐ เก็บเข้าแพลน</button>
      <a class="chip" target="_blank" rel="noopener" href="https://www.google.com/maps/search/${encodeURIComponent(r.local || r.name)}/@${r.lat},${r.lng},17z">⭐ ดาว/รีวิว</a>
      ${Nav.chip(r.lat, r.lng, r.name)}
    </div>`;
  const mk = document.createElement('div');
  mk.className = 'search-pin';
  mk.textContent = '📌';
  const popup = new maplibregl.Popup({ offset: 30, maxWidth: '270px', closeOnClick: false }).setDOMContent(el);
  searchMarker = new maplibregl.Marker({ element: mk, anchor: 'bottom' }).setLngLat([r.lng, r.lat]).setPopup(popup).addTo(map);
  popup.on('close', () => { /* keep the 📌 so it can be tapped again */ });
  searchMarker.togglePopup();
  el.querySelector('[data-sp-plan]').addEventListener('click', () => {
    if (!r.noName) return Plan.quickSave(r);
    const name = prompt('ที่นี่ชื่ออะไร', '');
    if (name && name.trim()) Plan.quickSave({ ...r, name: name.trim().slice(0, 80) });
  });
  el.querySelector('[data-sp-pin]').addEventListener('click', async () => {
    searchMarker?.remove(); searchMarker = null;
    $('#q').value = '';
    if (r.noName && !pendingPhotos.length) return askPlaceName(r.lat, r.lng); // a bare spot: pick or type its name first
    await createPin(r.lat, r.lng, r.zoomOut || r.noName ? null : r.name, r.zoomOut ? {} : { icon: r.icon }); // bare coordinates: let reverse geocoding name it
  });
}

$('#oldPhotos').addEventListener('change', (e) => {
  const files = [...e.target.files];
  e.target.value = '';
  if (files.length) pinsFromPhotos(files);
});
$('#pendingX').addEventListener('click', () => { setPending([]); toast('ทิ้งรูปที่รอใส่แล้ว'); });

$('#btnPinHere').addEventListener('click', async () => {
  stopSpin();
  toast('<span class="spin">📡</span> กำลังหาตำแหน่ง...', 0);
  try {
    const p = await getPosition();
    toast('', 1);
    askPlaceName(p.lat, p.lng, p.acc);
  } catch (e) {
    toast(e && e.code === 1
      ? 'ยังไม่ได้อนุญาตตำแหน่ง — เปิดสิทธิ์ Location ให้เบราว์เซอร์ก่อนนะ'
      : 'หาตำแหน่งไม่เจอ ลองอีกครั้ง หรือใช้ 🎯 ปักบนแผนที่', 4500);
  }
});

$('#btnPick').addEventListener('click', () => {
  stopSpin();
  closeSheet();
  $('#cross').classList.remove('hidden');
  $('#pickBar').classList.remove('hidden');
  $('#fabs').classList.add('hidden');
  $('#hello').classList.add('hidden');
});
function endPick() {
  $('#cross').classList.add('hidden');
  $('#pickBar').classList.add('hidden');
  $('#fabs').classList.remove('hidden');
  updateCount();
}
$('#pickCancel').addEventListener('click', endPick);
$('#pickOk').addEventListener('click', () => {
  const c = map.getCenter();
  endPick();
  if (pendingPhotos.length) createPin(c.lat, c.lng); // old-photo flow: keep it one tap
  else askPlaceName(c.lat, c.lng);
});

/* ---------------- bottom sheet ---------------- */
const sheet = $('#sheet');
const body = $('#sheetBody');
let current = null; // { pin, photos, urls }

// geolocateSource: tells the location button this camera move is ours, so it keeps following the user
const noPadding = () => map.setPadding({ top: 0, bottom: 0, left: 0, right: 0 }, { geolocateSource: true });
function showSheet() { body.scrollTop = 0; sheet.classList.remove('hidden', 'mini', 'half', 'asking'); noPadding(); $('#fabs').classList.add('hidden'); $('#hello').classList.add('hidden'); }
function closeSheet() {
  askBack = null;
  localStorage.removeItem(ASK_KEY);
  sheet.classList.add('hidden');
  sheet.classList.remove('half');
  noPadding();
  $('#fabs').classList.remove('hidden');
  updateCount();
  clearPois();
  if (current) current.urls.forEach(URL.revokeObjectURL);
  current = null;
}
$('#grab').addEventListener('click', () => sheet.classList.toggle('mini'));

async function openPin(id) {
  const pin = await dbGet('pins', id);
  if (!pin) return;
  if (current) current.urls.forEach(URL.revokeObjectURL);
  clearPois();
  current = { pin, photos: await photosOf(id), urls: [] };
  const trips = (await dbAll('trips')).sort((a, b) => b.created - a.created);
  const lang = langFor(pin.cc);
  body.innerHTML = `
    <div class="head">
      <div class="ttl">
        <input id="pinName" value="${esc(pin.name)}" aria-label="ชื่อสถานที่">${pin.local ? `<div class="pl-sign">🪧 ${esc(pin.local)}</div>` : ''}
        <div class="sub">${flag(pin.cc)} ${esc([pin.area, pin.country].filter(Boolean).join(', ') || `${pin.lat.toFixed(4)}, ${pin.lng.toFixed(4)}`)} · ${fmtDate(pin.created)}</div>
        <label class="trip-pick">📖 <select id="pinTrip">
          <option value="">ยังไม่อยู่ในทริปไหน</option>
          ${trips.map((t) => `<option value="${t.id}" ${t.id === pin.tripId ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}
          <option value="__new">➕ เริ่มทริปใหม่...</option>
        </select></label>
      </div>
      <button class="icon" data-act="close" aria-label="ปิด">✕</button>
    </div>
    <details class="ptd"><summary>${untyped(pin.icon) ? '🏷️ เลือกว่าที่นี่คืออะไร' : `${esc(pin.icon)} ${esc(typeName(pin.icon) || 'อื่นๆ')} <u>เปลี่ยน</u>`}</summary>${typePicker(pin.icon)}</details>
    <div id="pinPlan"></div>

    <h3>📷 รูปของเรา <small id="photoCount"></small></h3>
    <div class="photos" id="photos"></div>

    <h3>📝 บันทึก</h3>
    <textarea id="pinNote" placeholder="กินอะไร เจออะไร อยากจำอะไร...">${esc(pin.note)}</textarea>

    <h3>💰 ค่าใช้จ่ายที่นี่ <small id="expTotal"></small></h3>
    <div class="card exp">
      <div class="exp-cats">${Object.entries(catsOf(trips.find((t) => t.id === pin.tripId)?.plan)).map(([k, [ic, l]], i) =>
        `<label><input type="radio" name="expCat" value="${esc(k)}" ${i === 0 ? 'checked' : ''}><span>${esc(ic)} ${esc(l)}</span></label>`).join('')}</div>
      ${((crew) => (crew?.length > 1 ? `<label class="exp-by">🙋 ใครจ่าย <select id="expBy">${crew.map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('')}</select></label>` : ''))(trips.find((t) => t.id === pin.tripId)?.plan?.crew)}
      <div class="exp-form">
        <input id="expAmt" type="number" inputmode="decimal" placeholder="เท่าไหร่" min="0" step="any">
        <select id="expCur">${[...new Set([currencyOf(pin.cc) || 'THB', 'THB', 'USD'])].map((c) => `<option>${c}</option>`).join('')}</select>
        <input id="expNote" placeholder="ซื้ออะไร (ไม่ใส่ก็ได้)">
        <button class="primary" data-act="addExp">＋ จด</button>
      </div>
      <div id="expList"></div>
    </div>

    <h3>✨ ใกล้ๆ ที่นี่</h3>
    ${[[1, 'เที่ยว & กิน'], [2, 'ของจำเป็น']].map(([g, title]) => `
      <div class="tabs-title">${title}</div>
      <div class="tabs">${Object.entries(CATS).filter(([, c]) => c.group === g)
        .map(([k, c]) => `<button data-cat="${k}" style="--c:${c.color}">${c.icon} ${c.label}</button>`).join('')}</div>`).join('')}
    ${gmapsShortcuts(pin.lat, pin.lng)}
    <div id="nearby"></div>
    <p class="note">ข้อมูลสถานที่จาก OpenStreetMap · ดาวรีวิวและราคาที่พักดูต่อใน Google Maps / Booking</p>

    <div class="duo">
      <div><h3>⛅ อากาศ</h3><div id="weather" class="card">กำลังโหลด...</div></div>
      <div><h3>💱 ค่าเงิน</h3><div id="currency" class="card">กำลังโหลด...</div></div>
    </div>

    <h3>🗣️ พูดภาษาท้องถิ่น</h3>
    ${lang ? `<button class="card phrase-open" data-act="phrases">
        <span class="big">${lang.flag} ประโยคใช้บ่อยภาษา${lang.name}</span>
        <span class="muted">ขอบคุณ · ห้องน้ำอยู่ไหน · เท่าไหร่ · ไม่เผ็ด · กดฟังเสียงได้ 🔊</span></button>`
      : '<div class="card muted">อยู่ไทย พูดไทยได้เลย 😄 (เปิดประโยคภาษาอื่นได้จาก 📚)</div>'}

    <h3>🧭 ไปที่นี่ยังไง</h3>
    <div class="row">${travelChips(pin.lat, pin.lng)}</div>

    <h3>🆘 เบอร์ฉุกเฉิน</h3>
    <div class="card">${emergencyHTML(pin.cc)}</div>

    <button class="danger" data-act="delete">ลบหมุดนี้</button>`;
  renderPhotos();
  renderExpenses();
  Plan.pinRow(pin);
  showSheet();
  loadCurrency(pin.cc);
  loadWeather(pin);
  selectCat('sights');

  $('#pinName').addEventListener('change', async (e) => {
    pin.name = e.target.value.trim() || 'สถานที่ไม่มีชื่อ';
    await dbPut('pins', pin);
    Plan.pinRenamed(pin);
  });
  body.querySelector('.ptd').addEventListener('change', async (e) => {
    pin.icon = e.target.value;
    await dbPut('pins', pin);
    const d = e.currentTarget || body.querySelector('.ptd'), s = body.querySelector('.ptd summary');
    if (s) s.innerHTML = `${esc(pin.icon)} ${esc(typeName(pin.icon))} <u>เปลี่ยน</u>`;
    if (d) d.open = false;
    addPinMarker(pin);
    Plan.pinTyped(pin);
    toast('บันทึกแล้ว ✓', 1200);
  });
  $('#pinNote').addEventListener('change', async (e) => {
    pin.note = e.target.value;
    await dbPut('pins', pin);
    toast('บันทึกแล้ว ✓', 1200);
  });
  $('#pinTrip').addEventListener('change', async (e) => {
    let tripId = e.target.value;
    if (tripId === '__new') {
      tripId = await newTrip();
      if (!tripId) { e.target.value = pin.tripId || ''; return; }
      const t = await dbGet('trips', tripId);
      e.target.querySelector('option[value="__new"]').insertAdjacentHTML('beforebegin', `<option value="${t.id}">${esc(t.name)}</option>`);
      e.target.value = tripId;
    }
    if (tripId !== pin.tripId) await Plan.dropPin(pin); // it is not part of that trip's plan any more
    pin.tripId = tripId;
    await dbPut('pins', pin);
    Plan.pinRow(pin);
    const into = tripId && await dbGet('trips', tripId), live = into && !tripEnded(into); // an old pin put into a finished trip must not pull new pins along
    if (live) activeTrip.set(tripId);
    updateCount();
    toast(live ? 'ย้ายเข้าทริปแล้ว ✓ หมุดใหม่จะเข้าทริปนี้ด้วย' : tripId ? 'ย้ายเข้าทริปแล้ว ✓' : 'เอาออกจากทริปแล้ว', 2500);
  });
}

body.addEventListener('click', async (e) => {
  const add = e.target.closest('[data-toplan]');
  if (add) { const p = poiList.find((q) => q.id === add.dataset.toplan); if (p && !p.inPlan && await Plan.addNear(p, CATS[activeCat].icon, current.pin)) { p.inPlan = true; add.textContent = '✓ อยู่ในแผนแล้ว'; } return; }
  const btn = e.target.closest('[data-act],[data-cat],[data-photo],[data-fly],[data-pin],[data-say],[data-big],[data-delexp],[data-route],[data-renametrip],[data-deltrip],[data-usetrip],[data-plan]');
  if (!btn) return;
  if (btn.dataset.cat) return selectCat(btn.dataset.cat);
  if (btn.dataset.photo) return openViewer(+btn.dataset.photo);
  if (btn.dataset.pin) { const p = await dbGet('pins', btn.dataset.pin); map.flyTo({ center: [p.lng, p.lat], zoom: 14 }); return openPin(p.id); }
  if (btn.dataset.fly) return flyToPoi(btn.dataset.fly);
  if (btn.dataset.say) return speak(+btn.dataset.say);
  if (btn.dataset.big) return showBig(+btn.dataset.big);
  if (btn.dataset.delexp) return deleteExpense(btn.dataset.delexp);
  if (btn.dataset.route !== undefined) return showRoute(btn.dataset.route);
  if (btn.dataset.renametrip) return renameTrip(btn.dataset.renametrip);
  if (btn.dataset.deltrip) return deleteTrip(btn.dataset.deltrip);
  if (btn.dataset.usetrip) { activeTrip.set(btn.dataset.usetrip); updateCount(); toast('หมุดใหม่จะเข้าทริปนี้ ✓'); return openList(); }
  if (btn.dataset.plan) return Plan.open(btn.dataset.plan);
  const act = btn.dataset.act;
  if (act === 'pasteTrip') Plan.pasteLink();
  if (act === 'update') Updates.check(true);
  if (act === 'close') closeSheet();
  if (act === 'delete') deletePin();
  if (act === 'addExp') addExpense();
  if (act === 'turn') Plan.openTurn(current.pin);
  if (act === 'closeAround') closeSheet();
  if (act === 'aroundAgain') { closeSheet(); aroundNow(); }
  if (act === 'pinHere' && here) createPin(here.lat, here.lng);
  if (act === 'ghostHere') Game.checkIn();
  if (act === 'phrases') openPhrases(current.pin ? langFor(current.pin.cc) : null, current.pin?.id);
  if (act === 'back') { if (current?.backPin) openPin(current.backPin); else openList(); }
  if (act === 'newTrip') { const id = await newTrip(); if (id) Plan.open(id); }
  if (act === 'export') exportAll();
  if (act === 'import') $('#importFile').click();
});
body.addEventListener('change', (e) => {
  if (e.target.id === 'addPhoto' && e.target.files.length) addPhotos([...e.target.files]);
  if (e.target.id === 'importFile' && e.target.files[0]) importAll(e.target.files[0]);
  if (e.target.id === 'langPick') openPhrases(LANGS[e.target.value], current?.backPin);
});
body.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.target.id === 'expAmt' || e.target.id === 'expNote')) addExpense(); });

async function deletePin() {
  const { pin, photos } = current;
  if (!confirm(`ลบ “${pin.name}” และรูป ${photos.length} รูปในหมุดนี้?${await Plan.addedBy(pin) ? ' ที่นี่ในแผนก็จะหายไปด้วย' : ''} (กู้คืนไม่ได้)`)) return;
  for (const p of photos) await dbDel('photos', p.id);
  for (const x of await expensesOf(pin.id)) await dbDel('expenses', x.id);
  await Plan.dropPin(pin);
  await dbDel('pins', pin.id);
  pinMarkers.get(pin.id)?.remove();
  pinMarkers.delete(pin.id);
  closeSheet();
  updateCount();
  refreshVisited();
  toast('ลบแล้ว');
}

/* ---------------- photos ---------------- */
function renderPhotos() {
  const { photos } = current;
  $('#photoCount').textContent = photos.length ? `${photos.length} รูป` : '';
  $('#photos').innerHTML = photos.map((p, i) => {
    const u = URL.createObjectURL(p.thumb);
    current.urls.push(u);
    return `<button class="ph" data-photo="${i}"><img src="${u}" alt=""></button>`;
  }).join('') + `<label class="ph add">＋<span>เพิ่มรูป</span><input type="file" id="addPhoto" accept="image/*" multiple hidden></label>`;
}

async function loadImage(file) {
  // createImageBitmap is faster and also works while the page is in the background; <img> is the fallback
  if (window.createImageBitmap) {
    try { const b = await createImageBitmap(file, { imageOrientation: 'from-image' }); return { src: b, w: b.width, h: b.height, done: () => b.close() }; }
    catch { /* unsupported format/option: fall back */ }
  }
  const url = URL.createObjectURL(file);
  const img = new Image();
  await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = url; });
  return { src: img, w: img.naturalWidth, h: img.naturalHeight, done: () => URL.revokeObjectURL(url) };
}
async function resizeImage(file, max, quality) {
  const im = await loadImage(file);
  try {
    const s = Math.min(1, max / Math.max(im.w, im.h));
    const c = document.createElement('canvas');
    c.width = Math.round(im.w * s);
    c.height = Math.round(im.h * s);
    c.getContext('2d').drawImage(im.src, 0, 0, c.width, c.height);
    return await new Promise((r) => c.toBlob(r, 'image/jpeg', quality));
  } finally { im.done(); }
}

async function addPhotos(files) {
  const pin = current.pin;
  let ok = 0;
  for (const [i, f] of files.entries()) {
    toast(`<span class="spin">📷</span> กำลังบันทึกรูป ${i + 1}/${files.length}`, 0);
    try {
      const ph = { id: uid(), pinId: pin.id, created: Date.now(), blob: await resizeImage(f, 2000, 0.86), thumb: await resizeImage(f, 400, 0.8) };
      await dbPut('photos', ph);
      if (current && current.pin.id === pin.id) current.photos.push(ph);
      ok++;
    } catch { /* unreadable file: skip */ }
  }
  if (current && current.pin.id === pin.id) renderPhotos();
  addPinMarker(pin);
  if (ok) markVisited(pin);
  toast(ok === files.length ? `เก็บรูปแล้ว ${ok} รูป ✓` : `เก็บได้ ${ok} จาก ${files.length} รูป (บางไฟล์เปิดไม่ได้)`);
}

let viewIdx = 0, viewUrl = null;
function openViewer(i) {
  viewIdx = (i + current.photos.length) % current.photos.length;
  if (viewUrl) URL.revokeObjectURL(viewUrl);
  viewUrl = URL.createObjectURL(current.photos[viewIdx].blob);
  $('#viewerImg').src = viewUrl;
  $('#viewer').classList.remove('hidden');
}
function closeViewer() { $('#viewer').classList.add('hidden'); if (viewUrl) URL.revokeObjectURL(viewUrl); viewUrl = null; }
$('#vClose').addEventListener('click', closeViewer);
$('#vPrev').addEventListener('click', () => openViewer(viewIdx - 1));
$('#vNext').addEventListener('click', () => openViewer(viewIdx + 1));
$('#vDel').addEventListener('click', async () => {
  if (!confirm('ลบรูปนี้?')) return;
  const [p] = current.photos.splice(viewIdx, 1);
  await dbDel('photos', p.id);
  closeViewer();
  if (current.after) return current.after(); // opened from a place in the plan: there is no pin sheet to redraw
  renderPhotos();
  addPinMarker(current.pin);
  if (!current.photos.length) refreshVisited();
});
let touchX = null;
$('#viewer').addEventListener('touchstart', (e) => { touchX = e.touches[0].clientX; }, { passive: true });
$('#viewer').addEventListener('touchend', (e) => {
  if (touchX === null) return;
  const dx = e.changedTouches[0].clientX - touchX;
  if (Math.abs(dx) > 50) openViewer(viewIdx + (dx < 0 ? 1 : -1));
  touchX = null;
});

/* ---------------- currency ---------------- */
const CUR_TH = {
  THB: 'บาท', JPY: 'เยน', KRW: 'วอน', CNY: 'หยวน', USD: 'ดอลลาร์สหรัฐ', EUR: 'ยูโร', GBP: 'ปอนด์',
  SGD: 'ดอลลาร์สิงคโปร์', MYR: 'ริงกิต', VND: 'ดอง', LAK: 'กีบ', KHR: 'เรียล', MMK: 'จ๊าด', TWD: 'ดอลลาร์ไต้หวัน',
  HKD: 'ดอลลาร์ฮ่องกง', MOP: 'ปาตากา', IDR: 'รูเปียห์', PHP: 'เปโซฟิลิปปินส์', INR: 'รูปี', AUD: 'ดอลลาร์ออสเตรเลีย',
  NZD: 'ดอลลาร์นิวซีแลนด์', CHF: 'ฟรังก์สวิส', CAD: 'ดอลลาร์แคนาดา', AED: 'ดีแรห์ม', TRY: 'ลีรา', NPR: 'รูปีเนปาล',
  LKR: 'รูปีศรีลังกา', MVR: 'รูฟิยา', BND: 'ดอลลาร์บรูไน', CZK: 'โครูนา', NOK: 'โครนนอร์เวย์', SEK: 'โครนาสวีเดน', DKK: 'โครนเดนมาร์ก',
};

// Country code → currency code (built in, so it works offline and needs no extra service).
const COUNTRY_CUR = {
  TH: 'THB', JP: 'JPY', KR: 'KRW', CN: 'CNY', TW: 'TWD', HK: 'HKD', MO: 'MOP', SG: 'SGD', MY: 'MYR', VN: 'VND', LA: 'LAK',
  KH: 'KHR', MM: 'MMK', ID: 'IDR', PH: 'PHP', BN: 'BND', IN: 'INR', NP: 'NPR', LK: 'LKR', MV: 'MVR', BT: 'BTN', BD: 'BDT',
  PK: 'PKR', MN: 'MNT', KZ: 'KZT', UZ: 'UZS', AE: 'AED', QA: 'QAR', SA: 'SAR', OM: 'OMR', BH: 'BHD', KW: 'KWD', JO: 'JOD',
  IL: 'ILS', TR: 'TRY', EG: 'EGP', MA: 'MAD', TN: 'TND', ZA: 'ZAR', KE: 'KES', TZ: 'TZS', AU: 'AUD', NZ: 'NZD', FJ: 'FJD',
  US: 'USD', CA: 'CAD', MX: 'MXN', BR: 'BRL', AR: 'ARS', CL: 'CLP', PE: 'PEN', CO: 'COP', CU: 'CUP',
  GB: 'GBP', CH: 'CHF', LI: 'CHF', NO: 'NOK', SE: 'SEK', DK: 'DKK', IS: 'ISK', PL: 'PLN', CZ: 'CZK', HU: 'HUF', RO: 'RON',
  BG: 'BGN', RS: 'RSD', BA: 'BAM', AL: 'ALL', MK: 'MKD', GE: 'GEL', AM: 'AMD', AZ: 'AZN', RU: 'RUB', UA: 'UAH', BY: 'BYN',
  MD: 'MDL', EC: 'USD', PA: 'USD', SV: 'USD', TL: 'USD', ZW: 'USD', PR: 'USD', GU: 'USD',
};
const EURO = 'AT BE HR CY EE FI FR DE GR IE IT LV LT LU MT NL PT SK SI ES AD MC SM VA ME XK'.split(' ');
const currencyOf = (cc) => COUNTRY_CUR[cc] || (EURO.includes(cc) ? 'EUR' : null);
Object.assign(CUR_TH, {
  BDT: 'ตากา', PKR: 'รูปีปากีสถาน', MNT: 'ทูกริก', KZT: 'เทงเก', QAR: 'ริยาลกาตาร์', SAR: 'ริยาลซาอุ', OMR: 'เรียลโอมาน',
  ILS: 'เชเกล', EGP: 'ปอนด์อียิปต์', MAD: 'ดีแรห์มโมร็อกโก', ZAR: 'แรนด์', MXN: 'เปโซเม็กซิโก', BRL: 'เรียลบราซิล',
  ARS: 'เปโซอาร์เจนตินา', CLP: 'เปโซชิลี', PEN: 'โซล', PLN: 'ซลอตี', HUF: 'ฟอรินต์', ISK: 'โครนาไอซ์แลนด์', RUB: 'รูเบิล',
  GEL: 'ลารี', RON: 'เลย', BTN: 'งุลตรัม', FJD: 'ดอลลาร์ฟิจิ', KWD: 'ดีนาร์คูเวต', JOD: 'ดีนาร์จอร์แดน', UAH: 'ฮรีฟเนีย',
});

async function cached(key, ttlMs, fn) {
  try {
    const c = JSON.parse(localStorage.getItem(key) || 'null');
    if (c && Date.now() - c.t < ttlMs) return c.v;
  } catch { /* ignore */ }
  try {
    const v = await fn();
    localStorage.setItem(key, JSON.stringify({ t: Date.now(), v }));
    return v;
  } catch (e) {
    const c = JSON.parse(localStorage.getItem(key) || 'null');
    if (c) return c.v; // stale is better than nothing when offline
    throw e;
  }
}

// rates[code] = how many `code` for 1 baht
const getRates = () => cached('rates-THB', 6 * 36e5, () => fetchJSON('https://open.er-api.com/v6/latest/THB').then((j) => ({ rates: j.rates, at: j.time_last_update_unix })));
async function toBaht(amount, code) {
  if (code === 'THB') return amount;
  try { const r = (await getRates()).rates[code]; return r ? amount / r : null; } catch { return null; }
}
const baht = (n) => (n == null ? '–' : `฿${Math.round(n).toLocaleString('th-TH')}`);

async function loadCurrency(cc) {
  const el = $('#currency');
  if (!cc) { el.textContent = 'ไม่รู้ว่าอยู่ประเทศไหน (ออฟไลน์ตอนปักหมุด?)'; return; }
  try {
    const code = currencyOf(cc);
    if (!code) { el.textContent = `ยังไม่มีข้อมูลค่าเงินของประเทศนี้ (${cc})`; return; }
    const thName = CUR_TH[code] || code;
    let sym = '';
    try { sym = (0).toLocaleString('en', { style: 'currency', currency: code, currencyDisplay: 'narrowSymbol' }).replace(/[\d.,\s]/g, ''); } catch { /* ignore */ }
    if (sym === code) sym = '';
    if (code === 'THB') {
      el.innerHTML = `<div class="big">${flag(cc)} เงินบาท (THB ฿)</div><div class="muted">อยู่ไทย ใช้เงินบาทได้เลย</div>`;
      return;
    }
    const rates = await getRates();
    const perBaht = rates.rates[code];
    if (!perBaht) {
      el.innerHTML = `<div class="big">${flag(cc)} ${esc(thName)} (${code} ${esc(sym)})</div><div class="muted">ยังไม่มีอัตราแลกเปลี่ยน</div>`;
      return;
    }
    const bahtPer1 = 1 / perBaht;
    const nice = (n) => n.toLocaleString('th-TH', { maximumFractionDigits: n < 1 ? 4 : 2 });
    el.className = 'card';
    el.innerHTML = `
      <div class="big">${flag(cc)} ${esc(thName)} (${code} ${esc(sym)})</div>
      <div>1 ${code} ≈ <b>${nice(bahtPer1)}</b> บาท · 100 บาท ≈ <b>${nice(100 * perBaht)}</b> ${code}</div>
      <div class="conv"><input id="convIn" type="number" inputmode="decimal" placeholder="ราคา ${code}"> ${code} = <b id="convOut">–</b> บาท</div>
      <div class="note">อัตราอ้างอิง อัปเดต ${new Date(rates.at * 1000).toLocaleDateString('th-TH')} (ร้านแลกเงินจริงจะต่างนิดหน่อย)</div>`;
    $('#convIn').addEventListener('input', (e) => {
      const v = parseFloat(e.target.value);
      $('#convOut').textContent = isNaN(v) ? '–' : nice(v * bahtPer1);
    });
  } catch {
    el.textContent = 'โหลดข้อมูลค่าเงินไม่ได้ (ไม่มีเน็ต?)';
  }
}

/* ---------------- weather (Open-Meteo, free, no key) ---------------- */
function wmo(code) {
  if (code === 0) return ['☀️', 'แดดใส'];
  if (code <= 2) return ['🌤️', 'มีเมฆบ้าง'];
  if (code === 3) return ['☁️', 'เมฆมาก'];
  if (code <= 48) return ['🌫️', 'หมอก'];
  if (code <= 57) return ['🌦️', 'ฝนปรอยๆ'];
  if (code <= 67) return ['🌧️', 'ฝนตก'];
  if (code <= 77) return ['❄️', 'หิมะตก'];
  if (code <= 82) return ['🌦️', 'ฝนตกเป็นช่วงๆ'];
  if (code <= 86) return ['🌨️', 'หิมะ'];
  return ['⛈️', 'พายุฝนฟ้าคะนอง'];
}
const weatherAt = (lat, lng) => cached(`wx-${lat.toFixed(2)},${lng.toFixed(2)}`, 30 * 6e4, () => fetchJSON(
  `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=3`));
async function loadWeather(pin) {
  const el = $('#weather');
  try {
    const j = await weatherAt(pin.lat, pin.lng);
    if (!el.isConnected) return;
    const [ic, txt] = wmo(j.current.weather_code);
    const days = ['วันนี้', 'พรุ่งนี้', 'มะรืน'];
    el.innerHTML = `<div class="wx-now"><span class="wx-ic">${ic}</span><span class="big">${Math.round(j.current.temperature_2m)}°</span></div>
      <div>${txt}</div>
      <div class="wx-days">${j.daily.time.map((_, i) => `<div>${days[i]} ${wmo(j.daily.weather_code[i])[0]}<br>
        <small>${Math.round(j.daily.temperature_2m_min[i])}–${Math.round(j.daily.temperature_2m_max[i])}° · ☔${j.daily.precipitation_probability_max[i] ?? 0}%</small></div>`).join('')}</div>`;
  } catch { if (el.isConnected) el.textContent = 'โหลดอากาศไม่ได้'; }
}

/* ---------------- emergency numbers ---------------- */
const EMERGENCY = {
  TH: [['ตำรวจ', '191'], ['รถพยาบาล', '1669'], ['ตำรวจท่องเที่ยว', '1155']],
  JP: [['ตำรวจ', '110'], ['รถพยาบาล/ดับเพลิง', '119']],
  KR: [['ตำรวจ', '112'], ['รถพยาบาล/ดับเพลิง', '119'], ['สายด่วนนักท่องเที่ยว', '1330']],
  CN: [['ตำรวจ', '110'], ['รถพยาบาล', '120']], TW: [['ตำรวจ', '110'], ['รถพยาบาล', '119']],
  HK: [['ฉุกเฉิน', '999']], MO: [['ฉุกเฉิน', '999']], SG: [['ตำรวจ', '999'], ['รถพยาบาล', '995']], MY: [['ฉุกเฉิน', '999']],
  VN: [['ตำรวจ', '113'], ['รถพยาบาล', '115']], LA: [['ตำรวจ', '1191'], ['รถพยาบาล', '1195']], KH: [['ตำรวจ', '117'], ['รถพยาบาล', '119']],
  ID: [['ฉุกเฉิน', '112']], PH: [['ฉุกเฉิน', '911']], IN: [['ฉุกเฉิน', '112']], US: [['ฉุกเฉิน', '911']], CA: [['ฉุกเฉิน', '911']],
  GB: [['ฉุกเฉิน', '999']], AU: [['ฉุกเฉิน', '000']], NZ: [['ฉุกเฉิน', '111']],
};
function emergencyHTML(cc) {
  const list = EMERGENCY[cc] || [['ฉุกเฉิน (ใช้ได้เกือบทุกประเทศ)', '112']];
  return `<div class="row">${list.map(([l, n]) => `<a class="chip sos" href="tel:${n}">📞 ${l} <b>${n}</b></a>`).join('')}</div>
    <div class="note">กดแล้วโทรออกได้เลย · ควรเช็กเบอร์อีกครั้งก่อนเดินทาง</div>`;
}

/* ---------------- nearby places (OpenStreetMap via Nominatim) ---------------- */
// Each category = a few OSM "special phrase" searches inside a box around the pin.
// group 1 = fun (sights/food/cafe), group 2 = everyday needs. `types` keeps only matching OSM types
// (phrase search is fuzzy), `unnamed` allows places that usually have no name (toilets, bus stops).
const CATS = {
  sights: { group: 1, label: 'ที่เที่ยว', icon: '🏛️', color: '#ff8a5b', box: 0.03, phrases: ['attraction', 'museum', 'viewpoint', 'place of worship', 'castle', 'park'] },
  food: { group: 1, label: 'ร้านอาหาร', icon: '🍜', color: '#ff5a7a', box: 0.012, phrases: ['restaurant', 'food court'] },
  cafe: { group: 1, label: 'คาเฟ่', icon: '☕', color: '#c98b5e', box: 0.012, phrases: ['cafe', 'bakery'] },
  temple: { group: 1, label: 'วัด/ศาลเจ้า', icon: '🛕', color: '#d9822b', box: 0.015, phrases: ['place of worship'], types: ['place_of_worship'] },
  shop: { group: 1, label: 'ช้อปปิ้ง', icon: '🛍️', color: '#3b82f6', box: 0.015, phrases: ['mall', 'department store'], types: ['mall', 'department_store'] },
  hotel: { group: 2, label: 'ที่พัก', icon: '🛏️', color: '#8a6bff', box: 0.015, phrases: ['hotel', 'hostel', 'guest house'], types: ['hotel', 'hostel', 'guest_house', 'motel', 'apartment'] },
  mart: { group: 2, label: 'ร้านสะดวกซื้อ', icon: '🏪', color: '#2bb673', box: 0.01, phrases: ['convenience store', 'supermarket'], types: ['convenience', 'supermarket'] },
  market: { group: 2, label: 'ตลาด', icon: '🧺', color: '#e08a2c', box: 0.02, phrases: ['marketplace'], types: ['marketplace'] },
  fuel: { group: 2, label: 'ปั๊มน้ำมัน', icon: '⛽', color: '#5b6bff', box: 0.02, phrases: ['fuel'], types: ['fuel'], unnamed: true },
  parking: { group: 2, label: 'ที่จอดรถ', icon: '🅿️', color: '#3aa0ff', box: 0.01, phrases: ['parking'], types: ['parking'], unnamed: true },
  toilet: { group: 2, label: 'ห้องน้ำ', icon: '🚻', color: '#3aa0ff', box: 0.008, phrases: ['toilets'], types: ['toilets'], unnamed: true },
  transit: { group: 2, label: 'สถานีรถ', icon: '🚉', color: '#ffb800', box: 0.012, phrases: ['railway station', 'subway station', 'bus stop'], types: ['station', 'halt', 'stop', 'subway_entrance', 'bus_stop', 'tram_stop'], unnamed: true },
  money: { group: 2, label: 'ATM/แลกเงิน', icon: '🏧', color: '#00b3a4', box: 0.012, phrases: ['atm', 'bureau de change'], types: ['atm', 'bureau_de_change', 'bank'], unnamed: true },
  health: { group: 2, label: 'ร้านยา/รพ.', icon: '💊', color: '#ff6b6b', box: 0.015, phrases: ['pharmacy', 'hospital'], types: ['pharmacy', 'hospital', 'clinic', 'doctors'] },
};
const KIND_TH = {
  hotel: 'โรงแรม', hostel: 'โฮสเทล', guest_house: 'เกสต์เฮาส์/เรียวกัง', motel: 'โมเทล', apartment: 'อพาร์ตเมนต์ให้เช่า',
  convenience: 'ร้านสะดวกซื้อ', supermarket: 'ซูเปอร์มาร์เก็ต', toilets: 'ห้องน้ำสาธารณะ', marketplace: 'ตลาด', fuel: 'ปั๊มน้ำมัน',
  station: 'สถานีรถไฟ/รถไฟฟ้า', halt: 'ป้ายรถไฟ', stop: 'จุดจอดรถ', subway_entrance: 'ทางเข้ารถไฟใต้ดิน', bus_stop: 'ป้ายรถเมล์', tram_stop: 'ป้ายรถราง',
  atm: 'ตู้ ATM', bureau_de_change: 'ร้านแลกเงิน', bank: 'ธนาคาร', pharmacy: 'ร้านขายยา', hospital: 'โรงพยาบาล', clinic: 'คลินิก', doctors: 'คลินิก',
  attraction: 'สถานที่ท่องเที่ยว', museum: 'พิพิธภัณฑ์', viewpoint: 'จุดชมวิว', gallery: 'แกลเลอรี', zoo: 'สวนสัตว์',
  theme_park: 'สวนสนุก', aquarium: 'อะควาเรียม', monument: 'อนุสาวรีย์', castle: 'ปราสาท', memorial: 'อนุสรณ์สถาน',
  ruins: 'โบราณสถาน', archaeological_site: 'แหล่งโบราณคดี', palace: 'พระราชวัง', fort: 'ป้อม', place_of_worship: 'วัด/ศาสนสถาน',
  park: 'สวนสาธารณะ', garden: 'สวน', restaurant: 'ร้านอาหาร', food_court: 'ศูนย์อาหาร', cafe: 'คาเฟ่', bakery: 'เบเกอรี่', pastry: 'ขนม',
  parking: 'ที่จอดรถ', mall: 'ห้าง', department_store: 'ห้างสรรพสินค้า',
};
const CUISINE_TH = {
  thai: 'ไทย', japanese: 'ญี่ปุ่น', chinese: 'จีน', korean: 'เกาหลี', italian: 'อิตาเลียน', french: 'ฝรั่งเศส', indian: 'อินเดีย',
  vietnamese: 'เวียดนาม', ramen: 'ราเมน', sushi: 'ซูชิ', noodle: 'ก๋วยเตี๋ยว/เส้น', pizza: 'พิซซ่า', burger: 'เบอร์เกอร์',
  seafood: 'ซีฟู้ด', vegetarian: 'มังสวิรัติ', vegan: 'วีแกน', barbecue: 'ปิ้งย่าง', steak_house: 'สเต๊ก', curry: 'แกงกะหรี่',
  coffee_shop: 'ร้านกาแฟ', dessert: 'ของหวาน', ice_cream: 'ไอศกรีม', tea: 'ชา', bubble_tea: 'ชานมไข่มุก', cake: 'เค้ก',
  udon: 'อุด้ง', soba: 'โซบะ', tempura: 'เทมปุระ', yakiniku: 'ยากินิคุ', izakaya: 'อิซากายะ', dim_sum: 'ติ่มซำ', hot_pot: 'หม้อไฟ',
  savory_pancakes: 'โอโคโนมิยากิ/มนจะ', okonomiyaki: 'โอโคโนมิยากิ', sukiyaki: 'สุกี้ยากี้', shabu_shabu: 'ชาบู',
  tonkatsu: 'ทงคัตสึ', yakitori: 'ยากิโทริ', gyoza: 'เกี๊ยวซ่า', kebab: 'เคบับ', chicken: 'ไก่', fish: 'ปลา', sandwich: 'แซนด์วิช',
  breakfast: 'อาหารเช้า', brunch: 'บรันช์', pancake: 'แพนเค้ก', donut: 'โดนัท', crepe: 'เครป', bagel: 'เบเกิล', noodles: 'เส้น',
  western: 'ตะวันตก', american: 'อเมริกัน', mexican: 'เม็กซิกัน', spanish: 'สเปน', german: 'เยอรมัน', regional: 'อาหารท้องถิ่น',
};
const nearbyCache = new Map();
let poiMarkers = [];
let poiList = [];

function clearPois() { poiMarkers.forEach((m) => m.remove()); poiMarkers = []; }

// Nominatim asks for at most 1 request per second: queue our calls.
let nomiQueue = Promise.resolve();
function nomiQueued(url, isStale = () => false) {
  const run = nomiQueue.then(async () => {
    if (isStale()) throw new Error('stale'); // user already switched tab: don't waste our 1 req/s
    try { return await fetchJSON(url, undefined, 12000); }
    catch (e) {
      if (isStale()) throw new Error('stale');
      await new Promise((r) => setTimeout(r, 1500)); // one retry after a pause
      return fetchJSON(url, undefined, 12000);
    }
  });
  nomiQueue = run.then(() => new Promise((r) => setTimeout(r, 1100)), (e) => (e.message === 'stale' ? null : new Promise((r) => setTimeout(r, 1100))));
  return run;
}
function nominatim(params, isStale) {
  return nomiQueued('https://nominatim.openstreetmap.org/search?' + new URLSearchParams({
    format: 'jsonv2', extratags: 1, namedetails: 1, bounded: 1, limit: 40, 'accept-language': 'th,en', ...params,
  }), isStale);
}

// Small extra facts from OSM tags, per category.
function extraInfo(cat, type, t) {
  const out = [];
  if (t.opening_hours === '24/7') out.push('เปิด 24 ชม.');
  if (cat === 'hotel') {
    const s = parseInt(t.stars, 10);
    if (s > 0 && s <= 5) out.push('★'.repeat(s));
    out.push(type === 'hostel' ? '💸 ราคาประหยัด' : type === 'guest_house' ? '💸 ราคาย่อมเยา' : s >= 5 ? '💎 หรู' : s === 4 ? '✨ ระดับดี' : '');
  }
  if ((cat === 'mart' || cat === 'fuel') && t.brand) out.push(t.brand);
  if (cat === 'fuel' && t.compressed_air === 'yes') out.push('มีที่เติมลม');
  if (cat === 'market' && /^\d\d:\d\d-\d\d:\d\d$/.test(t.opening_hours || '')) out.push(`เปิด ${t.opening_hours}`);
  if (cat === 'toilet') {
    if (t.fee === 'no') out.push('ฟรี');
    if (t.fee === 'yes') out.push('เสียเงิน');
    if (t.wheelchair === 'yes') out.push('♿ รถเข็นเข้าได้');
    if (t.changing_table === 'yes') out.push('👶 มีที่เปลี่ยนผ้าอ้อม');
  }
  if (cat === 'parking') {
    if (t.fee === 'no') out.push('ฟรี');
    else if (t.fee && t.fee !== 'unknown') out.push('เสียเงิน');
    if (+t.capacity > 0) out.push(`จอดได้ ${+t.capacity} คัน`);
    if (t.access === 'customers') out.push('สำหรับลูกค้า');
    if (t.maxheight && parseFloat(t.maxheight)) out.push(`สูงไม่เกิน ${parseFloat(t.maxheight)} ม.`);
  }
  if (cat === 'transit') out.push(t.network || t.operator || '');
  if (cat === 'money') out.push(t.operator || t.brand || '');
  if (cat === 'health' && t.emergency === 'yes') out.push('🚑 มีห้องฉุกเฉิน');
  return out.filter(Boolean).join(' · ');
}

const CAT_KINDS = { // which map kinds belong to each tab (toilets and stations only exist in OpenStreetMap)
  sights: ['attraction', 'museum', 'castle', 'zoo', 'aquarium', 'viewpoint'], food: ['restaurant', 'fast_food', 'food_court'],
  cafe: ['cafe', 'bakery', 'ice_cream'], hotel: ['lodging', 'hotel'], mart: ['convenience', 'grocery', 'supermarket'], market: ['marketplace'],
  temple: ['place_of_worship'], shop: ['mall', 'department_store', 'shop', 'clothing_store'],
  fuel: ['fuel'], money: ['bank', 'atm'], health: ['pharmacy', 'hospital', 'clinic'],
};
async function readableNames(list, cc, gone) { // a name we can read first, the one on the sign below it; raw: as the map has it, for storing
  const ok = PlaceNames.readableOnly;
  for (const p of list) if (!p.raw) { const [a, b] = readFirst(p.name, p.alt); Object.assign(p, { raw: a, name: a, alt: b }); }
  const odd = list.filter((p) => !ok(p.name));
  if (!odd.length) return false;
  const want = localStorage.getItem('poster-lang') || 'th', N = await PlaceNames.get(odd.map((p) => ({ kind: 'place', name: p.name, lat: p.lat, lng: p.lng, cc })), want === 'lo' ? 'th' : want, undefined, gone).catch(() => null);
  if (!N || gone()) return false;
  for (const p of odd) { const s = N.of('place', p.name); if (ok(s)) Object.assign(p, { alt: p.name, name: s }); }
  return true;
}
async function fetchNearby(pin, cat, isStale = () => current?.pin?.id !== pin.id || activeCat !== cat) {
  const key = `${pin.id}:${cat}`;
  if (nearbyCache.has(key)) return nearbyCache.get(key);
  const c = CATS[cat];
  let shops = [];
  if (CAT_KINDS[cat]) {
    try {
      shops = (await Shops.near(pin.lat, pin.lng, Math.min(2500, c.box * 111000), CAT_KINDS[cat], cat === 'sights' ? 60 : 40)).map((s) => ({
        id: s.id, lat: s.lat, lng: s.lng, name: s.n, alt: s.alt || '', famous: false, type: '', named: true, kind: s.s, cuisine: '', extra: '', dist: s.dist, q: s.q }));
    } catch { /* fall through to OpenStreetMap search */ }
    // closest first, but let well-confirmed places pass the doubtful ones
    shops.sort((a, b) => (a.dist / 1000 - a.q / 200) - (b.dist / 1000 - b.q / 200));
    shops = shops.filter((s, i) => shops.findIndex((q) => q.name === s.name && distM(q.lat, q.lng, s.lat, s.lng) < 80) === i); // the same place written down twice
    if (shops.length >= 12 && cat !== 'sights') { const top = shops.slice(0, 30); nearbyCache.set(key, top); return top; }
  }
  const d = c.box, dLng = d / Math.max(0.2, Math.cos((pin.lat * Math.PI) / 180));
  const viewbox = [pin.lng - dLng, pin.lat + d, pin.lng + dLng, pin.lat - d].join(',');
  const results = [];
  let failures = 0;
  for (const ph of c.phrases) {
    try { results.push(...(await nominatim({ q: `[${ph}]`, viewbox }, isStale))); } catch { failures++; }
    if (isStale()) throw new Error('stale');
  }
  if (failures === c.phrases.length && !shops.length) throw new Error('all searches failed');
  const seen = new Set();
  const list = results.map((e) => {
    const t = e.extratags || {}, n = e.namedetails || {};
    const lat = +e.lat, lng = +e.lon;
    // Thai name if there is one, else English, with the local-script name underneath.
    const realName = (n['name:th'] || n['name:en'] || n.name || e.name || '').replace(/;/g, ' / ');
    const name = realName || (c.unnamed ? (KIND_TH[e.type] || c.label) : '');
    const alt = n.name && n.name !== name ? n.name : '';
    const cuisine = (t.cuisine || '').split(';').map((x) => CUISINE_TH[x.trim()] || x.trim().replace(/_/g, ' ')).filter(Boolean).slice(0, 3).join(', ');
    const famous = !!(t.wikipedia || t.wikidata);
    return {
      id: e.osm_type + e.osm_id, lat, lng, name, alt, famous, type: e.type, named: !!realName,
      kind: KIND_TH[e.type] || '', cuisine, extra: extraInfo(cat, e.type, t), shut: /^(private|no)$/.test(t.access || ''),
      dist: distM(pin.lat, pin.lng, lat, lng),
    };
  })
    .filter((p) => !c.types || c.types.includes(p.type))
    .filter((p) => !(cat === 'parking' && p.shut))
    // shrines and parks are everywhere: keep only the well-known ones
    .filter((p) => !(cat === 'sights' && ['place_of_worship', 'park'].includes(p.type) && !p.famous))
    // chains (7-Eleven...) share a name, so de-duplicate by name + rough position
    .filter((p) => { const k = p.name + p.lat.toFixed(3) + p.lng.toFixed(3); return p.name && !seen.has(p.id) && !seen.has(k) && seen.add(p.id) && seen.add(k); });
  // Sights: places with a Wikipedia entry are usually the well-known ones, and real attractions beat small shrines.
  const MAIN = ['attraction', 'museum', 'viewpoint', 'castle', 'zoo', 'aquarium', 'theme_park', 'gallery'];
  const score = (p) => (cat === 'sights' ? p.famous * 2 + MAIN.includes(p.type) : 0)
    + (cat === 'transit' && ['station', 'halt'].includes(p.type) ? 0.4 : 0) // trains before bus stops
    - p.dist / 3000;
  list.sort((x, y) => score(y) - score(x));
  // the extra shops fill up what OpenStreetMap doesn't have
  const extra = shops.filter((s) => !list.some((p) => distM(s.lat, s.lng, p.lat, p.lng) < 80 && [p.name, p.alt].some((n) => n && (n === s.name || n === s.alt))));
  const top = (cat === 'sights' ? [...list.slice(0, 20), ...extra] : [...list, ...extra].sort((x, y) => x.dist - y.dist)).slice(0, 30);
  nearbyCache.set(key, top);
  return top;
}

let activeCat = null;
async function selectCat(cat) {
  if (!current?.pin) return;
  activeCat = cat;
  if (current.around) aroundCat = cat;
  const pin = current.pin;
  body.querySelectorAll('.tabs button').forEach((b) => b.classList.toggle('on', b.dataset.cat === cat));
  const box = $('#nearby');
  box.innerHTML = `<p class="muted"><span class="spin">🔎</span> กำลังหา${CATS[cat].label}ใกล้ๆ...</p>`;
  clearPois();
  let list;
  try { list = await fetchNearby(pin, cat); }
  catch (e) {
    if (e.message !== 'stale' && current?.pin?.id === pin.id && activeCat === cat) box.innerHTML = '<p class="muted">โหลดไม่ได้ (เน็ตช้าหรือเซิร์ฟเวอร์ไม่ว่าง) — แตะแท็บอีกครั้งเพื่อลองใหม่</p>';
    return;
  }
  if (current?.pin?.id !== pin.id || activeCat !== cat) return;
  if (current.around) {
    list = list.slice(0, 10); // "around me" shows the 10 best/closest
    const where = $('#aroundCount');
    if (where) where.textContent = `${CATS[cat].label} ${list.length} ที่ใกล้สุด`;
  }
  poiList = list;
  const c = CATS[cat];
  const link = (href, text) => `<a class="chip" target="_blank" rel="noopener" href="${href}">${text}</a>`;
  const allHotels = cat === 'hotel'
    ? `<div class="card hint">ราคาที่พักเปลี่ยนตามวัน เลยต้องดูจากเว็บจอง ${link(`https://www.google.com/maps/search/hotels/@${pin.lat},${pin.lng},15z`, '💰 ดูราคาที่พักแถวนี้ทั้งหมด')}</div>` : '';
  if (!list.length) { box.innerHTML = `${allHotels}<p class="muted">ไม่เจอ${c.label}ในข้อมูลแถวนี้ ลองค้นใน Google Maps ได้</p>
    ${link(`https://www.google.com/maps/search/${encodeURIComponent(c.label)}/@${pin.lat},${pin.lng},16z`, `🔎 ค้น${c.label}ใน Google Maps`)}`; return; }
  const toPlan = await Plan.canAdd(pin);
  if (current?.pin?.id !== pin.id || activeCat !== cat) return;
  const draw = () => { box.innerHTML = allHotels + list.map((p) => {
    const q = p.named ? (p.alt || p.name) : '';
    const buttons = [];
    if (cat === 'hotel') {
      buttons.push(link(gmapsReview(q, pin.area), '💰 ดูราคา/รีวิว'));
      buttons.push(link(`https://www.booking.com/searchresults.th.html?ss=${encodeURIComponent([q, pin.area].join(' '))}`, '🏨 Booking'));
    } else if (q) {
      // stars, reviews, photos and price level live in Google Maps (free version can't pull them in)
      buttons.push(link(gmapsReview(q, pin.area), ['food', 'cafe'].includes(cat) ? '⭐ ดาว/รีวิว/ราคา' : '⭐ ดาว/รีวิว'));
    }
    buttons.push(Nav.chip(p.lat, p.lng, p.name));
    buttons.push(`<button class="chip" data-fly="${esc(p.id)}">📍 แผนที่</button>`);
    if (toPlan && cat !== 'toilet') buttons.push(`<button class="chip" data-toplan="${esc(p.id)}">${p.inPlan ? '✓ อยู่ในแผนแล้ว' : '＋ ใส่แผน'}</button>`);
    return `
    <div class="place" style="--c:${c.color}">
      <div class="pic">${c.icon}</div>
      <div class="info">
        <div class="nm">${esc(p.name)}${p.famous && cat === 'sights' ? '<span class="tag">ดัง</span>' : ''}</div>
        ${p.alt ? `<div class="alt">${esc(p.alt)}</div>` : ''}
        <div class="meta">${esc([p.cuisine || (p.named ? p.kind : ''), p.extra].filter(Boolean).join(' · '))}</div>
        <div class="meta"><b>${esc(fmtDist(p.dist))}</b> · ${esc(travelHint(p.dist))}</div>
        <div class="row">${buttons.join('')}</div>
      </div>
    </div>`;
  }).join(''); };
  draw();
  readableNames(list.slice(0, 12), pin.cc || '', () => current?.pin?.id !== pin.id || activeCat !== cat).then((news) => { if (news) draw(); }).catch(() => {});
  poiMarkers = list.map((p) => {
    const el = document.createElement('div');
    el.className = 'poi';
    el.style.setProperty('--c', c.color);
    el.textContent = c.icon;
    const popup = new maplibregl.Popup({ offset: 16, closeButton: false }).setHTML(`<b>${esc(p.name)}</b><br>${esc(fmtDist(p.dist))}`);
    return new maplibregl.Marker({ element: el }).setLngLat([p.lng, p.lat]).setPopup(popup).addTo(map);
  });
}

function flyToPoi(id) {
  const i = poiList.findIndex((p) => p.id === id);
  if (i < 0) return;
  const p = poiList[i];
  sheet.classList.add('mini');
  map.flyTo({ center: [p.lng, p.lat], zoom: 16.5, padding: { bottom: 120 } });
  const m = poiMarkers[i];
  if (m && !m.getPopup().isOpen()) m.togglePopup();
}

/* ---------------- Google Maps shortcuts (free: opens the Google Maps app searching around a point) ---------------- */
const GMAPS_Q = [
  ['🍜', 'ร้านอาหาร', 'restaurants', '#ff5a7a'], ['☕', 'คาเฟ่', 'cafes', '#b0703a'], ['🏛️', 'ที่เที่ยว', 'tourist attractions', '#2bb673'],
  ['🏪', 'ร้านสะดวกซื้อ', 'convenience store', '#1fa463'], ['🧺', 'ตลาด', 'market', '#e08a2c'], ['💊', 'ร้านยา', 'pharmacy', '#e53935'],
  ['⛽', 'ปั๊มน้ำมัน', 'gas station', '#5b6bff'], ['🛏️', 'โรงแรม', 'hotels', '#8a6bff'], ['🏧', 'ATM', 'atm', '#c99a00'],
];
function gmapsShortcuts(lat, lng) {
  const url = (q) => `https://www.google.com/maps/search/${encodeURIComponent(q)}/@${lat},${lng},16z`;
  return `<div class="gq">
    <div class="gq-title">🔎 ดูครบทุกร้าน + ดาวรีวิว ใน Google Maps</div>
    <div class="gq-row">${GMAPS_Q.map(([ic, th, q, c]) =>
      `<a class="gq-btn" style="--c:${c}" target="_blank" rel="noopener" href="${url(q)}"><span>${ic}</span>${th}</a>`).join('')}</div>
  </div>`;
}

/* ---------------- around me (live list that follows the GPS) ---------------- */
const AROUND = ['sights', 'food', 'cafe', 'shop', 'market', 'temple', 'parking', 'mart', 'toilet', 'health', 'fuel', 'hotel'];
const AROUND_MOVE_M = 300;      // reload the list after walking this far...
const AROUND_MIN_MS = 20000;    // ...but not more often than this (free servers, 1 request/second)
let here = null;                // latest GPS fix
let aroundFrom = null;          // where the shown list was loaded
let aroundLoadedAt = 0;
let aroundRough = false;        // opened on a quick, vague position: put it right with the first good one
let hereAt = 0;                 // when we last knew where we are
let aroundCat = 'food';

geo.on('trackuserlocationstart', () => { aroundBtn.classList.add('maplibregl-ctrl-geolocate-active'); stopSpin(); });
geo.on('trackuserlocationend', () => aroundBtn.classList.remove('maplibregl-ctrl-geolocate-active'));
geo.on('geolocate', (e) => {
  hereIs(e.coords.latitude, e.coords.longitude);
  if (!current?.around) return; // the list opens when asked for, never by itself
  const off = distM(aroundFrom.lat, aroundFrom.lng, here.lat, here.lng);
  if (aroundRough && e.coords.accuracy < 150) { aroundRough = false; if (off > 100) return refreshAround(); }
  if (off > AROUND_MOVE_M) {
    const wait = AROUND_MIN_MS - (Date.now() - aroundLoadedAt);
    if (wait <= 0) refreshAround();
    else if (!aroundTimer) aroundTimer = setTimeout(() => { aroundTimer = null; if (current?.around) refreshAround(); }, wait);
  }
});
let aroundTimer = null;
geo.on('error', () => {}); // aroundNow does the talking

/* the button on the map: it always ends in the list, or in words that say why there is none */
let aroundAsk = 0;
function aroundNow() {
  stopSpin();
  const my = ++aroundAsk, live = () => my === aroundAsk;
  if (here && Date.now() - hereAt < 9e4) return aroundAt();
  if (!navigator.geolocation) return aroundHelp(false);
  let done = false, late = false, open = 2;
  const wait = [];
  const end = () => { done = true; wait.forEach(clearTimeout); toast('', 1); };
  const ok = (p) => { if (done || !live()) return; end(); hereIs(p.coords.latitude, p.coords.longitude); if (!late || current?.help) aroundAt(); };
  const no = (e) => {
    if (done || !live()) return;
    if (e.code !== 1 && --open) return ask(false); // the exact one failed: a rough one will do
    end();
    if (e.code !== 1 && hereInfo && Date.now() - hereInfo.t < 36e5) { here = { lat: hereInfo.lat, lng: hereInfo.lng }; aroundAt(); toast('ยังหาตำแหน่งใหม่ไม่เจอ ใช้จุดล่าสุดที่รู้ไปก่อนนะ', 4000); } else aroundHelp(e.code === 1);
  };
  const asked = {};
  const ask = (fine) => { if (done || !live() || asked[fine]) return; asked[fine] = true; navigator.geolocation.getCurrentPosition(ok, no, { enableHighAccuracy: fine, timeout: 15000, maximumAge: fine ? 2e4 : 3e5 }); };
  toast('<span class="spin">📡</span> กำลังหาว่าเราอยู่ตรงไหน...<br><small>ถ้า iPhone ถามเรื่องตำแหน่ง กดอนุญาต</small>', 0);
  ask(true);
  wait.push(setTimeout(() => ask(false), 4000), // inside a building the exact one can take long
    setTimeout(() => { if (live() && !done) { late = true; toast('', 1); aroundHelp(false); } }, 22000)); // some phones answer neither yes nor no; a late yes still opens the list, if the help is still there
}
function aroundAt() { // here is known: the list, and the map follows
  aroundRough = true;
  if (sheet.classList.contains('asking') || document.body.classList.contains('naving') || !$('#pickBar').classList.contains('hidden')) toast('', 1); // in the middle of something else: only show where we are
  else if (current?.around && !sheet.classList.contains('hidden')) { sheet.classList.remove('mini'); refreshAround(); } else openAround();
  map.flyTo({ center: [here.lng, here.lat], zoom: Math.max(map.getZoom(), 15.5), speed: 2 }, { geolocateSource: true });
  if (!geo._setup || ['ACTIVE_LOCK', 'WAITING_ACTIVE'].includes(geo._watchState)) return;
  if (/ERROR/.test(geo._watchState)) geo.trigger(); // off first
  geo.trigger();
}
function aroundHelp(denied) {
  if (!sheet.classList.contains('hidden') && !current?.around && !current?.help) return toast(denied ? 'แอปยังไม่ได้สิทธิ์ดูตำแหน่ง' : 'ยังหาตำแหน่งไม่เจอ ลองใหม่ในที่โล่งนะ', 4000);
  if (current) current.urls.forEach(URL.revokeObjectURL);
  clearPois();
  current = { pin: null, photos: [], urls: [], help: true };
  body.innerHTML = `
    <div class="head"><div class="ttl"><div class="big" style="font-size:20px">${denied ? '🔒 แอปยังไม่ได้สิทธิ์ดูตำแหน่ง' : '📡 ยังหาตำแหน่งไม่เจอ'}</div></div>
      <button class="icon" data-act="close" aria-label="ปิด">✕</button></div>
    <div class="card hp" style="--c:#8fd3ff"><div>${denied ? '<b>เปิดบน iPhone แบบนี้</b>' : '<b>ลองแบบนี้</b>'}<ol>
      ${denied ? '' : '<li>ออกไปที่โล่งหรือใกล้หน้าต่าง แล้วกดลองใหม่</li>'}
      <li>เปิด <b style="font-size:inherit">การตั้งค่า</b> → ความเป็นส่วนตัวและความปลอดภัย → บริการหาตำแหน่งที่ตั้ง ให้เปิดอยู่</li>
      <li>ในหน้าเดียวกัน แตะ <b style="font-size:inherit">เว็บไซต์ Safari</b> → เลือก “ขณะใช้แอป” และเปิด “ตำแหน่งที่แม่นยำ”</li>
      <li>ปิดแอปนี้แล้วเปิดใหม่ ถ้า iPhone ถาม กดอนุญาต</li></ol>
      <div class="row"><button class="primary" data-act="aroundAgain">🔄 ลองใหม่</button></div></div></div>
    <p class="note">ระหว่างนี้ พิมพ์ชื่อย่านในช่องค้นหา หรือซูมแผนที่เข้าไปดูร้านได้เหมือนเดิม</p>`;
  showSheet();
}
$('#aroundChip').addEventListener('click', () => aroundNow());

/* ---------------- the small line under the search box: village · tambon · amphoe where we are now + temperature ---------------- */
const HERE_KEY = 'here-info', HERE_EVERY = 5 * 6e4;
let hereInfo = null, hereBusy = false, hereTried = 0, hereFresh = false; // hereInfo: { lat, lng, parts, all, wx, t }
try { hereInfo = JSON.parse(localStorage.getItem(HERE_KEY)); } catch { /* bad JSON */ }
function areaParts(a) { // smallest first
  const short = (s) => (s || '').replace(/^ตำบล\s*/, 'ต.').replace(/^อำเภอ\s*/, 'อ.').replace(/^จังหวัด\s*/, 'จ.');
  const uniq = (l) => l.filter((x, i) => x && l.indexOf(x) === i);
  const small = a.village || a.hamlet || a.neighbourhood;
  if (a.country_code === 'th') {
    // inside a city the tambon comes as city_district, and "municipality" is then a neighbour's name
    const tambon = [a.city_district, a.suburb, a.quarter].find((x) => /^(ตำบล|แขวง)/.test(x || '')) || (a.municipality ? `ตำบล${a.municipality.replace(/^ตำบล/, '')}` : a.town || '');
    const amphoe = a.county || [a.suburb, a.city_district].find((x) => /^เขต/.test(x || '')) || '';
    const prov = a.province || a.state || a.city || '';
    const near = uniq([small, tambon, amphoe].map(short));
    return { parts: near.length > 1 ? near : uniq([...near, short(prov)]), all: uniq([small, tambon, amphoe, prov]) };
  }
  const l = [small, a.quarter, a.suburb || a.city_district || a.borough, a.city || a.town || a.municipality || a.county];
  return { parts: uniq(l).slice(-3), all: uniq([...l, a.province || a.state, a.country]) };
}
const wxNow = (h) => (h?.wx && Date.now() - h.wx.t < 3 * 36e5 ? h.wx : null);
function paintHere() {
  const h = hereInfo, w = wxNow(h);
  $('#hereRow').classList.toggle('old', !!h && !hereFresh);
  const p = h ? h.parts : ['แตะดูว่าอยู่ที่ไหน']; // a long village name shrinks first, so the tambon and amphoe stay readable
  $('#hereChip').innerHTML = `📍&nbsp;<span class="s">${esc(p[0] || 'ยังไม่รู้ชื่อแถวนี้')}</span>${p.length > 1 ? `<span>&nbsp;· ${esc(p.slice(1).join(' · '))}</span>` : ''}`;
  $('#tempChip').classList.toggle('hidden', !w);
  if (w) $('#tempChip').textContent = `${wmo(w.code)[0]} ${Math.round(w.temp)}°`;
}
async function hereIs(lat, lng) { // called with every GPS fix the app gets
  here = { lat, lng };
  hereAt = Date.now();
  localStorage.setItem('here-on', '1');
  const old = hereInfo, moved = !old?.parts.length || distM(old.lat, old.lng, lat, lng) > 250;
  if (hereBusy || Date.now() - hereTried < 15000 || (hereFresh && !moved && Date.now() - old.t < HERE_EVERY)) return;
  hereBusy = true;
  hereTried = Date.now();
  const [ad, wx] = await Promise.allSettled([
    moved ? nomiQueued(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat.toFixed(5)}&lon=${lng.toFixed(5)}&zoom=18&accept-language=th,en`) : null,
    weatherAt(lat, lng)]);
  hereBusy = false;
  const v = wx.value, age = v ? Date.now() - (Date.parse(`${v.current.time}Z`) - v.utc_offset_seconds * 1000) : 0, dl = v?.daily;
  const c = v && age < 3 * 36e5 ? v.current : null, /* offline we may get an old copy: no temperature beats a wrong one */ far = old && distM(old.lat, old.lng, lat, lng) > 20000;
  const name = !moved ? { parts: old.parts, all: old.all } : ad.value?.address ? areaParts(ad.value.address) : { parts: [], all: [] };
  hereInfo = { lat, lng, ...name, t: Date.now(),
    wx: c ? { temp: c.temperature_2m, code: c.weather_code, min: dl.temperature_2m_min[0], max: dl.temperature_2m_max[0], rain: dl.precipitation_probability_max[0], t: Date.now() } : far ? null : wxNow(old) };
  hereFresh = true;
  localStorage.setItem(HERE_KEY, JSON.stringify(hereInfo));
  paintHere();
}
function findHere(quiet) { // a coarse fix is enough for a tambon and saves battery
  return new Promise((res) => {
    if (!navigator.geolocation) { if (!quiet) toast('เครื่องนี้หาตำแหน่งไม่ได้', 3000); return res(false); }
    navigator.geolocation.getCurrentPosition((p) => hereIs(p.coords.latitude, p.coords.longitude).then(() => res(true)),
      () => { if (!quiet) toast('หาตำแหน่งไม่ได้ ลองเปิดสิทธิ์ตำแหน่งให้แอปก่อนนะ', 4000); res(false); },
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 6e4 });
  });
}
async function tellHere() { // tap: the full address and today's weather
  if (!hereFresh) { toast('<span class="spin">📡</span> กำลังดูว่าอยู่ที่ไหน...', 0); if (!(await findHere(false)) && !hereInfo) return; }
  const h = hereInfo, w = wxNow(h);
  if (!h) return toast('', 1);
  toast(`📍 ${esc(h.all.join(' ')) || 'ยังไม่รู้ชื่อแถวนี้ (เน็ตไม่ดี?)'}${w ? `<br>${wmo(w.code)[0]} ${wmo(w.code)[1]} ${Math.round(w.temp)}° · วันนี้ ${Math.round(w.min)}–${Math.round(w.max)}° · ☔ ${w.rain ?? 0}%` : ''}
    <br><small>${hereFresh ? '' : 'ข้อมูลเดิม '}เมื่อ ${new Date(h.t).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })} น. · © OpenStreetMap, Open-Meteo</small>`, 6000);
}
$('#hereRow').addEventListener('click', tellHere);
paintHere();
(async () => { // only look by itself once we have been allowed to, so the first open doesn't start with a permission question
  let ok = localStorage.getItem('here-on') === '1';
  if (!ok) { try { ok = (await navigator.permissions.query({ name: 'geolocation' })).state === 'granted'; } catch { /* not supported */ } }
  if (ok) findHere(true);
  const again = () => { if (document.visibilityState === 'visible' && localStorage.getItem('here-on') === '1' && (!hereInfo || Date.now() - hereInfo.t > HERE_EVERY)) findHere(true); };
  document.addEventListener('visibilitychange', again);
  setInterval(again, HERE_EVERY);
})();

function openAround() {
  if (current) current.urls.forEach(URL.revokeObjectURL);
  clearPois();
  body.innerHTML = `
    <div class="head">
      <div class="ttl"><div class="big" style="font-size:20px">📡 รอบตัวตอนนี้</div>
        <div class="sub" id="aroundWhere">กำลังดูว่าอยู่แถวไหน...</div></div>
      <button class="icon" data-act="closeAround" aria-label="ปิด">✕</button>
    </div>
    <div id="aroundNext"></div>
    <div class="tabs" style="margin-top:10px">${AROUND.map((k) => `<button data-cat="${k}" style="--c:${CATS[k].color}">${CATS[k].icon} ${CATS[k].label}</button>`).join('')}</div>
    ${gmapsShortcuts(here.lat, here.lng)}
    <div class="tabs-title" id="aroundCount"></div>
    <div id="nearby"></div>
    <div class="row" style="margin-top:6px"><button class="primary" data-act="pinHere">📍 ปักหมุดตรงนี้</button>
      <button class="ghost" data-act="ghostHere">🎮 หาภูตตรงนี้</button></div>
    <p class="note">รายการอัปเดตเองเมื่อเดินไปได้ราว 300 ม. · ดาว รีวิว และราคา กดดูใน Google Maps</p>`;
  showSheet();
  sheet.classList.add('half');
  map.setPadding({ top: 0, left: 0, right: 0, bottom: Math.round(window.innerHeight * 0.42) }, { geolocateSource: true });
  refreshAround();
}

async function refreshAround() {
  if (!here) return;
  aroundFrom = { ...here };
  aroundLoadedAt = Date.now();
  // ~200 m grid: standing still or drifting a little reuses the cached list
  const g = (x) => (Math.round(x / 0.002) * 0.002).toFixed(3);
  const pin = { id: `here:${g(here.lat)},${g(here.lng)}`, lat: here.lat, lng: here.lng, area: '' };
  current = { pin, around: true, photos: [], urls: [] };
  try {
    const r = await cached(`rev-${pin.id}`, 864e5, () => reverseGeocode(pin.lat, pin.lng));
    pin.area = r.area; pin.cc = r.cc;
    if (current?.pin === pin && $('#aroundWhere')) $('#aroundWhere').textContent = `${flag(r.cc)} แถว ${[r.name, r.area].filter(Boolean).join(', ')}`;
  } catch { if ($('#aroundWhere')) $('#aroundWhere').textContent = 'ไม่รู้ชื่อย่าน (เน็ตไม่ดี?)'; }
  if (current?.pin !== pin) return;
  Plan.nextUp(pin).then((s) => { if (current?.pin === pin && $('#aroundNext')) $('#aroundNext').innerHTML = s; }).catch(() => {});
  selectCat(aroundCat);
}
const EXP_CATS = {
  food: ['🍜', 'กิน', '#ff5a7a'], transport: ['🚕', 'เดินทาง', '#ffb800'], stay: ['🛏️', 'ที่พัก', '#8a6bff'],
  shop: ['🛍️', 'ช้อป', '#3aa0ff'], fun: ['🎟️', 'เที่ยว', '#2bb673'], other: ['✨', 'อื่นๆ', '#c9b6ff'],
};
const catsOf = (plan) => ({ ...EXP_CATS, ...Object.fromEntries((plan?.cats || []).map((c) => [c.id, [c.ic, c.name, c.c]])) }); // the six, and the owner's own for this trip
const fmtMoney = (n, code) => `${n.toLocaleString('th-TH', { maximumFractionDigits: 2 })} ${code}`;

async function renderExpenses() {
  if (!current?.pin) return;
  const pinId = current.pin.id;
  const list = await expensesOf(pinId);
  // entries saved with no internet get their baht value once rates are available
  for (const x of list) {
    if (x.thb == null && (x.thb = await toBaht(x.amount, x.currency)) != null) await dbPut('expenses', x);
  }
  if (current?.pin?.id !== pinId || !$('#expList')) return;
  const total = list.reduce((s, x) => s + (x.thb || 0), 0), plan = current.pin.tripId && (await dbGet('trips', current.pin.tripId))?.plan, CAT = catsOf(plan), who = (x) => plan?.crew?.find((c) => c.id === x.by)?.name;
  if (current?.pin?.id !== pinId || !$('#expList')) return;
  $('#expTotal').textContent = list.length ? `รวม ${baht(total)}` : '';
  $('#expList').innerHTML = list.map((x) => `
    <div class="exp-row">
      <span class="exp-ic" style="--c:${CAT[x.cat]?.[2] || '#c9b6ff'}">${esc(CAT[x.cat]?.[0] || '✨')}</span>
      <div class="exp-txt"><b>${esc(fmtMoney(x.amount, x.currency))}</b>${x.currency !== 'THB' ? ` <span class="muted">≈ ${baht(x.thb)}</span>` : ''}
        <div class="muted">${esc([x.note || CAT[x.cat]?.[1] || '', who(x) && `${who(x)} จ่าย`].filter(Boolean).join(' · '))}</div></div>
      <button class="icon sm" data-delexp="${x.id}" aria-label="ลบรายการ">✕</button>
    </div>`).join('') || '<div class="muted" style="margin-top:8px">ยังไม่ได้จด — จดไว้จะได้รู้ว่าทริปนี้ใช้ไปเท่าไหร่</div>';
}
async function addExpense() {
  const amount = parseFloat($('#expAmt').value);
  if (!(amount > 0)) { toast('ใส่จำนวนเงินก่อนนะ'); $('#expAmt').focus(); return; }
  const currency = $('#expCur').value;
  const x = {
    id: uid(), pinId: current.pin.id, created: Date.now(), amount, currency,
    cat: body.querySelector('input[name=expCat]:checked')?.value || 'other',
    note: $('#expNote').value.trim(), by: $('#expBy')?.value || '', thb: await toBaht(amount, currency),
  };
  await dbPut('expenses', x);
  $('#expAmt').value = '';
  $('#expNote').value = '';
  renderExpenses();
  toast(x.thb == null ? 'จดแล้ว ✓ (ยังแปลงเป็นบาทไม่ได้เพราะไม่มีเน็ต)' : `จดแล้ว ${baht(x.thb)} ✓`, 1800);
}
async function deleteExpense(id) {
  if (!confirm('ลบรายการนี้?')) return;
  await dbDel('expenses', id);
  renderExpenses();
}

/* ---------------- local phrases with voice ---------------- */
const PHRASES = ['สวัสดี', 'ขอบคุณ', 'ขอโทษ / ขอทางหน่อย', 'ห้องน้ำอยู่ที่ไหน?', 'อันนี้เท่าไหร่?', 'เอาอันนี้', 'ไม่เผ็ดนะ',
  'อร่อยมาก!', 'เช็คบิลด้วย', 'ไปที่นี่ยังไง? (ชี้แผนที่)', 'ไม่เข้าใจ', 'ช่วยด้วย!'];
const LANGS = {
  ja: { name: 'ญี่ปุ่น', flag: '🇯🇵', tts: 'ja-JP', p: ['こんにちは', 'ありがとうございます', 'すみません', 'トイレはどこですか？', 'これはいくらですか？', 'これをください', '辛くしないでください', 'とてもおいしいです！', 'お会計お願いします', 'ここへはどう行けばいいですか？', 'わかりません', '助けて！'] },
  ko: { name: 'เกาหลี', flag: '🇰🇷', tts: 'ko-KR', p: ['안녕하세요', '감사합니다', '실례합니다', '화장실이 어디예요?', '이거 얼마예요?', '이거 주세요', '안 맵게 해 주세요', '정말 맛있어요!', '계산해 주세요', '여기 어떻게 가요?', '이해가 안 돼요', '도와주세요!'] },
  zh: { name: 'จีน', flag: '🇨🇳', tts: 'zh-CN', p: ['你好', '谢谢', '不好意思', '洗手间在哪里？', '这个多少钱？', '我要这个', '请不要辣', '非常好吃！', '买单', '这里怎么走？', '我听不懂', '救命！'] },
  zhtw: { name: 'จีน (ไต้หวัน)', flag: '🇹🇼', tts: 'zh-TW', p: ['你好', '謝謝', '不好意思', '洗手間在哪裡？', '這個多少錢？', '我要這個', '請不要辣', '非常好吃！', '買單', '這裡怎麼走？', '我聽不懂', '救命！'] },
  yue: { name: 'กวางตุ้ง (ฮ่องกง)', flag: '🇭🇰', tts: 'zh-HK', p: ['你好', '多謝', '唔好意思', '洗手間喺邊度？', '呢個幾多錢？', '我要呢個', '唔要辣', '好好食！', '埋單', '點去呢度？', '我唔明', '救命！'] },
  vi: { name: 'เวียดนาม', flag: '🇻🇳', tts: 'vi-VN', p: ['Xin chào', 'Cảm ơn', 'Xin lỗi', 'Nhà vệ sinh ở đâu?', 'Cái này bao nhiêu tiền?', 'Cho tôi cái này', 'Đừng cho cay nhé', 'Ngon quá!', 'Tính tiền giúp tôi', 'Đi đến đây thế nào?', 'Tôi không hiểu', 'Cứu tôi với!'] },
  en: { name: 'อังกฤษ', flag: '🇬🇧', tts: 'en-US', p: ['Hello', 'Thank you', 'Excuse me', 'Where is the toilet?', 'How much is this?', "I'll take this one, please", 'Not spicy, please', "It's delicious!", 'The bill, please', 'How do I get here?', "I don't understand", 'Help!'] },
  fr: { name: 'ฝรั่งเศส', flag: '🇫🇷', tts: 'fr-FR', p: ['Bonjour', 'Merci', 'Excusez-moi', 'Où sont les toilettes ?', "C'est combien ?", 'Je prends celui-ci', "Pas épicé, s'il vous plaît", "C'est délicieux !", "L'addition, s'il vous plaît", 'Comment aller ici ?', 'Je ne comprends pas', 'Au secours !'] },
  de: { name: 'เยอรมัน', flag: '🇩🇪', tts: 'de-DE', p: ['Hallo', 'Danke', 'Entschuldigung', 'Wo ist die Toilette?', 'Wie viel kostet das?', 'Ich nehme das', 'Bitte nicht scharf', 'Sehr lecker!', 'Die Rechnung, bitte', 'Wie komme ich hierhin?', 'Ich verstehe nicht', 'Hilfe!'] },
  it: { name: 'อิตาลี', flag: '🇮🇹', tts: 'it-IT', p: ['Buongiorno', 'Grazie', 'Mi scusi', "Dov'è il bagno?", 'Quanto costa?', 'Prendo questo', 'Non piccante, per favore', 'Buonissimo!', 'Il conto, per favore', 'Come arrivo qui?', 'Non capisco', 'Aiuto!'] },
  es: { name: 'สเปน', flag: '🇪🇸', tts: 'es-ES', p: ['Hola', 'Gracias', 'Disculpe', '¿Dónde está el baño?', '¿Cuánto cuesta esto?', 'Me llevo este', 'Sin picante, por favor', '¡Está delicioso!', 'La cuenta, por favor', '¿Cómo llego aquí?', 'No entiendo', '¡Ayuda!'] },
  id: { name: 'อินโดนีเซีย', flag: '🇮🇩', tts: 'id-ID', p: ['Halo', 'Terima kasih', 'Permisi', 'Di mana toilet?', 'Berapa harganya?', 'Saya mau yang ini', 'Tidak pedas, ya', 'Enak sekali!', 'Minta bonnya', 'Bagaimana cara ke sini?', 'Saya tidak mengerti', 'Tolong!'] },
  ms: { name: 'มาเลย์', flag: '🇲🇾', tts: 'ms-MY', p: ['Helo', 'Terima kasih', 'Maafkan saya', 'Tandas di mana?', 'Berapa harga ini?', 'Saya mahu yang ini', 'Tak nak pedas', 'Sedap sangat!', 'Minta bil', 'Macam mana nak ke sini?', 'Saya tak faham', 'Tolong!'] },
};
const CC_LANG = {
  JP: 'ja', KR: 'ko', CN: 'zh', TW: 'zhtw', HK: 'yue', MO: 'yue', VN: 'vi', FR: 'fr', BE: 'fr', MC: 'fr', LU: 'fr',
  DE: 'de', AT: 'de', CH: 'de', LI: 'de', IT: 'it', SM: 'it', VA: 'it', ES: 'es', MX: 'es', AR: 'es', CL: 'es', PE: 'es',
  CO: 'es', CU: 'es', EC: 'es', ID: 'id', MY: 'ms', BN: 'ms',
};
const langFor = (cc) => (cc === 'TH' ? null : LANGS[CC_LANG[cc] || 'en']);

function openPhrases(lang, backPin) {
  lang = lang || LANGS.en;
  if (current) current.urls.forEach(URL.revokeObjectURL);
  clearPois();
  current = { pin: null, photos: [], urls: [], backPin, lang };
  body.innerHTML = `
    <div class="head">
      <button class="icon" data-act="back" aria-label="กลับ">‹</button>
      <div class="ttl"><div class="big" style="font-size:21px">🗣️ ประโยคใช้บ่อย</div>
        <div class="sub">แตะ 🔊 ฟังเสียง · แตะข้อความเพื่อขยายให้คนท้องถิ่นดู</div></div>
      <button class="icon" data-act="close" aria-label="ปิด">✕</button>
    </div>
    <select id="langPick" class="lang-pick">${Object.entries(LANGS).map(([k, l]) => `<option value="${k}" ${l === lang ? 'selected' : ''}>${l.flag} ภาษา${l.name}</option>`).join('')}</select>
    ${PHRASES.map((th, i) => `
      <div class="phrase">
        <div class="ph-main"><div class="ph-th">${th}</div>
          <button class="ph-for" data-big="${i}" lang="${lang.tts}">${esc(lang.p[i])}</button></div>
        <button class="say" data-say="${i}" aria-label="ฟังเสียง">🔊</button>
      </div>`).join('')}
    ${'speechSynthesis' in window ? '<p class="note">ถ้าไม่มีเสียง ให้เปิดเสียงมือถือ (ปิดโหมดเงียบ) ก่อนนะ</p>' : '<p class="note">เครื่องนี้ไม่รองรับเสียงอ่าน แต่โชว์ข้อความให้ดูได้</p>'}`;
  showSheet();
  body.scrollTop = 0;
}
function speak(i) {
  const l = current?.lang;
  if (!l || !('speechSynthesis' in window)) { toast('เครื่องนี้เล่นเสียงไม่ได้'); return; }
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(l.p[i]);
  u.lang = l.tts;
  u.rate = 0.85;
  const voices = speechSynthesis.getVoices(), want = l.tts.toLowerCase();
  const v = voices.find((x) => x.lang.replace('_', '-').toLowerCase() === want) || voices.find((x) => x.lang.toLowerCase().startsWith(want.slice(0, 2)));
  if (v) u.voice = v;
  speechSynthesis.speak(u);
}
function showBig(i) {
  const l = current?.lang;
  if (!l) return;
  const el = $('#bigText');
  el.innerHTML = `<div class="bt-for" lang="${l.tts}">${esc(l.p[i])}</div><div class="bt-th">${PHRASES[i]}</div><div class="note">แตะเพื่อปิด</div>`;
  el.classList.remove('hidden');
  speak(i);
}
$('#bigText').addEventListener('click', () => $('#bigText').classList.add('hidden'));

/* ---------------- trips: trip book + route on the globe ---------------- */
async function newTrip() {
  const name = prompt('ตั้งชื่อทริป เช่น "ญี่ปุ่น ธ.ค. 69"');
  if (!name || !name.trim()) return null;
  const t = { id: uid(), name: name.trim(), created: Date.now() };
  await dbPut('trips', t);
  activeTrip.set(t.id);
  updateCount();
  toast(`เริ่มทริป “${esc(t.name)}” แล้ว ✈️ หมุดใหม่จะเข้าทริปนี้`, 2800);
  return t.id;
}
async function renameTrip(id) {
  const t = await dbGet('trips', id);
  const name = prompt('ชื่อทริป', t.name);
  if (!name || !name.trim()) return;
  t.name = name.trim();
  await dbPut('trips', t);
  updateCount();
  openList();
}
async function deleteTrip(id) {
  const t = await dbGet('trips', id);
  const waiting = (await Promise.all((t.plan?.places || []).filter((x) => !x.pinId).map((x) => photosOf(`place:${x.id}`)))).flat(); // put on a place that never became a pin
  if (!confirm(`ลบทริป “${t.name}”? (แพลน การจอง งบ และเช็คลิสต์ของทริปนี้จะหายไป${waiting.length ? ` รวมทั้งรูป ${waiting.length} รูปที่ใส่ในแผนแต่ยังไม่ได้ปักหมุด` : ''} ส่วนหมุด รูป และค่าใช้จ่ายในหมุดยังอยู่)`)) return;
  for (const ph of waiting) await dbDel('photos', ph.id);
  for (const p of await dbAll('pins')) if (p.tripId === id) { p.tripId = ''; await dbPut('pins', p); }
  await dbDel('trips', id);
  if (activeTrip.get() === id) activeTrip.set('');
  updateCount();
  openList();
}

function clearRoute() {
  Nav.close();
  for (const l of ['route', 'route-casing']) if (map.getLayer(l)) map.removeLayer(l);
  if (map.getSource('route')) map.removeSource('route');
  $('#routeChip').classList.add('hidden');
}
async function showRoute(tripId) {
  const pins = (await dbAll('pins')).filter((p) => (p.tripId || '') === tripId).sort((a, b) => a.created - b.created);
  if (!pins.length) { toast('ทริปนี้ยังไม่มีหมุด'); return; }
  const trip = tripId ? await dbGet('trips', tripId) : null;
  const coords = pins.map((p) => [p.lng, p.lat]);
  clearRoute();
  map.addSource('route', { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: coords } } });
  const layout = { 'line-cap': 'round', 'line-join': 'round' };
  map.addLayer({ id: 'route-casing', type: 'line', source: 'route', layout, paint: { 'line-color': '#2b2140', 'line-width': 8 } });
  map.addLayer({ id: 'route', type: 'line', source: 'route', layout, paint: { 'line-color': '#ffd84d', 'line-width': 4, 'line-dasharray': [1.2, 1.4] } });
  closeSheet();
  stopSpin();
  if (coords.length === 1) map.flyTo({ center: coords[0], zoom: 12 });
  else {
    const b = coords.reduce((acc, c) => acc.extend(c), new maplibregl.LngLatBounds(coords[0], coords[0]));
    map.fitBounds(b, { padding: { top: 90, bottom: 205, left: 50, right: 50 }, maxZoom: 14, duration: 2000 });
  }
  $('#routeChip').innerHTML = `🗺️ ${esc(trip ? trip.name : 'หมุดนอกทริป')} · ${pins.length} ที่ <b>✕</b>`;
  $('#routeChip').classList.remove('hidden');
}
$('#routeChip').addEventListener('click', clearRoute);

/* ---------------- trip book (all pins, grouped by trip) + backup ---------------- */
let listView = ''; // '' = everything, 'next' or 'last' = one of the two trip buttons
$('#btnList').addEventListener('click', () => openList(''));
$('#btnNext').addEventListener('click', () => openList('next'));
$('#btnLast').addEventListener('click', () => openList('last'));
$('#btnGame').addEventListener('click', () => { stopSpin(); Game.open(); });
async function openList(view = listView) {
  listView = view;
  stopSpin();
  if (current) current.urls.forEach(URL.revokeObjectURL);
  clearPois();
  current = { pin: null, photos: [], urls: [] };
  const pins = (await dbAll('pins')).sort((a, b) => b.created - a.created);
  const trips = await dbAll('trips'), { next, last } = splitTrips(trips);
  const expenses = await dbAll('expenses');
  const active = activeTrip.get();

  const pinRow = async (p) => {
    const ph = await photosOf(p.id);
    let th = '📍';
    if (ph[0]) { const u = URL.createObjectURL(ph[0].thumb); current.urls.push(u); th = `<img src="${u}" alt="">`; }
    return `<button class="pinrow" data-pin="${p.id}">
      <div class="th">${th}</div>
      <div><div class="nm">${esc(p.name)}</div>
      <div class="sub">${flag(p.cc)} ${esc([p.area, p.country].filter(Boolean).join(', '))} · ${fmtDate(p.created)} · ${ph.length} รูป</div></div>
    </button>`;
  };
  const moneyOf = (ps, plan) => { // same total as the budget tab: pins + bookings + costs typed in the plan
    const ids = new Set(ps.map((p) => p.id));
    const by = {};
    let total = 0;
    const planned = [...(plan?.books || []).map((b) => ({ cat: b.type === 'stay' ? 'stay' : 'transport', thb: b.thb })), ...(plan?.costs || [])];
    for (const x of [...expenses.filter((e) => ids.has(e.pinId)), ...planned]) if (x.thb > 0) { by[x.cat] = (by[x.cat] || 0) + x.thb; total += x.thb; }
    if (!total) return '<div class="muted">ยังไม่ได้จดค่าใช้จ่าย</div>';
    const cats = Object.entries(by).sort((a, b) => b[1] - a[1]);
    return `<div><b>${planned.length ? 'ใช้และจองไว้' : 'ใช้ไป'} ${baht(total)}</b></div>
      <div class="bar">${cats.map(([k, v]) => `<span style="width:${(v / total) * 100}%;background:${EXP_CATS[k]?.[2] || '#ccc'}"></span>`).join('')}</div>
      <div class="legend">${cats.map(([k, v]) => `${EXP_CATS[k]?.[0] || '✨'} ${baht(v)}`).join(' · ')}</div>`;
  };
  const tripCard = async (t, ps) => {
    const cc = [...new Set(ps.map((p) => p.cc).filter(Boolean))];
    const day = (s) => fmtDate(Date.parse(`${s}T00:00`));
    const dates = t?.plan?.start ? `${day(t.plan.start)} – ${day(t.plan.end)}` : ps.length ? `${fmtDate(ps[ps.length - 1].created)} – ${fmtDate(ps[0].created)}` : 'ยังไม่มีหมุด';
    const isActive = t && t.id === active;
    return `<div class="trip ${isActive ? 'on' : ''}">
      <div class="trip-head">
        <div class="ttl"><div class="nm">${t ? '📖 ' + esc(t.name) + (Game.tripStar(t.id) ? ' ⭐' : '') : '📍 หมุดที่ไม่อยู่ในทริป'}${t ? ` <span class="tag">${tripWhen(t)}</span>` : ''}</div>
          <div class="sub">${dates} · ${ps.length} ที่ ${cc.map(flag).join('')}</div></div>
        ${t ? `<button class="icon sm" data-renametrip="${t.id}" aria-label="แก้ชื่อทริป">✏️</button>` : ''}
      </div>
      <div class="trip-money">${moneyOf(ps, t?.plan)}</div>
      ${t && !t.plan?.end ? '<p class="note">ใส่วันไป–กลับในแพลน แล้วพอเที่ยวจบ ทริปจะย้ายไป Last Trip เอง</p>' : ''}
      ${t ? `<button class="primary pl-open" data-plan="${t.id}">🧳 เปิดแพลนทริป</button>` : ''}
      <div class="row">
        ${ps.length ? `<button class="chip" data-route="${t ? t.id : ''}">🗺️ ดูเส้นทางบนลูกโลก</button>` : ''}
        ${isActive ? '<span class="tag">✓ หมุดใหม่เข้าทริปนี้</span>' : ''}
        ${t && !isActive ? `<button class="chip" data-usetrip="${t.id}">📍 ปักหมุดใหม่เข้าทริปนี้</button>` : ''}
        ${t ? `<button class="chip" data-deltrip="${t.id}" aria-label="ลบทริป">🗑️</button>` : ''}
      </div>
      <details ${isActive ? 'open' : ''}><summary>ดูหมุดในทริป (${ps.length})</summary>${(await Promise.all(ps.map(pinRow))).join('')}</details>
    </div>`;
  };

  const cardsOf = async (l) => (await Promise.all(l.map((t) => tripCard(t, pins.filter((p) => p.tripId === t.id))))).join('');
  if (view) {
    const list = view === 'next' ? next : last;
    body.innerHTML = `
      <div class="head"><div class="ttl"><div class="big" style="font-size:21px">${view === 'next' ? '✈️ Next Trip' : '📖 Last Trip'}</div>
        <div class="sub">${view === 'next' ? 'ทริปที่กำลังเที่ยวและกำลังวางแผน' : 'ทริปที่เที่ยวจบแล้ว'}${list.length ? ` · ${list.length} ทริป` : ''}</div></div>
        <button class="icon" data-act="close" aria-label="ปิด">✕</button></div>
      <div class="row" style="margin:10px 0 12px">${view === 'next' ? '<button class="primary" data-act="newTrip">✈️ เริ่มทริปใหม่</button><button class="ghost" data-act="pasteTrip">📥 วางลิงก์ทริปจากเพื่อน</button>' : ''}</div>
      ${await cardsOf(list) || `<p class="muted">${view === 'next' ? 'ยังไม่มีทริปที่จะไป กด ✈️ เริ่มทริปใหม่ ได้เลย' : 'ยังไม่มีทริปที่จบ พอเลยวันกลับไป 1 วัน ทริปจะย้ายมาอยู่ตรงนี้เอง'}</p>`}`;
    return showSheet();
  }
  const cards = [];
  if (next.length) cards.push('<h3>✈️ Next Trip</h3>', await cardsOf(next));
  if (last.length) cards.push('<h3>📖 Last Trip</h3>', await cardsOf(last));
  const loose = pins.filter((p) => !p.tripId || !trips.some((t) => t.id === p.tripId));
  if (loose.length) cards.push(await tripCard(null, loose));
  const countries = new Set(pins.map((p) => p.cc).filter(Boolean));
  body.innerHTML = `
    <div class="head"><div class="ttl"><div class="big" style="font-size:21px">📚 สมุดทริป</div>
      <div class="sub">${trips.length} ทริป · ${pins.length} ที่ · ${countries.size} ประเทศ ${[...countries].map(flag).join('')}</div>
      ${visited.stats.areas ? `<div class="sub">🩷 ระบายแล้ว ${visited.stats.areas} ตำบล/ย่าน ใน ${visited.stats.countries} ประเทศ</div>` : ''}</div>
      <button class="icon" data-act="close" aria-label="ปิด">✕</button></div>
    <div class="row" style="margin:10px 0 12px">
      <button class="primary" data-act="newTrip">✈️ เริ่มทริปใหม่</button>
      <button class="ghost" data-act="pasteTrip">📥 วางลิงก์ทริปจากเพื่อน</button>
      <button class="ghost" data-act="phrases">🗣️ ประโยคภาษาต่างๆ</button>
    </div>
    ${cards.join('') || '<p class="muted">ยังไม่มีหมุด — กด 📍 ปักหมุดที่ฉันอยู่ ได้เลย</p>'}
    <h3>💾 สำรองข้อมูล</h3>
    <p class="muted" style="margin-top:0">รูปและหมุดเก็บอยู่ในเครื่องนี้เท่านั้น สำรองเก็บไว้บ้างนะ (เช่นอัปไฟล์ขึ้น Google Drive)</p>
    <div class="row"><button class="chip" data-act="export">⬇️ สำรองข้อมูลเป็นไฟล์</button>
    <button class="chip" data-act="import">⬆️ กู้คืนจากไฟล์</button></div>
    <input type="file" id="importFile" accept=".json,application/json" hidden>
    <p class="note">แอปเวอร์ชัน ${APP_VER} <button class="chip" data-act="update">🔄 เช็กอัปเดต</button></p>`;
  showSheet();
}

const blobToDataURL = (b) => new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(b); });
async function exportAll() {
  toast('<span class="spin">💾</span> กำลังเตรียมไฟล์...', 0);
  const pins = await dbAll('pins');
  const photos = await Promise.all((await dbAll('photos')).map(async (p) => ({ ...p, blob: await blobToDataURL(p.blob), thumb: await blobToDataURL(p.thumb) })));
  const file = new Blob([JSON.stringify({
    app: 'travel-pins', v: 2, exported: Date.now(), pins, photos,
    expenses: await dbAll('expenses'), trips: await dbAll('trips'), game: Game.exportData(),
  })], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = `trip-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  toast('สำรองข้อมูลแล้ว ✓');
}
async function importAll(file) {
  try {
    const data = JSON.parse(await file.text());
    if (data.app !== 'travel-pins') throw new Error('bad file');
    toast('<span class="spin">💾</span> กำลังกู้คืน...', 0);
    for (const p of data.pins) await dbPut('pins', p);
    for (const t of data.trips || []) await dbPut('trips', t);
    for (const x of data.expenses || []) await dbPut('expenses', x);
    if (data.game) Game.importData(data.game);
    for (const ph of data.photos) {
      await dbPut('photos', { ...ph, blob: await (await fetch(ph.blob)).blob(), thumb: await (await fetch(ph.thumb)).blob() });
    }
    for (const p of data.pins) await addPinMarker(p);
    updateCount();
    toast(`กู้คืนแล้ว ${data.pins.length} หมุด ${data.photos.length} รูป ✓`);
    openList('');
  } catch {
    toast('ไฟล์นี้ใช้กู้คืนไม่ได้', 3000);
  }
}

/* ---------------- visited areas: colour the sub-district / neighbourhood (and country) of every pin with photos ---------------- */
const photoCount = (pinId) => done(store('photos').index('pinId').count(pinId));
const EMPTY_FC = { type: 'FeatureCollection', features: [] };
let visited = { areas: EMPTY_FC, countries: EMPTY_FC, stats: { areas: 0, countries: 0 } };

async function reversePoly(lat, lng, zoom, threshold) {
  const j = await nomiQueued(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=${zoom}&polygon_geojson=1&polygon_threshold=${threshold}&namedetails=1&accept-language=th,en`);
  if (!j || !/Polygon/.test(j.geojson?.type || '')) return null;
  const n = j.namedetails || {};
  return { id: `${j.osm_type}${j.osm_id}`, name: n['name:th'] || n['name:en'] || j.name || '', level: j.addresstype, cc: (j.address?.country_code || '').toUpperCase(), geom: j.geojson };
}
// smallest boundary Nominatim has here: ตำบล/แขวง in Thailand, chome/ward in Japan... (Thai หมู่บ้าน rarely have one)
async function fetchArea(lat, lng) {
  for (const z of [14, 12, 10]) { const a = await reversePoly(lat, lng, z, 0.0002); if (a) return a; }
  return null;
}

let markBusy = Promise.resolve();
function markVisited(pin) {
  markBusy = markBusy.then(() => markVisitedNow(pin)).catch(() => {});
  return markBusy;
}
async function markVisitedNow(pin) {
  pin = await dbGet('pins', pin.id);
  if (!pin || !(await photoCount(pin.id))) return;
  let changed = false;
  if (!pin.areaId || !(await dbGet('areas', pin.areaId))) { // none yet, or restored from a backup without boundaries
    const a = await fetchArea(pin.lat, pin.lng);
    if (!a) return;
    if (!(await dbGet('areas', a.id))) await dbPut('areas', a);
    if (!(pin = await dbGet('pins', pin.id))) return; // that took a while: keep what was written meanwhile
    pin.areaId = a.id;
    pin.cc = pin.cc || a.cc;
    await dbPut('pins', pin);
    changed = true;
  }
  if (pin.cc && !(await dbGet('areas', `cc:${pin.cc}`))) {
    const c = await reversePoly(pin.lat, pin.lng, 3, 0.01);
    if (c) { await dbPut('areas', { ...c, id: `cc:${pin.cc}`, level: 'country' }); changed = true; }
  }
  if (changed) refreshVisited();
}

async function refreshVisited() {
  const pins = await dbAll('pins');
  const byArea = new Map(), ccs = new Set();
  for (const p of pins) {
    if (!(await photoCount(p.id))) continue;
    if (p.areaId) byArea.set(p.areaId, (byArea.get(p.areaId) || 0) + 1);
    if (p.cc) ccs.add(p.cc);
  }
  const feats = [];
  for (const [id, n] of byArea) {
    const a = await dbGet('areas', id);
    if (a) feats.push({ type: 'Feature', geometry: a.geom, properties: { name: a.name, pins: n } });
  }
  const cfeats = [];
  for (const cc of ccs) {
    const a = await dbGet('areas', `cc:${cc}`);
    if (a) cfeats.push({ type: 'Feature', geometry: a.geom, properties: { name: a.name, cc } });
  }
  visited = { areas: { type: 'FeatureCollection', features: feats }, countries: { type: 'FeatureCollection', features: cfeats }, stats: { areas: byArea.size, countries: ccs.size } };
  map.getSource('visited')?.setData(visited.areas);
  map.getSource('visited-cc')?.setData(visited.countries);
}

function addVisitedLayers() {
  if (map.getSource('visited')) return;
  const firstLabel = map.getStyle().layers.find((l) => l.type === 'symbol')?.id;
  map.addSource('visited', { type: 'geojson', data: visited.areas });
  map.addSource('visited-cc', { type: 'geojson', data: visited.countries });
  // countries: warm wash on the globe, fading out as you zoom into a city
  map.addLayer({ id: 'visited-cc-fill', type: 'fill', source: 'visited-cc', maxzoom: 9,
    paint: { 'fill-color': '#ffb020', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 1, 0.45, 5, 0.3, 8, 0] } }, firstLabel);
  map.addLayer({ id: 'visited-cc-line', type: 'line', source: 'visited-cc', maxzoom: 9,
    paint: { 'line-color': '#e07a00', 'line-width': 1.5, 'line-opacity': ['interpolate', ['linear'], ['zoom'], 5, 0.9, 8, 0] } }, firstLabel);
  // sub-districts / neighbourhoods: pink sticker fill with dashed outline
  map.addLayer({ id: 'visited-fill', type: 'fill', source: 'visited', minzoom: 5,
    paint: { 'fill-color': '#ff5a9a', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 5, 0.55, 12, 0.28, 16, 0.14] } }, firstLabel);
  map.addLayer({ id: 'visited-line', type: 'line', source: 'visited', minzoom: 5,
    paint: { 'line-color': '#c2185b', 'line-width': ['interpolate', ['linear'], ['zoom'], 6, 1, 14, 2.5], 'line-dasharray': [2, 1.5] } }, firstLabel);
}
map.on('click', 'visited-fill', (e) => {
  if (map.queryRenderedFeatures(e.point, { layers: ['places', 'shops', 'shops-dot'].filter((l) => map.getLayer(l)) }).length) return; // a shop icon wins
  const f = e.features?.[0];
  if (!f) return;
  new maplibregl.Popup({ offset: 6, closeButton: false }).setLngLat(e.lngLat)
    .setHTML(`<div class="pop"><div class="pop-nm">🩷 เคยมาแล้ว</div><div class="pop-meta">${esc(f.properties.name)} · ${f.properties.pins} หมุด</div></div>`).addTo(map);
});

/* ---------------- start ---------------- */
(async function start() {
  db = await openDB();
  navigator.storage?.persist?.(); // ask the browser not to clear our photos
  const pins = (await dbAll('pins')).sort((a, b) => b.created - a.created);
  for (const p of pins) await addPinMarker(p);
  updateCount();
  if (pins[0]) map.jumpTo({ center: [pins[0].lng, pins[0].lat] });
  // opened by "Share → เที่ยวไปตามตะวัน" from Google Maps (manifest share_target)
  const sp = new URLSearchParams(location.search);
  const shared = ['title', 'text', 'url'].map((k) => sp.get(k)).filter(Boolean).join('\n');
  let ask = null;
  try { ask = JSON.parse(localStorage.getItem(ASK_KEY)); } catch { /* bad JSON */ }
  if (shared) {
    history.replaceState(null, '', location.pathname);
    pinFromShared(shared);
  } else if (ask && Date.now() - ask.t < 20 * 60e3) { // the phone closed us while we were copying from Google Maps
    askPlaceName(ask.lat, ask.lng, ask.acc, { name: ask.name, back: true });
  } else map.once('load', () => requestAnimationFrame(spin));
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {});
  await refreshVisited();
  // colour older pins too (one boundary lookup per second in the background)
  for (const p of pins) {
    if (!p.country) fillPin(p).catch(() => {}); // pinned with no signal
    if (!p.areaId || !(await dbGet('areas', p.areaId)) || (p.cc && !(await dbGet('areas', `cc:${p.cc}`)))) markVisited(p);
  }
})();
