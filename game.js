/* ภูตเที่ยว — check in with real GPS, catch creatures, raise a partner.
   Uses helpers from app.js (toast, nomiQueued, distM, geo, visited) and art from ghosts-art.js.
   Game data lives in localStorage and goes into the backup file. */
const Game = (() => {
  const { EL, SPECIES, BOSSES, CITIES, cityGuardian, render } = GHOSTS;
  const KEY = 'ghost-trip-v1';
  const fresh = () => ({ v: 1, balls: 10, candy: 3, cells: {}, cities: {}, countries: [], mons: {}, partner: null, petDay: '', walkM: 0, walkCarry: 0 });
  const load = () => { try { return Object.assign(fresh(), JSON.parse(localStorage.getItem(KEY) || 'null') || {}); } catch { return fresh(); } };
  let S = load();
  const save = () => localStorage.setItem(KEY, JSON.stringify(S));
  const today = () => new Date().toLocaleDateString('en-CA');
  const rnd = (arr) => arr[Math.floor(Math.random() * arr.length)];

  const TIER = {
    common: { label: 'ธรรมดา', rate: 0.7, speed: 0.9, base: 60 },
    mid: { label: 'กลาง', rate: 0.5, speed: 1.2, base: 120 },
    high: { label: 'สูง', rate: 0.36, speed: 1.5, base: 200 },
    city: { label: 'ประจำเมือง', rate: 0.5, speed: 1.2, base: 140 },
    boss: { label: 'BOSS', rate: 0.3, speed: 1.9, base: 500 },
  };
  const CITY_MATCH = {
    bangkok: /กรุงเทพ|bangkok/i, chiangmai: /เชียงใหม่|chiang mai/i, phuket: /ภูเก็ต|phuket/i, ayutthaya: /อยุธยา|ayutthaya/i,
    tokyo: /โตเกียว|tokyo|東京/i, kyoto: /เกียวโต|kyoto|京都/i, osaka: /โอซา|osaka|大阪/i, seoul: /โซล|seoul|서울/i,
    paris: /ปารีส|paris/i, london: /ลอนดอน|london/i, taipei: /ไทเป|taipei|臺北|台北/i, hanoi: /ฮานอย|hà nội|hanoi/i,
  };
  const KIND_SP = { food: 'cat', cafe: 'bunny', park: 'chick', water: 'octo', temple: 'turtle', mountain: 'panda', market: 'elephant' };
  const KIND_TH = { food: '🍜 แถวร้านอาหาร', cafe: '☕ แถวคาเฟ่', park: '🌳 แถวสวน/ธรรมชาติ', water: '🌊 แถวริมน้ำ', temple: '🛕 แถววัด/ที่เที่ยว', mountain: '⛰️ แถวภูเขา', market: '🛍️ แถวตลาด/ร้านค้า', any: '📍 แถวนี้' };

  function defOf(id) {
    if (id.startsWith('gen:')) return { ...cityGuardian(id.slice(4)), id, tier: 'city' };
    if (id.startsWith('city:')) { const c = CITIES.find((x) => x.id === id.slice(5)); return c && { ...c, id, tier: 'city' }; }
    const s = SPECIES.find((x) => x.id === id);
    if (s) return s;
    const b = BOSSES.find((x) => x.id === id);
    return b && { ...b, tier: 'boss' };
  }
  function levelOf(xp) { let lv = 1, need = 40, left = xp; while (left >= need && lv < 50) { left -= need; lv++; need = 30 + lv * 10; } return { lv, left, need }; }
  const stageOf = (id, xp) => (defOf(id).tier === 'boss' ? 2 : levelOf(xp).lv >= 25 ? 2 : levelOf(xp).lv >= 10 ? 1 : 0);
  const nameOf = (id, st) => { const d = defOf(id); return d.names[Math.min(st, d.names.length - 1)]; };
  const powerOf = (id, xp) => TIER[defOf(id).tier].base + levelOf(xp).lv * 15;
  const art = (id, st) => { const d = defOf(id); return render(d, d.tier === 'boss' ? 2 : st, d.tier === 'boss'); };
  const elTxt = (d) => `${EL[d.el][0]} ${EL[d.el][1]}`;

  const evoQueue = [];
  function gainXp(id, amt) {
    const m = S.mons[id];
    if (!m) return;
    const before = stageOf(id, m.xp);
    m.xp += amt;
    const after = stageOf(id, m.xp);
    if (after > before) evoQueue.push({ id, from: before, to: after });
  }

  /* ---------------- UI shell ---------------- */
  const root = document.createElement('div');
  root.id = 'game';
  root.className = 'hidden';
  root.innerHTML = `<div id="gMain" class="g-scr"></div>
    <div id="gEnc" class="g-scr hidden">
      <div class="g-enc-top"><div class="g-tag"><div class="g-tag-nm" id="gEncName"></div><div id="gEncSub"></div></div>
        <button class="g-run" data-g="run" aria-label="หนี">🏃</button></div>
      <div id="gMon"></div>
      <div class="g-balls" id="gBalls"></div>
      <div id="gBall"></div>
      <div class="g-hint">ปัดลูกแก้วขึ้นไปหาภูต 👆<br><small>โยนตอนวงเล็ก โอกาสจับสูงขึ้น</small></div>
      <div class="g-fx" id="gFx"></div>
    </div>`;
  document.body.appendChild(root);
  const $g = (s) => root.querySelector(s);
  const main = $g('#gMain'), encScr = $g('#gEnc');
  function show(which) { main.classList.toggle('hidden', which !== 'main'); encScr.classList.toggle('hidden', which !== 'enc'); }
  function open() { root.classList.remove('hidden'); renderHome(); }
  function close() { root.classList.add('hidden'); enc = null; }

  /* ---------------- home: partner + check-in ---------------- */
  function renderHome() {
    const ids = Object.keys(S.mons);
    const p = S.partner && S.mons[S.partner];
    let partner = `<div class="g-card g-center"><div class="g-empty">🥚</div><b>ยังไม่มีคู่หู</b><div class="g-sub">ไปเช็คอินที่ไหนก็ได้ จับภูตตัวแรก แล้วมันจะเป็นคู่หูเดินทางของเรา</div></div>`;
    if (p) {
      const { lv, left, need } = levelOf(p.xp), st = stageOf(S.partner, p.xp), d = defOf(S.partner);
      const next = d.tier === 'boss' ? 'บอสไม่วิวัฒนาการ แต่เลเวลขึ้นได้' : st === 0 ? `ถึง Lv10 จะเป็นร่าง 2` : st === 1 ? `ถึง Lv25 จะเป็นร่างสุดท้าย` : 'ร่างสุดท้ายแล้ว ✨';
      partner = `<div class="g-card g-center">
        <div class="g-badge">คู่หูเดินทาง</div>
        <button class="g-pmon" data-g="pet" aria-label="ลูบหัว">${art(S.partner, st)}</button>
        <div class="g-pname">${esc(nameOf(S.partner, st))}</div>
        <div class="g-sub">${elTxt(d)} · Lv ${lv} · ร่าง ${st + 1} · 💪 ${powerOf(S.partner, p.xp)}</div>
        <div class="g-xp"><span style="width:${(left / need) * 100}%"></span></div>
        <div class="g-sub">อีก ${need - left} แต้มขึ้นเลเวล · ${next}</div>
        <div class="g-row">
          <button class="g-btn" data-g="feed" ${S.candy ? '' : 'disabled'}>🍬 ให้ขนม <small>(+60)</small></button>
          <button class="g-btn" data-g="pet" ${S.petDay === today() ? 'disabled' : ''}>🤚 ลูบหัว <small>${S.petDay === today() ? 'พรุ่งนี้นะ' : '(+20)'}</small></button>
          <button class="g-btn" data-g="dex">🔄 เปลี่ยน</button>
        </div></div>`;
    }
    main.innerHTML = `
      <div class="g-top"><button class="g-x" data-g="close" aria-label="ปิด">✕</button><div class="g-title">🎮 ภูตเที่ยว</div></div>
      <div class="g-stats"><span>☀️ ลูกแก้ว ${S.balls}</span><span>🍬 ขนม ${S.candy}</span><span>📦 ${ids.length} ตัว</span><span>🏙️ ${Object.keys(S.cities).length} เมือง</span></div>
      ${partner}
      <button class="g-big" data-g="checkin">📡 เช็คอินตรงนี้ หาภูต</button>
      <button class="g-big g-alt" data-g="dex">📦 คลังภูต</button>
      <p class="g-note">ภูตเจอได้เฉพาะที่ที่ไปจริง (ใช้ GPS) · ที่เดิมเช็คอินได้วันละครั้ง · เมืองใหม่ = ภูตประจำเมือง · ประเทศใหม่ = บอส ☀️<br>
      คู่หูได้แต้มทุกครั้งที่เช็คอิน · เดินครบ 1 กม. ได้ขนม 1 ชิ้น (เดินแล้ว ${(S.walkM / 1000).toFixed(1)} กม.)</p>`;
    show('main');
  }

  function feed() {
    if (!S.partner || !S.candy) return;
    S.candy--; gainXp(S.partner, 60); save();
    hearts('🍬'); setTimeout(() => (evoQueue.length ? showEvo(renderHome) : renderHome()), 650);
  }
  function pet() {
    if (!S.partner) return;
    if (S.petDay === today()) { hearts('💗'); return; }
    S.petDay = today(); gainXp(S.partner, 20); save();
    hearts('💗'); setTimeout(() => (evoQueue.length ? showEvo(renderHome) : renderHome()), 650);
  }
  function hearts(ch) {
    const box = $g('.g-pmon');
    if (!box) return;
    box.classList.remove('g-hop'); void box.offsetWidth; box.classList.add('g-hop');
    for (let i = 0; i < 6; i++) {
      const s = document.createElement('span');
      s.className = 'g-heart'; s.textContent = ch;
      s.style.left = `${30 + Math.random() * 40}%`; s.style.animationDelay = `${i * 0.08}s`;
      box.appendChild(s); setTimeout(() => s.remove(), 1200);
    }
  }

  /* ---------------- collection ---------------- */
  let dexTab = 'species';
  function slot(id, hint) {
    const m = S.mons[id], d = defOf(id);
    if (!m) return `<div class="g-slot g-no"><div class="g-sm">${art(id, 0)}</div><div class="g-sn">???</div><div class="g-sc">${hint}</div></div>`;
    const st = stageOf(id, m.xp);
    return `<button class="g-slot ${S.partner === id ? 'g-on' : ''}" data-mon="${esc(id)}"><div class="g-sm">${art(id, st)}</div>
      <div class="g-sn">${esc(nameOf(id, st))}</div><div class="g-sc">Lv ${levelOf(m.xp).lv} · ×${m.n}${S.partner === id ? ' · ⭐' : ''}</div></button>`;
  }
  function renderDex() {
    const tabs = [['species', '🐾 ทั่วไป'], ['city', '🏙️ ประจำเมือง'], ['boss', '👑 บอส']];
    let inner = '';
    if (dexTab === 'species') {
      for (const [t, lab] of [['common', 'ระดับธรรมดา'], ['mid', 'ระดับกลาง'], ['high', 'ระดับสูง']]) {
        inner += `<h4>${lab}</h4><div class="g-grid">${SPECIES.filter((s) => s.tier === t).map((s) => slot(s.id, s.where)).join('')}</div>`;
      }
    } else if (dexTab === 'city') {
      inner = `<h4>เมืองดัง</h4><div class="g-grid">${CITIES.map((c) => slot('city:' + c.id, `${c.flag} ${c.city}`)).join('')}</div>`;
      const gen = Object.keys(S.mons).filter((k) => k.startsWith('gen:'));
      inner += `<h4>เมืองอื่นที่เคยไป (${gen.length})</h4>` + (gen.length ? `<div class="g-grid">${gen.map((k) => slot(k, '')).join('')}</div>` : '<p class="g-note">ไปเมืองไหนก็ได้ จะมีภูตประจำเมืองนั้นรออยู่</p>');
    } else {
      inner = `<div class="g-grid">${BOSSES.map((b) => slot(b.id, b.unlock)).join('')}</div><p class="g-note">จับบอสต้องใช้ลูกแก้วทองคำ (ได้ 3 ลูกตอนบอสโผล่) ถ้าพลาด บอสจะกลับมาใหม่ครั้งหน้า</p>`;
    }
    const n = Object.keys(S.mons).length, total = SPECIES.length + CITIES.length + BOSSES.length;
    main.innerHTML = `
      <div class="g-top"><button class="g-x" data-g="home" aria-label="กลับ">‹</button><div class="g-title">📦 คลังภูต</div></div>
      <div class="g-stats"><span>สะสมแล้ว ${n} ตัว</span><span>แบบมาตรฐาน ${Object.keys(S.mons).filter((k) => !k.startsWith('gen:')).length}/${total}</span></div>
      <div class="g-tabs">${tabs.map(([k, l]) => `<button data-tab="${k}" class="${k === dexTab ? 'g-on' : ''}">${l}</button>`).join('')}</div>
      <div class="g-card">${inner}</div>
      <p class="g-note">แตะภูตเพื่อดูรายละเอียด หรือเลือกเป็นคู่หู</p>`;
    show('main');
  }
  function renderDetail(id) {
    const m = S.mons[id], d = defOf(id);
    if (!m) return;
    const { lv, left, need } = levelOf(m.xp), st = stageOf(id, m.xp);
    const forms = d.tier === 'boss' ? '' : `<div class="g-forms">${[0, 1, 2].map((s) => `<div class="${s > st ? 'g-no' : ''}"><div class="g-sm">${art(id, s)}</div><small>${s <= st ? esc(d.names[s]) : `Lv ${s === 1 ? 10 : 25}`}</small></div>`).join('<span>➜</span>')}</div>`;
    main.innerHTML = `
      <div class="g-top"><button class="g-x" data-g="dex" aria-label="กลับ">‹</button><div class="g-title">${esc(nameOf(id, st))}</div></div>
      <div class="g-card g-center">
        <div class="g-pmon">${art(id, st)}</div>
        <div class="g-sub"><span class="g-tier g-t-${d.tier}">${TIER[d.tier].label}</span> ${elTxt(d)} · Lv ${lv} · 💪 ${powerOf(id, m.xp)}</div>
        <div class="g-xp"><span style="width:${(left / need) * 100}%"></span></div>
        <div class="g-sub">จับได้ ${m.n} ตัว · ตัวแรกที่ ${esc(m.place || '-')}${m.city ? ', ' + esc(m.city) : ''} · ${new Date(m.at).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' })}</div>
        ${forms}
        ${S.partner === id ? '<div class="g-badge">⭐ คู่หูตอนนี้</div>' : `<button class="g-big" data-g="setPartner" data-id="${esc(id)}">⭐ ตั้งเป็นคู่หู</button>`}
      </div>
      <p class="g-note">โตได้ 2 ทาง: เป็นคู่หูแล้วพาไปเที่ยว/ให้ขนม หรือจับตัวซ้ำ (ตัวละ +250 แต้ม)</p>`;
    show('main');
  }

  /* ---------------- check-in → encounter ---------------- */
  function kindOf(j) {
    if (!j) return 'any';
    const s = `${j.category}:${j.type}`;
    if (/^amenity:(restaurant|fast_food|food_court|bar|pub|bbq|ice_cream)/.test(s)) return 'food';
    if (/^amenity:cafe|^shop:(coffee|bakery|tea|pastry|confectionery)/.test(s)) return 'cafe';
    if (/^amenity:marketplace|^shop:/.test(s)) return 'market';
    if (/^amenity:place_of_worship|^historic:|^tourism:(attraction|museum|viewpoint|artwork|gallery|theme_park)/.test(s)) return 'temple';
    if (/^natural:(beach|water|coastline|bay|strait)|^waterway:|^leisure:(marina|beach_resort|swimming_area)|^landuse:reservoir/.test(s)) return 'water';
    if (/^natural:(peak|hill|volcano|ridge|cliff|saddle)/.test(s)) return 'mountain';
    if (/^leisure:(park|garden|nature_reserve)|^natural:|^landuse:(forest|grass|meadow|farmland|orchard)|^boundary:(national_park|protected_area)/.test(s)) return 'park';
    return 'any';
  }
  function cityIdOf(city, a) {
    const hay = [city, a.city, a.town, a.state, a.province].filter(Boolean).join(' ');
    const hit = Object.entries(CITY_MATCH).find(([, re]) => re.test(hay));
    return hit ? `city:${hit[0]}` : `gen:${city}`;
  }
  function choose({ kind, cc, city, a, newCell, newCity, newCountry }) {
    const has = (id) => !!S.mons[id], h = new Date().getHours();
    if (newCountry && S.countries.length > 1 && !has('sunlion')) return { id: 'sunlion', why: '✈️ ประเทศใหม่! บอสแห่งตะวันปรากฏตัว' };
    if ((visited?.stats?.areas || 0) >= 10 && !has('windbird') && Math.random() < 0.35) return { id: 'windbird', why: '🍃 ระบายครบ 10 ที่ บอสแห่งลมมาหา' };
    if ((h >= 19 || h < 5) && !has('moondragon') && Math.random() < 0.12) return { id: 'moondragon', why: '🌙 คืนนี้พระจันทร์สวยเป็นพิเศษ...' };
    // city guardian: certain on the first visit, likely until caught, now and then after that
    if (city && (newCity || Math.random() < (S.mons[cityIdOf(city, a)] ? 0.15 : 0.5))) return { id: cityIdOf(city, a), why: newCity ? '🏙️ เมืองใหม่! ภูตประจำเมืองออกมาต้อนรับ' : '🏙️ ภูตประจำเมือง' };
    const rare = newCell ? 0.25 : 0.12;
    if (cc === 'JP' && Math.random() < rare) return { id: 'fox', why: '🌸 ภูตหายาก เฉพาะญี่ปุ่น!' };
    if (cc === 'TH' && (kind === 'temple' || kind === 'water') && Math.random() < rare) return { id: 'naga', why: '🐉 ภูตหายาก เฉพาะไทย!' };
    const mid = Math.random() < (newCell ? 0.3 : 0.15);
    let id = KIND_SP[kind];
    if (!id || (mid && SPECIES.find((s) => s.id === id).tier === 'common')) id = mid ? rnd(['turtle', 'panda', 'elephant']) : id || rnd(['cat', 'bunny', 'chick', 'octo']);
    return { id, why: KIND_TH[kind] };
  }
  const getFix = () => new Promise((res, rej) => {
    if (!navigator.geolocation) return rej(new Error('no-geo'));
    navigator.geolocation.getCurrentPosition((p) => res(p.coords), rej, { enableHighAccuracy: true, timeout: 20000, maximumAge: 10000 });
  });

  let busy = false;
  async function checkIn() {
    if (busy) return;
    busy = true;
    try {
      toast('<span class="spin">📡</span> กำลังเช็คตำแหน่งจริง...', 0);
      let c;
      try { c = await getFix(); } catch (e) {
        return toast(e && e.code === 1 ? 'ต้องอนุญาตตำแหน่งก่อนนะ — ภูตเจอได้เฉพาะที่ที่ไปจริง' : 'หาตำแหน่งไม่เจอ ลองอีกครั้งนะ', 4000);
      }
      if (c.accuracy > 250) return toast(`GPS ยังไม่แม่น (±${Math.round(c.accuracy)} ม.) ลองไปที่โล่งแล้วกดใหม่`, 4000);
      const lat = c.latitude, lng = c.longitude;
      const cell = `${Math.round(lat / 0.0025)},${Math.round(lng / 0.0025)}`; // ~250 m
      if (S.cells[cell] === today()) return toast('ที่นี่เช็คอินไปแล้ววันนี้ — เดินไปที่อื่น หรือกลับมาพรุ่งนี้นะ 🐾', 3500);
      toast('<span class="spin">🔎</span> แถวนี้มีภูตอะไรนะ...', 0);
      let j = null;
      try { j = await nomiQueued(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=18&namedetails=1&accept-language=th,en`); } catch { /* offline: still playable */ }
      const a = j?.address || {}, cc = (a.country_code || '').toUpperCase();
      const city = a.city || a.town || a.municipality || a.village || a.county || a.state || '';
      const n = j?.namedetails || {}, readable = (s) => s && /[฀-๿a-zA-Z]/.test(s); // kanji/hangul names are hard to read
      const place = n['name:th'] || n['name:en'] || (readable(j?.name) ? j.name : '') || [a.suburb, a.quarter, a.neighbourhood, a.road, city].find(readable) || j?.name || city || 'ตรงนี้';
      const newCell = !(cell in S.cells), newCity = !!city && !S.cities[city], newCountry = !!cc && !S.countries.includes(cc);
      S.cells[cell] = today();
      const balls = newCell ? 5 : 3, candy = 1 + (newCity ? 2 : 0) + (newCountry ? 3 : 0);
      S.balls += balls; S.candy += candy;
      if (newCity) S.cities[city] = Date.now();
      if (newCountry) S.countries.push(cc);
      let pxp = 0;
      if (S.partner && S.mons[S.partner]) { pxp = 25 + (newCell ? 40 : 0) + (newCity ? 120 : 0) + (newCountry ? 300 : 0); gainXp(S.partner, pxp); }
      save();
      toast(`📍 เช็คอินแล้ว! ☀️+${balls} 🍬+${candy}${pxp ? ` · คู่หู +${pxp}` : ''}`, 2500);
      const kind = kindOf(j);
      const pick = choose({ kind, cc, city, a, newCell, newCity, newCountry });
      root.classList.remove('hidden');
      startEncounter(pick.id, { place, city, cc, why: pick.why });
    } finally { busy = false; }
  }

  /* ---------------- encounter: swipe the sun orb ---------------- */
  const BALL = (gold) => `<svg viewBox="0 0 100 100"><defs><radialGradient id="gOrb${gold ? 'G' : ''}" cx="38%" cy="34%" r="70%"><stop offset="0" stop-color="#fffbe0"/><stop offset=".55" stop-color="${gold ? '#ffe680' : '#ffd84d'}"/><stop offset="1" stop-color="${gold ? '#e0a800' : '#ff9a1f'}"/></radialGradient></defs>
    ${Array.from({ length: 8 }, (_, i) => { const a = (i * Math.PI) / 4; return `<path d="M${50 + 34 * Math.cos(a - 0.22)} ${50 + 34 * Math.sin(a - 0.22)} L${50 + 48 * Math.cos(a)} ${50 + 48 * Math.sin(a)} L${50 + 34 * Math.cos(a + 0.22)} ${50 + 34 * Math.sin(a + 0.22)}Z" fill="${gold ? '#ff6fb5' : '#ffb020'}" stroke="#2b2140" stroke-width="3.5" stroke-linejoin="round"/>`; }).join('')}
    <circle cx="50" cy="50" r="34" fill="url(#gOrb${gold ? 'G' : ''})" stroke="#2b2140" stroke-width="4.5"/>
    <ellipse cx="40" cy="38" rx="9" ry="6" fill="#fff" opacity=".8" transform="rotate(-30 40 38)"/>${gold ? '<path d="M50 38 l4 8 l9 1 l-7 6 l2 9 l-8 -5 l-8 5 l2 -9 l-7 -6 l9 -1z" fill="#fff" opacity=".9"/>' : ''}</svg>`;
  let enc = null, monX = 0, ringS = 1, drag = null;
  const ball = $g('#gBall'), monEl = $g('#gMon');

  function startEncounter(id, ctx) {
    const d = defOf(id), boss = d.tier === 'boss';
    enc = { id, d, ctx, boss, gold: boss ? 3 : 0, throws: 0, busy: false, t0: performance.now(), power: TIER[d.tier].base + Math.round(Math.random() * 60) };
    const h = new Date().getHours();
    encScr.classList.toggle('g-night', h >= 19 || h < 5);
    $g('#gEncName').textContent = d.names[0];
    $g('#gEncSub').innerHTML = `<span class="g-tier g-t-${d.tier}">${TIER[d.tier].label}</span> ${elTxt(d)} · 💪 ${enc.power}<br><small>${esc(ctx.why)} · ${esc(ctx.place)}</small>`;
    monEl.innerHTML = `<div id="gRing"></div>${art(id, boss ? 2 : 0)}<div class="g-shadow"></div>`;
    ball.innerHTML = BALL(boss);
    resetBall(); updBalls(); show('enc');
    msg(boss ? '👑 บอสปรากฏตัว!' : d.tier === 'city' ? '🏙️ ภูตประจำเมือง!' : d.tier === 'high' ? '🌟 ภูตหายาก!' : 'ภูตป่าโผล่มาแล้ว!');
    requestAnimationFrame(loop);
  }
  const ammo = () => (enc.boss ? enc.gold : S.balls);
  const updBalls = () => { $g('#gBalls').textContent = enc.boss ? `🌟 ทองคำ × ${enc.gold}` : `☀️ × ${S.balls}`; };
  function msg(t, ms = 1400) {
    const d = document.createElement('div'); d.className = 'g-msg'; d.textContent = t; encScr.appendChild(d);
    setTimeout(() => d.remove(), ms);
  }
  function loop(now) {
    if (!enc || encScr.classList.contains('hidden') || root.classList.contains('hidden')) return;
    const t = (now - enc.t0) / 1000, W = innerWidth;
    if (!enc.busy) {
      monX = W / 2 + Math.sin(t * TIER[enc.d.tier].speed) * W * 0.22;
      ringS = 0.35 + 0.65 * (0.5 + 0.5 * Math.cos(t * 2.4));
    }
    monEl.style.left = monX + 'px';
    const ring = $g('#gRing');
    if (ring) {
      ring.style.transform = `scale(${ringS})`;
      ring.style.borderColor = ringS < 0.5 ? '#ffb020' : ringS < 0.75 ? '#2bb673' : '#8fd3ff';
      ring.style.opacity = enc.busy ? 0 : 1;
    }
    requestAnimationFrame(loop);
  }
  function resetBall() { ball.classList.remove('g-wob'); ball.style.transition = 'none'; ball.style.transform = 'translate(0,0) scale(1)'; ball.style.opacity = 1; }
  ball.addEventListener('pointerdown', (e) => {
    if (!enc || enc.busy || ammo() <= 0) return;
    ball.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, y: e.clientY };
  });
  ball.addEventListener('pointermove', (e) => { if (drag) ball.style.transform = `translate(${e.clientX - drag.x}px, ${e.clientY - drag.y}px)`; });
  ball.addEventListener('pointerup', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = drag.y - e.clientY;
    drag = null;
    if (dy < 40) { ball.style.transition = 'transform .2s'; ball.style.transform = 'translate(0,0)'; return; }
    throwBall(dx / dy);
  });
  function throwBall(slope) {
    enc.busy = true; enc.throws++;
    if (enc.boss) enc.gold--; else S.balls--;
    save(); updBalls();
    const mr = monEl.getBoundingClientRect();
    const startX = ball.offsetLeft + ball.offsetWidth / 2, startY = ball.offsetTop + ball.offsetHeight / 2;
    const rise = startY - (mr.top + mr.height * 0.55), landX = startX + slope * rise, ringNow = ringS;
    ball.style.transition = 'transform .55s cubic-bezier(.3,.6,.4,1)';
    ball.style.transform = `translate(${landX - startX}px, ${-rise}px) scale(.55) rotate(540deg)`;
    setTimeout(() => {
      if (Math.abs(landX - (mr.left + mr.width / 2)) > 62) { msg('พลาด! 😝'); ball.style.opacity = 0; return setTimeout(nextOrFlee, 700); }
      monEl.querySelector('svg').style.opacity = 0;
      ball.style.transition = 'transform .25s';
      ball.style.transform = `translate(${landX - startX}px, ${-rise + 40}px) scale(.6)`;
      ball.classList.add('g-wob');
      const chance = Math.min(0.95, TIER[enc.d.tier].rate * (1 + (1 - ringNow)));
      if (ringNow < 0.5) msg('ยอดเยี่ยม! ✨'); else if (ringNow < 0.75) msg('ดีมาก! 👍');
      setTimeout(() => {
        ball.classList.remove('g-wob');
        if (Math.random() < chance) return caught(ringNow);
        msg('หลุดออกมาได้! 😤');
        monEl.querySelector('svg').style.opacity = 1;
        ball.style.opacity = 0;
        setTimeout(nextOrFlee, 800);
      }, 1600);
    }, 560);
  }
  function nextOrFlee() {
    if (!enc) return;
    if (!enc.boss && enc.throws >= 4 && Math.random() < 0.4) { msg(`${enc.d.names[0]} หนีไปแล้ว 💨`, 1600); return setTimeout(endEnc, 1700); }
    if (ammo() <= 0) { msg(enc.boss ? 'บอสหายไป… ครั้งหน้าจะกลับมาใหม่' : 'ลูกแก้วหมด! เช็คอินที่ใหม่เพื่อรับเพิ่ม', 1900); return setTimeout(endEnc, 2000); }
    enc.busy = false; resetBall();
  }
  function endEnc() { enc = null; evoQueue.length ? showEvo(renderHome) : renderHome(); }

  function caught(ringNow) {
    fx(['⭐', '✨', '☀️', '🍃']);
    const { id, d, ctx } = enc;
    const isNew = !S.mons[id];
    if (isNew) {
      S.mons[id] = { id, xp: ringNow < 0.5 ? 15 : 0, n: 1, at: Date.now(), place: ctx.place, city: ctx.city, cc: ctx.cc };
      if (!S.partner) S.partner = id;
    } else { S.mons[id].n++; gainXp(id, 250); }
    save();
    const m = S.mons[id], st = stageOf(id, m.xp);
    setTimeout(() => {
      main.innerHTML = `<div class="g-card g-center g-result">
        <div class="g-big-t">🎉 จับได้แล้ว!</div>
        <div class="g-pmon">${art(id, st)}</div>
        <div class="g-pname">${esc(nameOf(id, st))}</div>
        <div class="g-sub"><span class="g-tier g-t-${d.tier}">${TIER[d.tier].label}</span> ${elTxt(d)} · 💪 ${powerOf(id, m.xp)}</div>
        <div class="g-sub">📍 ${esc(ctx.place)}${ctx.city ? ', ' + esc(ctx.city) : ''}</div>
        <div class="g-stats g-center-row">${isNew ? '<span class="g-hot">🆕 ตัวใหม่ในคลัง!</span>' : `<span>ตัวที่ ${m.n} · ภูตตัวนี้ +250 แต้ม</span>`}
          ${S.partner === id && isNew ? '<span class="g-hot">⭐ คู่หูตัวแรก!</span>' : ''}</div>
        <button class="g-big" data-g="afterCatch">เก็บเข้าคลัง 📦</button></div>`;
      enc = null;
      show('main');
    }, 900);
  }
  function fx(chars) {
    const box = $g('#gFx');
    for (let i = 0; i < 14; i++) {
      const s = document.createElement('span');
      s.textContent = chars[i % chars.length];
      s.style.setProperty('--dx', `${(Math.random() - 0.5) * 320}px`);
      s.style.setProperty('--dy', `${(Math.random() - 0.7) * 320}px`);
      box.appendChild(s); setTimeout(() => s.remove(), 1000);
    }
  }

  /* ---------------- evolution ---------------- */
  function showEvo(then) {
    const e = evoQueue.shift();
    if (!e) return then();
    const d = defOf(e.id);
    main.innerHTML = `<div class="g-card g-center g-evo">
      <div class="g-big-t">✨ ${esc(d.names[e.from])} กำลังวิวัฒนาการ...</div>
      <div class="g-pmon g-evo-mon"><div class="g-evo-a">${art(e.id, e.from)}</div><div class="g-evo-b">${art(e.id, e.to)}</div></div>
      <div class="g-pname g-evo-txt">กลายเป็น ${esc(d.names[e.to])}!</div>
      <button class="g-big g-evo-txt" data-g="evoNext">เย้! 🎉</button></div>`;
    show('main');
    evoThen = then;
  }
  let evoThen = renderHome;

  /* ---------------- walking with the partner ---------------- */
  let lastPos = null;
  geo.on('geolocate', (e) => {
    const c = e.coords;
    if (c.accuracy > 60) return;
    const p = { lat: c.latitude, lng: c.longitude };
    if (lastPos) {
      const d = distM(lastPos.lat, lastPos.lng, p.lat, p.lng);
      if (d < 8) return; // GPS jitter
      if (d < 500) {
        S.walkM += d; S.walkCarry += d;
        while (S.walkCarry >= 1000) {
          S.walkCarry -= 1000; S.candy++;
          if (S.partner) gainXp(S.partner, 30);
          toast('🐾 เดินครบ 1 กม. กับคู่หู! ได้ขนม 🍬 1 ชิ้น', 3000);
        }
        save();
      }
    }
    lastPos = p;
  });

  /* ---------------- clicks ---------------- */
  root.addEventListener('click', (e) => {
    const t = e.target.closest('[data-g],[data-tab],[data-mon]');
    if (!t) return;
    if (t.dataset.tab) { dexTab = t.dataset.tab; return renderDex(); }
    if (t.dataset.mon) return renderDetail(t.dataset.mon);
    const g = t.dataset.g;
    if (g === 'close') close();
    if (g === 'home') renderHome();
    if (g === 'dex') renderDex();
    if (g === 'checkin') checkIn();
    if (g === 'feed') feed();
    if (g === 'pet') pet();
    if (g === 'run') { msg('หนีมาแล้ว 🏃'); setTimeout(endEnc, 600); }
    if (g === 'afterCatch') (evoQueue.length ? showEvo(renderHome) : renderHome());
    if (g === 'evoNext') showEvo(evoThen);
    if (g === 'setPartner') { S.partner = t.dataset.id; save(); toast('⭐ ได้คู่หูใหม่แล้ว'); renderHome(); }
  });

  /* ---------------- backup ---------------- */
  function importData(d) {
    if (!d || !d.mons) return;
    for (const [id, m] of Object.entries(d.mons)) {
      const cur = S.mons[id];
      S.mons[id] = cur ? { ...cur, xp: Math.max(cur.xp, m.xp), n: Math.max(cur.n, m.n), at: Math.min(cur.at, m.at) } : m;
    }
    S.balls = Math.max(S.balls, d.balls || 0); S.candy = Math.max(S.candy, d.candy || 0);
    S.cells = { ...d.cells, ...S.cells }; S.cities = { ...d.cities, ...S.cities };
    S.countries = [...new Set([...S.countries, ...(d.countries || [])])];
    S.walkM = Math.max(S.walkM, d.walkM || 0);
    S.partner = S.partner || d.partner;
    save();
  }

  return { open, checkIn, exportData: () => S, importData };
})();
