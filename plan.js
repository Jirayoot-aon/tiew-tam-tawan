/* แพลนทริป — trip planner on top of the trips in app.js: overview + bookings, saved places, day plan on the map,
   budget, checklists, and sharing a plan as a link (the whole plan travels inside the link, there is no server).
   Everything lives in trip.plan inside the existing "trips" store, so backups already include it. */
'use strict';
const Plan = (() => {
  /* ---------------- data ---------------- */
  // code | Thai name | lat | lng | time zone
  const AIR = Object.fromEntries(`BKK|สุวรรณภูมิ|13.690|100.750|Asia/Bangkok
DMK|ดอนเมือง|13.913|100.607|Asia/Bangkok
CNX|เชียงใหม่|18.767|98.963|Asia/Bangkok
CEI|เชียงราย|19.952|99.883|Asia/Bangkok
HKT|ภูเก็ต|8.113|98.317|Asia/Bangkok
KBV|กระบี่|8.099|98.986|Asia/Bangkok
HDY|หาดใหญ่|6.933|100.393|Asia/Bangkok
USM|สมุย|9.548|100.062|Asia/Bangkok
URT|สุราษฎร์ธานี|9.133|99.136|Asia/Bangkok
NST|นครศรีธรรมราช|8.540|99.945|Asia/Bangkok
UTH|อุดรธานี|17.386|102.788|Asia/Bangkok
KKC|ขอนแก่น|16.467|102.784|Asia/Bangkok
UBP|อุบลราชธานี|15.251|104.870|Asia/Bangkok
PHS|พิษณุโลก|16.783|100.279|Asia/Bangkok
UTP|อู่ตะเภา|12.680|101.005|Asia/Bangkok
NRT|โตเกียว นาริตะ|35.772|140.393|Asia/Tokyo
HND|โตเกียว ฮาเนดะ|35.549|139.780|Asia/Tokyo
KIX|โอซาก้า คันไซ|34.434|135.244|Asia/Tokyo
ITM|โอซาก้า อิตามิ|34.785|135.438|Asia/Tokyo
NGO|นาโกย่า|34.858|136.805|Asia/Tokyo
FUK|ฟุกุโอกะ|33.586|130.451|Asia/Tokyo
CTS|ซัปโปโร|42.775|141.692|Asia/Tokyo
OKA|โอกินาว่า|26.196|127.646|Asia/Tokyo
HIJ|ฮิโรชิมา|34.436|132.919|Asia/Tokyo
KMJ|คุมาโมโตะ|32.837|130.855|Asia/Tokyo
KOJ|คาโกชิมะ|31.803|130.719|Asia/Tokyo
OIT|โออิตะ|33.479|131.737|Asia/Tokyo
SDJ|เซนได|38.140|140.917|Asia/Tokyo
TAK|ทากามัตสึ|34.214|134.016|Asia/Tokyo
ICN|โซล อินชอน|37.460|126.441|Asia/Seoul
GMP|โซล กิมโป|37.558|126.791|Asia/Seoul
PUS|ปูซาน|35.180|128.938|Asia/Seoul
CJU|เชจู|33.511|126.493|Asia/Seoul
TAE|แทกู|35.894|128.659|Asia/Seoul
TPE|ไทเป เถาหยวน|25.078|121.233|Asia/Taipei
TSA|ไทเป ซงซาน|25.069|121.552|Asia/Taipei
KHH|เกาสง|22.577|120.350|Asia/Taipei
RMQ|ไถจง|24.264|120.621|Asia/Taipei
HKG|ฮ่องกง|22.308|113.915|Asia/Hong_Kong
MFM|มาเก๊า|22.150|113.592|Asia/Macau
PVG|เซี่ยงไฮ้ ผู่ตง|31.143|121.805|Asia/Shanghai
SHA|เซี่ยงไฮ้ หงเฉียว|31.198|121.336|Asia/Shanghai
PEK|ปักกิ่ง|40.080|116.585|Asia/Shanghai
PKX|ปักกิ่ง ต้าซิง|39.509|116.411|Asia/Shanghai
CAN|กว่างโจว|23.392|113.299|Asia/Shanghai
SZX|เซินเจิ้น|22.639|113.811|Asia/Shanghai
CTU|เฉิงตู ซวงหลิว|30.578|103.947|Asia/Shanghai
TFU|เฉิงตู เทียนฝู่|30.319|104.445|Asia/Shanghai
KMG|คุนหมิง|25.102|102.929|Asia/Shanghai
XIY|ซีอาน|34.447|108.752|Asia/Shanghai
CKG|ฉงชิ่ง|29.719|106.642|Asia/Shanghai
HGH|หางโจว|30.229|120.434|Asia/Shanghai
CSX|ฉางซา|28.189|113.220|Asia/Shanghai
SIN|สิงคโปร์|1.364|103.991|Asia/Singapore
KUL|กัวลาลัมเปอร์|2.746|101.710|Asia/Kuala_Lumpur
PEN|ปีนัง|5.297|100.277|Asia/Kuala_Lumpur
LGK|ลังกาวี|6.330|99.729|Asia/Kuala_Lumpur
DPS|บาหลี|-8.748|115.167|Asia/Makassar
CGK|จาการ์ตา|-6.126|106.656|Asia/Jakarta
SGN|โฮจิมินห์|10.819|106.652|Asia/Ho_Chi_Minh
HAN|ฮานอย|21.221|105.807|Asia/Ho_Chi_Minh
DAD|ดานัง|16.044|108.199|Asia/Ho_Chi_Minh
PQC|ฟู้โกว๊ก|10.170|103.993|Asia/Ho_Chi_Minh
CXR|ญาจาง|11.998|109.219|Asia/Ho_Chi_Minh
DLI|ดาลัด|11.750|108.367|Asia/Ho_Chi_Minh
VTE|เวียงจันทน์|17.988|102.563|Asia/Vientiane
LPQ|หลวงพระบาง|19.897|102.161|Asia/Vientiane
SAI|เสียมราฐ|13.370|104.223|Asia/Phnom_Penh
RGN|ย่างกุ้ง|16.907|96.133|Asia/Yangon
MNL|มะนิลา|14.509|121.020|Asia/Manila
CEB|เซบู|10.308|123.979|Asia/Manila
DEL|เดลี|28.566|77.103|Asia/Kolkata
BOM|มุมไบ|19.089|72.868|Asia/Kolkata
KTM|กาฐมาณฑุ|27.697|85.359|Asia/Kathmandu
CMB|โคลัมโบ|7.181|79.884|Asia/Colombo
MLE|มัลดีฟส์|4.192|73.529|Indian/Maldives
PBH|พาโร ภูฏาน|27.403|89.425|Asia/Thimphu
DXB|ดูไบ|25.253|55.364|Asia/Dubai
AUH|อาบูดาบี|24.433|54.651|Asia/Dubai
DOH|โดฮา|25.273|51.608|Asia/Qatar
IST|อิสตันบูล|41.262|28.728|Europe/Istanbul
TBS|ทบิลิซี|41.669|44.955|Asia/Tbilisi
CAI|ไคโร|30.122|31.406|Africa/Cairo
LHR|ลอนดอน|51.470|-0.454|Europe/London
CDG|ปารีส|49.010|2.548|Europe/Paris
FRA|แฟรงก์เฟิร์ต|50.033|8.570|Europe/Berlin
MUC|มิวนิก|48.354|11.786|Europe/Berlin
ZRH|ซูริก|47.458|8.548|Europe/Zurich
GVA|เจนีวา|46.238|6.109|Europe/Zurich
VIE|เวียนนา|48.110|16.570|Europe/Vienna
AMS|อัมสเตอร์ดัม|52.309|4.764|Europe/Amsterdam
FCO|โรม|41.800|12.239|Europe/Rome
MXP|มิลาน|45.630|8.723|Europe/Rome
BCN|บาร์เซโลนา|41.297|2.083|Europe/Madrid
MAD|มาดริด|40.472|-3.561|Europe/Madrid
PRG|ปราก|50.101|14.260|Europe/Prague
CPH|โคเปนเฮเกน|55.618|12.656|Europe/Copenhagen
ARN|สตอกโฮล์ม|59.650|17.924|Europe/Stockholm
OSL|ออสโล|60.194|11.100|Europe/Oslo
HEL|เฮลซิงกิ|60.317|24.963|Europe/Helsinki
KEF|ไอซ์แลนด์|63.985|-22.606|Atlantic/Reykjavik
SYD|ซิดนีย์|-33.946|151.177|Australia/Sydney
MEL|เมลเบิร์น|-37.669|144.841|Australia/Melbourne
BNE|บริสเบน|-27.384|153.117|Australia/Brisbane
PER|เพิร์ท|-31.940|115.967|Australia/Perth
AKL|โอ๊คแลนด์|-37.008|174.785|Pacific/Auckland
LAX|ลอสแอนเจลิส|33.942|-118.408|America/Los_Angeles
SFO|ซานฟรานซิสโก|37.619|-122.375|America/Los_Angeles
JFK|นิวยอร์ก|40.641|-73.778|America/New_York`.split('\n').map((l) => {
    const [c, name, lat, lng, tz] = l.split('|');
    return [c, { name, lat: +lat, lng: +lng, tz }];
  }));

  const BOOK = {
    flight: { ic: '✈️', label: 'เที่ยวบิน', cat: 'transport', c: '#8fd3ff' },
    stay: { ic: '🛏️', label: 'ที่พัก', cat: 'stay', c: '#c9b6ff' },
    car: { ic: '🚗', label: 'รถเช่า', cat: 'transport', c: '#ffb9a3' },
    train: { ic: '🚆', label: 'รถไฟ/รถบัส', cat: 'transport', c: '#7be0b5' },
  };
  const CHECKS = {
    before: { ic: '✏️', label: 'ก่อนออกเดินทาง', hint: 'พาสปอร์ต วีซ่า แลกเงิน... จดสิ่งที่ต้องทำให้เสร็จก่อนไป',
      pre: ['พาสปอร์ตเหลืออายุเกิน 6 เดือน', 'เช็กว่าต้องใช้วีซ่าไหม', 'แลกเงิน / เปิดใช้บัตรต่างประเทศ', 'ซื้อประกันเดินทาง', 'ซื้อ eSIM / ซิมเน็ต', 'เช็กอินออนไลน์'] },
    pack: { ic: '🎒', label: 'ของที่ต้องเตรียม', hint: 'ของที่ห้ามลืมใส่กระเป๋า',
      pre: ['พาสปอร์ต', 'ที่ชาร์จ + หัวแปลงปลั๊ก', 'พาวเวอร์แบงก์ (ถือขึ้นเครื่อง)', 'ยาประจำตัว', 'เสื้อผ้าตามอากาศ', 'ร่มพับ'] },
    want: { ic: '🌟', label: 'สิ่งที่อยากทำ', hint: 'อยากกิน อยากดู อยากลอง ใส่ไว้ก่อนเลย',
      pre: ['ลองอาหารท้องถิ่น', 'ถ่ายรูปพระอาทิตย์ตก', 'ซื้อของฝาก', 'จับภูตประจำเมือง 🎮'] },
  };
  const TABS = { over: ['🧳', 'ภาพรวม'], places: ['🚗', 'เส้นทาง'], days: ['🗓️', 'รายวัน'], money: ['💰', 'ค่าใช้จ่าย'], checks: ['✅', 'เช็คลิสต์'] };
  const DAY_C = ['#ff6b6b', '#ff9f1c', '#2bb673', '#3aa0ff', '#8a6bff', '#ff5fa2', '#00a6a6', '#b5651d'];
  const dayColor = (d) => (d ? DAY_C[(d - 1) % DAY_C.length] : '#ffd84d');
  const MAX_DAYS = 60;

  const emptyPlan = () => ({ start: '', end: '', people: 1, budget: 0, about: '', places: [], books: [], costs: [], crew: [], cats: [], paybacks: [], checks: { before: [], pack: [], want: [] } });
  const norm = (p) => { const e = emptyPlan(); return { ...e, ...p, checks: { ...e.checks, ...(p?.checks || {}) } }; };

  /* ---------------- dates ---------------- */
  const DAY_MS = 864e5;
  const toUTC = (s) => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s || ''); return m ? Date.UTC(+m[1], m[2] - 1, +m[3]) : NaN; };
  const isoOf = (ms) => new Date(ms).toISOString().slice(0, 10);
  const addDays = (s, n) => isoOf(toUTC(s) + n * DAY_MS);
  const today = () => { const d = new Date(); return isoOf(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); };
  const localDay = (ms) => { const d = new Date(ms); return isoOf(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); };
  const fmt = (s, o = { day: 'numeric', month: 'short' }) => (toUTC(s) ? new Date(toUTC(s)).toLocaleDateString('th-TH', { ...o, timeZone: 'UTC' }) : '');
  const fmtW = (s) => fmt(s, { weekday: 'short', day: 'numeric', month: 'short' });
  const diff = (a, b) => Math.round((toUTC(b) - toUTC(a)) / DAY_MS);
  const nDays = (p) => (p.start && p.end ? Math.min(MAX_DAYS, Math.max(1, diff(p.start, p.end) + 1)) : 0);
  const dayOf = (p, date) => { const d = date && p.start ? diff(p.start, date) + 1 : 0; return d >= 1 && d <= nDays(p) ? d : 0; };
  // local clock time at an airport → UTC, so flight lengths are right across time zones
  function zoned(date, time, tz) {
    const wall = toUTC(date) + (+time.slice(0, 2) * 60 + +time.slice(3, 5)) * 60e3;
    const off = (utc) => {
      const q = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' })
        .formatToParts(utc).map((x) => [x.type, +x.value]));
      return Date.UTC(q.year, q.month - 1, q.day, q.hour, q.minute) - utc;
    };
    return wall - off(wall - off(wall));
  }
  function flightLen(b) {
    const a = AIR[b.from], z = AIR[b.to];
    if (!a || !z || !b.date || !b.dep || !b.arr) return null;
    const min = Math.round((zoned(b.date2 || b.date, b.arr, z.tz) - zoned(b.date, b.dep, a.tz)) / 60e3);
    return min > 0 && min < 30 * 60 ? min : null;
  }
  const fmtMin = (m) => `${m >= 60 ? `${Math.floor(m / 60)} ชม. ` : ''}${m % 60 ? `${m % 60} นาที` : ''}`.trim();

  /* ---------------- state ---------------- */
  let P = null; // { trip, plan, ro, tab, day, exp, pins, pcat, by }
  const root = document.createElement('div');
  root.id = 'plan';
  root.className = 'hidden';
  root.innerHTML = '<div class="pl-top"></div><div class="pl-panel"><div class="pl-grab" data-p="grab"></div><button class="chip pl-full" data-p="low"></button><button class="chip pl-play" data-p="play">▶ เล่นทริป</button><div class="pl-body"></div></div><nav class="pl-nav"></nav><div class="pl-modal hidden"></div>';
  document.body.appendChild(root);
  const el = (s) => root.querySelector(s);
  const panel = el('.pl-panel'), box = el('.pl-body'), modalEl = el('.pl-modal');

  async function save() { if (P && !P.ro) await dbPut('trips', P.trip); }
  async function loadSpent() { // what is stored outside the plan: pins, spending, photos
    const me = P;
    if (me.ro) return;
    const all = await dbAll('pins'), have = new Set(all.map((p) => p.id)), old = me.shots, shots = new Map();
    let changed = false;
    me.pins = all.filter((p) => p.tripId === me.trip.id);
    const ids = new Set(me.pins.map((p) => p.id));
    me.exp = (await dbAll('expenses')).filter((x) => ids.has(x.pinId));
    for (const x of me.plan.places) {
      if (x.pinId && !have.has(x.pinId)) { delete x.pinId; x.noAuto = changed = true; } // its pin was deleted: don't make it again by itself
      const l = await photosOf(shotKey(x));
      if (l.length) shots.set(x.id, { n: l.length, url: URL.createObjectURL(l[0].thumb) });
    }
    me.shots = shots;
    dropShots(old);
    // prices typed with no internet get their baht value later
    for (const x of [...me.plan.costs, ...me.plan.books]) {
      if (x.amount > 0 && x.thb == null && (x.thb = await toBaht(x.amount, x.currency)) != null) changed = true;
    }
    if (changed) await dbPut('trips', me.trip);
  }
  const dropShots = (m) => m.forEach((s) => URL.revokeObjectURL(s.url));
  async function open(id, tab = 'over') {
    const trip = await dbGet('trips', id);
    if (!trip) return toast('ไม่เจอทริปนี้แล้ว');
    trip.plan = norm(trip.plan);
    await start(trip, false, tab);
  }
  async function start(trip, ro, tab) {
    stopSpin();
    closeSheet();
    clearRoute();
    searchMarker?.remove(); searchMarker = null; // and its popup
    P = { trip, plan: trip.plan, ro, tab, day: Math.max(1, dayOf(trip.plan, today())), pview: '', focus: 0, by: 'cat', bcat: '', exp: [], pins: [], shots: new Map(), mine: ro && !!db && (await dbAll('trips')).length > 0 };
    await loadSpent();
    clearMap(); roadFail.clear(); // maybe there is internet again
    panel.classList.remove('low', 'tall');
    document.body.classList.add('planning');
    root.classList.toggle('ro', ro);
    root.classList.remove('hidden');
    render(true);
  }
  function hide() {
    clearMap();
    closeModal();
    root.classList.add('hidden');
    document.body.classList.remove('planning');
    if (P) dropShots(P.shots);
    P = null;
  }
  function close() {
    const ro = P?.ro;
    hide();
    if (location.hash.startsWith('#trip=')) history.replaceState(null, '', location.pathname);
    if (ro) updateCount(); else openList();
  }

  /* ---------------- names of places in the chosen language (names.js finds them) ----------------
     What is stored stays as it was typed or found; only what is shown changes. The poster and the film use the same choice. */
  const LANG_KEY = 'poster-lang';
  let namesJob = 0;
  const kindOf = (x) => (hasPos(x) ? 'place' : 'near');
  function tongue(p, want) { // the languages to choose from, and the one in use
    if (!want) try { want = localStorage.getItem(LANG_KEY); } catch { /* blocked */ }
    const cc = mainCC(p), there = [...new Set(p.places.map((x) => PlaceNames.langOf(x.cc || cc)))].filter((l) => l && l !== 'th' && l !== 'en');
    const langs = [['th', 'ไทย'], ['en', 'English'], ...(there.length ? [['lo', (there.length === 1 && PlaceNames.label(there[0])) || 'ภาษาท้องถิ่น']] : [])];
    return { langs, lang: langs.some(([l]) => l === want) ? want : 'th' };
  }
  function askNames(p, planned = false) { // every name with where it is: there are many places with the same name in the world
    const { stops } = chain(p), cc = mainCC(p), ask = [], spot = (d) => stops.filter((s) => s.x && s.d <= d).at(-1) || stops.find((s) => s.x) || p.places.find(hasPos);
    const add = (kind, name, q, c) => q && name && ask.push({ kind, name, lat: q.lat, lng: q.lng, cc: c || cc });
    for (let d = planned ? 1 : 0; d <= nDays(p); d++) {
      for (const x of placesOf(p, d)) { const q = hasPos(x) ? x : spot(d); add(kindOf(x), x.name, q, x.cc); add('city', x.city, q, x.cc); }
      if (d) for (const b of staysOn(p, addDays(p.start, d - 1))) { const q = spot(d); add('stay', b.name, q, (q?.x || q)?.cc); }
    }
    return ask;
  }
  function freshNames() { // looks up what is not known yet, then draws again; asks nothing when nothing changed
    const me = P, { lang } = tongue(me.plan), ask = askNames(me.plan), sig = JSON.stringify([lang, ask.map((a) => [a.kind, a.name, a.cc])]);
    if (me.sig === sig) return me.named;
    const my = ++namesJob, gone = () => P !== me || my !== namesJob;
    Object.assign(me, { sig, naming: ask.length > 0 });
    return me.named = PlaceNames.get(ask, lang, undefined, gone).catch((e) => { console.error(e); return null; }).then((N) => {
      if (gone()) return;
      Object.assign(me, { N, naming: false });
      const a = document.activeElement;
      if (!(box.contains(a) && /^(INPUT|TEXTAREA)$/.test(a.tagName))) render(); // never take the keyboard away
    });
  }
  function nameOf(x, N = P?.N) {
    if (N && (N !== P?.N || P.plan.places.includes(x))) return N.of(kindOf(x), x.name);
    try { return PlaceNames.now({ ...x, kind: 'place' }, localStorage.getItem(LANG_KEY) || 'th'); } catch { return x.name; }
  }
  const cityOf = (x, N = P?.N) => (x.city ? (N ? N.of('city', x.city) : x.city) : '');
  function subOf(x) { // the line below a name: its town in the same language, without parts nobody here can read
    if (!x.sub || !P.N || tongue(P.plan).lang === 'lo') return x.sub || '';
    return x.sub.split(' · ').map((s) => [...new Set(s.split(', ').map((q) => (q === x.city ? cityOf(x) : q)).filter(PlaceNames.readableOnly))].join(', ')).filter(Boolean).join(' · ') || cityOf(x);
  }
  /* ---- what kind of place: the icon, and its word at the start of the line below the name ---- */
  const hasKind = (x) => (x.sub || '').includes(' · ') || (!!x.sub && !/[,\d]/.test(x.sub) && x.sub !== x.city && !/^แถว/.test(x.sub) && (/^[\u0e00-\u0e7f/ ]+$/.test(x.sub) || TYPES.some(([, l]) => l === x.sub)));
  function setType(x, icon) {
    const rest = !hasKind(x) ? x.sub || '' : x.sub.includes(' · ') ? x.sub.split(' · ').slice(1).join(' · ') : '';
    x.icon = icon;
    x.sub = [typeName(icon), rest].filter(Boolean).join(' · ');
  }
  const lineOfPlace = (x) => [hasKind(x) ? '' : typeName(x.icon), subOf(x)].filter(Boolean).join(' · ');
  function langRow() {
    const { langs, lang } = tongue(P.plan);
    return P.plan.places.length ? `<div class="pl-lang" role="group" aria-label="ภาษาของชื่อสถานที่"><span>${P.naming ? '⏳ กำลังแปล' : 'ชื่อสถานที่'}</span>${langs.map(([l, t]) => btn('lang', esc(t), l === lang ? 'on' : '', `data-l="${l}" aria-pressed="${l === lang}"`)).join('')}</div>` : '';
  }
  const wordsFor = (en) => ({ // the words around the names on the poster and in the film
    date: (s, o = { day: 'numeric', month: 'short' }) => (en ? new Date(toUTC(s)).toLocaleDateString('en-GB', { ...o, timeZone: 'UTC' }) : fmt(s, o)),
    unit: (s) => (en ? s.replace('ชม.', 'h').replace('นาที', 'min').replace('กม.', 'km').replace('ม.', 'm') : s),
    port: (code) => (en ? `${code} Airport` : `สนามบิน${AIR[code].name}`),
    home: en ? 'Home again 🏠' : 'ถึงบ้านแล้ว 🏠',
    some: (k, w) => `${k} ${w}${k > 1 ? 's' : ''}`,
  });

  /* ---------------- rendering ---------------- */
  const btn = (act, label, cls = 'chip', extra = '') => `<button class="${cls}" data-p="${act}" ${extra}>${label}</button>`;
  const cardHead = (ic, title, right = '') => `<div class="pl-h"><span class="pl-hic">${ic}</span><b>${title}</b><span class="pl-hr">${right}</span></div>`;
  function render(top = false) {
    if (!P) return;
    freshNames();
    const { plan: p, trip, ro } = P, n = nDays(p);
    P.day = Math.min(Math.max(1, P.day), Math.max(1, n));
    el('.pl-top').innerHTML = `<button class="icon" data-p="close" aria-label="กลับ">‹</button>
      <div class="pl-ttl"><b>${esc(trip.name)}</b><small>${n ? `${fmt(p.start)} – ${fmt(p.end)} · ${n} วัน` : 'ยังไม่ได้ใส่วันเดินทาง'}</small></div>
      ${ro ? '<span class="pl-ro">👀 ดูอย่างเดียว</span>' : btn('share', '📤', 'icon', 'aria-label="แชร์ทริป"') + btn('edit', '✏️', 'icon', 'aria-label="แก้ข้อมูลทริป"')}`;
    el('.pl-nav').innerHTML = Object.entries(TABS).map(([k, [ic, l]]) =>
      `<button data-p="tab" data-tab="${k}" class="${k === P.tab ? 'on' : ''}" ${k === P.tab ? 'aria-current="page"' : ''}><span>${ic}</span>${l}</button>`).join('');
    const onMap = P.tab === 'places' || P.tab === 'days';
    panel.classList.toggle('on-map', onMap);
    panel.classList.toggle('can-play', onMap && chain(p).stops.length > 0);
    if (!onMap) panel.classList.remove('tall');
    if (!onMap) panel.classList.remove('low');
    const y = box.scrollTop, x = el('.pl-days')?.scrollLeft || 0;
    box.innerHTML = (ro ? `<div class="pl-copy"><b>📥 ทริปจากลิงก์</b>${P.mine ? btn('merge', '➕ เพิ่มเข้าทริปที่มีอยู่', 'primary') : ''}${btn('copy', P.mine ? 'แยกเป็นทริปใหม่' : '➕ คัดลอกไปที่ทริปของฉัน', P.mine ? 'ghost' : 'primary')}</div>` : '')
      + { over: vOver, places: vPlaces, days: vDays, money: vMoney, checks: vChecks }[P.tab]()
      + (onMap ? '<p class="note">แผนที่ © OpenStreetMap · OpenFreeMap · เส้นทาง FOSSGIS · ระยะทางและเวลาเป็นค่าประมาณ ไม่รวมรถติด</p>' : '');
    box.scrollTop = top ? 0 : y;
    if (el('.pl-days')) el('.pl-days').scrollLeft = x;
    if (onMap) drawMap(); else clearMap();
  }

  /* ---- overview ---- */
  function mainCC(p) {
    const n = {};
    for (const x of p.places) if (x.cc) n[x.cc] = (n[x.cc] || 0) + 1;
    const best = Object.entries(n).sort((a, b) => b[1] - a[1])[0];
    if (best) return best[0];
    const f = p.books.find((b) => b.type === 'flight' && AIR[b.to]);
    return { 'Asia/Tokyo': 'JP', 'Asia/Bangkok': 'TH', 'Asia/Seoul': 'KR', 'Asia/Taipei': 'TW' }[f && AIR[f.to].tz] || '';
  }
  // our own little cartoon landscape, different per country
  function hero(cc) {
    const I = '#2b2140', s = `stroke="${I}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;
    const cloud = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M0 20a12 12 0 0 1 4-23a17 17 0 0 1 32-3a13 13 0 0 1 8 26z" fill="#fff" ${s}/></g>`;
    const palm = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M0 0c4-24 2-44-4-62l8-2c7 20 8 42 6 64z" fill="#b5793f" ${s}/>${[-150, -110, -60, -20, 25].map((a) => `<path d="M0 0q22-16 44 2q-22-4-44-2z" transform="translate(0 -62) rotate(${a})" fill="#2bb673" ${s}/>`).join('')}</g>`;
    const scene = {
      JP: `<path d="M150 165L232 62q14-12 28 0l82 103z" fill="#8a9be8" ${s}/><path d="M209 91l23-29q14-12 28 0l23 29l-13 9l-12-9l-12 10l-12-10l-12 9z" fill="#fff" ${s}/>
        <g transform="translate(320 104)"><path d="M10 14v56M62 14v56" stroke="${I}" stroke-width="13"/><path d="M10 14v56M62 14v56" stroke="#ff5a4d" stroke-width="7"/><path d="M-8 0q44 10 88 0l-3 13q-41 7-82 0z" fill="#ff5a4d" ${s}/><path d="M2 27h68v9H2z" fill="#ff5a4d" ${s}/></g>`,
      TH: `<g transform="translate(236 40)"><path d="M26 0l6 34h-12z" fill="#ffd84d" ${s}/><path d="M12 62q14-10 14-30q0 20 14 30z" fill="#ffd84d" ${s}/><path d="M2 92q2-24 24-32q22 8 24 32z" fill="#ffe89a" ${s}/><path d="M-8 92h68v16H-8zM-18 108h88v20h-88z" fill="#fff3c4" ${s}/></g>${palm(352, 172, 1)}${palm(182, 170, .8)}`,
      KR: `<g transform="translate(206 74)"><path d="M10 40h100v46H10z" fill="#ff8a7a" ${s}/><path d="M50 56h20v30H50z" fill="${I}"/><path d="M-10 42q16-4 24-24h92q8 20 24 24q-70 8-140 0z" fill="#2bb673" ${s}/><path d="M26 18q8-3 12-14h44q4 11 12 14z" fill="#7be0b5" ${s}/></g>`,
    }[cc] || `<g transform="translate(262 78)"><path d="M0-52a34 34 0 0 1 34 34c0 18-16 28-24 40h-20c-8-12-24-22-24-40a34 34 0 0 1 34-34z" fill="#ff6b6b" ${s}/><path d="M0-52c-12 10-14 50-8 74h16c6-24 4-64-8-74z" fill="#ffd84d" ${s}/><path d="M-9 30h18v14H-9zM-8 22v8M8 22v8" fill="#b5793f" ${s}/></g>${palm(356, 172, 1)}`;
    return `<svg viewBox="0 0 400 210" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="400" height="210" fill="#a9e2ff"/><circle cx="66" cy="58" r="26" fill="#ffd84d" ${s}/>
      ${[0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<path d="M66 22v-9" transform="rotate(${a} 66 58)" ${s}/>`).join('')}
      ${cloud(120, 40, .9)}${cloud(318, 32, .75)}${scene}
      <path d="M-5 172q60-34 130-10t140 4t140-8v60H-5z" fill="#8ee07a" ${s}/><path d="M-5 192q70-16 150-4t260-6v40H-5z" fill="#5cc85a" ${s}/></svg>`;
  }
  function when(p) {
    if (!nDays(p)) return '';
    const t = today(), a = diff(t, p.start);
    if (a > 0) return `⏳ อีก ${a} วัน`;
    if (diff(t, p.end) >= 0) return `🎉 วันที่ ${dayOf(p, t)} ของทริป`;
    return '✓ จบแล้ว';
  }
  /* ---- a hotel written down only as spending belongs among the bookings too, without typing it twice ---- */
  const bare = (s) => (s || '').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, '');
  function stayCosts(p) { // own: booking id → its price from the budget; extra: hotels that have no booking yet
    const own = new Map(), extra = [], left = [];
    if (P.ro && !p.books.length) return { own, extra }; // the owner chose not to share bookings
    const open = p.books.filter((b) => b.type === 'stay' && !(b.amount > 0)), any = bare(EXP_CATS.stay[1]);
    const take = (c, b) => { own.set(b.id, c); open.splice(open.indexOf(b), 1); };
    for (const c of p.costs) { // the same name first...
      if (c.cat !== 'stay' || !(c.amount > 0)) continue;
      const n = bare(c.name), b = n.length > 3 && n !== any && open.find((x) => { const m = bare(x.name); return m.length > 3 && (m.includes(n) || n.includes(m)); });
      if (b) take(c, b); else left.push(c);
    }
    for (const c of left) { // ...then the same night
      const date = c.day && c.day <= nDays(p) ? addDays(p.start, c.day - 1) : '', at = date ? open.filter((b) => b.date <= date && b.date2 > date) : [];
      if (at.length === 1) take(c, at[0]);
      else extra.push({ id: '', cost: c.id, type: 'stay', name: bare(c.name) === any ? '' : c.name, date, date2: date ? addDays(date, 1) : '', amount: c.amount, currency: c.currency });
    }
    return { own, extra };
  }
  const staysOn = (p, night) => [...p.books.filter((b) => b.type === 'stay'), ...stayCosts(p).extra].filter((b) => b.date && b.date <= night && b.date2 > night);
  function nightsMissing(p) {
    const miss = [];
    for (let d = 1; d < nDays(p); d++) {
      const night = addDays(p.start, d - 1);
      if (!staysOn(p, night).length) miss.push(night);
    }
    return miss;
  }
  function vOver() {
    const { plan: p, trip, ro } = P, n = nDays(p), miss = nightsMissing(p), tot = spent().reduce((s, x) => s + (x.thb || 0), 0);
    const cities = [...new Set(p.places.map((x) => cityOf(x)).filter(Boolean))].slice(0, 12), ccs = [...new Set(p.places.map((x) => x.cc).filter(Boolean))];
    const planned = p.places.filter((x) => x.day).length, km = tripKm(p), buddy = ro ? '' : Game.partnerArt();
    const { own, extra } = stayCosts(p), books = [...p.books, ...extra];
    const cats = Object.entries(BOOK).map(([k, b]) => [k, b, books.filter((x) => x.type === k)]).filter(([, , l]) => l.length);
    const cat = cats.some(([k]) => k === P.bcat) ? P.bcat : cats[0]?.[0];
    return `<div class="pl-hero">${hero(mainCC(p))}${buddy ? `<div class="pl-buddy">${buddy}</div>` : ''}</div>
      <div class="pl-name"><h2>${esc(trip.name)}</h2><span>${n ? `${fmt(p.start)} – ${fmt(p.end, { day: 'numeric', month: 'short', year: 'numeric' })}` : ''} ${when(p) ? `<i class="tag">${when(p)}</i>` : ''}</span></div>
      ${n || ro ? '' : btn('edit', '🗓️ ใส่วันเดินทางก่อน แล้ววางแผนรายวันได้เลย', 'primary pl-wide')}
      <div class="pl-stats">
        ${btn('tab', `<span>🗓️</span><b>${n ? `${n} วัน` : '–'}</b><small>${n > 1 ? `${n - 1} คืน` : n ? 'ไปเช้าเย็นกลับ' : 'ยังไม่มีวันที่'}</small>`, 'pl-stat', 'data-tab="days" style="--c:#8fd3ff"')}
        <div class="pl-stat" style="--c:#c9b6ff"><span>🛏️</span><b>${n > 1 && !(ro && !p.books.length) ? `${n - 1 - miss.length}/${n - 1} คืน` : '–'}</b><small>${ro && !p.books.length ? 'ไม่ได้แชร์ที่พัก' : n > 1 ? (miss.length ? `ขาดที่พัก ${fmt(miss[0])}${miss.length > 1 ? ` +${miss.length - 1}` : ''}` : 'มีที่พักครบ ✓') : 'ที่พัก'}</small></div>
        ${btn('tab', `<span>📍</span><b>${p.places.length} ที่</b><small>ลงแผนแล้ว ${planned}</small>`, 'pl-stat', 'data-tab="places" style="--c:#ffb9a3"')}
        ${btn('tab', `<span>💰</span><b>${tot ? baht(tot) : '–'}</b><small>${p.budget ? `จากงบ ${baht(p.budget)}` : 'ยังไม่ตั้งงบ'}</small>`, 'pl-stat', 'data-tab="money" style="--c:#ffd84d"')}
      </div>
      <div class="card pl-card">${cardHead('📖', 'เกี่ยวกับทริปนี้')}
        ${ro ? `<p class="pl-about">${esc(p.about) || '<span class="muted">ไม่มีคำบรรยาย</span>'}</p>` : `<textarea id="plAbout" placeholder="ไปกับใคร อยากให้ทริปนี้เป็นยังไง...">${esc(p.about)}</textarea>`}
        ${ccs.length || cities.length ? `<div class="row pl-tags">${ccs.map((c) => `<span class="pl-tag on">${flag(c)} ${c}</span>`).join('')}${cities.map((c) => `<span class="pl-tag">📍 ${esc(c)}</span>`).join('')}</div>` : ''}
        <p class="pl-facts">👥 ${p.people} คน${km ? ` · 🛣️ ในทริปราว ${km} กม.` : ''}</p></div>
      <div class="card pl-card">${cardHead('🎫', `การจอง${books.length ? ` <i class="tag">${books.length}</i>` : ''}`)}
        ${cats.length ? `<div class="pl-bcats">${cats.map(([k, b, l]) => btn('bcat', `<span>${b.ic}</span>${b.label}<small>${l.length} รายการ</small>`, k === cat ? 'on' : '', `data-k="${k}" style="--c:${b.c}"`)).join('')}</div>
          ${books.filter((b) => b.type === cat).sort(byWhen).map((b) => bookCard(b, own.get(b.id))).join('')}` : `<p class="muted">${ro ? 'เจ้าของทริปไม่ได้แชร์การจอง' : 'เก็บเที่ยวบิน ที่พัก รถเช่า ไว้ดูที่เดียว'}</p>`}
        <div class="row pl-edit">${Object.entries(BOOK).map(([k, b]) => btn('book', `＋ ${b.ic} ${b.label}`, 'chip', `data-type="${k}"`)).join('')}</div></div>
      ${ro ? '' : `<div class="card pl-card">${cardHead('🗺️', 'หมุดที่ไปมาแล้ว')}<p class="muted">ปักจริงในทริปนี้ ${P.pins.length} ที่</p>
        <div class="row">${P.pins.length ? btn('route', '🗺️ ดูเส้นทางบนลูกโลก') : ''}${activeTrip.get() === trip.id ? '<span class="pl-tag on">✓ หมุดใหม่เข้าทริปนี้</span>' : btn('use', '📍 ให้หมุดใหม่เข้าทริปนี้')}</div></div>`}`;
  }
  const byWhen = (a, b) => `${a.date || '9999'}${a.dep || ''}`.localeCompare(`${b.date || '9999'}${b.dep || ''}`);
  // paid or not is only about our own bookings: never shown on a shared plan
  const paidTag = (b) => (P.ro || !(b.amount > 0 || b.paid) ? '' : `<i class="tag pl-paid ${b.paid ? 'yes' : ''}">${b.paid ? '✅ จ่ายแล้ว' : '⏳ ยังไม่จ่าย'}</i>`);
  const fromMoney = '<i class="tag pl-paid yes">💰 จากค่าใช้จ่าย</i>';
  function bookCard(b, c) { // c: its price, when that was written down in the budget
    const price = b.amount > 0 ? fmtMoney(b.amount, b.currency) : c ? fmtMoney(c.amount, c.currency) : '';
    const foot = [b.name, b.no, price].filter(Boolean).map(esc).join(' · ');
    const wrap = (inner) => `<button class="pl-book" data-p="book" data-id="${esc(b.id)}" ${b.cost ? `data-type="${b.type}" data-cost="${esc(b.cost)}"` : ''} style="--c:${BOOK[b.type].c}">${inner}</button>`;
    if (b.cost) {
      return wrap(`<div class="pl-bdate">${b.date ? `คืนวัน${fmtW(b.date)}` : 'ยังไม่ได้ใส่วันพัก'}${fromMoney}</div><div class="pl-bname"><b>${esc(b.name || BOOK.stay.label)}</b></div>
        <div class="pl-bfoot">${esc(price)}${P.ro ? '' : ` · <u>${b.date ? 'แตะแก้วันเช็คอิน–เช็คเอาท์' : 'แตะใส่วันเช็คอิน–เช็คเอาท์'}</u>`}</div>`);
    }
    if (b.type === 'flight' || b.type === 'train') {
      const len = b.type === 'flight' ? flightLen(b) : null, plus = b.date2 && b.date ? diff(b.date, b.date2) : 0;
      const side = (code, time, extra = '') => `<div><b>${esc(time || '--:--')}${extra}</b><small>${esc(code || '?')}${AIR[code] && b.type === 'flight' ? ` · ${AIR[code].name}` : ''}</small></div>`;
      return wrap(`<div class="pl-bdate">${fmtW(b.date)}${paidTag(b)}</div><div class="pl-leg">${side(b.from, b.dep)}<span class="pl-fly"><i>${BOOK[b.type].ic}</i>${len ? `<small>${fmtMin(len)}</small>` : ''}</span>${side(b.to, b.arr, plus > 0 ? `<sup>+${plus}</sup>` : '')}</div>${foot ? `<div class="pl-bfoot">${foot}</div>` : ''}`);
    }
    const nights = b.date && b.date2 ? diff(b.date, b.date2) : 0;
    return wrap(`<div class="pl-bdate">${fmtW(b.date)}${b.date2 ? ` → ${fmtW(b.date2)}` : ''}${c ? fromMoney : paidTag(b)}</div><div class="pl-bname"><b>${esc(b.name || BOOK[b.type].label)}</b>${nights > 0 ? `<i class="tag">${nights} ${b.type === 'stay' ? 'คืน' : 'วัน'}</i>` : ''}</div>${price ? `<div class="pl-bfoot">${esc(price)}</div>` : ''}`);
  }

  /* ---- places + days ---- */
  const placesOf = (p, d) => p.places.filter((x) => (x.day || 0) === d);
  const hasPos = (x) => Number.isFinite(x.lat) && Number.isFinite(x.lng);
  function dayM(list) { const q = list.filter(hasPos); let m = 0; for (let i = 1; i < q.length; i++) m += hop(q[i - 1], q[i]).m; return m; }
  const tripKm = (p) => Math.round(sumLegs(chain(p).legs).m / 1000);
  const badge = (txt, c) => `<span class="pl-num" style="--c:${c}">${txt}</span>`;
  function placeRow(x, num) {
    return `<button class="pl-place" data-p="place" data-id="${esc(x.id)}">${num}<span class="pl-pt"><b>${x.time ? `<i class="pl-time">${esc(x.time)}</i> ` : ''}${esc(nameOf(x))}${x.pinId ? ' ✅' : ''}</b>
      <small>${esc(x.icon || '📍')} ${esc(lineOfPlace(x) || (hasPos(x) ? '' : 'ยังไม่มีตำแหน่ง'))}</small>${untyped(x.icon) && !P.ro ? '<span class="pl-notype">🏷️ แตะเลือกว่าที่นี่คืออะไร</span>' : ''}${x.note ? `<em>📝 ${esc(x.note)}</em>` : ''}</span></button>`;
  }
  function camBtn(x) { // no photo yet: straight to the camera or the photo library; otherwise the first photo, which opens the place
    if (P.ro) return '';
    const s = P.shots.get(x.id);
    return s ? `<button class="pl-cam" data-p="place" data-id="${esc(x.id)}" aria-label="ดูรูป ${s.n} รูปของ ${esc(nameOf(x))}"><img src="${s.url}" alt=""><i>${s.n}</i></button>`
      : `<button class="pl-cam" data-p="shoot" data-id="${esc(x.id)}" aria-label="เพิ่มรูปที่ ${esc(nameOf(x))}">📷</button>`;
  }
  const placeLine = (x, num) => `<div class="pl-row">${placeRow(x, num)}${camBtn(x)}</div>`;
  function autoRow() {
    if (P.ro || tripEnded(P.trip)) return '';
    const on = autoOn();
    return `<button class="pl-auto ${on ? 'on' : ''}" data-p="auto" role="switch" aria-checked="${on}"><span><b>📍 ไปถึงแล้วปักหมุดให้เอง</b><small>${!on ? 'ปิดอยู่ แตะเพื่อเปิด' : denied ? '⚠️ แอปยังดูตำแหน่งไม่ได้ แตะเพื่อลองอีกที' : rough ? '⚠️ ตำแหน่งไม่แม่นพอ เปิด “ตำแหน่งที่ตั้งที่แม่นยำ” ให้แอปก่อน' : 'แค่เปิดแอปตอนอยู่ที่นั่น'}</small></span><i></i></button>`;
  }
  /* ---- the way the trip goes: stops in order, and how to get from one to the next ---- */
  // places of a day plus the airports of that day's flights, in the order they happen
  function stopsOf(p, d) {
    const n = nDays(p), date = n ? addDays(p.start, d - 1) : '', l = placesOf(p, d).filter(hasPos).map((x) => ({ lat: x.lat, lng: x.lng, d, x }));
    let front = 0;
    for (const b of date ? p.books.filter((q) => q.type === 'flight').sort(byWhen) : []) {
      const a = AIR[b.from], z = AIR[b.to], dep = b.date === date, arr = (b.date2 || b.date) === date;
      if (!a || !z || (!dep && !arr)) continue;
      const add = [], t = dep ? b.dep : b.arr;
      if (dep) add.push({ lat: a.lat, lng: a.lng, d, air: b.from });
      if (arr) add.push({ lat: z.lat, lng: z.lng, d, air: b.to, from: a, b });
      const later = t ? l.findIndex((s) => s.x?.time && s.x.time > t) : -1, timed = t && l.some((s) => s.x?.time);
      const first = later < 0 && !timed && (dep && arr ? d === 1 || (d < n && b.dep && b.dep < '12:00') : arr);
      l.splice(later >= 0 ? later : first ? front : l.length, 0, ...add);
      if (first) front += add.length;
    }
    return l;
  }
  function chain(p, only = 0) { // the whole trip, or only one day
    const stops = [], legs = [];
    for (let d = only || 1; d <= (only || nDays(p)); d++) stops.push(...stopsOf(p, d));
    let no = 0;
    stops.forEach((b, i) => {
      if (b.x) b.no = ++no;
      const a = b.from || stops[i - 1];
      if (!a) return;
      const m = distM(a.lat, a.lng, b.lat, b.lng);
      if (m < 30) return;
      legs.push(b.leg = { a, b, d: b.d, k: b.from ? 'air' : m > 1.5e6 ? 'far' : 'road', foot: m <= 1500 });
    });
    return { stops, legs };
  }
  // roads already looked up, kept on the phone so the plan also works with no internet
  const ROAD_KEY = 'plan-roads', LEG = new Map(), roadFail = new Set();
  let ROADS = {}, roadJob = 0, roadAt = 0;
  const ll5 = (x) => `${x.lng.toFixed(5)},${x.lat.toFixed(5)}`;
  const learn = (key) => { const [mode, ...q] = key.split(';'); ROADS[key].l.forEach((v, i) => LEG.set(`${mode};${q[i]};${q[i + 1]}`, v)); };
  try { ROADS = JSON.parse(localStorage.getItem(ROAD_KEY)) || {}; Object.keys(ROADS).forEach(learn); } catch { ROADS = {}; }
  function keepRoads() {
    const by = Object.entries(ROADS).sort((a, b) => b[1].t - a[1].t);
    for (const n of [80, 30, 10]) { try { localStorage.setItem(ROAD_KEY, JSON.stringify(Object.fromEntries(by.slice(0, n)))); return; } catch { /* full: keep fewer */ } }
  }
  function hop(a, b) { // metres and seconds between two stops: by road if we know it, a guess if not
    const m = distM(a.lat, a.lng, b.lat, b.lng), foot = m <= 1500, r = LEG.get(`${foot ? 'foot' : 'car'};${ll5(a)};${ll5(b)}`);
    return r ? { foot, m: r[0], s: r[1], real: true } : { foot, m: m * 1.3, s: (m * 1.3) / (foot ? 1.25 : m > 3e4 ? 17 : m > 1e4 ? 11 : 7) }; // long drives use faster roads
  }
  const fmtS = (s) => fmtMin(Math.max(1, s < 5400 ? Math.round(s / 60) : Math.round(s / 300) * 5));
  const hopTxt = (h) => `${h.foot ? '🚶' : '🚗'} ${fmtDist(h.m)} · ${h.real ? '' : 'ราว '}${fmtS(h.s)}`;
  const sumLegs = (legs) => legs.filter((g) => g.k === 'road').reduce((t, g) => { const h = hop(g.a, g.b); return { m: t.m + h.m, s: t.s + h.s }; }, { m: 0, s: 0 });
  function runsOf(legs) { // legs that can be asked for together: same day, same way of travelling
    const runs = [];
    legs.forEach((g, i) => {
      if (g.k !== 'road') return;
      const r = runs.at(-1), q = legs[i - 1];
      if (r && r.last === q && q.b === g.a && r.foot === g.foot && r.d === g.d && q.a.d === g.d && r.legs.length < 20) { r.legs.push(g); r.last = g; }
      else runs.push({ legs: [g], last: g, foot: g.foot, d: g.d });
    });
    for (const r of runs) r.key = [r.foot ? 'foot' : 'car', ll5(r.legs[0].a), ...r.legs.map((g) => ll5(g.b))].join(';');
    return runs;
  }
  async function loadRoads(runs) { // free OpenStreetMap routing (FOSSGIS): one request a second
    const my = ++roadJob;
    for (const { key, foot } of runs) {
      if (ROADS[key] || roadFail.has(key)) continue;
      await new Promise((r) => setTimeout(r, Math.max(0, roadAt + 1100 - Date.now())));
      if (my !== roadJob || !P) return;
      roadAt = Date.now();
      try {
        const j = await fetchJSON(`https://routing.openstreetmap.de/${foot ? 'routed-foot/route/v1/foot' : 'routed-car/route/v1/driving'}/${key.split(';').slice(1).join(';')}?overview=full&geometries=polyline`, undefined, 15000);
        if (j.code !== 'Ok' || !j.routes?.[0] || j.waypoints.some((w) => w.distance > 3000)) throw new Error('no route');
        ROADS[key] = { g: j.routes[0].geometry, l: j.routes[0].legs.map((g) => [Math.round(g.distance), Math.round(g.duration)]), t: Date.now() };
        learn(key);
        keepRoads();
      } catch { roadFail.add(key); continue; } // the dashed guess stays
      if (my !== roadJob || !P) return;
      paintLines();
      render();
    }
  }
  function unpoly(s) { // Google's "encoded polyline" → [[lng, lat]]
    const out = [];
    let i = 0, lat = 0, lng = 0;
    const next = () => { let r = 0, k = 0, c; do { c = s.charCodeAt(i++) - 63; r |= (c & 31) << k; k += 5; } while (c >= 32); return r & 1 ? ~(r >> 1) : r >> 1; };
    while (i < s.length) { lat += next(); lng += next(); out.push([lng / 1e5, lat / 1e5]); }
    return out;
  }

  /* ---- the summary: every day in order, next to the whole route on the map ---- */
  const viewSeg = () => `<div class="pl-seg">${btn('pview', '🗺️ แผนสรุป', P.pview === 'sum' ? 'on' : '', 'data-k="sum"')}${btn('pview', '⭐ รายการที่เก็บ', P.pview === 'list' ? 'on' : '', 'data-k="list"')}</div>`;
  function vSum() {
    const { plan: p, ro } = P, n = nDays(p), { stops, legs } = chain(p), tot = sumLegs(legs), air = legs.filter((g) => g.k === 'air').length, loose = placesOf(p, 0).length;
    const chips = Array.from({ length: n }, (_, i) => i + 1).map((k) => { const dt = addDays(p.start, k - 1); return btn('focus', `<small>วันที่ ${k}</small><b>${fmt(dt, { day: 'numeric' })}</b><small>${fmt(dt, { weekday: 'short' })}</small>`, k === P.focus ? 'on' : '', `data-d="${k}" style="--c:${dayColor(k)}"`); }).join('');
    const dayCard = (d) => {
      const date = addDays(p.start, d - 1), t = sumLegs(legs.filter((g) => g.d === d)), mine = stops.filter((s) => s.d === d), blind = placesOf(p, d).filter((x) => !hasPos(x));
      const ev = events(p, date).filter((e) => { const b = p.books.find((q) => q.id === e.id); return b.type !== 'stay' && !(b.type === 'flight' && AIR[b.from] && AIR[b.to]); });
      const sleep = staysOn(p, date);
      const legRow = (g) => {
        if (!g) return '';
        if (g.k === 'road') return `<span class="pl-lg">${hopTxt(hop(g.a, g.b))}${wayBtn(g, legs)}</span>`;
        if (g.k === 'far') return '<span class="pl-lg">🌏 ไกลมาก ยังไม่ได้ใส่เที่ยวบิน</span>';
        const b = g.b.b, len = flightLen(b);
        return `<span class="pl-lg">✈️ ${[[b.name, b.no].filter(Boolean).map(esc).join(' '), b.dep && b.arr ? `${esc(b.dep)} → ${esc(b.arr)}` : '', len ? fmtMin(len) : ''].filter(Boolean).join(' · ') || 'บิน'}</span>`;
      };
      const row = (num, x) => `<button class="pl-stop" data-p="place" data-id="${esc(x.id)}">${num}<span>${x.time ? `<i class="pl-time">${esc(x.time)}</i> ` : ''}${esc(nameOf(x))}${x.pinId ? ' ✅' : ''}${P.shots.has(x.id) ? ` <small>📷 ${P.shots.get(x.id).n}</small>` : ''}</span></button>`;
      return `<section class="pl-sum" data-day="${d}" style="--c:${dayColor(d)}"><button class="pl-sumh" data-p="focus" data-d="${d}"><b>วันที่ ${d} · ${fmtW(date)}</b><small>${t.m ? `🛣️ ${fmtDist(t.m)} · ${fmtS(t.s)}` : ''}</small></button>
        ${ev.map((e) => `<div class="pl-stop"><span>${e.ic} ${e.t ? `<b>${esc(e.t)}</b> ` : ''}${esc(e.txt)}</span></div>`).join('')}
        ${mine.map((s) => legRow(s.leg) + (s.x ? row(badge(s.no, dayColor(d)), s.x) : `<div class="pl-stop">${badge('✈️', '#fff')}<span>สนามบิน${esc(AIR[s.air].name)} (${esc(s.air)})</span></div>`)).join('')}
        ${blind.map((x) => row(badge('–', dayColor(d)), x)).join('')}
        ${mine.length || blind.length || ev.length ? '' : `<p class="muted">ยังว่างอยู่ ${btn('goday', '＋ ใส่ที่เที่ยว', 'chip pl-edit', `data-d="${d}"`)}</p>`}
        ${sleep.map((b) => `<div class="pl-stop pl-zz"><span>🌙 นอนที่ ${esc(b.name || 'ที่พัก')}</span></div>`).join('')}</section>`;
    };
    return `<div class="pl-days">${btn('focus', '<small>ดู</small><b>🗺️</b><small>ทั้งทริป</small>', P.focus ? '' : 'on', 'data-d="0" style="--c:#ffd84d"')}${chips}</div>
      ${stops.length ? btn('play', '▶ เล่นทริป', 'primary pl-wide pl-playw') : ''}${stops.some((s) => s.x) ? btn('poster', '🖼️ เซฟแผนทั้งทริปเป็นรูป', 'ghost pl-wide pl-poster') : ''}
      <div class="pl-stats pl-3"><div class="pl-stat" style="--c:#7be0b5"><small>ระยะทางรวม</small><b>${tot.m ? `${tot.m < 1e5 ? (tot.m / 1000).toFixed(1) : Math.round(tot.m / 1000)} กม.` : '–'}</b></div><div class="pl-stat" style="--c:#8fd3ff"><small>เวลาบนถนน</small><b>${tot.s ? fmtS(tot.s).replace(' นาที', ' น.') : '–'}</b></div><div class="pl-stat" style="--c:#ffb9a3"><small>แวะ${air ? ` · บิน ${air}` : ''}</small><b>${p.places.length - loose} ที่</b></div></div>
      ${Array.from({ length: n }, (_, i) => dayCard(i + 1)).join('')}
      ${loose ? `<p class="muted">⭐ อีก ${loose} ที่ยังไม่ลงวัน ดูได้ใน “รายการที่เก็บ”</p>` : ''}`;
  }
  function vPlaces() {
    const { plan: p, ro } = P, saved = placesOf(p, 0), n = nDays(p);
    P.pview ||= p.places.some((x) => x.day) && n ? 'sum' : 'list';
    if (P.pview === 'sum' && n) return viewSeg() + langRow() + vSum();
    const no = new Map(chain(p).stops.filter((s) => s.x).map((s) => [s.x, s.no])); // same numbers as on the map
    const days = Array.from({ length: n }, (_, i) => i + 1).filter((d) => placesOf(p, d).length);
    return `${n ? viewSeg() : ''}${langRow()}${ro ? '' : btn('add', '🔎 หาที่อยากไป แล้วเก็บไว้', 'primary pl-wide', 'data-day="0"')}
      <div class="pl-sec">⭐ ที่เก็บไว้ ยังไม่ลงวัน <i class="tag">${saved.length}</i></div>
      ${saved.map((x) => placeLine(x, badge('★', dayColor(0)))).join('') || `<p class="muted">${p.places.length ? 'ลงแผนครบทุกที่แล้ว 🎉' : 'ยังไม่มี ลองค้นชื่อที่เที่ยวหรือร้านที่อยากไป'}</p>`}
      ${days.map((d) => `<div class="pl-sec">${badge(d, dayColor(d))} วันที่ ${d} · ${fmtW(addDays(p.start, d - 1))}</div>${placesOf(p, d).map((x) => placeLine(x, badge(no.get(x) || '–', dayColor(d)))).join('')}`).join('')}`;
  }
  // flights, check-ins and car pick-ups that belong on a date
  function events(p, date) {
    const ev = [];
    for (const b of p.books) {
      const add = (t, ic, txt, at = t || '') => ev.push({ t: t || '', at, ic, txt, id: b.id }); // at: where it sorts in the day
      if (b.type === 'flight' || b.type === 'train') {
        const ic = BOOK[b.type].ic, tag = [b.name, b.no].filter(Boolean).join(' ');
        if (b.date === date) add(b.dep, ic, `ออกจาก ${b.from || '?'} ไป ${b.to || '?'}${(b.date2 || b.date) === date && b.arr ? ` ถึง ${b.arr}` : ''}${tag ? ` · ${tag}` : ''}`);
        else if (b.date2 === date) add(b.arr, ic, `ถึง ${b.to || '?'}${tag ? ` · ${tag}` : ''}`);
      } else {
        const w = b.type === 'stay' ? ['เช็คอิน', 'เช็คเอาท์'] : ['รับรถ', 'คืนรถ'];
        if (b.date === date) add('', BOOK[b.type].ic, `${w[0]} ${b.name || ''}`, '~'); // after the flights
        if (b.date2 === date) add('', BOOK[b.type].ic, `${w[1]} ${b.name || ''}`);
      }
    }
    return ev.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
  }
  function vDays() {
    const { plan: p, ro } = P, n = nDays(p);
    if (!n) return `<div class="pl-empty"><div>🗓️</div><b>ยังไม่ได้ใส่วันเดินทาง</b>${ro ? '' : btn('edit', 'ใส่วันเดินทาง', 'primary')}</div>`;
    const d = P.day, date = addDays(p.start, d - 1), list = placesOf(p, d), pos = list.filter(hasPos);
    const chips = Array.from({ length: n }, (_, i) => i + 1).map((k) => { const dt = addDays(p.start, k - 1); return btn('day', `<small>วันที่ ${k}</small><b>${fmt(dt, { day: 'numeric' })}</b><small>${fmt(dt, { weekday: 'short' })}</small>`, k === d ? 'on' : '', `data-d="${k}" style="--c:${dayColor(k)}"`); }).join('');
    let k = 0, prev = null;
    const all = chain(p);
    const rows = list.map((x, i) => {
      let leg = '';
      if (hasPos(x)) {
        if (prev) leg = `<a class="pl-hop" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&origin=${prev.lat},${prev.lng}&destination=${x.lat},${x.lng}">↓ ${hopTxt(hop(prev, x))} <u>ดูทาง</u></a>${((g) => (g ? `<div class="pl-tool">${wayBtn(g, all.legs)}</div>` : ''))(all.legs.find((g) => g.a.x === prev && g.b.x === x))}`;
        prev = x;
      }
      return `${leg}<div class="pl-row">${placeRow(x, badge(hasPos(x) ? ++k : '–', dayColor(d)))}${camBtn(x)}<span class="pl-move pl-edit">${btn('up', '▲', '', `data-id="${esc(x.id)}" aria-label="เลื่อนขึ้น" ${i ? '' : 'disabled'}`)}${btn('down', '▼', '', `data-id="${esc(x.id)}" aria-label="เลื่อนลง" ${i < list.length - 1 ? '' : 'disabled'}`)}</span></div>${hasPos(x) && !ro ? `<div class="pl-tool">${btn('near', '✨ ใกล้ๆ ที่นี่มีอะไร', 'chip', `data-id="${esc(x.id)}"`)}</div>` : ''}`;
    }).join('');
    const sleep = staysOn(p, date);
    const ll = (x) => `${x.lat},${x.lng}`, mid = pos.slice(1, -1).slice(0, 9);
    return `<div class="pl-days">${chips}</div>${langRow()}
      ${chain(p).stops.length ? btn('play', '▶ เล่นทริป', 'primary pl-wide pl-playw') : ''}
      <div class="pl-sec">${fmt(date, { weekday: 'long', day: 'numeric', month: 'long' })}${pos.length > 1 ? ` <i class="tag">≈ ${fmtDist(dayM(list))}</i>` : ''}</div>
      ${events(p, date).map((e) => `<button class="pl-ev" data-p="book" data-id="${esc(e.id)}">${e.ic} ${e.t ? `<b>${esc(e.t)}</b> ` : ''}${esc(e.txt)}</button>`).join('')}
      ${rows ? autoRow() + rows : '<p class="muted">วันนี้ยังว่างอยู่</p>'}
      ${sleep.map((b) => `<div class="pl-ev">🌙 คืนนี้นอนที่ <b>${esc(b.name || 'ที่พัก')}</b></div>`).join('')}
      <div class="row pl-foot">${ro ? '' : btn('add', `＋ เพิ่มที่ในวันที่ ${d}`, 'primary', `data-day="${d}"`)}
      ${pos.length > 1 ? `<a class="chip" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&origin=${ll(pos[0])}&destination=${ll(pos[pos.length - 1])}${mid.length ? `&waypoints=${encodeURIComponent(mid.map(ll).join('|'))}` : ''}">🧭 เปิดทั้งวันใน Google Maps</a>` : ''}</div>`;
  }

  /* ---- money ---- */
  function spent() { // ref: the stored thing itself, src: where it lives
    const p = P.plan, pay = (x) => ({ by: x.by || '', not: x.not || [], ref: x });
    return [
      ...p.books.filter((b) => b.amount > 0).map((b) => ({ ...pay(b), id: b.id, act: 'book', cat: BOOK[b.type].cat, name: b.name || (b.from ? `${b.from} – ${b.to}` : BOOK[b.type].label), amount: b.amount, currency: b.currency, thb: b.thb, day: dayOf(p, b.date), due: !b.paid })),
      ...p.costs.map((c) => ({ ...c, ...pay(c), act: 'cost', day: c.day <= nDays(p) ? c.day : 0 })),
      ...P.exp.map((x) => ({ ...pay(x), id: p.crew.length ? x.id : x.pinId, act: p.crew.length ? 'exp' : 'pin', cat: x.cat, name: `${x.note || catsOf(p)[x.cat]?.[1] || ''} · ${P.pins.find((q) => q.id === x.pinId)?.name || ''}`, amount: x.amount, currency: x.currency, thb: x.thb, day: dayOf(p, localDay(x.created)) })),
    ];
  }
  /* ---- who paid, and who owes whom ----
     crew: [{ id, name }]. A payment has by (who paid) and not (who does not share it), so somebody added later shares in everything.
     paybacks: money already handed back, [{ id, from, to, thb }]. */
  const whoIs = (p, id) => p.crew.find((c) => c.id === id)?.name || '';
  const sharers = (p, x) => { const l = p.crew.filter((c) => !x.not.includes(c.id)); return l.length ? l : p.crew; };
  function settle(p, items) {
    const net = new Map(p.crew.map((c) => [c.id, { c, paid: 0, share: 0, net: 0 }])), lost = [], out = [];
    let tot = 0;
    for (const x of items) {
      if (x.due) continue; // nobody has paid it yet
      if (!net.has(x.by)) { lost.push(x); continue; }
      if (x.thb == null) continue; // no exchange rate yet
      const l = sharers(p, x);
      tot += x.thb;
      net.get(x.by).paid += x.thb;
      for (const c of l) net.get(c.id).share += x.thb / l.length;
    }
    for (const q of net.values()) q.net = q.paid - q.share;
    for (const b of p.paybacks) if (net.has(b.from) && net.has(b.to)) { net.get(b.from).net += b.thb; net.get(b.to).net -= b.thb; }
    const left = [...net.values()].map((q) => ({ c: q.c, v: q.net }));
    for (let k = 0; left.length > 1 && k < 60; k++) { // the biggest debt goes to the one who is owed most: the fewest transfers
      left.sort((a, b) => b.v - a.v);
      const hi = left[0], lo = left.at(-1), v = Math.min(hi.v, -lo.v);
      if (v < 1) break;
      out.push({ from: lo.c, to: hi.c, thb: v });
      hi.v -= v; lo.v += v;
    }
    const order = p.crew.map((c) => c.id);
    out.sort((a, b) => order.indexOf(a.from.id) - order.indexOf(b.from.id));
    return { people: [...net.values()], out, lost, tot, even: items.every((x) => x.due || !x.by || !x.not.some((id) => net.has(id))) };
  }
  function splitCard(items) {
    const p = P.plan;
    if (P.ro) return '';
    if (p.crew.length < 2) return `<div class="card pl-card pl-split">${cardHead('🤝', 'หารค่าใช้จ่ายกับเพื่อน')}<p class="muted">ใส่ชื่อคนในทริป แล้วจดว่าใครจ่ายค่าอะไร แอปจะบอกให้ว่าใครต้องโอนให้ใครเท่าไหร่</p>${btn('crew', '👥 ใส่ชื่อคนในทริป', 'primary pl-wide')}</div>`;
    const s = settle(p, items), done = p.paybacks.filter((b) => whoIs(p, b.from) && whoIs(p, b.to));
    return `<div class="card pl-card pl-split">${cardHead('🤝', 'สรุปหารกัน', btn('crew', `👥 ${p.crew.length} คน ✏️`))}
      ${s.lost.length ? `<button class="pl-ask pl-lost" data-p="who">⚠️ มี ${s.lost.length} รายการยังไม่ระบุว่าใครจ่าย ยังไม่นับในสรุปนี้ <u>แตะเพื่อใส่</u></button>` : ''}
      <div class="pl-due"><span>รวมที่หารกัน<b>${baht(s.tot)}</b></span><span>${s.even ? 'ตกคนละ' : 'เฉลี่ยคนละ'}<b>${baht(s.tot / p.crew.length)}</b></span></div>
      <div class="pl-sub">💸 ต้องโอนคืนใครบ้าง</div>
      ${s.out.map((o) => `<div class="pl-owe"><span><b>${esc(o.from.name)}</b> โอนให้ <b>${esc(o.to.name)}</b></span><strong>${baht(o.thb)}</strong>${btn('payback', 'โอนแล้ว', 'chip', `data-from="${esc(o.from.id)}" data-to="${esc(o.to.id)}" data-v="${o.thb}"`)}</div>`).join('') || `<p class="muted">${s.tot ? 'เรียบร้อย ไม่มีใครต้องโอนแล้ว 🎉' : 'จดค่าใช้จ่ายและใส่ว่าใครจ่าย แล้วยอดโอนจะขึ้นตรงนี้'}</p>`}
      ${done.map((b) => `<div class="pl-owe ok"><span>✅ ${esc(whoIs(p, b.from))} โอนให้ ${esc(whoIs(p, b.to))} แล้ว</span><strong>${baht(b.thb)}</strong>${btn('unpay', '↩︎', 'chip', `data-id="${esc(b.id)}" aria-label="ยกเลิกว่าโอนแล้ว"`)}</div>`).join('')}
      <div class="pl-sub">🙋 ยอดของแต่ละคน</div>
      ${s.people.map((q) => `<div class="pl-each"><span><b>${esc(q.c.name)}</b><small>จ่ายไปแล้ว ${baht(q.paid)} · ส่วนของตัวเอง ${baht(q.share)}</small></span><strong class="${q.net >= 1 ? 'up' : q.net <= -1 ? 'down' : ''}">${q.net >= 1 ? `ได้คืน ${baht(q.net)}` : q.net <= -1 ? `จ่ายเพิ่ม ${baht(-q.net)}` : 'พอดี ✓'}</strong></div>`).join('')}
      ${s.tot ? btn('sendSum', '📤 ส่งสรุปให้เพื่อน', 'ghost pl-wide') : ''}</div>`;
  }
  async function sendSum() {
    const p = P.plan, items = spent(), s = settle(p, items), name = P.trip.name, l = items.filter((x) => !x.due && whoIs(p, x.by) && x.thb != null);
    const text = [`💰 ค่าใช้จ่าย ${name}`, `รวม ${baht(s.tot)} · หาร ${p.crew.length} คน ${s.even ? 'ตกคนละ' : 'เฉลี่ยคนละ'} ${baht(s.tot / p.crew.length)}`, '',
      '🧾 ใครจ่ายอะไร', ...p.crew.flatMap((c) => l.filter((x) => x.by === c.id).map((x) => { const w = sharers(p, x); return `• ${c.name} จ่าย ${x.name.replace(/ · $/, '')} ${baht(x.thb)}${w.length < p.crew.length ? ` (หาร ${w.map((q) => q.name).join(', ')})` : ''}`; })), '',
      '💸 ต้องโอน', ...(s.out.length ? s.out.map((o) => `• ${o.from.name} → ${o.to.name} ${baht(o.thb)}`) : ['• ไม่มีใครต้องโอนแล้ว 🎉'])].join('\n');
    try {
      if (navigator.share) await navigator.share({ text });
      else { await navigator.clipboard.writeText(text); toast('คัดลอกสรุปแล้ว ✓ เอาไปวางส่งเพื่อนได้เลย', 3000); }
    } catch (e) { if (e.name !== 'AbortError') prompt('คัดลอกสรุปนี้ส่งให้เพื่อน', text); }
  }
  async function joinCrew(ids) { // somebody new shares what everybody shares, not what was for a few
    for (const x of spent()) if (x.not.length && ids.length) await putPay(x, { not: [...x.not, ...ids] });
  }
  function crewDlg() {
    const p = P.plan, line = (c, i) => `<input class="pl-crew" data-id="${esc(c?.id || '')}" value="${esc(c?.name || '')}" maxlength="30" placeholder="${i ? `ชื่อเพื่อนคนที่ ${i}` : 'ชื่อเรา'}" aria-label="ชื่อคนที่ ${i + 1}" autocomplete="off">`;
    const l = p.crew.length ? p.crew : Array.from({ length: Math.min(12, Math.max(2, p.people)) }, () => null);
    modal('👥 คนในทริป', `<p class="muted">ปกติทุกรายการหารเท่ากันทุกคน รายการไหนไม่เกี่ยวกับใคร เอาออกได้ตอนจด</p><div id="crewList">${l.map(line).join('')}</div>${btn('crewAdd', '＋ เพิ่มคน', 'chip', 'type="button"')}<p class="note">ลบชื่อให้ว่างแล้วบันทึก = เอาคนนั้นออก · ชื่อเก็บในเครื่องนี้ ไม่ติดไปกับลิงก์แชร์ทริป</p>`, async () => {
      const rows = [...modalEl.querySelectorAll('.pl-crew')].map((i) => ({ id: i.dataset.id, name: i.value.trim() })), next = rows.filter((r) => r.name).map((r) => ({ id: r.id || uid(), name: r.name }));
      if (next.length < 2) return 'ใส่ชื่ออย่างน้อย 2 คนนะ';
      if (new Set(next.map((r) => r.name)).size < next.length) return 'มีชื่อซ้ำกัน ลองใส่ให้ต่างกันนะ';
      for (const c of p.crew) if (!next.some((r) => r.id === c.id) && (spent().some((x) => x.by === c.id) || p.paybacks.some((b) => b.from === c.id || b.to === c.id))) return `${esc(c.name)} มีรายการที่จ่ายหรือโอนไว้ เปลี่ยนคนจ่ายก่อน ถึงจะเอาออกได้`;
      const had = p.crew.length;
      p.crew = next;
      p.people = next.length;
      if (had) await joinCrew(next.filter((r) => !rows.some((q) => q.id === r.id)).map((r) => r.id));
    });
    modalEl.crewLine = line;
  }
  const payDefault = (x) => (x.by && whoIs(P.plan, x.by) ? x.by : '');
  function payFields(x, fresh) { // who paid and who shares it: only once there are names
    const { crew } = P.plan;
    if (crew.length < 2) return '';
    const by = payDefault(x) || (fresh ? (crew.some((c) => c.id === P.lastBy) ? P.lastBy : crew[0].id) : ''), not = x.not || [];
    return `<div class="pl-f"><span>ใครจ่าย</span><div class="exp-cats">${crew.map((c) => `<label><input type="radio" name="by" value="${esc(c.id)}" ${c.id === by ? 'checked' : ''}><span>${esc(c.name)}</span></label>`).join('')}</div></div>
      <div class="pl-f"><span>หารกับใครบ้าง (แตะเอาคนที่ไม่เกี่ยวออก)</span><div class="exp-cats">${crew.map((c) => `<label><input type="checkbox" name="w" value="${esc(c.id)}" ${not.includes(c.id) ? '' : 'checked'}><span>${esc(c.name)}</span></label>`).join('')}</div></div>`;
  }
  function readPay() { // → { by, not }, a message, or {} when there are no names yet
    const w = [...modalEl.querySelectorAll('[name=w]')];
    if (!w.length) return {};
    if (!w.some((i) => i.checked)) return 'เลือกคนที่หารด้วยอย่างน้อย 1 คนนะ';
    const by = modalEl.querySelector('[name=by]:checked')?.value || '';
    if (by) P.lastBy = by;
    return { by, not: w.filter((i) => !i.checked).map((i) => i.value) };
  }
  async function putPay(x, patch) { // x: an item of spent()
    Object.assign(x.ref, patch);
    if (x.act === 'exp' || x.act === 'pin') await dbPut('expenses', x.ref);
  }
  function editExp(id) { // written down on a pin: here only who paid it
    const x = spent().find((q) => q.act === 'exp' && q.id === id);
    if (!x) return;
    modal(`${esc(catsOf(P.plan)[x.cat]?.[0] || '✨')} ${esc(x.name)}`, `<p><b>${esc(fmtMoney(x.amount, x.currency))}</b>${x.currency !== 'THB' && x.thb != null ? ` ≈ ${baht(x.thb)}` : ''}</p>${payFields(x)}<div class="row">${btn('pin', '📍 เปิดหมุดที่จดไว้', 'chip', `type="button" data-id="${esc(x.ref.pinId)}"`)}</div>`, async () => {
      const pay = readPay();
      if (typeof pay === 'string') return pay;
      await putPay(x, pay);
    });
  }
  function whoDlg() { // everything nobody is named for yet
    const p = P.plan, l = settle(p, spent()).lost, opts = `<option value="">เลือก...</option>${p.crew.map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('')}`;
    modal('🙋 รายการไหนใครจ่าย', `${l.length > 1 ? F('ถ้าคนเดียวจ่ายทั้งหมด', `<select data-allby>${opts}</select>`) : ''}${l.map((x, i) => `<label class="pl-whor"><span>${esc(x.name)}<small>${x.thb == null ? esc(fmtMoney(x.amount, x.currency)) : baht(x.thb)}</small></span><select data-who="${i}">${opts}</select></label>`).join('')}`, async () => {
      for (const s of modalEl.querySelectorAll('[data-who]')) if (s.value) await putPay(l[+s.dataset.who], { by: s.value });
    });
  }
  modalEl.addEventListener('change', (e) => {
    if (e.target.dataset.allby != null) modalEl.querySelectorAll('[data-who]').forEach((s) => { s.value = e.target.value; });
    if (e.target.name === 'cat') { const box2 = modalEl.querySelector('.pl-newcat'); if (box2) { box2.hidden = e.target.value !== 'new'; if (!box2.hidden) box2.querySelector('input').focus(); } }
  });
  /* ---- topics of one's own, next to the six that are always there ---- */
  const ICONS = [[/ของหวาน|ขนม|เค้ก|ไอศ|ไอติม/, '🍰'], [/รถไฟ|รถไฟฟ้า|bts|mrt|metro|subway/i, '🚇'], [/กาแฟ|คาเฟ่|ชา/, '☕'], [/น้ำมัน|ทางด่วน|ที่จอด|etc/i, '⛽'], [/เบียร์|เหล้า|บาร์/, '🍺'], [/ตั๋ว|บัตร|ค่าเข้า/, '🎫'], [/ของฝาก/, '🎁'], [/ยา|หมอ/, '💊'], [/ซิม|เน็ต|sim|wifi/i, '📶'], [/ประกัน|วีซ่า/, '🛂'], [/ออนเซ็น|สปา|นวด/, '♨️'], [/เครื่องบิน|กระเป๋า/, '✈️'], [/แท็กซี่|เช่ารถ|รถ/, '🚗'], [/อาหาร|ข้าว/, '🍱'], [/น้ำ/, '🥤']];
  const HUES = ['#ff9ecb', '#7be0b5', '#ffa14a', '#9ad0ff', '#d9b3ff', '#c5e26d'];
  function newCat(p, name) { // → its id; the same name twice is the same topic
    const n = name.trim().slice(0, 20), old = Object.entries(catsOf(p)).find(([, c]) => c[1] === n);
    if (old) return old[0];
    const c = { id: `my-${uid()}`, name: n, ic: ICONS.find(([re]) => re.test(n))?.[1] || '🏷️', c: HUES[p.cats.length % HUES.length] };
    p.cats.push(c);
    return c.id;
  }
  function catsDlg() {
    const p = P.plan;
    modal('🏷️ หัวข้อที่เพิ่มเอง', `${p.cats.map((c) => F(`${esc(c.ic)} หัวข้อ`, `<input class="pl-mycat" data-id="${esc(c.id)}" value="${esc(c.name)}" maxlength="20">`)).join('')}${F('＋ หัวข้อใหม่', '<input class="pl-mycat" data-id="" maxlength="20" placeholder="เช่น ของหวาน, ค่ารถไฟฟ้า">')}<p class="note">ลบชื่อให้ว่างแล้วบันทึก = ลบหัวข้อ รายการข้างในจะย้ายไป ✨ อื่นๆ</p>`, async () => {
      for (const i of modalEl.querySelectorAll('.pl-mycat')) {
        const c = p.cats.find((q) => q.id === i.dataset.id), n = i.value.trim();
        if (!c) { if (n) newCat(p, n); } else if (n) { if (n !== c.name) Object.assign(c, { name: n, ic: ICONS.find(([re]) => re.test(n))?.[1] || '🏷️' }); } else {
          p.cats = p.cats.filter((q) => q !== c);
          for (const x of p.costs) if (x.cat === c.id) x.cat = 'other';
          for (const x of P.exp) if (x.cat === c.id) { x.cat = 'other'; await dbPut('expenses', x); }
        }
      }
    });
  }
  function vMoney() {
    const { plan: p, ro } = P, items = spent(), n = nDays(p), sum = (l) => l.reduce((s, x) => s + (x.thb || 0), 0), tot = sum(items), CATS2 = catsOf(p), team = !ro && p.crew.length > 1, heads = p.crew.length || p.people || 1;
    if (P.by === 'who' && !team) P.by = 'cat';
    const due = sum(items.filter((x) => x.due)), left = p.budget - tot, byCat = Object.keys(CATS2).map((k) => [k, items.filter((x) => (CATS2[x.cat] ? x.cat : 'other') === k)]).filter(([, l]) => l.length).sort((a, b) => sum(b[1]) - sum(a[1]));
    const groups = P.by === 'cat' ? byCat.map(([k, l]) => [CATS2[k][0], esc(CATS2[k][1]), CATS2[k][2], l])
      : P.by === 'who' ? [...p.crew.map((c, i) => ['🙋', esc(c.name), HUES[i % HUES.length], items.filter((x) => x.by === c.id)]), ['❔', 'ยังไม่ระบุคนจ่าย', '#e8dfcc', items.filter((x) => !whoIs(p, x.by))]].filter((g) => g[3].length)
        : Array.from({ length: n + 1 }, (_, d) => [d ? d : '✨', d ? `วันที่ ${d} · ${fmtW(addDays(p.start, d - 1))}` : 'นอกวันทริป / ไม่ระบุวัน', dayColor(d), items.filter((x) => (x.day || 0) === d)]).filter((g) => g[3].length);
    const payer = (x) => { if (!team) return ''; const w = sharers(p, x), who = whoIs(p, x.by); return `<small class="pl-by">${who ? `${esc(who)} จ่าย` : '❔ ยังไม่ระบุคนจ่าย'}${w.length < p.crew.length ? ` · หาร ${w.map((c) => esc(c.name)).join(', ')}` : ''}</small>`; };
    const row = (x) => `<button class="pl-item" data-p="${x.act}" data-id="${esc(x.id)}"><span>${x.due && !ro ? '⏳ ' : ''}${esc(x.name)}${payer(x)}</span><b>${x.thb == null ? esc(fmtMoney(x.amount, x.currency)) : baht(x.thb)}${x.currency !== 'THB' && x.thb != null ? `<small>${esc(fmtMoney(x.amount, x.currency))}</small>` : ''}</b></button>`;
    return `<div class="card pl-card pl-money"><small>ใช้ไปและจองไว้แล้ว</small><div class="pl-total">${baht(tot)}</div>
        ${p.budget ? `<div class="pl-left ${left < 0 ? 'over' : ''}">${left < 0 ? `เกินงบ ${baht(-left)}` : `เหลือ ${baht(left)}`}</div>` : ''}
        <div class="bar">${byCat.map(([k, l]) => `<span style="width:${(sum(l) / Math.max(tot, p.budget, 1)) * 100}%;background:${CATS2[k][2]}"></span>`).join('')}</div>
        <div class="legend">${p.budget ? `จากงบ ${baht(p.budget)} · ใช้ ${Math.round((tot / p.budget) * 100)}%` : 'ยังไม่ได้ตั้งงบ'}</div>
        ${ro || !items.length ? '' : `<div class="pl-due"><span>✅ จ่ายแล้ว<b>${baht(tot - due)}</b></span><span>⏳ ยังไม่จ่าย<b>${baht(due)}</b></span></div>`}
        ${ro ? '' : btn('budget', p.budget ? '✏️ แก้งบ' : '🎯 ตั้งงบทริป')}</div>
      ${ro ? '' : btn('cost', '＋ จดค่าใช้จ่าย', 'primary pl-wide')}
      ${splitCard(items)}
      <div class="pl-stats pl-3"><div class="pl-stat" style="--c:#8fd3ff"><small>เฉลี่ยต่อวัน</small><b>${n ? baht(tot / n) : '–'}</b></div><div class="pl-stat" style="--c:#7be0b5"><small>ต่อคน (${heads})</small><b>${baht(tot / heads)}</b></div><div class="pl-stat" style="--c:#c9b6ff"><small>รายการ</small><b>${items.length}</b></div></div>
      ${items.length ? `<div class="pl-seg">${btn('by', 'ตามหมวด', P.by === 'cat' ? 'on' : '', 'data-k="cat"')}${btn('by', 'ตามวัน', P.by === 'day' ? 'on' : '', 'data-k="day"')}${team ? btn('by', 'ตามคนจ่าย', P.by === 'who' ? 'on' : '', 'data-k="who"') : ''}</div>` : ''}
      ${groups.map(([ic, label, c, l]) => `<details class="card pl-card pl-group" open><summary><span class="exp-ic" style="--c:${c}">${ic}</span><span><b>${label}</b><small>${l.length} รายการ</small></span><span><b>${baht(sum(l))}</b><small>${tot ? Math.round((sum(l) / tot) * 100) : 0}% ของทั้งหมด</small></span></summary>${l.map(row).join('')}</details>`).join('')
        || `<p class="muted">${ro ? 'เจ้าของทริปไม่ได้แชร์ค่าใช้จ่าย' : 'ราคาจากการจอง และเงินที่จดไว้ในหมุด จะมารวมที่นี่ให้เอง'}</p>`}
      ${ro ? '' : btn('cats', '🏷️ หัวข้อที่เพิ่มเอง')}`;
  }
  /* ---- checklists ---- */
  function vChecks() {
    const { plan: p, ro } = P;
    return `<div class="pl-stats pl-3">${Object.entries(CHECKS).map(([k, c]) => { const l = p.checks[k], ok = l.filter((x) => x.done).length; return `<div class="pl-stat"><span>${c.ic}</span><small>${c.label}</small><b>${l.length ? `${ok}/${l.length}` : '–'}</b><i class="pl-prog"><i style="width:${l.length ? (ok / l.length) * 100 : 0}%"></i></i></div>`; }).join('')}</div>
      ${Object.entries(CHECKS).map(([k, c]) => `<div class="card pl-card">${cardHead(c.ic, c.label)}
        ${p.checks[k].map((x) => `<div class="pl-chk ${x.done ? 'done' : ''}"><button data-p="chk" data-k="${k}" data-id="${esc(x.id)}" role="checkbox" aria-checked="${!!x.done}"><i>${x.done ? '✓' : ''}</i><span>${esc(x.t)}</span></button>${btn('chkDel', '✕', 'pl-x pl-edit', `data-k="${k}" data-id="${esc(x.id)}" aria-label="ลบ"`)}</div>`).join('') || `<p class="muted">${ro ? 'ไม่มีรายการ' : c.hint}</p>`}
        <form class="pl-chkadd pl-edit" data-k="${k}"><input name="t" placeholder="เพิ่มรายการ..." maxlength="120" enterkeyhint="done"><button class="ghost" aria-label="เพิ่ม">＋</button></form>
        ${p.checks[k].length ? '' : btn('preset', '✨ ใส่รายการแนะนำให้', 'chip pl-edit', `data-k="${k}"`)}</div>`).join('')}`;
  }

  /* ---------------- map ---------------- */
  let marks = [], mapReady = false, mapKey = '';
  map.once('load', () => { mapReady = true; if (P && (P.tab === 'places' || P.tab === 'days')) drawMap(); });
  function clearMap() {
    marks.forEach((m) => m.remove());
    marks = [];
    mapKey = '';
    view = null;
    roadJob++; // stop asking for roads nobody is looking at
    for (const id of ['plan-arrow', 'plan-line', 'plan-line-c', 'plan-est', 'plan-air']) if (map.getLayer(id)) map.removeLayer(id);
    for (const id of ['plan-line', 'plan-est', 'plan-air']) if (map.getSource(id)) map.removeSource(id);
  }
  function arc(a, b) { // great circle, longitudes unwrapped so it can cross the date line
    const R = Math.PI / 180, v = ({ lat, lng }) => [Math.cos(lat * R) * Math.cos(lng * R), Math.cos(lat * R) * Math.sin(lng * R), Math.sin(lat * R)];
    const p = v(a), q = v(b), w = Math.acos(Math.min(1, p[0] * q[0] + p[1] * q[1] + p[2] * q[2])), out = [];
    if (w < 1e-6) return [[a.lng, a.lat], [b.lng, b.lat]];
    for (let i = 0; i <= 48; i++) {
      const t = i / 48, s1 = Math.sin((1 - t) * w) / Math.sin(w), s2 = Math.sin(t * w) / Math.sin(w), c = p.map((x, k) => x * s1 + q[k] * s2);
      let lng = Math.atan2(c[1], c[0]) / R;
      if (out.length) { const l = out[out.length - 1][0]; while (lng - l > 180) lng -= 360; while (lng - l < -180) lng += 360; }
      out.push([lng, Math.atan2(c[2], Math.hypot(c[0], c[1])) / R]);
    }
    return out;
  }
  // the line of the trip: real roads once they are loaded, a dashed guess until then, dashed arcs for flights
  let view = null; // what is on the map now: { runs, legs, marks: [{ m, ds }], pts: [{ c, d }] }
  const fc = (f) => ({ type: 'FeatureCollection', features: f });
  const lineOf = (coordinates, d) => ({ type: 'Feature', properties: { c: dayColor(d), d }, geometry: { type: 'LineString', coordinates } });
  function paintLines() {
    if (!view || !map.getSource('plan-line')) return;
    const solid = [], est = [];
    for (const r of view.runs) {
      const k = ROADS[r.key];
      if (k) solid.push(lineOf([[r.legs[0].a.lng, r.legs[0].a.lat], ...unpoly(k.g), [r.legs.at(-1).b.lng, r.legs.at(-1).b.lat]], r.d));
      else for (const g of r.legs) est.push(lineOf([[g.a.lng, g.a.lat], [g.b.lng, g.b.lat]], r.d));
    }
    for (const g of view.legs) if (g.k === 'far') est.push(lineOf(arc(g.a, g.b), g.d));
    map.getSource('plan-line').setData(fc(solid));
    map.getSource('plan-est').setData(fc(est));
  }
  function arrowImage() { // a small white chevron that shows which way the line goes
    if (map.hasImage('plan-arrow')) return;
    const c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = c.height = 32;
    g.lineCap = g.lineJoin = 'round';
    for (const [w, col] of [[9, '#2b2140'], [5, '#fff']]) { g.lineWidth = w; g.strokeStyle = col; g.beginPath(); g.moveTo(12, 8); g.lineTo(21, 16); g.lineTo(12, 24); g.stroke(); }
    map.addImage('plan-arrow', g.getImageData(0, 0, 32, 32), { pixelRatio: 2 });
  }
  function drawMap() {
    if (!mapReady || Film.state) return; // the film has the map to itself; closing it draws this again
    const { plan: p, tab, day } = P, one = tab === 'days';
    const key = `${tab}|${one ? day : ''}|${JSON.stringify(p.places.map((x) => [x.id, x.lat, x.lng, x.day, x.time]))}|${p.start}|${p.end}|${p.books.map((b) => [b.from, b.to, b.date, b.date2, b.dep, b.arr]).join()}`;
    if (key === mapKey) return;
    clearMap();
    mapKey = key;
    const { stops, legs } = chain(p, one ? day : 0), loose = one ? [] : placesOf(p, 0).filter(hasPos), known = stops.filter((s) => s.x);
    view = { legs, runs: runsOf(legs), marks: [], pts: [] };
    const mark = (at, txt, c, d, id) => {
      const near = view.marks.find((q) => distM(q.lat, q.lng, at.lat, at.lng) < 40); // same hotel on two days: one marker, both numbers
      if (near) { near.ds.add(d); if (txt !== '✈️' && near.m.textContent !== '✈️') { near.m.textContent += `·${txt}`; near.m.classList.add('wide'); } return; }
      const m = document.createElement('div');
      m.className = 'pl-mark';
      m.style.setProperty('--c', c);
      m.textContent = txt;
      if (id) m.addEventListener('click', (e) => { e.stopPropagation(); editPlace(id); });
      const mk = new maplibregl.Marker({ element: m }).setLngLat([at.lng, at.lat]).addTo(map);
      marks.push(mk);
      view.marks.push({ m, lat: at.lat, lng: at.lng, ds: new Set([d]) });
    };
    for (const s of stops) {
      mark(s, s.x ? s.no : '✈️', s.x ? dayColor(s.d) : '#fff', s.d, s.x?.id);
      // with places on the map, stay zoomed in on them instead of on the whole flight
      if (s.x || !known.length || known.some((q) => distM(q.lat, q.lng, s.lat, s.lng) < 3e5)) view.pts.push({ c: [s.lng, s.lat], d: s.d });
    }
    for (const x of loose) { mark(x, '★', dayColor(0), 0, x.id); if (!known.length) view.pts.push({ c: [x.lng, x.lat], d: 0 }); }
    const layout = { 'line-cap': 'round', 'line-join': 'round' }, w = (a, b) => ['interpolate', ['linear'], ['zoom'], 5, a, 13, b];
    const all = map.getStyle().layers, last = all.findLastIndex((l) => (l.type === 'line' || l.type === 'fill') && l['source-layer']), under = all[last + 1]?.id; // over the roads, under the names
    for (const id of ['plan-line', 'plan-est']) map.addSource(id, { type: 'geojson', data: fc([]) });
    map.addSource('plan-air', { type: 'geojson', data: fc(legs.filter((g) => g.k === 'air').map((g) => lineOf(arc(g.a, g.b), g.d))) });
    const c = ['get', 'c'];
    map.addLayer({ id: 'plan-air', type: 'line', source: 'plan-air', layout, paint: { 'line-color': '#2b2140', 'line-width': 3.5, 'line-dasharray': [1.5, 2] } }, under);
    map.addLayer({ id: 'plan-est', type: 'line', source: 'plan-est', layout, paint: { 'line-color': c, 'line-width': w(3, 4.5), 'line-dasharray': [1, 2] } }, under);
    map.addLayer({ id: 'plan-line-c', type: 'line', source: 'plan-line', layout, paint: { 'line-color': '#2b2140', 'line-width': w(6.5, 10) } }, under);
    map.addLayer({ id: 'plan-line', type: 'line', source: 'plan-line', layout, paint: { 'line-color': c, 'line-width': w(3.5, 6) } }, under);
    arrowImage();
    map.addLayer({ id: 'plan-arrow', type: 'symbol', source: 'plan-line', layout: { 'symbol-placement': 'line', 'symbol-spacing': 70, 'icon-image': 'plan-arrow', 'icon-size': w(.7, .95), 'icon-allow-overlap': true, 'icon-ignore-placement': true } }, under);
    paintLines();
    focusMap();
    loadRoads(view.runs);
  }
  // one day in full colour, the others faint; 0 = the whole trip
  function focusMap() {
    if (!view) return;
    const f = P.tab === 'places' && P.pview === 'sum' ? P.focus : 0;
    for (const [id, prop] of [['plan-line', 'line-opacity'], ['plan-line-c', 'line-opacity'], ['plan-est', 'line-opacity'], ['plan-air', 'line-opacity'], ['plan-arrow', 'icon-opacity']]) {
      if (map.getLayer(id)) map.setPaintProperty(id, prop, f ? ['case', ['==', ['get', 'd'], f], 1, 0.18] : 1);
    }
    for (const q of view.marks) q.m.classList.toggle('dim', !!f && !q.ds.has(f));
    const own = view.pts.filter((q) => !f || q.d === f);
    if (f && own.length) for (const g of view.legs) if (g.d === f && g.k === 'road') own.push({ c: [g.a.lng, g.a.lat] }); // where the day sets off from
    const pts = (own.length ? own : view.pts).map((q) => q.c);
    if (pts.length) fit(pts);
  }
  function fit(pts) {
    const wide = innerWidth >= 700, h = innerHeight, low = panel.classList.contains('low');
    const pad = wide ? { top: 90, bottom: 60, left: 60, right: 500 } : { top: 120, bottom: low ? Math.min(300, Math.round(h * 0.4)) : Math.round(h * 0.56) + 24, left: 44, right: 44 };
    const b = pts.reduce((acc, c) => acc.extend(c), new maplibregl.LngLatBounds(pts[0], pts[0]));
    if (map.getCanvas().clientWidth !== innerWidth) map.resize(); // turned the phone before the map noticed
    const go = (padding) => map.fitBounds(b, { padding, maxZoom: 14, duration: 900 });
    try { go(pad); } catch { try { go(20); } catch { /* MapLibre throws when the padding leaves no room */ } }
  }
  /* ---- the trip as a little film (film.js draws and records it) ---- */
  function roadsOf(legs) { // leg → the points of its real road, for the legs whose road is known
    const roads = new Map();
    for (const r of runsOf(legs)) { // one looked-up road can cover several legs: cut it at the stops
      const k = ROADS[r.key];
      if (!k) continue;
      const pts = [[r.legs[0].a.lng, r.legs[0].a.lat], ...unpoly(k.g), [r.legs.at(-1).b.lng, r.legs.at(-1).b.lat]], cum = [0];
      for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + distM(pts[i - 1][1], pts[i - 1][0], pts[i][1], pts[i][0]));
      const all = k.l.reduce((s, x) => s + x[0], 0) || 1;
      let from = 0, sum = 0;
      r.legs.forEach((g, i) => {
        sum += k.l[i][0];
        let to = i === r.legs.length - 1 ? pts.length - 1 : cum.findIndex((c) => c >= (cum.at(-1) * sum) / all);
        to = Math.max(to, from + 1);
        roads.set(g, [[g.a.lng, g.a.lat], ...pts.slice(from, to + 1), [g.b.lng, g.b.lat]]);
        from = Math.min(to, pts.length - 2);
      });
    }
    return roads;
  }
  function filmLegs(p, day = 0, W = wordsFor(false)) { // the whole trip, or one day: from where the day before ended to its own last stop
    const { stops, legs } = chain(p), n = nDays(p), out = [], roads = roadsOf(legs);
    let k = 0;
    if (day) for (const s of stops) if (s.x) s.no = s.d === day ? ++k : 0; // a day on its own counts from 1
    const label = (s) => ({ no: s.x ? s.no : 0, name: s.x ? nameOf(s.x) : s.air ? W.port(s.air) : '' });
    const fly = (a, b, d, to) => ({ k: 'air', d, pts: arc(a, b), m: 0, ...to });
    for (const g of legs) {
      const start = g.k === 'air' ? { no: 0, name: W.port(g.b.b.from) } : label(g.a);
      if (g.k !== 'road') out.push(fly(g.a, g.b, g.d, { ...label(g.b), start }));
      else out.push({ k: g.foot ? 'foot' : 'car', d: g.d, m: hop(g.a, g.b).m, pts: roads.get(g) || [[g.a.lng, g.a.lat], [g.b.lng, g.b.lat]], ...label(g.b), start });
    }
    // no flight typed in for a trip abroad: fly from home (the first airport used, or Bangkok) and back
    const first = stops[0], last = stops.at(-1), far = (a, b) => distM(a.lat, a.lng, b.lat, b.lng) > 7e5, home = legs[0]?.k === 'air' ? legs[0].a : AIR.BKK;
    let from = label(first);
    if (legs[0]?.k !== 'air' && far(home, first)) { out.unshift(fly(home, first, first.d, from)); from = { no: 0, name: '' }; }
    if (far(home, last) && out.length) out.push(fly(last, home, n, { no: 0, name: W.home, start: label(last) }));
    const mine = day ? out.filter((l) => l.d === day) : out, s = day ? stops.find((q) => q.d === day) : first;
    if (mine.length) return { legs: mine, from: (day && mine[0].start) || from }; // no start: the assumed flight from home
    return { legs: [], from: s && label(s), spot: s && { c: [s.lng, s.lat], d: s.d } }; // nowhere to drive to: just show the place
  }
  function filmDays(p) { // what each day has to show
    const whole = filmLegs(p).legs, { stops } = chain(p);
    return Array.from({ length: nDays(p) }, (_, i) => {
      const d = i + 1, legs = whole.filter((l) => l.d === d);
      return { d, ok: legs.length > 0 || stops.some((s) => s.d === d), places: placesOf(p, d).length, m: legs.reduce((t, l) => t + l.m, 0), air: legs.filter((l) => l.k === 'air').length };
    });
  }
  function askPlay() {
    const { plan: p } = P, days = filmDays(p), now = P.tab === 'days' ? P.day : P.focus;
    if (days.length < 2) return playTrip(); // one day: nothing to choose
    const about = (x) => [x.air ? `✈️ ${x.air} เที่ยวบิน` : '', x.places ? `📍 ${x.places} ที่` : '', x.m >= 100 ? `🛣️ ${fmtDist(x.m)}` : ''].filter(Boolean).join(' · ');
    const sum = (k) => days.reduce((t, x) => t + x[k], 0);
    modal('▶ เล่นทริป', `<button type="button" class="pl-film all" data-p="film" data-d="0"><span class="pl-num" style="--c:#ffd84d">🗺️</span><span><b>ทั้งทริป</b><small>${days.length} วัน · ${about({ places: sum('places'), m: sum('m'), air: sum('air') })}</small></span><i>▶</i></button>
      <div class="pl-sec">🗓️ หรือเลือกเล่นทีละวัน</div>
      ${days.map((x) => `<button type="button" class="pl-film ${x.d === now ? 'on' : ''}" data-p="film" data-d="${x.d}" style="--c:${dayColor(x.d)}" ${x.ok ? '' : 'disabled'}>${badge(x.d, dayColor(x.d))}<span><b>วันที่ ${x.d} · ${fmtW(addDays(p.start, x.d - 1))}</b><small>${x.ok ? about(x) : 'ยังไม่มีที่เที่ยวที่มีตำแหน่ง'}</small></span><i>▶</i></button>`).join('')}
      <p class="note">เล่นจบแล้วกด 💾 เซฟคลิปได้เลย เล่นทีละวันก็ได้คลิปแยกเป็นวัน</p>`);
    el('.pl-film.on')?.scrollIntoView({ block: 'nearest' });
  }
  function playTrip(day = 0) {
    const { plan: p, trip } = P, n = nDays(p), next = day && filmDays(p).find((x) => x.d > day && x.ok)?.d, date = day && addDays(p.start, day - 1);
    Film.play(async (say, gone) => {
      const runs = runsOf(chain(p).legs).filter((r) => !day || r.d === day), t0 = Date.now(), left = () => runs.filter((r) => !ROADS[r.key] && !roadFail.has(r.key)).length, all = left();
      if (all && (day || !runs.every((r) => view?.runs.some((q) => q.key === r.key)))) loadRoads(runs); // this day first, and the ways between days the day view never asks for
      while (left() && !gone() && Date.now() - t0 < 30000) { say(`กำลังหาเส้นทางถนน ${all - left()}/${all}`, 1 - left() / all); await new Promise((r) => setTimeout(r, 250)); }
      if (gone()) return null;
      say('กำลังแปลชื่อสถานที่...', .9);
      await Promise.race([freshNames(), new Promise((r) => setTimeout(r, 15000))]);
      if (gone()) return null;
      const en = tongue(p).lang === 'en', W = wordsFor(en), long = { day: 'numeric', month: 'short', year: 'numeric' }, dayW = { weekday: 'short', day: 'numeric', month: 'short' };
      const f = filmLegs(p, day, W), km = f.legs.reduce((s, l) => s + l.m, 0) / 1000, air = f.legs.filter((l) => l.k === 'air').length, been = p.places.filter((x) => (day ? x.day === day : x.day)).length;
      clearMap();
      return {
        ...f, name: trip.name, oneDay: !!day || n === 1, file: `trip-${p.start}${day ? `-day${String(day).padStart(2, '0')}` : ''}`,
        sub: day ? `${en ? 'Day' : 'วันที่'} ${day} · ${W.date(date, { weekday: 'short', ...long })}` : `${n > 1 ? `${W.date(p.start)} – ` : ''}${W.date(p.end, long)}`, km: en ? 'km' : 'กม.', map: en ? 'Map' : 'แผนที่',
        next: next ? { label: `วันที่ ${next} ▶`, go: () => playTrip(next) } : null,
        days: Object.fromEntries(Array.from({ length: n }, (_, i) => [i + 1, { label: `${en ? 'Day' : 'วันที่'} ${i + 1} · ${W.date(addDays(p.start, i), dayW)}`, c: dayColor(i + 1) }])),
        stats: [day ? ['🗓️', `${en ? 'Day' : 'วันที่'} ${day}`, W.date(date)] : ['🗓️', String(n), en ? 'days' : 'วัน'], ...(km >= .1 ? [['🛣️', km < 10 ? km.toFixed(1) : String(Math.round(km)), en ? 'km' : 'กม.']] : []), ...(been ? [['📍', String(been), en ? 'places' : 'ที่']] : []), ...(air ? [['✈️', String(air), en ? 'flights' : 'เที่ยวบิน']] : [])],
      };
    }, () => { if (P) { clearMap(); drawMap(); } });
  }

  /* ---- the whole plan as one picture (poster.js draws it) ---- */
  function savePoster() {
    const { plan: p, trip, ro } = P, n = nDays(p), days = Array.from({ length: n }, (_, i) => i + 1);
    Poster.open(async (say, gone, want) => { // asked again whenever another language is chosen
      const runs = runsOf(chain(p).legs), left = () => runs.filter((r) => !ROADS[r.key] && !roadFail.has(r.key)).length, all = left(), t0 = Date.now();
      if (all && !runs.every((r) => view?.runs.some((q) => q.key === r.key))) loadRoads(runs);
      while (left() && !gone() && Date.now() - t0 < 30000) { say(`กำลังหาเส้นทางถนน ${all - left()}/${all}`, .1 * (1 - left() / all)); await new Promise((r) => setTimeout(r, 250)); }
      if (gone()) return null;
      const { stops, legs } = chain(p), { langs, lang } = tongue(p, want), en = lang === 'en', beds = (d) => staysOn(p, addDays(p.start, d - 1)).filter((b) => b.name);
      say('กำลังดูชื่อสถานที่...', .08);
      let N = { of: (k, name) => name, miss: 0 };
      try { N = await PlaceNames.get(askNames(p, true), lang, (k) => say('กำลังแปลชื่อสถานที่...', k), gone); } catch (e) { console.error(e); /* as written in the plan */ }
      if (gone() || !N) return null;
      const named = (x) => nameOf(x, N), cityIn = (x) => cityOf(x, N), { date, unit, port, some } = wordsFor(en);
      const uniq = (l) => l.filter((x, i) => x && x !== l[i - 1]), km = (m) => unit(m >= 1e5 ? `${Math.round(m / 1000).toLocaleString('en-US')} กม.` : m ? fmtDist(m) : ''), tot = sumLegs(legs), towns = uniq(days.flatMap((d) => placesOf(p, d).map(cityIn)));
      return {
        lang, langs, miss: N.miss,
        name: trip.name, sub: en ? some(n, 'day') + (n > 1 ? ` ${some(n - 1, 'night')}` : '') : n > 1 ? `${n} วัน ${n - 1} คืน` : '1 วัน', dates: `${n > 1 ? `${date(p.start)} – ` : ''}${date(p.end, { day: 'numeric', month: 'short', year: 'numeric' })}`, file: `plan-${p.start}${{ en: '-en', lo: '-local' }[lang] || ''}`,
        cities: towns.length > 10 ? [...new Set(towns)] : towns, total: tot.m ? { km: km(tot.m), time: unit(fmtS(tot.s)) } : null,
        legs: filmLegs(p).legs,
        stops: stops.map((s) => ({ c: [s.lng, s.lat], d: s.d, air: !!s.air, no: s.x ? s.no : 0, name: s.x ? named(s.x) : port(s.air), city: s.x && cityIn(s.x), raw: s.x?.name, rawCity: s.x?.city, cc: s.x?.cc, icon: s.x?.icon,
          own: s.x && !ro ? async () => (await photosOf(shotKey(s.x)))[0]?.thumb : null })),
        days: days.map((d) => {
          const on = addDays(p.start, d - 1), t = sumLegs(legs.filter((g) => g.d === d)), items = [], at = stops.filter((s) => s.d === d);
          at.forEach((s, i) => {
            if (s.x) items.push({ no: s.no, t: named(s.x) });
            else if (s.b) items.push({ ic: '✈️', t: `${s.b.from} → ${s.b.to}${s.b.dep && s.b.arr ? ` ${s.b.dep}–${s.b.arr}` : ''}` });
            else if (!at[i + 1]?.b) items.push({ ic: '✈️', t: en ? `Fly from ${port(s.air)}` : `ออกจาก${port(s.air)}` }); // lands on another day
          });
          for (const x of placesOf(p, d)) if (!hasPos(x)) items.push({ t: named(x) });
          return { d, c: dayColor(d), date: date(on, { weekday: 'short', day: 'numeric', month: 'short' }), title: uniq(placesOf(p, d).map(cityIn)).slice(0, 4).join(' → '), items, stay: [...new Set(beds(d).map((b) => N.of('stay', b.name)))].join(' / '), km: km(t.m), time: t.m ? unit(fmtS(t.s)) : '', kmTxt: km(t.m) };
        }),
      };
    }, () => render()); // the language may have been changed there
  }
  /* ---------------- dialogs ---------------- */
  let onSubmit = null;
  function closeModal() { modalEl.classList.add('hidden'); modalEl.innerHTML = ''; onSubmit = null; searchSeq2++; nearBy = null; endLook(); dlgUrls.splice(0).forEach((u) => URL.revokeObjectURL(u)); }
  function modal(title, html, submit, okText = 'บันทึก') {
    modalEl.innerHTML = `<form class="pl-dlg" novalidate><div class="pl-dh"><b>${title}</b><button type="button" class="icon" data-p="mclose" aria-label="ปิด">✕</button></div>${html}${submit ? `<button class="primary pl-wide">${okText}</button>` : ''}</form>`;
    onSubmit = submit;
    modalEl.classList.remove('hidden');
  }
  const F = (label, inner) => `<label class="pl-f"><span>${label}</span>${inner}</label>`;
  const inp = (name, v, attrs = '') => `<input name="${name}" value="${esc(v ?? '')}" ${attrs}>`;
  const curs = () => [...new Set(['THB', currencyOf(mainCC(P.plan)) || 'JPY', 'JPY', 'USD', 'EUR'])];
  const curSel = (v) => `<select name="currency">${[...new Set([v || 'THB', ...curs()])].map((c) => `<option ${c === (v || 'THB') ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>`;
  const daySel = (v, none, p = P.plan) => `<select name="day">${none ? `<option value="0">${none}</option>` : ''}${Array.from({ length: nDays(p) }, (_, i) => i + 1).map((d) => `<option value="${d}" ${d === v ? 'selected' : ''}>วันที่ ${d} · ${fmtW(addDays(p.start, d - 1))}</option>`).join('')}</select>`;
  const money = (x) => `<div class="pl-2">${F('ราคา (ไม่ใส่ก็ได้)', inp('amount', x.amount || '', 'type="number" inputmode="decimal" min="0" step="any"'))}${F('สกุลเงิน', curSel(x.currency))}</div>`;
  const num = (v) => { const n = parseFloat(v); return n > 0 && n < 1e9 ? n : 0; };

  function editTrip() {
    const { trip, plan: p } = P;
    modal('✏️ ข้อมูลทริป', `${F('ชื่อทริป', inp('name', trip.name, 'maxlength="80"'))}
      <div class="pl-2">${F('วันไป', inp('start', p.start, 'type="date"'))}${F('วันกลับ', inp('end', p.end, 'type="date"'))}</div>
      <div class="pl-2">${F('ไปกี่คน', inp('people', p.people, 'type="number" inputmode="numeric" min="1" max="99"'))}${F('งบรวม (บาท)', inp('budget', p.budget || '', 'type="number" inputmode="numeric" min="0"'))}</div>`, async (f) => {
      if (!f.name.trim()) return 'ตั้งชื่อทริปก่อนนะ';
      if (!f.start !== !f.end) return 'ใส่ทั้งวันไปและวันกลับนะ';
      if (f.start && f.end < f.start) return 'วันกลับต้องไม่มาก่อนวันไป';
      if (f.start && diff(f.start, f.end) >= MAX_DAYS) return `ใส่ได้ไม่เกิน ${MAX_DAYS} วันต่อทริป`;
      const shift = p.start && f.start ? diff(p.start, f.start) : 0;
      if (shift && p.books.length && confirm('วันเดินทางเปลี่ยน เลื่อนวันที่ของการจองทั้งหมดตามไปด้วยไหม?')) {
        for (const b of p.books) { if (b.date) b.date = addDays(b.date, shift); if (b.date2) b.date2 = addDays(b.date2, shift); }
      }
      trip.name = f.name.trim();
      Object.assign(p, { start: f.start, end: f.end, people: Math.min(99, Math.max(1, parseInt(f.people, 10) || 1)), budget: num(f.budget) });
      if (p.crew.length) { // the names decide how many we are
        const more = Array.from({ length: Math.max(0, p.people - p.crew.length) }, (_, i) => ({ id: uid(), name: `คนที่ ${p.crew.length + i + 1}` }));
        p.crew.push(...more);
        await joinCrew(more.map((c) => c.id));
        if (p.people < p.crew.length) { p.people = p.crew.length; toast('ลดคนได้ที่ 👥 ในแถบค่าใช้จ่ายนะ', 3500); }
      }
      // days that no longer exist: keep the places, just take them off the calendar
      let moved = 0;
      for (const x of [...p.places, ...p.costs]) if (x.day > nDays(p)) { x.day = 0; moved++; }
      updateCount();
      if (moved) toast(`ทริปสั้นลง ย้าย ${moved} รายการกลับไปที่ “ยังไม่ลงวัน”`, 3500);
    });
  }
  function editBook(id, type, costId) {
    if (P.ro) return;
    const p = P.plan, old = p.books.find((b) => b.id === id), { own, extra } = stayCosts(p);
    let b = old || { type, date: p.start, date2: type === 'flight' || type === 'train' ? '' : p.end };
    // a price that so far only stood in the budget: saving this moves it into the booking, so it is never counted twice
    const c = p.costs.find((x) => x.id === (old ? own.get(old.id)?.id : costId));
    if (c && !old) {
      const { name, date, date2 } = extra.find((x) => x.cost === c.id) || {}, night = date || nightsMissing(p)[0] || p.start;
      b = { type, name, date: night, date2: date2 || (night ? addDays(night, 1) : '') };
    }
    if (c) b = { ...b, amount: c.amount, currency: c.currency, paid: true, by: c.by, not: c.not };
    const B = BOOK[b.type], leg = b.type === 'flight' || b.type === 'train', fl = b.type === 'flight';
    modal(`${B.ic} ${B.label}`, `${c ? '<p class="muted">💰 ราคานี้มาจากที่จดไว้ในค่าใช้จ่าย พอบันทึกจะย้ายมาอยู่กับการจองนี้ ยอดรวมไม่นับซ้ำ</p>' : ''}${leg ? `
      <div class="pl-2">${F(fl ? 'จาก (รหัสสนามบิน)' : 'จากสถานี', inp('from', b.from, fl ? 'list="plAir" placeholder="DMK" autocapitalize="characters" maxlength="3"' : 'maxlength="60"'))}${F(fl ? 'ไป' : 'ไปสถานี', inp('to', b.to, fl ? 'list="plAir" placeholder="FUK" autocapitalize="characters" maxlength="3"' : 'maxlength="60"'))}</div>
      ${fl ? `<datalist id="plAir">${Object.entries(AIR).map(([c, a]) => `<option value="${c}">${a.name}</option>`).join('')}</datalist>` : ''}
      <div class="pl-2">${F('วันที่ออก', inp('date', b.date, 'type="date"'))}${F('เวลาออก', inp('dep', b.dep, 'type="time"'))}</div>
      <div class="pl-2">${F('วันที่ถึง', inp('date2', b.date2 || b.date, 'type="date"'))}${F('เวลาถึง', inp('arr', b.arr, 'type="time"'))}</div>
      <div class="pl-2">${F(fl ? 'สายการบิน' : 'บริษัท/ขบวน', inp('name', b.name, 'maxlength="60"'))}${F(fl ? 'เลขเที่ยวบิน' : 'ที่นั่ง', inp('no', b.no, 'maxlength="20"'))}</div>`
      : `${F(b.type === 'stay' ? 'ชื่อที่พัก' : 'บริษัทรถเช่า', inp('name', b.name, 'maxlength="80"'))}
      <div class="pl-2">${F(b.type === 'stay' ? 'เช็คอิน' : 'วันรับรถ', inp('date', b.date, `type="date" ${b.type === 'stay' ? 'data-next' : ''}`))}${F(b.type === 'stay' ? 'เช็คเอาท์' : 'วันคืนรถ', inp('date2', b.date2, 'type="date"'))}</div>`}
      ${money(b)}<div class="exp-cats pl-pay"><label><input type="radio" name="paid" value="yes" ${b.paid ? 'checked' : ''}><span>✅ จ่ายแล้ว</span></label><label><input type="radio" name="paid" value="no" ${b.paid ? '' : 'checked'}><span>⏳ ยังไม่จ่าย</span></label></div>${payFields(b)}
      ${F('โน้ต เช่น เลขจอง (ไม่ถูกแชร์ไปกับลิงก์)', inp('note', b.note, 'maxlength="200"'))}
      ${old ? btn('bookDel', '🗑️ ลบการจองนี้', 'pl-del', `type="button" data-id="${esc(b.id)}"`) : ''}`, async (f) => {
      if (!f.date) return 'ใส่วันที่ก่อนนะ';
      if (f.date2 && f.date2 < f.date) return 'วันที่หลังมาก่อนวันแรก ลองดูอีกทีนะ';
      if (fl) { f.from = f.from.trim().toUpperCase(); f.to = f.to.trim().toUpperCase(); }
      if (leg && (!f.from || !f.to)) return 'ใส่ต้นทางกับปลายทางก่อนนะ';
      if (b.type === 'stay' && (!f.date2 || f.date2 === f.date)) return 'ใส่วันเช็คเอาท์หลังวันเช็คอินนะ';
      const pay = readPay();
      if (typeof pay === 'string') return pay;
      const { w, by, ...rest } = f, nb = { ...b, ...rest, ...pay, id: b.id || uid(), amount: num(f.amount), paid: f.paid === 'yes' };
      nb.thb = !nb.amount ? null : c?.thb != null && c.amount === nb.amount && c.currency === nb.currency ? c.thb : await toBaht(nb.amount, nb.currency);
      if (old) Object.assign(old, nb); else p.books.push(nb);
      if (c) { drop(p.costs, c.id); toast('เก็บเป็นการจองแล้ว ✓', 2000); }
      P.bcat = b.type;
    });
  }
  function editCost(id) {
    const p = P.plan, old = p.costs.find((c) => c.id === id), c = old || { cat: 'food', day: dayOf(p, today()) };
    modal('💰 จดค่าใช้จ่าย', `<div class="exp-cats">${Object.entries(catsOf(p)).map(([k, [ic, l]]) => `<label><input type="radio" name="cat" value="${esc(k)}" ${k === c.cat ? 'checked' : ''}><span>${esc(ic)} ${esc(l)}</span></label>`).join('')}<label><input type="radio" name="cat" value="new"><span>＋ เพิ่มหัวข้อเอง</span></label></div>
      <div class="pl-newcat" hidden>${F('ชื่อหัวข้อใหม่', inp('newcat', '', 'maxlength="20" placeholder="เช่น ของหวาน, ค่ารถไฟฟ้า"'))}</div>
      ${F('ค่าอะไร', inp('name', c.name, 'maxlength="80" placeholder="เช่น บัตรรถไฟ, ค่าเข้าชม"'))}
      <div class="pl-2">${F('เท่าไหร่', inp('amount', c.amount || '', 'type="number" inputmode="decimal" min="0" step="any"'))}${F('สกุลเงิน', curSel(c.currency))}</div>
      ${payFields(c, !old)}
      ${F('วันไหน', daySel(c.day, 'ไม่ระบุวัน'))}
      ${old ? btn('costDel', '🗑️ ลบรายการนี้', 'pl-del', `type="button" data-id="${esc(c.id)}"`) : ''}`, async (f) => {
      const amount = num(f.amount);
      if (!amount) return 'ใส่จำนวนเงินก่อนนะ';
      const pay = readPay();
      if (typeof pay === 'string') return pay;
      if (f.cat === 'new' && !f.newcat.trim()) return 'พิมพ์ชื่อหัวข้อใหม่ก่อนนะ';
      const cat = f.cat === 'new' ? newCat(p, f.newcat) : f.cat || 'other';
      const nc = { ...c, ...pay, id: c.id || uid(), cat, name: f.name.trim() || catsOf(p)[cat]?.[1] || 'อื่นๆ', amount, currency: f.currency, day: +f.day, thb: await toBaht(amount, f.currency) };
      if (old) Object.assign(old, nc); else p.costs.push(nc);
    });
  }
  async function retype(pinId, icon) { // the pin of this place goes along
    const pin = await dbGet('pins', pinId);
    if (!pin) return;
    pin.icon = icon;
    await dbPut('pins', pin);
    addPinMarker(pin);
  }
  function editPlace(id) {
    const x = P.plan.places.find((q) => q.id === id);
    if (!x) return;
    const links = hasPos(x) ? `<a class="chip" target="_blank" rel="noopener" href="${gmapsReview(x.name, x.city)}">⭐ รีวิวใน Google Maps</a><a class="chip" target="_blank" rel="noopener" href="${gmapsDir(x.lat, x.lng, 'transit')}">🧭 ไปยังไง</a>`
      : `<a class="chip" target="_blank" rel="noopener" href="${gmapsReview(x.name, x.city)}">🔎 หาใน Google Maps</a>`;
    if (P.ro) return modal(`${esc(x.icon || '📍')} ${esc(nameOf(x))}`, `<p class="muted">${esc(lineOfPlace(x))}</p>${x.note ? `<p>📝 ${esc(x.note)}</p>` : ''}<div class="row">${links}</div>`);
    modal(`${esc(x.icon || '📍')} แก้ไขที่นี่`, `<div class="photos pl-shots" data-id="${esc(x.id)}"></div>${F('ชื่อ', inp('name', x.name, 'maxlength="120"'))}${nameOf(x) === x.name ? '' : `<p class="note">ในแผนแสดงเป็น “${esc(nameOf(x))}”</p>`}
      <div class="pl-f"><span>ที่นี่คืออะไร</span>${typePicker(x.icon)}</div>
      <div class="pl-2">${F('ไปวันไหน', daySel(x.day, '⭐ เก็บไว้ก่อน'))}${F('กี่โมง', inp('time', x.time, 'type="time"'))}</div>
      ${F('โน้ต', inp('note', x.note, 'maxlength="300" placeholder="เช่น จองคิวก่อน, ปิดวันจันทร์"'))}
      ${hasPos(x) ? btn('near', '✨ ใกล้ๆ ที่นี่มีอะไร', 'chip pl-nearb', `type="button" data-id="${esc(x.id)}"`) : ''}
      <div class="row">${links}</div>
      <div class="row">${x.pinId ? btn('pin', '✅ ไปมาแล้ว เปิดหมุด', 'chip', `type="button" data-id="${esc(x.pinId)}"`) : btn('arrive', '📍 ถึงแล้ว ปักหมุดจริง', 'chip', `type="button" data-id="${esc(x.id)}"`)}${btn('placeDel', '🗑️ ลบ', 'chip', `type="button" data-id="${esc(x.id)}"`)}</div>`, async (f) => {
      const day = +f.day, moved = day !== (x.day || 0);
      Object.assign(x, { name: f.name.trim() || x.name, day, time: f.time, note: f.note.trim() });
      if (f.ptype && f.ptype !== (TYPE_LIKE[x.icon] || x.icon)) { setType(x, f.ptype); if (x.pinId) retype(x.pinId, f.ptype); }
      if (moved) { P.plan.places.splice(P.plan.places.indexOf(x), 1); P.plan.places.push(x); }
      sortByTime(day);
    });
    fillShots();
  }

  /* ---------------- being there: a planned place becomes a pin, by itself when the app is open there, and photos go on the place ---------------- */
  const AUTO_KEY = 'auto-pin';
  let denied = false, rough = false, looking = false, quietUntil = 0;
  function autoOn() { return localStorage.getItem(AUTO_KEY) !== '0'; }
  // photos put on a place that is no pin yet wait under its own key; the pin made later takes that key as its id, so they are its photos at once
  function shotKey(x) { return x.pinId || `place:${x.id}`; }
  const liveTrip = (id) => !!P && !P.ro && P.trip.id === id;
  async function tripOf(id) { // the open plan is the one copy to change
    if (liveTrip(id)) return P.trip;
    const t = await dbGet('trips', id);
    if (t) t.plan = norm(t.plan);
    return t;
  }
  const placeIn = (t, id) => t?.plan.places.find((q) => q.id === id);
  async function patchPlace(tripId, placeId, fn) {
    const t = await tripOf(tripId), x = placeIn(t, placeId);
    if (x) { fn(x, t.plan); await dbPut('trips', t); }
  }
  async function refresh(tripId) {
    if (!liveTrip(tripId)) return;
    await loadSpent();
    const a = document.activeElement;
    if (liveTrip(tripId) && !(box.contains(a) && /^(INPUT|TEXTAREA)$/.test(a.tagName))) render(); // never wipe what is being typed
    fillShots();
  }
  async function pinPlace(tripId, placeId, created) { // → { pin, fresh }
    const x = placeIn(await tripOf(tripId), placeId);
    if (!x || !hasPos(x)) return null;
    if (x.pinId) return { pin: await dbGet('pins', x.pinId), fresh: false };
    // the same hotel two nights in a row, or a spot pinned by hand a moment ago: one pin is enough
    const key = shotKey(x), old = (await dbAll('pins')).find((p) => p.tripId === tripId && alike(x, p));
    const pin = old || await createPin(x.lat, x.lng, x.name, { id: key, tripId, created, known: { cc: x.cc || '', area: x.city || '', ...(untyped(x.icon) ? {} : { icon: x.icon }) } });
    if (old) await linkPin(tripId, placeId, old);
    const born = await bornOf(), ms = created || Date.now();
    await patchPlace(tripId, placeId, (q, p) => {
      q.pinId = pin.id;
      const d = !q.day && dayOf(p, localDay(ms)); // kept without a day until now: this is its day
      if (d) putAt(p, q, d, turnAt(p, d, ms, born));
    });
    return { pin, fresh: !old };
  }

  /* ---- photos ---- */
  const picker = document.createElement('input'); // one input for all places, outside the plan: a redraw while the camera is open must not lose it
  Object.assign(picker, { type: 'file', accept: 'image/*', multiple: true, className: 'pl-picker', tabIndex: -1, ariaLabel: 'เลือกรูป' });
  document.body.appendChild(picker);
  let shotFor = null, dlgShots = [];
  const dlgUrls = [];
  function shoot(tripId, placeId) { shotFor = { tripId, placeId }; picker.value = ''; picker.click(); }
  picker.addEventListener('change', () => { if (shotFor && picker.files.length) addShots(shotFor.tripId, shotFor.placeId, [...picker.files]); });
  async function addShots(tripId, placeId, files) {
    toast('<span class="spin">📷</span> กำลังเปิดรูป...', 0);
    const items = [];
    for (const file of files) items.push({ file, ...(await readExif(file) || {}) });
    const t = await tripOf(tripId), x = placeIn(t, placeId), p = t?.plan;
    if (!x) return toast('ไม่เจอที่นี่ในแพลนแล้ว', 3000);
    const n = await savePhotosTo(shotKey(x), items);
    if (!n) return toast('เปิดรูปไม่ได้ ลองเลือกรูปอื่นนะ', 3000);
    // a photo taken during the trip, or put here once the day is over, means we were here: pin it, dated by the photo
    const taken = items.map((q) => q.taken).filter((ms) => ms && p.start && localDay(ms) >= p.start && localDay(ms) <= p.end).sort((a, b) => a - b)[0];
    const d = dayOf(p, today()), been = tripEnded(t) || (tripOn(t) && (x.day && x.day !== d ? x.day < d : !!taken));
    let r = null;
    if (x.pinId) {
      const pin = await dbGet('pins', x.pinId);
      if (pin) { await addPinMarker(pin); markVisited(pin); }
    } else if (been) {
      const g = items.find((q) => q.lat != null), date = x.day && addDays(p.start, x.day - 1);
      if (!hasPos(x) && g) await patchPlace(tripId, placeId, (q) => Object.assign(q, { lat: g.lat, lng: g.lng }));
      r = await pinPlace(tripId, placeId, taken || (date && date !== today() ? Date.parse(`${date}T${x.time || '12:00'}`) : Date.now()));
    }
    if (cardFor?.placeId === placeId) hideArrived();
    await refresh(tripId);
    toast(`${n === files.length ? `📷 เก็บรูปแล้ว ${n} รูป` : `📷 เก็บได้ ${n} จาก ${files.length} รูป`}${r?.pin ? ' และปักหมุดให้แล้ว' : ''} ✓${x.pinId || r || been ? '' : '<br><small>พอไปถึง รูปจะเข้าไปอยู่ในหมุดให้เอง</small>'}`, 3500);
  }
  async function fillShots() { // the photos in the open place dialog
    const w = el('.pl-shots'), x = w && P && P.plan.places.find((q) => q.id === w.dataset.id);
    if (!x) return;
    const l = await photosOf(shotKey(x));
    if (!w.isConnected) return;
    dlgUrls.splice(0).forEach((u) => URL.revokeObjectURL(u));
    dlgShots = l;
    w.innerHTML = l.map((ph, i) => {
      const u = URL.createObjectURL(ph.thumb);
      dlgUrls.push(u);
      return `<button type="button" class="ph" data-p="shot" data-i="${i}" aria-label="ดูรูปที่ ${i + 1}"><img src="${u}" alt=""></button>`;
    }).join('') + `<button type="button" class="ph add" data-p="shoot" data-id="${esc(x.id)}">＋<span>เพิ่มรูป</span></button>`;
    const b = x.pinId && el('[data-p="arrive"]'); // pinned while the dialog was open
    if (b) b.outerHTML = btn('pin', '✅ ไปมาแล้ว เปิดหมุด', 'chip', `type="button" data-id="${esc(x.pinId)}"`);
  }
  function viewShot(i) {
    const tripId = P.trip.id, id = el('.pl-shots').dataset.id, photos = dlgShots;
    current = { pin: null, photos, urls: [], after: async () => { // one was deleted
      const x = placeIn(await tripOf(tripId), id), pin = x?.pinId && await dbGet('pins', x.pinId);
      if (pin) { await addPinMarker(pin); if (!photos.length) refreshVisited(); }
      await refresh(tripId);
    } };
    openViewer(i);
  }

  /* ---- arriving ---- */
  const waiting = (x) => hasPos(x) && !x.pinId && !x.noAuto;
  // The nearest planned place wins, pinned or not: standing at one stop must not also pin the next one down the street.
  function placeAt(p, lat, lng, acc) {
    const d = dayOf(p, today()), l = p.places.filter((x) => hasPos(x) && !x.noAuto).map((x) => ({ x, m: distM(lat, lng, x.lat, x.lng) })).sort((a, b) => a.m - b.m);
    const pick = (q) => { const tie = q.filter((v) => v.m <= q[0].m + 15); return tie.find((v) => waiting(v.x))?.x; };
    const now = l.filter((v) => v.x.day === d && v.m <= 200); // the pin of a big park can be far from its gate
    const hit = now.length && pick(now);
    if (hit) return hit;
    const any = acc <= 80 ? l.filter((v) => v.m <= 80) : []; // not planned for today, or for no day yet: only when we are really on it
    return any.length && !any.some((v) => v.x.pinId && v.m <= any[0].m + 15) ? pick(any) : null;
  }
  async function lookAround() { // iPhones give a web app no position while it is closed, so look whenever it is on the screen
    if (looking || document.hidden || !db || !autoOn() || denied || Date.now() < quietUntil || !navigator.geolocation || Film.state) return;
    looking = true;
    try {
      const on = (await dbAll('trips')).filter((t) => tripOn(t) && t.plan.places?.some(waiting));
      if (!on.length) return;
      const c = await new Promise((res) => navigator.geolocation.getCurrentPosition((p) => { hereIs(p.coords.latitude, p.coords.longitude); res(p.coords); },
        (e) => { denied = e.code === 1; res(null); }, { enableHighAccuracy: true, timeout: 20000, maximumAge: 15000 }));
      if (!c) return;
      rough = c.accuracy > 1000; // "precise location" is off for the app
      if (c.accuracy > 150 || c.speed > 3) return; // too vague, or only driving past
      for (const { id } of on) {
        const t = await tripOf(id), x = t && placeAt(t.plan, c.latitude, c.longitude, c.accuracy);
        if (!x) continue;
        const loose = !x.day, r = await pinPlace(id, x.id);
        await refresh(id);
        if (r?.fresh) showArrived(id, x, loose && dayOf(t.plan, today()));
        return;
      }
    } finally { looking = false; }
  }
  const card = document.createElement('div');
  card.id = 'arrived';
  card.className = 'hidden';
  card.setAttribute('aria-live', 'polite');
  document.body.appendChild(card);
  let cardFor = null, cardTimer;
  function hideArrived() { card.classList.add('hidden'); cardFor = null; clearTimeout(cardTimer); }
  function showArrived(tripId, x, put) { // put: the day it was given just now
    cardFor = { tripId, placeId: x.id, put };
    card.innerHTML = `<button class="icon" data-ar="close" aria-label="ปิด">✕</button><b>🎉 ถึง ${esc(nameOf(x))} แล้ว</b><p>${put ? `ปักหมุดและใส่ในวันที่ ${put} ให้แล้ว` : 'ปักหมุดให้แล้ว'} เก็บรูปไว้เลยไหม</p>
      <div class="row"><button class="primary" data-ar="shoot">📷 เพิ่มรูป</button><button class="ghost" data-ar="open">📍 เปิดหมุด</button><button class="ghost" data-ar="undo">ยังไม่ถึง</button></div>`;
    card.classList.remove('hidden');
    clearTimeout(cardTimer);
    cardTimer = setTimeout(hideArrived, 90e3);
  }
  card.addEventListener('click', async (e) => {
    const a = e.target.closest('[data-ar]')?.dataset.ar, to = cardFor;
    if (!a || !to) return;
    if (a === 'shoot') return shoot(to.tripId, to.placeId);
    hideArrived();
    if (a === 'close') return;
    const id = placeIn(await tripOf(to.tripId), to.placeId)?.pinId;
    if (!id) return;
    if (a === 'open') { if (P) hide(); const pin = await dbGet('pins', id); map.jumpTo({ center: [pin.lng, pin.lat], zoom: 15 }); return openPin(id); }
    quietUntil = Date.now() + 20 * 60e3; // wrong guess: don't try the neighbours right away
    await patchPlace(to.tripId, to.placeId, (q) => { delete q.pinId; q.noAuto = true; if (to.put) q.day = 0; });
    await dbDel('pins', id);
    pinMarkers.get(id)?.remove();
    pinMarkers.delete(id);
    updateCount();
    refreshVisited();
    await refresh(to.tripId);
    toast('เอาหมุดออกแล้ว ไปถึงเมื่อไหร่ แตะที่นั้นในแพลน แล้วกด 📍 ถึงแล้ว ได้เลย', 4500);
  });
  document.addEventListener('visibilitychange', lookAround);
  setInterval(lookAround, 6e4);
  const early = setInterval(() => { if (db) { clearInterval(early); lookAround(); } }, 700);
  // once every stop of a day has a time, keep the day in clock order
  function sortByTime(day) {
    const l = placesOf(P.plan, day);
    if (!day || l.length < 2 || l.some((x) => !x.time)) return;
    const s = [...l].sort((a, b) => a.time.localeCompare(b.time));
    let i = 0;
    P.plan.places = P.plan.places.map((x) => ((x.day || 0) === day ? s[i++] : x));
  }
  function movePlace(id, step) {
    const a = P.plan.places, x = a.find((q) => q.id === id), l = placesOf(P.plan, x.day), y = l[l.indexOf(x) + step];
    if (!y) return;
    const i = a.indexOf(x), j = a.indexOf(y);
    [a[i], a[j]] = [a[j], a[i]];
  }

  /* ---------------- pinned somewhere that was not in the plan: it joins that day by itself, and its turn can be chosen ---------------- */
  const alike = (a, b) => bare(a.name) === bare(b.name) && (!hasPos(a) || distM(a.lat, a.lng, b.lat, b.lng) < 300);
  const inPlan = (t, pinId) => t?.plan?.places.find((x) => x.pinId === pinId); // t may be '' for a pin of no trip
  const bornOf = async () => new Map((await dbAll('pins')).map((q) => [q.id, q.created]));
  function putAt(p, x, day, at) { // at: its turn among the places of that day, 0 = first
    drop(p.places, x.id);
    const l = placesOf(p, day), a = p.places;
    x.day = day;
    a.splice(l[at] ? a.indexOf(l[at]) : l.length ? a.indexOf(l.at(-1)) + 1 : a.length, 0, x);
  }
  function turnAt(p, day, ms, born) { // after everything already visited, or due, by then
    const l = placesOf(p, day), date = addDays(p.start, day - 1), clock = new Date(ms).toTimeString().slice(0, 5);
    if (localDay(ms) !== date) return l.length;
    const thatDay = (x) => born.has(x.pinId) && localDay(born.get(x.pinId)) === date;
    let at = l.length;
    while (at && !(thatDay(l[at - 1]) ? born.get(l[at - 1].pinId) <= ms : !l[at - 1].pinId && l[at - 1].time && l[at - 1].time <= clock)) at--;
    if (!at) while (l[at]?.pinId && !thatDay(l[at])) at++; // the hotel we woke up in
    return at;
  }
  async function linkPin(tripId, placeId, pin) { // this pin is that planned place: photos waiting there become its photos
    const x = placeIn(await tripOf(tripId), placeId), l = x && !x.pinId ? await photosOf(shotKey(x)) : [];
    for (const ph of l) await dbPut('photos', { ...ph, pinId: pin.id });
    await patchPlace(tripId, placeId, (q) => { q.pinId = pin.id; if (!hasPos(q)) Object.assign(q, { lat: pin.lat, lng: pin.lng }); });
    await addPinMarker(pin);
    markVisited(pin);
    if (l.length && current?.pin?.id === pin.id) openPin(pin.id);
  }
  async function joinPlan(pin, { taken, asked } = {}) { // asked: with the button on the pin, so also for a day outside the trip
    if (!pin.tripId) return;
    const born = await bornOf(), ms = taken || pin.created, t = await tripOf(pin.tripId), p = t?.plan;
    if (!p || inPlan(t, pin.id)) return;
    const day = dayOf(p, localDay(ms)) || (asked && nDays(p) ? dayOf(p, today()) || 1 : 0);
    if (!day) return;
    const twins = p.places.filter((x) => alike(x, pin)), free = twins.filter((x) => !x.pinId);
    if (!asked && twins.some((x) => x.pinId && x.day === day)) return; // already ticked off today
    let x = free.find((q) => q.day === day) || free.find((q) => !q.day) || free[0], ask = true, near = [];
    if (x) { // it was in the plan after all
      ask = !x.day;
      if (ask) { putAt(p, x, day, turnAt(p, day, ms, born)); await dbPut('trips', t); }
      await linkPin(t.id, x.id, pin);
      if (!ask) toast(`ปักหมุดแล้ว 📍 ที่นี่อยู่ในแผนวันที่ ${x.day} ติ๊ก ✅ ให้แล้ว`, 3500);
    } else {
      near = p.places.filter((q) => hasPos(q) && !q.pinId).map((q) => ({ id: q.id, m: distM(pin.lat, pin.lng, q.lat, q.lng), on: q.day === day })).filter((q) => q.m <= (q.on ? 200 : 80)).sort((a, b) => a.m - b.m).slice(0, 2).map((q) => q.id);
      x = { id: uid(), name: pin.name, lat: pin.lat, lng: pin.lng, cc: pin.cc || '', city: pin.area || '', sub: [pin.road, pin.area].filter(Boolean).join(', '), icon: '📍', day: 0, time: '', note: '', pinId: pin.id, byPin: true };
      if (!untyped(pin.icon)) setType(x, pin.icon);
      putAt(p, x, day, turnAt(p, day, ms, born));
      await dbPut('trips', t);
    }
    await refresh(t.id);
    pinRow(pin);
    if (!ask) return;
    if (asked || near.length || placesOf(p, day).length > 1) return showTurn({ tripId: t.id, id: x.id, pinId: pin.id, fresh: true, near });
    toast(`ปักหมุดแล้ว 📍 และใส่ในแผนวันที่ ${day} ให้แล้ว`, 3000);
  }
  async function dropPin(pin) { // the pin is going away: so does the place that was only there because of it
    const t = pin.tripId && await tripOf(pin.tripId), x = inPlan(t, pin.id);
    if (!x?.byPin) return;
    drop(t.plan.places, x.id);
    await dbPut('trips', t);
  }
  const addedBy = async (pin) => !!(pin.tripId && inPlan(await tripOf(pin.tripId), pin.id)?.byPin);
  async function pinRenamed(pin) {
    const x = pin.tripId && inPlan(await tripOf(pin.tripId), pin.id);
    if (x?.byPin) await patchPlace(pin.tripId, x.id, (q) => { q.name = pin.name; });
  }
  async function pinTyped(pin) {
    const x = pin.tripId && inPlan(await tripOf(pin.tripId), pin.id);
    if (!x) return;
    await patchPlace(pin.tripId, x.id, (q) => setType(q, pin.icon));
    await refresh(pin.tripId);
  }
  const turnNo = (p, x) => placesOf(p, x.day).filter(hasPos).indexOf(x) + 1;
  async function pinRow(pin) { // on the pin itself: where it stands in the plan
    const t = pin.tripId && await tripOf(pin.tripId), x = inPlan(t, pin.id), w = $('#pinPlan');
    if (!w || current?.pin?.id !== pin.id) return;
    w.innerHTML = !t || !nDays(t.plan) ? '' : `<button class="chip" data-act="turn">${x?.day ? `🗓️ แผนวันที่ ${x.day} · ลำดับที่ ${turnNo(t.plan, x)} <u>เปลี่ยน</u>` : '➕ ใส่ในแผนทริปนี้'}</button>`;
  }

  /* ---- choosing the turn ---- */
  const turnEl = document.createElement('div');
  turnEl.id = 'turn';
  turnEl.className = 'pl-modal hidden';
  turnEl.innerHTML = '<div class="pl-dlg"></div>';
  document.body.appendChild(turnEl);
  let turn = null; // { tripId, id, pinId, fresh, near } while it is open
  async function openTurn(pin) {
    const x = pin.tripId && inPlan(await tripOf(pin.tripId), pin.id);
    if (x?.day) return showTurn({ tripId: pin.tripId, id: x.id, pinId: pin.id, near: [] });
    if (!x) return joinPlan(pin, { asked: true });
    await patchPlace(pin.tripId, x.id, (q, p) => putAt(p, q, dayOf(p, localDay(pin.created)) || dayOf(p, today()) || 1, 1e9)); // kept without a day
    showTurn({ tripId: pin.tripId, id: x.id, pinId: pin.id, fresh: true, near: [] });
  }
  async function showTurn(o) {
    turn = o;
    await drawTurn();
    if (!turn) return;
    turnEl.classList.remove('hidden');
    turnEl.firstChild.scrollTop = 0;
    if (!o.near.length) turnEl.querySelector('.me').scrollIntoView({ block: 'center' }); // the question at the top comes first
  }
  async function drawTurn() {
    const t = await tripOf(turn.tripId), p = t?.plan, x = placeIn(t, turn.id);
    if (!x) return hideTurn();
    const l = placesOf(p, x.day), me = l.indexOf(x), rest = l.filter((q) => q !== x), c = dayColor(x.day);
    const line = (q, no) => `<div class="tn-row ${q === x ? 'me' : ''}">${badge(no, c)}<span>${q.time ? `<i class="pl-time">${esc(q.time)}</i> ` : ''}${esc(nameOf(q))}${q.pinId ? ' ✅' : ''}</span></div>`;
    let k = 0, list = '';
    for (let i = 0; i <= rest.length; i++) {
      list += i === me ? line(x, k + 1) : `<button type="button" class="tn-slot" data-tn="at" data-i="${i}">＋ ย้ายมาตรงนี้ เป็นลำดับที่ ${k + 1}</button>`;
      const q = rest[i];
      if (q) list += line(q, hasPos(q) ? ++k + (i >= me ? 1 : 0) : '–');
    }
    const near = turn.near.map((id) => placeIn(t, id)).filter((q) => q && !q.pinId);
    turnEl.firstChild.innerHTML = `<div class="pl-dh"><b>${turn.fresh ? '🗓️ ใส่ในแผนให้แล้ว' : '🗓️ ลำดับในแผน'}</b><button type="button" class="icon" data-tn="close" aria-label="ปิด">✕</button></div>
      ${near.length ? `<div class="tn-near"><b>หรือที่นี่คือที่ในแผนอยู่แล้ว?</b>${near.map((q) => `<button type="button" class="chip" data-tn="is" data-id="${esc(q.id)}">✅ ใช่ คือ ${esc(nameOf(q))}</button>`).join('')}</div>` : ''}
      ${F('ไปวันไหน', daySel(x.day, '', p))}
      <p class="muted">${rest.length ? 'อยากให้อยู่ลำดับไหน แตะช่อง ＋ ตรงนั้นได้เลย' : 'วันนี้ในแผนมีที่นี่ที่เดียว'}</p>
      ${list}
      <div class="row tn-end"><button type="button" class="primary" data-tn="close">เสร็จแล้ว ✓</button>${x.byPin ? '<button type="button" class="ghost" data-tn="off">ไม่ใส่ในแผน</button>' : ''}</div>`;
  }
  function hideTurn() { turn = null; turnEl.classList.add('hidden'); }
  async function turnDone(tripId, pinId) { // redraw whatever shows this place
    await refresh(tripId);
    const pin = await dbGet('pins', pinId);
    if (pin) pinRow(pin);
  }
  turnEl.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-tn]'), a = e.target === turnEl ? 'close' : b?.dataset.tn;
    if (!a || !turn || turn.busy) return;
    if (a === 'close') return hideTurn();
    const { tripId, id, pinId } = turn;
    turn.busy = true;
    if (a === 'at') { await patchPlace(tripId, id, (q, p) => putAt(p, q, q.day, +b.dataset.i)); await drawTurn(); if (turn) turn.busy = false; }
    else {
      const pin = await dbGet('pins', pinId), day = placeIn(await tripOf(tripId), id)?.day;
      if (pin) await dropPin(pin);
      hideTurn();
      if (a === 'is' && pin) {
        const born = await bornOf();
        await linkPin(tripId, b.dataset.id, pin);
        await patchPlace(tripId, b.dataset.id, (q, p) => { if (!q.day && day) putAt(p, q, day, turnAt(p, day, pin.created, born)); });
        toast('ติ๊ก ✅ ในแผนให้แล้ว');
      } else toast('ไม่ใส่ในแผนแล้ว หมุดยังอยู่เหมือนเดิม', 3000);
    }
    await turnDone(tripId, pinId);
  });
  turnEl.addEventListener('change', async (e) => {
    if (e.target.name !== 'day' || !turn) return;
    const { tripId, id, pinId } = turn, born = await bornOf();
    await patchPlace(tripId, id, (q, p) => putAt(p, q, +e.target.value, turnAt(p, +e.target.value, born.get(pinId), born)));
    await drawTurn();
    await turnDone(tripId, pinId);
  });

  /* ---- what else is there: around a place of the plan ({ x }), or along the road between two ({ g }) ---- */
  let nearBy = null; // { x | g, line, cat, list, max, seq, added: place id → how far along the way }
  const NB_ICON = { '🏧': '💰', '💊': '🏥', '🅿️': '🚗' }; // the icon of the tab → the one a place is kept under
  const wayBtn = (g, legs) => (P.ro || g.foot || hop(g.a, g.b).m < 5000 ? '' : ` ${btn('way', '🛣️ แวะระหว่างทาง', 'chip pl-way', `data-i="${legs.indexOf(g)}"`)}`);
  const stopName = (s) => (s.x ? nameOf(s.x) : `สนามบิน${AIR[s.air].name}`);
  const wayHead = (g, line) => { const h = hop(g.a, g.b); return `<b>${esc(stopName(g.a))} → ${esc(stopName(g.b))}</b><small>${fmtDist(h.m)} · ${fmtS(h.s)}${line.length > 2 ? '' : ' · ยังไม่มีเส้นทางถนนจริง ใช้เส้นตรงไปก่อน'}</small>`; };
  function nearDlg({ x, g, legs }) {
    const cats = g ? Near.WAY : Object.fromEntries(AROUND.map((k) => [k, CATS[k]])), h = g && hop(g.a, g.b), line = g && wayLine(g, legs);
    modal(g ? '🛣️ แวะระหว่างทาง' : `✨ ใกล้ ${esc(nameOf(x))}`, `${g ? `<p class="pl-ways">${wayHead(g, line)}</p>` : ''}
      <div class="tabs pl-nbt">${Object.entries(cats).map(([k, c]) => `<button type="button" data-p="nbcat" data-k="${k}" style="--c:${c.color}">${c.icon} ${c.label}</button>`).join('')}</div><div id="nbList"></div>
      <p class="note">${g ? 'ถ้าขับทางด่วน บางที่ต้องลงทางด่วนก่อน และจุดพักรถบางแห่งเข้าได้ฝั่งเดียว เช็กทางใน Google Maps อีกที' : 'ระยะเป็นเส้นตรง'} · ข้อมูล © OpenStreetMap, Overture · ไม่มีดาวรีวิว กดดูใน Google Maps</p>`);
    nearBy = { x, g, legs, line, cats, max: 8, seq: 0, added: new Map() };
    pickNear(g ? (h.m > 3e4 ? 'rest' : 'food') : 'sights');
  }
  const wayLine = (g, legs) => roadsOf(legs).get(g) || [[g.a.lng, g.a.lat], [g.b.lng, g.b.lat]];
  async function pickNear(cat) {
    const me = nearBy, my = ++me.seq, gone = () => nearBy !== me || me.seq !== my, c = me.cats[cat], cc = (me.x || me.g.b.x || me.g.a.x)?.cc || mainCC(P.plan), out = $('#nbList');
    Object.assign(me, { cat, list: null, max: 8 });
    modalEl.querySelectorAll('.pl-nbt button').forEach((b) => b.classList.toggle('on', b.dataset.k === cat));
    out.innerHTML = `<p class="muted"><span class="spin">🔎</span> กำลังหา${c.label}${me.g ? 'ตามเส้นทาง' : 'แถวนี้'}...</p>`;
    if (me.g && me.line.length < 3 && !me.tried) { // the real road first: rest areas are only found next to it
      me.tried = true;
      const run = runsOf(me.legs).find((r) => r.legs.includes(me.g)), t0 = Date.now();
      if (run && !ROADS[run.key]) { roadFail.delete(run.key); loadRoads(runsOf(me.legs).filter((r) => r.d === me.g.d)); }
      while (run && !ROADS[run.key] && !roadFail.has(run.key) && !gone() && Date.now() - t0 < 15000) await new Promise((r) => setTimeout(r, 200));
      if (nearBy !== me) return;
      me.line = wayLine(me.g, me.legs);
      const head = modalEl.querySelector('.pl-ways');
      if (head) head.innerHTML = wayHead(me.g, me.line);
      if (gone()) return;
    }
    let l;
    try { l = me.g ? await Near.along(me.line, cat, cc, gone) : await fetchNearby({ id: `at:${ll5(me.x)}`, lat: me.x.lat, lng: me.x.lng }, cat, gone); } catch {
      if (!gone()) out.innerHTML = '<p class="muted">โหลดไม่ได้ (เน็ตช้าหรือเซิร์ฟเวอร์ไม่ว่าง) แตะหมวดนี้อีกครั้งเพื่อลองใหม่</p>';
      return;
    }
    if (gone()) return;
    me.list = l;
    await nameNb(0);
  }
  async function nameNb(from) { // show them at once, then again when the names have been turned into ones we can read
    const me = nearBy, my = me.seq, gone = () => nearBy !== me || me.seq !== my, cc = (me.x || me.g.b.x || me.g.a.x)?.cc || mainCC(P.plan);
    me.busy = me.list.slice(from, me.max).some((p) => !PlaceNames.readableOnly(readFirst(p.name, p.alt)[0]));
    drawNb();
    await readableNames(me.list.slice(from, me.max), cc, gone).catch(() => false);
    if (gone()) return;
    me.busy = false;
    drawNb();
  }
  function drawNb() {
    const { x, g, list, cats, cat, max, line, added } = nearBy, c = cats[cat], h = g && hop(g.a, g.b), all = g && line.reduce((s, q, i) => (i ? s + distM(line[i - 1][1], line[i - 1][0], q[1], q[0]) : 0), 0), day = g ? g.d : x.day;
    const mid = g ? line[Math.floor(line.length / 2)] : [x.lng, x.lat], gm = (q, lat, lng) => `https://www.google.com/maps/search/${encodeURIComponent(q)}/@${lat},${lng},${g ? 11 : 16}z`;
    const card = (p, i) => {
      const mine = added.has(p.id), there = !mine && P.plan.places.some((q) => hasPos(q) && distM(q.lat, q.lng, p.lat, p.lng) < 60 && [p.name, p.raw, p.alt].some((n) => n && bare(n) === bare(q.name)));
      const where = g ? `ขับไปแล้วราว ${fmtS((p.m / (all || 1)) * h.s)} · ${p.off < 150 ? 'อยู่ริมทางเลย' : `ห่างจากเส้นทาง ${fmtDist(p.off)}`}` : `${fmtDist(p.dist)} · ${travelHint(p.dist)}`;
      return `<div class="pl-nb" style="--c:${c.color}"><span class="exp-ic">${c.icon}</span><div><b>${esc(p.name)}${p.famous ? ' <i class="tag">ดัง</i>' : ''}</b>${p.alt ? `<div class="pl-sign">${esc(p.alt)}</div>` : ''}<small>${esc([p.cuisine || p.kind, p.extra].filter(Boolean).join(' · '))}</small><span class="pl-far">${where}</span>
        <div class="row">${there ? '<span class="pl-tag on">✓ อยู่ในแผนแล้ว</span>' : btn('nbadd', mine ? '✓ ใส่แล้ว (แตะเพื่อเอาออก)' : day ? `＋ ใส่แผนวันที่ ${day}` : '＋ เก็บไว้', mine ? 'chip on' : 'chip', `type="button" data-i="${i}"`)}<a class="chip" target="_blank" rel="noopener" href="https://www.google.com/maps/search/${encodeURIComponent(p.named === false ? c.label : p.alt || p.name)}/@${p.lat.toFixed(6)},${p.lng.toFixed(6)},17z">⭐ รีวิว/แผนที่</a></div></div></div>`;
    };
    $('#nbList').innerHTML = (nearBy.busy ? '<p class="muted"><span class="spin">🔤</span> กำลังแปลชื่อให้อ่านออก...</p>' : '') + (list.length ? list.slice(0, max).map(card).join('') : `<p class="muted">ไม่เจอ${c.label}ในข้อมูล${g ? 'ตามเส้นทางนี้' : 'แถวนี้'}</p>`)
      + (list.length > max ? btn('nbmore', `ดูเพิ่ม อีก ${list.length - max} ที่`, 'ghost pl-wide', 'type="button"') : '')
      + `<a class="chip" target="_blank" rel="noopener" href="${gm(c.label, mid[1], mid[0])}">🔎 ค้น${c.label}ใน Google Maps</a>`;
  }
  async function addNb(i) { // into the plan, right where it belongs; the same tap again takes it out
    const me = nearBy, { x, g, added, cats, cat } = me, p = me.list[i], plan = P.plan, base = x || g.b.x || g.a.x;
    if (added.has(p.id)) { drop(plan.places, added.get(p.id).id); added.delete(p.id); } else {
      const n = { id: uid(), name: p.named === false ? `${p.kind || cats[cat].label} ใกล้ ${base ? nameOf(base) : ''}`.trim() : p.raw || p.name, lat: p.lat, lng: p.lng, cc: base?.cc || '', city: x?.city || '', sub: x?.city || '', icon: '📍', day: 0, time: '', note: '' }, icon = NB_ICON[cats[cat].icon] || cats[cat].icon;
      if (typeName(icon)) setType(n, icon); else n.icon = icon;
      const day = g ? g.d : x.day || 0, l = placesOf(plan, day);
      let at = l.length;
      if (x) at = l.indexOf(x) + 1;
      else {
        const b = g.b.x && l.indexOf(g.b.x), a = g.a.x ? l.indexOf(g.a.x) : -1;
        at = g.b.x && b >= 0 ? b : a >= 0 ? a + 1 : l.length;
        if (g.b.x && b >= 0) while (at > 0 && [...added.values()].some((q) => q.id === l[at - 1].id && q.m > p.m)) at--; // in the order one drives past them
      }
      putAt(plan, n, day, at);
      added.set(p.id, { id: n.id, m: p.m || 0 });
    }
    await save();
    render();
    if (nearBy === me) drawNb();
  }
  // from "around me" and from a pin, with no plan open
  const goalTrip = async (pin) => { const id = pin.tripId || activeTrip.get(), t = id && await tripOf(id); return t && !tripEnded(t) ? t : null; };
  async function canAdd(pin) { return !!(await goalTrip(pin)); }
  async function addNear(q, icon, pin) {
    const t = await goalTrip(pin), p = t?.plan;
    if (!p) return false;
    const day = dayOf(p, today()), name = q.named === false ? `${q.kind || ''} ใกล้ ${pin.name || pin.area || ''}`.trim() : q.raw || q.name, old = p.places.find((x) => hasPos(x) && bare(x.name) === bare(name) && distM(x.lat, x.lng, q.lat, q.lng) < 100);
    if (old) { toast('ที่นี่อยู่ในแผนแล้ว ✓', 2500); return true; }
    const x = { id: uid(), name, lat: q.lat, lng: q.lng, cc: pin.cc || '', city: pin.area || '', sub: pin.area || '', icon: '📍', day: 0, time: '', note: '' }, ic = NB_ICON[icon] || icon;
    if (typeName(ic)) setType(x, ic); else x.icon = ic;
    if (day) putAt(p, x, day, turnAt(p, day, Date.now(), await bornOf())); else p.places.push(x);
    await dbPut('trips', t);
    await refresh(t.id);
    toast(day ? `ใส่ในแผนวันที่ ${day} แล้ว ✓` : `เก็บเข้าทริป “${esc(t.name)}” แล้ว ✓`, 2500);
    return true;
  }
  async function nextUp(at) { // "around me": how much time is left before the next place of today
    const t = await goalTrip(at), p = t?.plan, day = p && dayOf(p, today()), x = day && placesOf(p, day).find((q) => hasPos(q) && !q.pinId);
    if (!x) return '';
    const m = distM(at.lat, at.lng, x.lat, x.lng), d = new Date(), left = x.time ? +x.time.slice(0, 2) * 60 + +x.time.slice(3, 5) - d.getHours() * 60 - d.getMinutes() : null;
    return `<p class="pl-ask">🗓️ ที่ถัดไปในแผน: <b>${esc(nameOf(x))}</b> · ห่าง ${fmtDist(m)}${left == null ? '' : left > 0 ? `<br>⏰ นัดไว้ ${esc(x.time)} อีก ${fmtMin(left)}` : `<br>⏰ เลยเวลา ${esc(x.time)} แล้ว`}</p>`;
  }

  /* ---- find a place to add ---- */
  const SPOT = 'จุดจาก Google Maps'; // a pasted position that has no name yet
  let searchSeq2 = 0, hits = [], typing = null, addDay = 0;
  function addPlace(day) {
    addDay = day;
    modal(day ? `🔎 เพิ่มที่ในวันที่ ${day}` : '🔎 หาที่อยากไป', `<input id="plQ" class="ask-name" type="search" placeholder="ชื่อที่ หรือวางจาก Google Maps" enterkeyhint="search" autocomplete="off"><button type="button" class="chip" data-p="paste" style="margin-top:8px">📋 วางจาก Google Maps</button><div id="plHits"></div><div id="plLook"></div>`, () => { if (closeUp) return addLooked() ? undefined : ''; deepSearch(); return ''; }, '🔎 ค้นหา');
    hits = [];
    $('#plQ').focus();
  }
  // which place is it? A name we can read, the one on the sign, the town, and how far from the rest of this day
  const reads = (s) => PlaceNames.readableOnly(s), readLang = () => { const l = tongue(P.plan).lang; return l === 'lo' ? 'th' : l; };
  const titleOf = (h) => h.show || (h.name === SPOT ? SPOT : [h.name, h.local].find((s) => s && reads(s)) || h.name);
  const signOf = (h) => [h.name, h.local].find((s) => s && s !== titleOf(h) && (!reads(s) || !h.show)) || '';
  const townOf = (h) => (h.city && reads(h.city) ? h.city : h.town || '');
  function whereOf(h) {
    if (h.keep) return h.sub;
    const parts = (h.planSub ?? h.sub ?? '').split(' · ').map((s) => [...new Set(s.split(', ').map((q) => (q === h.city ? townOf(h) : q)).filter((q) => q && reads(q)))].join(', ')).filter(Boolean);
    const town = townOf(h);
    if (town && !parts.some((s) => s.includes(town))) parts.push(town);
    return parts.join(' · ');
  }
  function nearRef(h) { // the hotel or another place of the same day if there is one, else the closest place of the trip
    if (!hasPos(h)) return null;
    const l = P.plan.places.filter(hasPos).map((x) => ({ x, m: distM(h.lat, h.lng, x.lat, x.lng) })).sort((a, b) => a.m - b.m), day = l.filter((q) => addDay && !h.opt && q.x.day === addDay);
    return day.find((q) => q.x.icon === '🛏️') || day[0] || l[0] || null;
  }
  function farTxt(h) {
    const r = nearRef(h);
    return r ? `<span class="pl-far ${r.m > 1.5e5 ? 'warn' : ''}">${r.m > 1.5e5 ? '⚠️ ' : ''}${r.m < 30 ? `ตรงกับ ${esc(nameOf(r.x))}` : `ห่างจาก ${esc(nameOf(r.x))} ${fmtDist(r.m)}`}</span>` : '';
  }
  const row = (h, i) => {
    const sign = h.opt ? '' : signOf(h), where = whereOf(h);
    return `<button type="button" class="res" data-p="pick" data-i="${i}"><span class="res-ic">${esc(h.icon)}</span><span><div class="res-nm">${esc(titleOf(h))}</div>${sign ? `<div class="pl-sign">${esc(sign)}</div>` : ''}${where ? `<div class="res-sub">${esc(where)}</div>` : ''}${h.nameOnly ? '' : h.aside != null ? `<span class="pl-far">ห่างจากจุดที่วาง ${h.aside} ม.</span>` : farTxt(h)}</span><b class="pl-plus">${h.nameOnly ? '＋' : '›'}</b></button>`;
  };
  function showHits(q, list, state, head = '') {
    if (!$('#plHits')) return;
    hits = [...list, ...(q && q !== SPOT ? [{ name: q, sub: 'เพิ่มแค่ชื่อ ยังไม่มีตำแหน่งบนแผนที่', icon: '📝', nameOnly: true, keep: true }] : [])];
    drawHits(q, state, head);
  }
  function drawHits(q, state, head = '') {
    if ($('#plHits')) $('#plHits').innerHTML = (state === 'loading' ? '<p class="muted"><span class="spin">🔎</span> กำลังค้นหา...</p>' : '') + head + (q ? hits.map(row).join('') : '');
  }
  async function readNames(q, seq, head) { // names in letters we cannot read: look them up, then draw the list again
    const gone = () => seq !== searchSeq2 || !P || !$('#plHits'), cc = mainCC(P.plan), ask = [];
    for (const h of hits) {
      if (h.nameOnly || !hasPos(h)) continue;
      if (h.name !== SPOT && !reads(titleOf(h))) ask.push({ kind: 'place', name: h.name, lat: h.lat, lng: h.lng, cc: h.cc || cc });
      if (h.city && !reads(h.city)) ask.push({ kind: 'city', name: h.city, lat: h.lat, lng: h.lng, cc: h.cc || cc });
    }
    if (!ask.length) return;
    let N = null;
    try { N = await PlaceNames.get(ask, readLang(), undefined, gone); } catch { /* the list stays as it is */ }
    if (gone() || !N) return;
    for (const h of hits) {
      if (h.nameOnly || h.opt) continue;
      const s = h.name !== SPOT && !reads(titleOf(h)) ? N.of('place', h.name) : '', c = h.city && !reads(h.city) ? N.of('city', h.city) : '';
      if (s && reads(s)) h.show = s;
      if (c && reads(c)) h.town = c;
    }
    drawHits(q, '', head);
    if (closeUp) drawLook();
  }

  /* ---- one place up close, before it goes into the plan ---- */
  let closeUp = null, lookMap = null; // closeUp: { h, move }
  function endLook() { lookMap?.remove(); lookMap = null; closeUp = null; el('.pl-dlg')?.classList.remove('looking'); $('#plLook')?.replaceChildren(); }
  function look(h, move = false) {
    if (!$('#plLook')) return;
    endLook();
    closeUp = { h, move };
    el('.pl-dlg').classList.add('looking');
    $('#plQ').blur();
    const nameless = h.name === SPOT;
    $('#plLook').innerHTML = `<div class="pl-lmap"><div></div>${move ? '<i class="pl-aim">📍</i>' : ''}</div>${move ? '<p class="muted">เลื่อนแผนที่ให้ปลายหมุดชี้ตรงที่ที่ใช่</p>' : ''}<div class="pl-linfo"></div>
      ${nameless ? `${F('ที่นี่ชื่ออะไร', inp('spot', h.typed || '', 'maxlength="80" placeholder="ใส่ตามที่เห็นใน Google Maps" autocomplete="off"'))}<div id="plNames"></div>` : ''}
      ${untyped(h.icon) ? `<div class="pl-f"><span>ที่นี่คืออะไร (ไม่เลือกก็ได้)</span>${typePicker('')}</div>` : ''}
      <button type="button" class="primary pl-wide" data-p="yes">${addDay ? `✅ ใช่ เพิ่มในวันที่ ${addDay}` : '✅ ใช่ เก็บไว้เลย'}</button>
      <div class="row"><a class="chip" data-g target="_blank" rel="noopener">🔎 เช็กใน Google Maps</a><button type="button" class="chip" data-p="back">‹ กลับไปดูอันอื่น</button></div>`;
    drawLook();
    drawLookMap();
    el('.pl-dlg').scrollTop = 0;
  }
  function drawLook() {
    const { h } = closeUp, sign = signOf(h), where = whereOf(h), box2 = $('#plLook .pl-linfo');
    if (!box2) return;
    box2.innerHTML = `${h.name === SPOT ? '' : `<b>${esc(h.icon)} ${esc(titleOf(h))}</b>${sign ? `<div class="pl-sign">${esc(sign)}</div>` : ''}`}${where ? `<div class="res-sub">${esc(where)}</div>` : ''}${farTxt(h)}`;
    $('#plLook [data-g]').href = h.name === SPOT ? `https://www.google.com/maps/search/?api=1&query=${h.lat.toFixed(6)},${h.lng.toFixed(6)}` : `https://www.google.com/maps/search/${encodeURIComponent(signOf(h) || h.name)}/@${h.lat.toFixed(6)},${h.lng.toFixed(6)},17z`;
  }
  function drawLookMap() {
    const { h, move } = closeUp, me = closeUp, r = nearRef(h);
    let style = 'https://tiles.openfreemap.org/styles/liberty';
    try { // the look of the main map, without what is drawn on it for the trip
      const s = map.getStyle(), own = new Set(Object.keys(s.sources).filter((k) => s.sources[k].type === 'geojson'));
      style = { ...s, projection: { type: 'mercator' }, sources: Object.fromEntries(Object.entries(s.sources).filter(([k]) => !own.has(k))), layers: s.layers.filter((l) => !own.has(l.source)) };
      delete style.terrain; delete style.sky;
    } catch { /* the main map is still loading */ }
    try {
      lookMap = new maplibregl.Map({ container: $('#plLook .pl-lmap > div'), style, center: [h.lng, h.lat], zoom: move ? 12 : 15.3, attributionControl: { compact: true }, dragRotate: false, pitchWithRotate: false, fadeDuration: 0 });
      lookMap.touchZoomRotate.disableRotation();
      lookMap.on('error', () => {}); // a missing piece of map says nothing about the place
      const mark = (cls, txt, x, c, anchor) => { const m = document.createElement('div'); m.className = cls; m.textContent = txt; if (c) m.style.setProperty('--c', c); new maplibregl.Marker({ element: m, anchor }).setLngLat([x.lng, x.lat]).addTo(lookMap); };
      const no = new Map(chain(P.plan).stops.filter((s) => s.x).map((s) => [s.x, s.no]));
      for (const x of P.plan.places.filter(hasPos)) mark('pl-mark', no.get(x) || '★', x, dayColor(x.day || 0));
      if (!move) mark('pl-here', '📍', h, '', 'bottom');
      if (!move && r && r.m > 300 && r.m < 4000) lookMap.fitBounds(new maplibregl.LngLatBounds([h.lng, h.lat], [h.lng, h.lat]).extend([r.x.lng, r.x.lat]), { padding: 44, maxZoom: 15.3, duration: 0 });
      if (move) lookMap.on('moveend', () => { if (closeUp !== me) return; const c = lookMap.getCenter(); Object.assign(h, { lat: c.lat, lng: c.lng }); drawLook(); });
    } catch { $('#plLook .pl-lmap')?.remove(); } // no map: the words are still there
  }
  function addLooked() {
    const { h } = closeUp;
    if (h.name === SPOT) { const i = el('.pl-dlg [name=spot]'), s = i.value.trim().slice(0, 80); if (!s) { i.focus(); toast('พิมพ์ชื่อที่นี่ก่อนนะ', 2500); return false; } h.name = s; }
    const x = toPlace(h, addDay), t = el('.pl-dlg [name=ptype]:checked')?.value;
    if (t) setType(x, t);
    P.plan.places.push(x);
    closeModal();
    toast(addDay ? `เพิ่มในวันที่ ${addDay} แล้ว ✓` : '⭐ เก็บไว้แล้ว');
    return true;
  }
  const aimHere = () => { // no code or name helps: point at it on the map
    const o = hits.find((x) => x.opt), x = P.plan.places.find((q) => hasPos(q) && q.day === addDay) || P.plan.places.find(hasPos), c = o || x || map.getCenter();
    look({ name: SPOT, lat: c.lat, lng: c.lng, icon: '🎯', sub: '' }, true);
  };  async function ownHits(q) {
    return (await ownPinHits(q)).map((p) => ({ name: p.name, lat: p.lat, lng: p.lng, cc: p.cc, city: p.area, icon: p.icon || '📍', sub: `หมุดของเรา · ${[p.area, p.country].filter(Boolean).join(', ')}` }));
  }
  function pasted(q) { // a Google Maps link or coordinates
    if (!/https?:\/\/|^-?\d{1,2}\.\d+\s*,/.test(q)) return null;
    const s = parseShared(q);
    if (s.lat != null) return { q: s.name || SPOT, list: [{ name: s.name || SPOT, lat: s.lat, lng: s.lng, icon: '🎯', sub: `ตำแหน่งจากลิงก์ · ${s.lat.toFixed(4)}, ${s.lng.toFixed(4)}` }] };
    if (!s.name) toast('ลิงก์สั้นเปิดดูตำแหน่งไม่ได้ พิมพ์ชื่อ หรือคัดลอกรหัสแบบ XF5R+8C ในหน้าร้านแทนนะ', 3500);
    return { q: s.name, list: null };
  }
  function byNear(l) { // branches of one shop: the nearest first; another country last
    const first = new Map(), far = (h) => { const r = nearRef(h); return r ? r.m : 0; };
    l.forEach((h, i) => { const t = titleOf(h).toLowerCase(); if (!first.has(t)) first.set(t, i); });
    return l.map((h) => ({ h, m: far(h), i: first.get(titleOf(h).toLowerCase()) })).sort((a, b) => (a.m > 3e5) - (b.m > 3e5) || a.i - b.i || a.m - b.m).map((x) => x.h);
  }
  const AIM = '<button type="button" class="chip pl-aimb" data-p="aim">🗺️ เลื่อนแผนที่ไปเลือกเอง</button>';
  async function fromPlus(raw, seq) { // a code from Google Maps: where is it? When it could be two places, ask
    showHits('', [], 'loading');
    let s;
    const refs = P.plan.places.filter(hasPos).map((x) => ({ lat: x.lat, lng: x.lng, name: nameOf(x) }));
    try { s = await spotFromPlus(raw, () => seq !== searchSeq2, refs); } catch { s = { why: 'ถอดรหัสไม่ได้ (เน็ตไม่ดี?) ลองอีกครั้งนะ' }; }
    if (seq !== searchSeq2 || !$('#plHits')) return;
    if (s.why) { hits = []; $('#plHits').innerHTML = `<p class="muted">${esc(s.why)}</p>${AIM}`; return; }
    if (s.options) {
      const one = s.options.length === 1;
      showHits(SPOT, s.options.map((o) => ({ name: SPOT, show: `แถว ${o.label}`, lat: o.lat, lng: o.lng, icon: '🎯', sub: '', opt: true })), '', `<p class="pl-ask">⚠️ ${one ? 'ไม่รู้จักชื่อเมืองในรหัสนี้ น่าจะเป็นแถวนี้ แตะเพื่อดูบนแผนที่' : 'รหัสนี้เป็นไปได้มากกว่าหนึ่งที่ แตะดูอันที่ใช่'}</p>`);
      $('#plHits').insertAdjacentHTML('beforeend', AIM);
      return;
    }
    const other = raw.split('\n').map((l) => l.trim()).filter((l) => l && !plusIn(l) && !/^https?:/.test(l)); // copied together with the name of the place
    atSpot({ ...s, typed: (other[0] || '').slice(0, 80) });
  }
  function atSpot(s, listed) { // the position is right, but only the owner knows what they were looking at in Google Maps: ask its name
    const at = { name: SPOT, lat: s.lat, lng: s.lng, icon: '🎯', sub: s.sub || '', keep: true, typed: s.typed || '' };
    if (!listed) showHits(SPOT, [at]);
    look(at);
    helpNames(at);
  }
  async function helpNames(at) { // names the free map has close by, to fill in with one tap; often a shed or a shop next to the real thing, so never chosen for the owner
    const gone = () => closeUp?.h !== at || !$('#plNames');
    let l = [];
    try { l = (await nearNames(at.lat, at.lng)).filter((p) => p.d <= 120); } catch { return; }
    if (gone() || !l.length) return;
    const seen = new Set();
    l = l.sort((a, b) => untyped(a.icon) - untyped(b.icon) || a.d - b.d).filter((p) => !seen.has(p.name) && seen.add(p.name)).slice(0, 6);
    const draw = () => {
      $('#plNames').innerHTML = `<details class="pl-names"><summary>💡 ชื่อที่แผนที่มีแถวนี้ (อาจไม่ใช่ที่ที่เราหา)</summary><div class="row">${l.map((p, i) => `<button type="button" class="chip" data-nm="${i}">${esc(p.icon)} ${esc(titleOf(p))} <small>${Math.round(p.d)} ม.</small></button>`).join('')}</div></details>`;
      $('#plNames').onclick = (e) => {
        const p = l[e.target.closest('[data-nm]')?.dataset.nm];
        if (!p) return;
        el('.pl-dlg [name=spot]').value = titleOf(p);
        const t = untyped(p.icon) ? '' : TYPE_LIKE[p.icon] || p.icon, r = [...modalEl.querySelectorAll('#plLook [name=ptype]')].find((x) => x.value === t);
        if (r) { r.checked = true; if (!r.parentElement.offsetParent) r.closest('.ptypes').classList.add('open'); }
      };
    };
    draw();
    const odd = l.filter((p) => !reads(titleOf(p)));
    if (!odd.length) return;
    const N = await PlaceNames.get(odd.map((p) => ({ kind: 'place', name: p.name, lat: p.lat, lng: p.lng, cc: p.cc || mainCC(P.plan) })), readLang(), undefined, gone).catch(() => null);
    if (gone() || !N) return;
    for (const p of odd) { const s = N.of('place', p.name); if (reads(s)) p.show = s; }
    const open = $('#plNames details').open;
    draw();
    $('#plNames details').open = open;
  }  let clip = ''; // the text as it was copied: a search box has no lines, but the lines tell the name from the code
  const flat = (s) => s.replace(/\s+/g, ' ').trim();
  function putClip(t) { clip = t.slice(0, 2000); $('#plQ').value = flat(clip); find(true); }
  modalEl.addEventListener('paste', (e) => {
    const t = e.target.id === 'plQ' ? e.clipboardData?.getData('text') || '' : '';
    if (!/\n/.test(t.trim())) return;
    e.preventDefault();
    putClip(t);
  });
  async function find(deep) {
    const seq = ++searchSeq2, typed = $('#plQ')?.value.trim() || '', raw = clip && flat(clip) === flat(typed) ? clip.trim() : typed;
    clearTimeout(typing);
    if (raw.length < 2) return showHits('', []);
    if (plusIn(raw)) return void (typing = setTimeout(() => fromPlus(raw, seq), deep ? 0 : 700));
    const pa = pasted(raw), q = pa ? pa.q : raw;
    if (pa?.list) return showHits(q, pa.list);
    if (!q) return showHits('', []);
    const own = await ownHits(q);
    if (seq !== searchSeq2) return;
    showHits(q, own, 'loading');
    const go = async () => {
      const [a, b, s] = await Promise.allSettled([deep ? nominatimSearch(q, () => seq !== searchSeq2) : [], photonSearch(q), shopHits(q, deep)]);
      if (seq !== searchSeq2) return;
      showHits(q, [...own, ...byNear(withShops((s.value || []).map((x) => ({ ...x, dist: null })), mergePlaces(a.value || [], b.value || [])))]);
      setTimeout(() => { if (seq === searchSeq2) readNames(q, seq); }, deep ? 0 : 900); // not for every letter typed
      if (b.status === 'rejected' && !(a.value || []).length) toast('ค้นไม่ได้ (เน็ตไม่ดี?) เพิ่มแค่ชื่อไว้ก่อนได้', 3000);
    };
    if (deep) go(); else typing = setTimeout(go, 350);
  }
  const deepSearch = () => find(true);
  modalEl.addEventListener('input', (e) => { if (e.target.id === 'plQ') find(false); });
  const toPlace = (h, day) => ({ id: uid(), name: h.name, lat: h.nameOnly ? null : h.lat, lng: h.nameOnly ? null : h.lng, cc: h.cc || '', city: h.city || '', sub: h.nameOnly ? '' : (h.planSub ?? h.sub).replace(/^หมุดของเรา · /, ''), icon: h.nameOnly ? '📍' : h.icon, day, time: '', note: '' });

  // from the search box on the main map
  async function quickSave(r) {
    const id = activeTrip.get(), trip = (id && await dbGet('trips', id)) || splitTrips(await dbAll('trips')).next[0];
    if (!trip) return toast('กด ✈️ Next Trip แล้วเริ่มทริปก่อน ถึงจะเก็บที่เข้าแพลนได้', 3500);
    trip.plan = norm(trip.plan);
    trip.plan.places.push(toPlace(r, 0));
    await dbPut('trips', trip);
    toast(`⭐ เก็บเข้า “${esc(trip.name)}” แล้ว`);
  }

  /* ---------------- sharing: the plan is packed into the link itself ---------------- */
  const b64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode(...u8.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const unb64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
  async function pipe(u8, stream, max = Infinity) {
    const rd = new Blob([u8]).stream().pipeThrough(stream).getReader(), parts = [];
    let size = 0;
    for (;;) {
      const { done: end, value } = await rd.read();
      if (end) break;
      size += value.length;
      if (size > max) { rd.cancel(); throw new Error('too big'); }
      parts.push(value);
    }
    return new Uint8Array(await new Blob(parts).arrayBuffer());
  }
  async function pack(trip, o) {
    const p = trip.plan, r5 = (x) => (x == null ? null : Math.round(x * 1e5) / 1e5);
    const data = { v: 1, n: trip.name, s: p.start, e: p.end, k: p.people, a: o.notes ? p.about : '',
      p: p.places.map((x) => [x.name, r5(x.lat), r5(x.lng), x.cc, x.city, x.sub, x.icon, x.day || 0, x.time, o.notes ? x.note : '']) };
    if (o.books) data.b = p.books.map((b) => [b.type, b.from, b.to, b.date, b.dep, b.date2, b.arr, b.name, b.no, ...(o.money ? [b.amount, b.currency, b.thb] : [])]);
    if (o.money) { data.g = p.budget; data.c = p.costs.map((c) => [EXP_CATS[c.cat] ? c.cat : 'other', c.name, c.amount, c.currency, c.thb, c.day]); }
    if (o.checks) data.x = Object.fromEntries(Object.keys(CHECKS).map((k) => [k, p.checks[k].map((x) => x.t)]));
    const raw = new TextEncoder().encode(JSON.stringify(data));
    const body2 = typeof CompressionStream === 'function' ? `1${b64(await pipe(raw, new CompressionStream('gzip')))}` : `0${b64(raw)}`;
    return `${location.origin}${location.pathname}#trip=${body2}`;
  }
  // links come from other people: keep only the fields we know, with sane types and sizes
  async function unpack(link) {
    const m = /#trip=([01])([\w-]+)/.exec(link);
    if (!m || m[2].length > 2e5) throw new Error('bad link');
    const u8 = m[1] === '1' ? await pipe(unb64(m[2]), new DecompressionStream('gzip'), 1e6) : unb64(m[2]);
    const d = JSON.parse(new TextDecoder().decode(u8));
    const S = (v, n = 120) => (typeof v === 'string' ? v.slice(0, n) : ''), D = (v) => (toUTC(v) ? v : ''), T = (v) => (/^\d\d:\d\d$/.test(v) ? v : '');
    const N = (v) => (Number.isFinite(v) && v >= 0 && v < 1e9 ? v : 0), L = (v, n) => (Array.isArray(v) ? v.slice(0, n) : []);
    const C = (v) => (/^[A-Z]{3}$/.test(v) ? v : 'THB'), CC = (v) => (/^[A-Z]{2}$/.test(v) ? v : ''), thb = (v) => (Number.isFinite(v) ? N(v) : null);
    const plan = emptyPlan();
    Object.assign(plan, { start: D(d.s), end: D(d.e), people: Math.max(1, Math.min(99, N(d.k) || 1)), about: S(d.a, 2000), budget: N(d.g) });
    if (!plan.start || !plan.end || plan.end < plan.start) plan.start = plan.end = '';
    const n = nDays(plan), day = (v) => (Number.isInteger(v) && v >= 1 && v <= n ? v : 0);
    plan.places = L(d.p, 500).filter(Array.isArray).map((x) => {
      const ok = Number.isFinite(x[1]) && Number.isFinite(x[2]) && Math.abs(x[1]) <= 90 && Math.abs(x[2]) <= 180;
      return { id: uid(), name: S(x[0]) || 'สถานที่', lat: ok ? x[1] : null, lng: ok ? x[2] : null, cc: CC(x[3]), city: S(x[4], 60), sub: S(x[5], 160), icon: S(x[6], 8) || '📍', day: day(x[7]), time: T(x[8]), note: S(x[9], 300) };
    });
    plan.books = L(d.b, 100).filter((b) => Array.isArray(b) && Object.hasOwn(BOOK, b[0])).map((b) => ({ id: uid(), type: b[0], from: S(b[1], 60), to: S(b[2], 60), date: D(b[3]), dep: T(b[4]), date2: D(b[5]), arr: T(b[6]), name: S(b[7], 80), no: S(b[8], 20), amount: N(b[9]), currency: C(b[10]), thb: thb(b[11]) }));
    plan.costs = L(d.c, 500).filter(Array.isArray).map((c) => ({ id: uid(), cat: Object.hasOwn(EXP_CATS, c[0]) ? c[0] : 'other', name: S(c[1], 80), amount: N(c[2]), currency: C(c[3]), thb: thb(c[4]), day: day(c[5]) }));
    for (const k of Object.keys(CHECKS)) plan.checks[k] = L(d.x?.[k], 200).map((t) => ({ id: uid(), t: S(t), done: false })).filter((x) => x.t);
    return { id: '', name: S(d.n, 80) || 'ทริปจากเพื่อน', created: Date.now(), plan };
  }
  async function openLink(link) {
    try { await start(await unpack(link), true, 'over'); } catch {
      if (location.hash.startsWith('#trip=')) history.replaceState(null, '', location.pathname);
      toast('เปิดลิงก์ทริปนี้ไม่ได้ ลิงก์อาจขาดไปตอนส่ง ให้เพื่อนส่งใหม่อีกทีนะ', 4500);
    }
  }
  function shareDlg() {
    const tick = (k, l, on) => `<label class="pl-tick"><input type="checkbox" name="${k}" ${on ? 'checked' : ''}><span>${l}</span></label>`;
    modal('📤 แชร์ทริปให้เพื่อน', `<p class="muted">เพื่อนเปิดลิงก์แล้วดูแพลนได้ และกดคัดลอกเป็นทริปของตัวเองได้ ใครมีลิงก์ก็เปิดดูได้นะ เลือกว่าจะใส่อะไรไปบ้าง</p>
      <div class="pl-ticks">${tick('notes', '📝 คำบรรยายและโน้ต', true)}${tick('checks', '✅ เช็คลิสต์', true)}${tick('books', '🎫 การจอง (วัน เวลา ชื่อที่พัก)', false)}${tick('money', '💰 ค่าใช้จ่ายและราคา', false)}</div>
      <p class="note">ไม่ส่งรูป หมุดที่ปักจริง และเลขจอง · แก้แพลนทีหลังต้องส่งลิงก์ใหม่</p>`, async (f) => {
      const url = await pack(P.trip, f), name = P.trip.name;
      try {
        if (navigator.share) await navigator.share({ title: `แพลนทริป ${name}`, url });
        else { await navigator.clipboard.writeText(url); toast('คัดลอกลิงก์แล้ว ✓ เอาไปวางส่งเพื่อนได้เลย', 3000); }
      } catch (e) { if (e.name !== 'AbortError') prompt('คัดลอกลิงก์นี้ส่งให้เพื่อน', url); }
    }, '📤 ส่งลิงก์');
  }
  // put what a link carries into a trip we already have; same bookings and places are not added twice
  async function mergeDlg() {
    const src = P.trip, sp = src.plan, { next, last } = splitTrips(await dbAll('trips')), mine = [...next, ...last];
    const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
    const pick = mine.find((t) => same(t.name, src.name)) || mine.find((t) => t.name.includes(src.name) || src.name.includes(t.name)) || mine[0];
    const priced = sp.books.some((b) => b.amount > 0);
    modal('➕ เพิ่มเข้าทริปที่มีอยู่', `${F('ทริปไหน', `<select name="to">${mine.map((t) => `<option value="${esc(t.id)}" ${t === pick ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select>`)}
      <div class="card">${[...sp.books.map((b) => `${BOOK[b.type].ic} ${esc(b.name || BOOK[b.type].label)}${b.date ? ` · ${fmt(b.date)}` : ''}${b.amount > 0 ? ` · ${fmtMoney(b.amount, b.currency)}` : ''}`), sp.places.length ? `📍 จุดบนแผนที่ ${sp.places.length} ที่` : '', sp.costs.length ? `💰 ค่าใช้จ่าย ${sp.costs.length} รายการ` : ''].filter(Boolean).join('<br>') || 'ลิงก์นี้ไม่มีการจองหรือสถานที่'}</div>
      ${priced ? '<div class="exp-cats pl-pay" style="margin-top:12px"><label><input type="radio" name="paid" value="yes"><span>✅ จ่ายแล้วทั้งหมด</span></label><label><input type="radio" name="paid" value="no" checked><span>⏳ ยังไม่จ่าย</span></label></div>' : ''}`, async (f) => {
      const t = await dbGet('trips', f.to);
      if (!t) return 'ไม่เจอทริปนี้แล้ว';
      const p = t.plan = norm(t.plan), day = (d) => (d && sp.start ? dayOf(p, addDays(sp.start, d - 1)) : 0);
      let n = 0, off = 0;
      for (const b of sp.books) if (!p.books.some((x) => x.type === b.type && x.date === b.date && same(x.name || '', b.name || ''))) { p.books.push({ ...b, id: uid(), paid: f.paid === 'yes' }); n++; }
      for (const x of sp.places) if (!p.places.some((y) => same(y.name, x.name))) { const at = day(x.day); if (x.day && !at) off++; p.places.push({ ...x, id: uid(), day: at }); n++; }
      for (const c of sp.costs) if (!p.costs.some((x) => same(x.name || '', c.name || '') && x.amount === c.amount && x.cat === c.cat)) { p.costs.push({ ...c, id: uid(), day: day(c.day) }); n++; }
      await dbPut('trips', t);
      if (location.hash.startsWith('#trip=')) history.replaceState(null, '', location.pathname);
      await open(t.id);
      toast(!n ? 'มีอยู่ในทริปนี้ครบแล้ว ไม่ได้เพิ่มซ้ำ' : `เพิ่มเข้า “${esc(t.name)}” แล้ว ${n} รายการ ✓${off ? '<br><small>บางที่ยังไม่ลงวัน เพราะวันที่ไม่อยู่ในช่วงทริป กด ✏️ แก้วันไป–กลับได้</small>' : ''}`, off ? 6000 : 3000);
    }, '➕ เพิ่มเลย');
    onSubmit.ro = true; // the only dialog that works on a shared plan
  }
  async function copyTrip() {
    const t = { ...P.trip, id: uid(), created: Date.now() };
    if (!db) return toast('รอแป๊บนะ แอปกำลังเปิด ลองกดอีกที');
    await dbPut('trips', t);
    if (!activeTrip.get()) activeTrip.set(t.id);
    history.replaceState(null, '', location.pathname);
    await open(t.id);
    const apart = /iPhone|iPad/.test(navigator.userAgent) && !navigator.standalone;
    toast(apart ? 'คัดลอกแล้ว ✓ ถ้าใช้แอปจากหน้าจอหลัก ให้เปิดแอป → 📚 → 📥 วางลิงก์ทริป แทนนะ (iPhone เก็บข้อมูลแยกกัน)' : 'คัดลอกเป็นทริปของเราแล้ว ✓ แก้ได้เต็มที่', apart ? 8000 : 3000);
  }
  function pasteLink() {
    const s = prompt('วางลิงก์ทริปที่เพื่อนส่งมา');
    if (s && s.trim()) openLink(s.trim());
  }

  /* ---------------- events ---------------- */
  const READ_ONLY_OK = ['close', 'tab', 'day', 'bcat', 'by', 'place', 'grab', 'mclose', 'copy', 'merge', 'pview', 'focus', 'low', 'play', 'film', 'poster', 'lang'];
  const drop = (list, id) => { const i = list.findIndex((x) => x.id === id); if (i >= 0) list.splice(i, 1); };
  const ACT = { // return true → save and redraw
    close, copy: copyTrip, merge: mergeDlg, share: shareDlg, edit: editTrip, mclose: closeModal,
    grab: () => { if (panel.classList.contains('low')) return ACT.low(); panel.classList.toggle('tall'); },
    low: () => { panel.classList.toggle('low'); panel.classList.remove('tall'); box.scrollTop = 0; focusMap(); }, // the map (almost) full screen
    play: askPlay,
    film: (d) => { closeModal(); playTrip(+d.d); },
    poster: savePoster,
    lang: (d) => { try { localStorage.setItem(LANG_KEY, d.l); } catch { /* blocked */ } render(); },
    pview: (d) => { P.pview = d.k; P.focus = 0; render(true); focusMap(); },
    focus: (d) => {
      P.focus = +d.d === P.focus ? 0 : +d.d;
      render();
      focusMap();
      el('.pl-days .on')?.scrollIntoView({ inline: 'center', block: 'nearest' });
      if (panel.classList.contains('low')) return;
      const s = P.focus && el(`.pl-sum[data-day="${P.focus}"]`);
      box.scrollTo({ top: s ? s.offsetTop - el('.pl-days').offsetHeight - 6 : 0, behavior: 'smooth' });
    },
    goday: (d) => { P.tab = 'days'; P.day = +d.d; render(true); el('.pl-days .on')?.scrollIntoView({ inline: 'center', block: 'nearest' }); },
    tab: (d) => { P.tab = d.tab; P.focus = 0; panel.classList.remove('low'); render(true); },
    day: (d) => { P.day = +d.d; render(true); el('.pl-days .on')?.scrollIntoView({ inline: 'center', block: 'nearest' }); },
    bcat: (d) => { P.bcat = d.k; render(); },
    by: (d) => { P.by = d.k; render(); },
    book: (d) => editBook(d.id, d.type, d.cost),
    bookDel: (d) => { if (!confirm('ลบการจองนี้?')) return false; drop(P.plan.books, d.id); closeModal(); return true; },
    cost: (d) => editCost(d.id),
    near: (d) => { const x = P.plan.places.find((q) => q.id === d.id); if (x && hasPos(x)) nearDlg({ x }); return false; },
    way: (d) => { const { legs } = chain(P.plan), g = legs[+d.i]; if (g) nearDlg({ g, legs }); return false; },
    nbcat: (d) => { pickNear(d.k); return false; },
    nbmore: () => { const from = nearBy.max; nearBy.max += 8; nameNb(from); return false; },
    nbadd: async (d) => { await addNb(+d.i); return false; },
    crew: crewDlg, who: whoDlg, cats: catsDlg, sendSum,
    exp: (d) => editExp(d.id),
    crewAdd: () => { const l = $('#crewList'), n = l.children.length; if (n >= 20) return false; l.insertAdjacentHTML('beforeend', modalEl.crewLine(null, n)); l.lastElementChild.focus(); return false; },
    payback: (d) => { P.plan.paybacks.push({ id: uid(), from: d.from, to: d.to, thb: +d.v }); toast('จดว่าโอนแล้ว ✓', 1800); return true; },
    unpay: (d) => { drop(P.plan.paybacks, d.id); return true; },
    costDel: (d) => { drop(P.plan.costs, d.id); closeModal(); return true; },
    budget: async () => { const v = prompt('งบรวมทั้งทริป (บาท)', P.plan.budget || ''); if (v === null) return false; P.plan.budget = num(v.replace(/,/g, '')); return true; },
    add: (d) => addPlace(+d.day),
    pick: (d) => {
      const h = hits[+d.i];
      if (!h?.name) return false;
      if (h.opt) { atSpot({ ...h, sub: h.show }, true); return false; }
      if (h.name === SPOT) { atSpot(h, true); return false; }
      if (!h.nameOnly) { look(h); return false; }
      P.plan.places.push(toPlace(h, addDay)); closeModal(); toast(addDay ? `เพิ่มในวันที่ ${addDay} แล้ว ✓` : '⭐ เก็บไว้แล้ว');
      return true;
    },
    yes: addLooked,
    back: () => { endLook(); return false; },
    aim: () => { aimHere(); return false; },
    paste: async () => {
      let t = '';
      try { t = (await navigator.clipboard.readText()).trim(); } catch { /* blocked */ }
      const i = $('#plQ');
      if (!i) return;
      if (!t) { i.focus(); return void toast(`ยังไม่มีอะไรให้วาง<br><small>${COPY_HOW}</small>`, 6000); }
      putClip(t);
    },
    place: (d) => editPlace(d.id),
    placeDel: async (d) => {
      const x = P.plan.places.find((q) => q.id === d.id), l = x.pinId ? [] : await photosOf(shotKey(x));
      if (!confirm(l.length ? `ลบที่นี่ และรูป ${l.length} รูปที่ใส่ไว้ ออกจากแพลน? (กู้คืนไม่ได้)` : `ลบที่นี่ออกจากแพลน?${x.pinId ? ' (หมุดและรูปยังอยู่)' : ''}`)) return false;
      for (const ph of l) await dbDel('photos', ph.id);
      drop(P.plan.places, d.id);
      closeModal();
      return true;
    },
    shoot: (d) => shoot(P.trip.id, d.id),
    shot: (d) => viewShot(+d.i),
    auto: async () => {
      if (autoOn() && !denied) { localStorage.setItem(AUTO_KEY, '0'); return render(); }
      localStorage.setItem(AUTO_KEY, '1');
      denied = false;
      quietUntil = 0;
      render();
      try { await getPosition(); toast('เปิดแล้ว ✓ ไปถึงที่ไหนในแผน เปิดแอปขึ้นมา หมุดจะปักให้เอง', 4000); } catch (e) {
        denied = e.code === 1;
        toast(denied ? 'แอปยังไม่ได้สิทธิ์ดูตำแหน่ง<br><small>iPhone: การตั้งค่า → ความเป็นส่วนตัวและความปลอดภัย → บริการหาตำแหน่งที่ตั้ง → เว็บไซต์ Safari → ขณะใช้แอป</small>' : 'ยังหาตำแหน่งไม่เจอ ลองใหม่ในที่โล่งนะ', 7000);
      }
      if (P) render();
      lookAround();
    },
    up: (d) => { movePlace(d.id, -1); return true; },
    down: (d) => { movePlace(d.id, 1); return true; },
    chk: (d) => { const x = P.plan.checks[d.k].find((q) => q.id === d.id); x.done = !x.done; return true; },
    chkDel: (d) => { drop(P.plan.checks[d.k], d.id); return true; },
    preset: (d) => { P.plan.checks[d.k] = CHECKS[d.k].pre.map((t) => ({ id: uid(), t, done: false })); return true; },
    use: () => { activeTrip.set(P.trip.id); updateCount(); toast('หมุดใหม่จะเข้าทริปนี้ ✓'); render(); },
    route: () => { const id = P.trip.id; hide(); showRoute(id); },
    pin: (d) => { hide(); hideArrived(); openPin(d.id); },
    arrive: async (d) => { // turn a planned stop into a real pin, which is where photos and spending go
      const { trip, plan } = P, x = plan.places.find((q) => q.id === d.id);
      if (!hasPos(x)) {
        try { const at = await getPosition(); Object.assign(x, { lat: at.lat, lng: at.lng }); } catch { toast('ที่นี่ยังไม่มีตำแหน่ง และหาตำแหน่งเราไม่เจอ', 3500); return false; }
        await dbPut('trips', trip);
      }
      hide();
      hideArrived();
      toast('<span class="spin">📍</span> กำลังปักหมุด...', 0);
      const { pin } = await pinPlace(trip.id, x.id);
      map.flyTo({ center: [pin.lng, pin.lat], zoom: 15, speed: 1.4 });
      openPin(pin.id);
      toast('ปักหมุดแล้ว 📍');
      return false;
    },
  };
  root.addEventListener('click', async (e) => {
    if (e.target === modalEl) return closeModal();
    const b = e.target.closest('[data-p]');
    if (!b || !P || b.disabled) return;
    const a = b.dataset.p;
    if (P.ro && !READ_ONLY_OK.includes(a)) return;
    if (b.type === 'submit' && b.form) e.preventDefault(); // these buttons act on their own, they don't submit the dialog
    if ((await ACT[a]?.(b.dataset)) === true) { await save(); render(); }
  });
  root.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!P) return;
    const f = Object.fromEntries(new FormData(e.target));
    if (e.target.classList.contains('pl-chkadd')) {
      if (P.ro || !f.t.trim()) return;
      const k = e.target.dataset.k;
      P.plan.checks[k].push({ id: uid(), t: f.t.trim(), done: false });
      await save();
      render();
      return el(`.pl-chkadd[data-k="${k}"] input`).focus();
    }
    if (!onSubmit || (P.ro && !onSubmit.ro)) return;
    const r = await onSubmit(f);
    if (typeof r === 'string') { if (r) toast(r, 3000); return; } // a message means: stay in the dialog
    if (!P) return;
    closeModal();
    await save();
    render();
  });
  root.addEventListener('change', async (e) => {
    if (e.target.dataset.next != null && e.target.value) { // a later check-in pushes the check-out along
      const out = e.target.form.elements.date2;
      if (out.value <= e.target.value) out.value = addDays(e.target.value, 1);
    }
    if (e.target.id === 'plAbout' && P && !P.ro) { P.plan.about = e.target.value.slice(0, 2000); await save(); toast('บันทึกแล้ว ✓', 1000); }
  });

  if (location.hash.startsWith('#trip=')) openLink(location.hash);
  addEventListener('hashchange', () => { if (location.hash.startsWith('#trip=')) openLink(location.hash); });
  return { open, quickSave, pasteLink, openLink, joinPlan, pinRow, openTurn, pinRenamed, pinTyped, canAdd, addNear, nextUp, dropPin, addedBy };
})();
