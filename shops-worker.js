/* Runs in the background: builds one light "all places" map tile (zoom 14) out of two free sources,
   Overture Maps places (Meta, Microsoft, Foursquare...: many more shops) and OpenStreetMap (OpenFreeMap tiles),
   without duplicates. Results are kept on the phone, so an area that was opened once also works offline. */
'use strict';
const Z = 14, EXT = 4096, KEEP_DAYS = 40, MAX_SAVED = 80, STORE = 'shops-v1';
const BUCKET = 'https://overturemaps-extras-us-west-2.s3.amazonaws.com/';
let cfg = { kinds: {}, hide: [], labels: {} };

// Overture category | our icon kind | Thai label. The most specific category that is listed here wins.
const CAT = Object.fromEntries(`food_and_drink|restaurant|ร้านอาหาร
restaurant|restaurant|ร้านอาหาร
thai_restaurant|restaurant|ร้านอาหารไทย
japanese_restaurant|restaurant|อาหารญี่ปุ่น
sushi_restaurant|restaurant|ซูชิ
ramen_restaurant|restaurant|ราเมน
korean_restaurant|restaurant|อาหารเกาหลี
chinese_restaurant|restaurant|อาหารจีน
vietnamese_restaurant|restaurant|อาหารเวียดนาม
indian_restaurant|restaurant|อาหารอินเดีย
italian_restaurant|restaurant|อาหารอิตาเลียน
european_restaurant|restaurant|อาหารยุโรป
seafood_restaurant|restaurant|ซีฟู้ด
meat_restaurant|restaurant|ปิ้งย่าง/เนื้อ
barbecue_restaurant|restaurant|ปิ้งย่าง
steakhouse|restaurant|สเต๊ก
buffet_restaurant|restaurant|บุฟเฟต์
noodle_restaurant|restaurant|ร้านเส้น/ก๋วยเตี๋ยว
pizza_restaurant|fast_food|พิซซ่า
breakfast_and_brunch_restaurant|cafe|อาหารเช้า/บรันช์
fast_food_restaurant|fast_food|ฟาสต์ฟู้ด
burger_restaurant|fast_food|เบอร์เกอร์
food_truck_stand|restaurant|ร้านริมทาง/ฟู้ดทรัค
food_court|food_court|ศูนย์อาหาร
cafe|cafe|คาเฟ่
non_alcoholic_beverage_venue|cafe|ร้านเครื่องดื่ม
coffee_shop|cafe|ร้านกาแฟ
tea_room|cafe|ร้านชา
bubble_tea_shop|cafe|ชานมไข่มุก
bakery|bakery|เบเกอรี่
dessert_shop|ice_cream|ร้านของหวาน
ice_cream_shop|ice_cream|ไอศกรีม
alcoholic_beverage_venue|bar|บาร์
bar|bar|บาร์
nightlife_venue|bar|ที่เที่ยวกลางคืน
shopping|shop|ร้านค้า
fashion_and_apparel_store|clothing_store|ร้านเสื้อผ้า/แฟชั่น
jewelry_store|shop|ร้านเครื่องประดับ
electronics_store|shop|ร้านเครื่องใช้ไฟฟ้า/มือถือ
hardware_home_and_garden_store|shop|ร้านของใช้ในบ้าน/วัสดุ
souvenir_store|shop|ร้านของฝาก
books_music_and_video_store|shop|ร้านหนังสือ/เพลง
pharmacy_and_drug_store|pharmacy|ร้านขายยา
pharmacy|pharmacy|ร้านขายยา
convenience_store|convenience|ร้านสะดวกซื้อ
grocery_store|grocery|ร้านขายของชำ
food_and_beverage_store|grocery|ร้านอาหารสด/ของกิน
supermarket|supermarket|ซูเปอร์มาร์เก็ต
superstore|supermarket|ห้างค้าปลีก
warehouse_club_store|supermarket|ห้างค้าส่ง
shopping_mall|mall|ห้างสรรพสินค้า
department_store|department_store|ห้างสรรพสินค้า
market|marketplace|ตลาด
farmers_market|marketplace|ตลาดสด
flea_market|marketplace|ตลาดนัด/มือสอง
night_market|marketplace|ตลาดกลางคืน
vehicle_dealer|garage|ร้านขายรถ
lodging|lodging|ที่พัก
hotel|lodging|โรงแรม
hostel|lodging|โฮสเทล
resort|lodging|รีสอร์ต
bed_and_breakfast|lodging|เกสต์เฮาส์/B&B
service_apartment|lodging|เซอร์วิสอพาร์ตเมนต์
campground|lodging|ลานกางเต็นท์
lifestyle_services|beauty|บริการ
personal_or_beauty_service|beauty|ร้านเสริมสวย
hair_salon|beauty|ร้านทำผม
barber|beauty|ร้านตัดผมชาย
nail_salon|beauty|ร้านทำเล็บ
wellness_service|spa|สปา/สุขภาพ
spa|spa|สปา
massage_therapy|spa|ร้านนวด
animal_or_pet_service|pet|บริการสัตว์เลี้ยง
animal_and_pet_store|pet|ร้านสัตว์เลี้ยง
health_care|clinic|คลินิก/สุขภาพ
hospital|hospital|โรงพยาบาล
dental_clinic|clinic|คลินิกทันตกรรม
education|school|สถานศึกษา
school|school|โรงเรียน
college_university|school|มหาวิทยาลัย/วิทยาลัย
library|school|ห้องสมุด
travel_and_transportation|service|การเดินทาง
travel_service|service|บริการท่องเที่ยว
vehicle_service|garage|อู่/บริการรถ
fueling_station|fuel|ปั๊มน้ำมัน
gas_station|fuel|ปั๊มน้ำมัน
ev_charging_station|fuel|ที่ชาร์จรถไฟฟ้า
parking|service|ที่จอดรถ
air_transport_facility_or_service|service|สนามบิน/สายการบิน
rail_facility_or_service|railway|สถานีรถไฟ/รถไฟฟ้า
train_station|railway|สถานีรถไฟ
metro_station|railway|สถานีรถไฟฟ้า
bus_station|bus|สถานีขนส่ง
cultural_and_historic|attraction|ที่เที่ยว/วัฒนธรรม
historic_site|attraction|สถานที่สำคัญ
memorial_site|attraction|อนุสรณ์สถาน
place_of_worship|place_of_worship|วัด/ศาสนสถาน
religious_landmark|place_of_worship|วัด/ศาสนสถาน
religious_organization|place_of_worship|วัด/ศาสนสถาน
arts_and_entertainment|fun|ศิลปะ/บันเทิง
museum|museum|พิพิธภัณฑ์
art_gallery|museum|แกลเลอรี
movie_theater|fun|โรงหนัง
amusement_attraction|attraction|สวนสนุก/เครื่องเล่น
amusement_park|attraction|สวนสนุก
zoo|zoo|สวนสัตว์
aquarium|aquarium|อะควาเรียม
stadium_arena|fun|สนามกีฬา/ฮอลล์
spiritual_advising|service|ดูดวง
sports_and_recreation|gym|กีฬา/นันทนาการ
sport_or_fitness_facility|gym|สนามกีฬา/ฟิตเนส
gym|gym|ฟิตเนส
park|park|สวนสาธารณะ
national_park|park|อุทยาน
beach|viewpoint|ชายหาด
geographic_entities|viewpoint|ธรรมชาติ/แลนด์มาร์ก
land_feature|viewpoint|ธรรมชาติ
water_feature|viewpoint|แหล่งน้ำ
community_and_government|service|หน่วยงาน/ชุมชน
government_office|service|หน่วยงานราชการ
police_station|police|สถานีตำรวจ
services_and_business|service|บริษัท/บริการ
bank_or_credit_union|bank|ธนาคาร
atm|atm|ตู้ ATM
currency_exchange|bank|แลกเงิน
laundry_service|laundry|ร้านซักผ้า
laundromat|laundry|ร้านสะดวกซัก
post_office|post|ไปรษณีย์
shipping_or_delivery_service|post|ส่งพัสดุ
vehicle_rental_service|garage|รถเช่า
real_estate_service|service|อสังหาฯ
condominium|service|คอนโด`.split('\n').map((l) => { const [k, ...v] = l.split('|'); return [k, v]; }));

/* ---------------- minimal vector tile (protobuf) reader / writer ---------------- */
const dec = new TextDecoder(), enc = new TextEncoder();
class Rd {
  constructor(b, p = 0, e = b.length) { this.b = b; this.p = p; this.e = e; }
  v() { let r = 0, m = 1, c; do { c = this.b[this.p++]; r += (c & 127) * m; m *= 128; } while (c > 127 && this.p < this.e); return r; }
  sub() { const n = this.v(), s = this.p; this.p += n; return [s, this.p]; }
  skip(w) { if (w === 0) this.v(); else if (w === 1) this.p += 8; else if (w === 2) this.sub(); else if (w === 5) this.p += 4; else throw new Error('bad tile'); }
}
const zz = (n) => (n % 2 ? -(n + 1) / 2 : n / 2);
// calls each({type, x, y, get(key)}) for every feature; values are only decoded when asked for
function readLayer(b, name, each) {
  const top = new Rd(b);
  while (top.p < top.e) {
    const t = top.v();
    if (t !== 26) { top.skip(t & 7); continue; }
    const [s, e] = top.sub(), r = new Rd(b, s, e), feats = [], keys = [], vals = [];
    let nm = '', ext = 4096;
    while (r.p < r.e) {
      const f = r.v();
      if (f === 10) nm = dec.decode(b.subarray(...r.sub()));
      else if (f === 18) feats.push(r.sub());
      else if (f === 26) keys.push(dec.decode(b.subarray(...r.sub())));
      else if (f === 34) vals.push(r.sub());
      else if (f === 40) ext = r.v();
      else r.skip(f & 7);
    }
    if (nm !== name) continue;
    const val = ([vs, ve]) => {
      const q = new Rd(b, vs, ve), f = q.v();
      if (f === 10) return dec.decode(b.subarray(...q.sub()));
      const dv = new DataView(b.buffer, b.byteOffset + q.p);
      if (f === 21) return dv.getFloat32(0, true);
      if (f === 25) return dv.getFloat64(0, true);
      const n = q.v();
      return f === 48 ? zz(n) : n;
    };
    for (const [fs, fe] of feats) {
      const q = new Rd(b, fs, fe), tags = {};
      let type = 0, x = 0, y = 0;
      while (q.p < q.e) {
        const f = q.v();
        if (f === 18) { const [a, z] = q.sub(), g = new Rd(b, a, z); while (g.p < z) { const k = g.v(); tags[keys[k]] = g.v(); } }
        else if (f === 24) type = q.v();
        else if (f === 34) { const [a, z] = q.sub(), g = new Rd(b, a, z); g.v(); x = zz(g.v()); y = zz(g.v()); }
        else q.skip(f & 7);
      }
      each({ type, x: Math.round((x / ext) * EXT), y: Math.round((y / ext) * EXT), get: (k) => (k in tags ? val(vals[tags[k]]) : undefined) });
    }
  }
}
class Wr {
  constructor(n = 1024) { this.b = new Uint8Array(n); this.p = 0; }
  room(n) { if (this.p + n > this.b.length) { const b = new Uint8Array(Math.max(this.b.length * 2, this.p + n)); b.set(this.b); this.b = b; } }
  v(n) { this.room(10); while (n > 127) { this.b[this.p++] = (n % 128) | 128; n = Math.floor(n / 128); } this.b[this.p++] = n; return this; }
  bytes(tag, u8) { this.v(tag).v(u8.length); this.room(u8.length); this.b.set(u8, this.p); this.p += u8.length; return this; }
  done() { return this.b.subarray(0, this.p); }
}
// names on the map: emoji and fancy letters have no glyphs and would stop the whole tile from drawing
const plain = (s) => s.replace(/[^\p{L}\p{M}\p{N}\p{P}\p{Zs}+|=<>^~$฿]/gu, ' ').replace(/[\u{10000}-\u{10ffff}\ue000-\uf8ff\ufe00-\ufe0f]/gu, '').replace(/\s+/g, ' ').trim();
function encodeTile(t) {
  const L = new Wr(1 << 16), KEYS = ['n', 'k', 'c', 'm', 'r'], vals = new Map(), vout = [];
  const idx = (v) => { let i = vals.get(v); if (i === undefined) { i = vals.size; vals.set(v, i); vout.push(typeof v === 'number' ? new Wr(12).v(40).v(v).done() : new Wr(64).bytes(10, enc.encode(v)).done()); } return i; };
  L.v(120).v(2).bytes(10, enc.encode('shops'));
  t.list.forEach((s, i) => {
    const name = plain(s.n);
    if (!name) return;
    const tags = new Wr(24), geom = new Wr(12), f = new Wr(64), z = (n) => (n < 0 ? -2 * n - 1 : 2 * n);
    [name, s.k, s.c, s.m, `${t.x}/${t.y}/${i}`].forEach((v, k) => tags.v(k).v(idx(v)));
    geom.v(9).v(z(s.x)).v(z(s.y));
    f.bytes(18, tags.done()).v(24).v(1).bytes(34, geom.done());
    L.bytes(18, f.done());
  });
  KEYS.forEach((k) => L.bytes(26, enc.encode(k)));
  vout.forEach((v) => L.bytes(34, v));
  L.v(40).v(EXT);
  return new Wr(L.p + 16).bytes(26, L.done()).done().slice().buffer;
}

/* ---------------- sources ---------------- */
const limit = (p, ms) => Promise.race([p, new Promise((_, no) => { setTimeout(() => no(new Error('timeout')), ms); })]);
const once = (fn) => { let p = null; return () => (p ||= fn().catch((e) => { p = null; throw e; })); }; // remembered unless it failed
const overture = once(async () => {
  if (!self.pmtiles) importScripts('https://unpkg.com/pmtiles@4.5.0/dist/pmtiles.js');
  // releases are deleted after ~60 days, so always look up the newest one
  const xml = await (await fetch(`${BUCKET}?list-type=2&delimiter=/&prefix=tiles/`)).text();
  const rel = [...xml.matchAll(/<Prefix>tiles\/(\d{4}-\d\d-\d\d\.\d+)\/<\/Prefix>/g)].map((m) => m[1]).sort().reverse();
  for (const r of rel) {
    const pm = new pmtiles.PMTiles(`${BUCKET}tiles/${r}/places.pmtiles`);
    try { await pm.getHeader(); return pm; } catch { /* still uploading: use the one before */ }
  }
  throw new Error('no release');
});
const osmUrl = once(async () => (await (await fetch('https://tiles.openfreemap.org/planet')).json()).tiles[0]);
const parse = (s) => { try { return JSON.parse(s); } catch { return null; } };
const norm = (s) => (s || '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, '');

async function readOverture(x, y) {
  const t = await (await overture()).getZxy(Z, x, y), out = [];
  if (!t) return out;
  readLayer(new Uint8Array(t.data), 'place', (f) => {
    const n = String(f.get('@name') || '').trim(), conf = f.get('confidence') || 0;
    if (!n || conf < 0.2 || /^(permanently_)?closed$/.test(f.get('operating_status') || '')) return;
    const path = parse(f.get('taxonomy'))?.hierarchy || [];
    let cat = null;
    for (let i = path.length - 1; i >= 0 && !cat; i--) cat = CAT[path[i]];
    const names = f.get('names'), common = names && names.includes('"common"') ? parse(names)?.common : null;
    const a = parse(f.get('addresses'))?.[0] || {}, th = common?.th || n;
    const s = { n: th, k: cat ? cat[0] : 'other', s: cat ? cat[1] : '', x: f.x, y: f.y, q: Math.round(conf * 100) };
    const alt = [n, common?.en].find((v) => v && v !== th);
    if (alt) s.alt = alt;
    if (a.freeform) s.a = a.freeform;
    if (a.locality) s.city = a.locality;
    if (a.country) s.cc = a.country;
    const ph = parse(f.get('phones'))?.[0], web = parse(f.get('websites'))?.[0], fb = parse(f.get('socials'))?.[0];
    if (ph) s.t = ph;
    if (web || fb) s.w = web || fb;
    out.push(s);
  });
  return out;
}
async function readOsm(x, y) {
  const r = await fetch((await osmUrl()).replace('{z}', Z).replace('{x}', x).replace('{y}', y)), out = [];
  if (r.status === 404 || r.status === 204) return out;
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  readLayer(new Uint8Array(await r.arrayBuffer()), 'poi', (f) => {
    const n = f.get('name'), cl = f.get('class') || '', su = f.get('subclass') || '';
    if (f.type !== 1 || !n || cfg.hide.includes(cl)) return;
    const name = f.get('name:th') || f.get('name:en') || f.get('name_en') || n;
    const s = { n: name, k: su in cfg.kinds ? su : cl in cfg.kinds ? cl : 'other', s: cfg.labels[su] || cfg.labels[cl] || '', x: f.x, y: f.y, q: 75 };
    const alt = [n, f.get('name:en') || f.get('name_en')].find((v) => v && v !== name);
    if (alt) s.alt = alt;
    out.push(s);
  });
  return out;
}

/* ---------------- merge ---------------- */
const metres = (y) => { const n = Math.PI * (1 - (2 * y) / 2 ** Z); return (40075016 / 2 ** Z / EXT) / Math.cosh(n); }; // per tile unit
function merge(x, y, osm, ov) {
  const mpu = metres(y + 0.5), cell = 90 / mpu, grid = new Map(), out = [];
  const key = (a, b) => `${a},${b}`;
  const same = (a, b, d) => { // same shop written a little differently, or the same name close by
    if (d > 80) return false;
    return a.some((p) => b.some((q) => p === q || (d < 40 && Math.min(p.length, q.length) >= 5 && (p.includes(q) || q.includes(p)))));
  };
  const add = (s, isOv) => {
    const ns = [norm(s.n), norm(s.alt)].filter(Boolean), gx = Math.floor(s.x / cell), gy = Math.floor(s.y / cell);
    if (!ns.length) return;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      for (const o of grid.get(key(gx + i, gy + j)) || []) {
        if (!same(ns, o.ns, Math.hypot(s.x - o.s.x, s.y - o.s.y) * mpu)) continue;
        if (isOv) { // keep the first one, add what it was missing
          for (const p of ['alt', 'a', 'city', 'cc', 't', 'w', 's']) if (!o.s[p] && s[p]) o.s[p] = s[p];
          if (o.s.k === 'other') o.s.k = s.k;
          o.s.q = Math.min(100, Math.max(o.s.q, s.q) + 10);
        }
        return;
      }
    }
    const k = key(gx, gy);
    if (!grid.has(k)) grid.set(k, []);
    grid.get(k).push({ s, ns });
    out.push(s);
  };
  osm.forEach((s) => add(s, false));
  ov.sort((a, b) => b.q - a.q).forEach((s) => add(s, true));
  // draw order, then the zoom from which each one is shown, so busy streets stay readable and fast
  for (const s of out) s.c = (cfg.kinds[s.k] ?? 6) * 40 + 100 - s.q;
  out.sort((a, b) => a.c - b.c);
  const taken = [new Set(), new Set(), new Set()];
  for (const s of out) {
    let m = 18;
    for (let i = 2; i >= 0; i--) {
      const w = EXT / (24 * 2 ** i), k = key(Math.floor(s.x / w), Math.floor(s.y / w));
      if (!taken[i].has(k)) { taken[i].add(k); m = 15 + i; }
    }
    s.m = m;
  }
  return out;
}

/* ---------------- tiles: memory → phone storage → network ---------------- */
const mem = new Map(); // "x/y" → Promise<{x, y, list, full}>
const url = (x, y) => `https://shops.invalid/${x}/${y}`;
const pipe = (body, S, kind) => (typeof S === 'function' ? body.pipeThrough(new S(kind)) : body);
async function loadSaved(x, y) {
  try {
    const r = await (await caches.open(STORE)).match(url(x, y));
    if (!r) return null;
    const list = await new Response(r.headers.get('x-gz') ? pipe(r.body, self.DecompressionStream, 'gzip') : r.body).json();
    return { x, y, list, full: true, age: (Date.now() - +r.headers.get('x-t')) / 864e5 };
  } catch { return null; }
}
async function saveTile(t) {
  try {
    const c = await caches.open(STORE), gz = typeof CompressionStream === 'function', body = new Blob([JSON.stringify(t.list)]);
    const data = gz ? await new Response(pipe(body.stream(), self.CompressionStream, 'gzip')).blob() : body;
    await c.put(url(t.x, t.y), new Response(data, { headers: { 'x-t': String(Date.now()), ...(gz ? { 'x-gz': '1' } : {}) } }));
    const ks = await c.keys();
    for (const k of ks.slice(0, Math.max(0, ks.length - MAX_SAVED))) await c.delete(k);
  } catch { /* storage full or private mode: memory only */ }
}
function tile(x, y) {
  const k = `${x}/${y}`;
  let p = mem.get(k);
  if (p) { mem.delete(k); mem.set(k, p); return p; } // most recently used last
  p = (async () => {
    const old = await loadSaved(x, y);
    if (old && old.age < KEEP_DAYS) return old;
    const [ov, osm] = await Promise.allSettled([limit(readOverture(x, y), 25000), limit(readOsm(x, y), 15000)]);
    const full = ov.status === 'fulfilled' && osm.status === 'fulfilled';
    if (!full && old) { mem.delete(k); return old; }
    if (ov.status === 'rejected' && osm.status === 'rejected') throw ov.reason;
    const t = { x, y, full, list: merge(x, y, osm.value || [], ov.value || []) };
    if (full) saveTile(t); else setTimeout(() => mem.delete(k), 30000); // half a tile: try again soon
    return t;
  })();
  mem.set(k, p);
  p.catch(() => mem.delete(k));
  while (mem.size > 14) mem.delete(mem.keys().next().value);
  return p;
}

/* ---------------- questions from the app ---------------- */
const toXY = (lat, lng) => { const r = (lat * Math.PI) / 180, n = 2 ** Z; return [((lng + 180) / 360) * n, ((1 - Math.asinh(Math.tan(r)) / Math.PI) / 2) * n]; };
function record(t, i) {
  const s = t.list[i], n = 2 ** Z, { x, y, c, m, ...rest } = s;
  return { ...rest, id: `${t.x}/${t.y}/${i}`, lng: ((t.x + x / EXT) / n) * 360 - 180, lat: (Math.atan(Math.sinh(Math.PI * (1 - (2 * (t.y + y / EXT)) / n))) * 180) / Math.PI };
}
const distTo = (t, s, px, py, mpu) => Math.hypot((t.x - px) * EXT + s.x, (t.y - py) * EXT + s.y) * mpu;
const settled = async (ps) => (await Promise.allSettled(ps)).filter((r) => r.status === 'fulfilled').map((r) => r.value);
const OPS = {
  init: (c) => { cfg = c; },
  tile: async (x, y) => encodeTile(await tile(x, y)),
  detail: async (x, y, i) => record(await tile(x, y), i),
  // everything within `radius` metres, optionally only some kinds
  near: async (lat, lng, radius, kinds, minQ = 0) => {
    const [px, py] = toXY(lat, lng), mpu = metres(py), d = radius / mpu / EXT, want = [];
    for (let x = Math.floor(px - d); x <= Math.floor(px + d); x++) for (let y = Math.floor(py - d); y <= Math.floor(py + d); y++) want.push(tile(x, y));
    const ts = await settled(want), out = [];
    if (!ts.length) throw new Error('no data');
    for (const t of ts) t.list.forEach((s, i) => {
      if (s.q < minQ || (kinds && !kinds.includes(s.k))) return;
      const dist = distTo(t, s, px, py, mpu);
      if (dist <= radius) out.push([dist, t, i]);
    });
    return out.sort((a, b) => a[0] - b[0]).slice(0, 80).map(([dist, t, i]) => ({ ...record(t, i), dist }));
  },
  // by name in the areas opened so far; `load`: 0 = nothing new, 1 = the area on screen, 2 = its neighbours too
  search: async (q, lat, lng, load) => {
    const words = q.split(/\s+/).map(norm).filter(Boolean), whole = norm(q), [px, py] = toXY(lat, lng), mpu = metres(py);
    if (!whole) return [];
    const x = Math.floor(px), y = Math.floor(py), sx = px % 1 < 0.5 ? -1 : 1, sy = py % 1 < 0.5 ? -1 : 1;
    const want = load === 2 ? [[x, y], [x + sx, y], [x, y + sy], [x + sx, y + sy]] : load ? [[x, y]] : [];
    want.forEach(([a, b]) => tile(a, b).catch(() => {}));
    const out = [];
    for (const t of await settled([...mem.values()])) t.list.forEach((s, i) => {
      const nm = norm(s.n), al = norm(s.alt);
      if (!words.every((w) => nm.includes(w) || al.includes(w))) return;
      const dist = distTo(t, s, px, py, mpu), exact = nm === whole || al === whole ? 3 : nm.startsWith(whole) || al.startsWith(whole) ? 1.5 : 0;
      out.push([exact + s.q / 100 - dist / 2500, t, i, dist]);
    });
    return out.sort((a, b) => b[0] - a[0]).slice(0, 8).map(([, t, i, dist]) => ({ ...record(t, i), dist }));
  },
  // what the map calls these places in Thai, English and the language of the country; a place counts only with the very same name close by
  names: async (list) => {
    const raw = new Map(), rows = (kind, x, y) => { // read once for all places in the same tile
      const k = `${kind}/${x}/${y}`;
      if (!raw.has(k)) raw.set(k, limit(kind === 'osm' ? osmNames(x, y) : ovNames(x, y), kind === 'osm' ? 9000 : 8000));
      return raw.get(k);
    };
    const look = async (kind, p) => {
      const [px, py] = toXY(p.lat, p.lng), mpu = metres(py), d = 400 / mpu / EXT, q = norm(p.name), want = [];
      for (let x = Math.floor(px - d); x <= Math.floor(px + d); x++) for (let y = Math.floor(py - d); y <= Math.floor(py + d); y++) want.push(rows(kind, x, y).then((l) => ({ x, y, l })));
      let best = null;
      for (const t of await Promise.all(want)) for (const f of t.l) {
        const n = f.names(p.lang), dist = distTo(t, f, px, py, mpu);
        if (dist <= 400 && dist < (best?.dist ?? Infinity) && [n.th, n.en, n.lo, n.raw].some((s) => s && norm(s) === q)) best = { dist, th: n.th, en: n.en, lo: n.lo };
      }
      return best;
    };
    return Promise.all(list.map(async (p) => await look('osm', p) || await look('ov', p).catch(() => null)));
  },
};
async function osmNames(x, y) {
  const r = await fetch((await osmUrl()).replace('{z}', Z).replace('{x}', x).replace('{y}', y)), out = [];
  if (r.status === 404 || r.status === 204) return out;
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const b = new Uint8Array(await r.arrayBuffer());
  for (const layer of ['poi', 'park', 'water_name', 'mountain_peak', 'aerodrome_label']) readLayer(b, layer, (f) => {
    const raw = f.get('name');
    if (raw) out.push({ x: f.x, y: f.y, names: (lang) => ({ raw, th: f.get('name:th'), en: f.get('name:en'), lo: (lang && f.get(`name:${lang}`)) || raw }) });
  });
  return out;
}
async function ovNames(x, y) {
  const t = await (await overture()).getZxy(Z, x, y), out = [];
  if (t) readLayer(new Uint8Array(t.data), 'place', (f) => {
    const raw = String(f.get('@name') || '').trim(), names = f.get('names'), c = names && names.includes('"common"') ? parse(names)?.common : null;
    if (raw && c) out.push({ x: f.x, y: f.y, names: (lang) => ({ raw, th: c.th, en: c.en, lo: c[lang] || raw }) }); // only one name: nothing to learn
  });
  return out;
}
onmessage = async ({ data: { id, op, args } }) => {
  try {
    const r = await OPS[op](...args);
    postMessage({ id, r }, r instanceof ArrayBuffer ? [r] : []);
  } catch (e) { postMessage({ id, err: String(e?.message || e) }); }
};
