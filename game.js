/* ภูตเที่ยว — check in with real GPS, catch creatures, raise a partner.
   Uses helpers from app.js (toast, nomiQueued, distM, geo, visited) and art from ghosts-art.js.
   Game data lives in localStorage and goes into the backup file. */
const Game = (() => {
  const { EL, SPECIES, BOSSES, CITIES, cityGuardian, render } = GHOSTS;
  const KEY = 'ghost-trip-v1';
  const fresh = () => ({ v: 1, balls: 10, candy: 3, cells: {}, cities: {}, countries: [], mons: {}, partner: null, petDay: '', walkM: 0, walkCarry: 0, team: [], badges: {}, tripWins: {} });
  const load = () => { try { return Object.assign(fresh(), JSON.parse(localStorage.getItem(KEY) || 'null') || {}); } catch { return fresh(); } };
  let S = load();
  const save = () => localStorage.setItem(KEY, JSON.stringify(S));
  const today = () => new Date().toLocaleDateString('en-CA');
  const rnd = (arr) => arr[Math.floor(Math.random() * arr.length)];

  const TIER = {
    common: { label: 'ธรรมดา', rate: 0.7, speed: 0.9, base: 60, tb: 0, wild: -2 },
    mid: { label: 'กลาง', rate: 0.5, speed: 1.2, base: 120, tb: 3, wild: 0 },
    high: { label: 'สูง', rate: 0.36, speed: 1.5, base: 200, tb: 6, wild: 2 },
    city: { label: 'ประจำเมือง', rate: 0.5, speed: 1.2, base: 140, tb: 4, wild: 1 },
    boss: { label: 'BOSS', rate: 0.3, speed: 1.9, base: 500, tb: 12, wild: 4 },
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
      <div class="g-choice" id="gChoice"></div>
    </div>
    <div id="gBat" class="g-scr hidden"></div>`;
  document.body.appendChild(root);
  const $g = (s) => root.querySelector(s);
  const main = $g('#gMain'), encScr = $g('#gEnc');
  function show(which) { main.classList.toggle('hidden', which !== 'main'); encScr.classList.toggle('hidden', which !== 'enc'); $g('#gBat').classList.toggle('hidden', which !== 'bat'); }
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
      <div class="g-stats"><span>☀️ ลูกแก้ว ${S.balls}</span><span>🍬 ขนม ${S.candy}</span><span>📦 ${ids.length} ตัว</span><span>🏙️ ${Object.keys(S.cities).length} เมือง</span><span>🏅 ${Object.keys(S.badges).length}</span></div>
      ${partner}
      <button class="g-big" data-g="checkin">📡 เช็คอินตรงนี้ หาภูต</button>
      <button class="g-big g-alt" data-g="dex">📦 คลังภูต</button>
      <button class="g-big g-arena-btn" data-g="arena">⚔️ สนามประลอง <small>ด่านเมือง · ผู้คุมเส้นทาง</small></button>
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
        <button class="g-big g-alt" data-g="team" data-id="${esc(id)}" style="margin-top:10px">${teamIds().includes(id) ? '➖ เอาออกจากทีมต่อสู้' : '⚔️ ใส่ในทีมต่อสู้'}</button>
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
    const hasTeam = Object.keys(S.mons).length > 0;
    enc = { id, d, ctx, boss, gold: boss ? 3 : 0, throws: 0, busy: false, t0: performance.now(), power: TIER[d.tier].base + Math.round(Math.random() * 60),
      phase: 'choose', weak: false, fierce: hasTeam && ['mid', 'high', 'city'].includes(d.tier) && Math.random() < 0.3 };
    const h = new Date().getHours();
    encScr.classList.toggle('g-night', h >= 19 || h < 5);
    $g('#gEncName').textContent = d.names[0];
    $g('#gEncSub').innerHTML = `<span class="g-tier g-t-${d.tier}">${TIER[d.tier].label}</span> ${elTxt(d)} · 💪 ${enc.power}<br><small>${esc(ctx.why)} · ${esc(ctx.place)}</small>`;
    monEl.innerHTML = `<div id="gRing"></div>${art(id, boss ? 2 : 0)}<div class="g-shadow"></div>`;
    ball.innerHTML = BALL(boss);
    resetBall(); updBalls(); setChoice(true); show('enc');
    msg(boss ? '👑 บอสปรากฏตัว!' : d.tier === 'city' ? '🏙️ ภูตประจำเมือง!' : d.tier === 'high' ? '🌟 ภูตหายาก!' : 'ภูตป่าโผล่มาแล้ว!');
    requestAnimationFrame(loop);
  }
  // before throwing: catch right away, or fight first so it gets weak (a fierce one must be beaten first)
  function setChoice(on) {
    encScr.classList.toggle('g-choosing', on);
    if (!on) return;
    const hasTeam = Object.keys(S.mons).length > 0;
    $g('#gChoice').innerHTML = `${enc.fierce ? '<div class="g-fierce">😠 ภูตดุ! ต้องสู้ให้ชนะก่อนถึงจะจับได้</div>' : ''}
      <div class="g-row">${enc.fierce ? '' : '<button class="g-big g-alt" data-g="catchNow">☀️ จับเลย</button>'}
      <button class="g-big" data-g="fightWild" ${hasTeam ? '' : 'disabled'}>⚔️ สู้ก่อน</button></div>
      <div class="g-sub">${hasTeam ? 'ชนะแล้วภูตจะอ่อนแรง จับง่ายขึ้นเกือบ 2 เท่า' : 'ยังไม่มีภูตไว้สู้ — จับตัวแรกก่อนนะ'}</div>`;
  }
  function fightWild() {
    const L = Math.max(1, avgLv() + TIER[enc.d.tier].wild + Math.floor(Math.random() * 3) - 1);
    const e = enc;
    startBattle({
      title: e.boss ? '👑 สู้กับบอส' : '⚔️ สู้กับภูตป่า', foe: [fighter(e.id, L, e.boss ? 2 : 0)],
      onEnd: (win) => {
        if (!win) { enc = null; renderHome(); return toast(`${e.d.names[0]} หนีไปแล้ว 💨`, 2500); }
        enc = e; enc.weak = true; enc.phase = 'catch'; enc.busy = false;
        setChoice(false); resetBall(); updBalls(); show('enc');
        msg('อ่อนแรงแล้ว! จับง่ายขึ้นมาก 💫', 1800);
        requestAnimationFrame(loop);
      },
    });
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
      monX = W / 2 + Math.sin(t * TIER[enc.d.tier].speed * (enc.weak ? 0.5 : 1)) * W * 0.22;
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
    if (!enc || enc.busy || enc.phase !== 'catch' || ammo() <= 0) return;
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
      const chance = Math.min(0.95, TIER[enc.d.tier].rate * (1 + (1 - ringNow)) * (enc.weak ? 1.8 : 1));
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

  /* ---------------- battles: turn-based, one finger ---------------- */
  const ALL_EL = Object.keys(EL);
  const ADV = { fire: ['leaf'], leaf: ['water', 'rock'], water: ['fire', 'rock'], wind: ['light'], light: ['wind', 'moon'], volt: ['water', 'wind'], rock: ['fire', 'volt'],
    sun: ALL_EL.filter((e) => e !== 'sun'), moon: ALL_EL.filter((e) => e !== 'moon') };
  const mult = (a, d) => (ADV[a]?.includes(d) ? 2 : d === 'sun' || d === 'moon' ? 1 : ADV[d]?.includes(a) ? 0.5 : 1);
  const stForLv = (lv) => (lv >= 25 ? 2 : lv >= 10 ? 1 : 0);
  const FOE_POOL = ['cat', 'bunny', 'chick', 'octo', 'turtle', 'panda', 'elephant'];
  const shuffled = (a) => a.map((x) => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map((p) => p[1]);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  function fighter(id, lv, st) {
    const d = defOf(id), tb = TIER[d.tier].tb, max = 60 + lv * 8 + st * 20 + tb * 4;
    return { id, lv, st, el: d.el, name: d.names[Math.min(st, d.names.length - 1)], hp: max, max, atk: 10 + lv * 2 + st * 6 + tb, charge: 0, guard: false };
  }
  function teamIds() {
    const t = (S.team || []).filter((id) => S.mons[id]);
    if (t.length) return t;
    return Object.keys(S.mons).sort((a, b) => (b === S.partner) - (a === S.partner) || S.mons[b].xp - S.mons[a].xp).slice(0, 3);
  }
  const myTeam = () => teamIds().map((id) => fighter(id, levelOf(S.mons[id].xp).lv, stageOf(id, S.mons[id].xp)));
  function avgLv() { const t = teamIds(); return t.length ? Math.round(t.reduce((s, id) => s + levelOf(S.mons[id].xp).lv, 0) / t.length) : 1; }

  let B = null;
  const batEl = $g('#gBat');
  function startBattle({ title, foe, onEnd, reward, repeat = false }) {
    const me = myTeam();
    if (!me.length) return toast('ยังไม่มีภูตในทีม — จับภูตก่อนนะ', 3000);
    B = { title, me, foe, mi: 0, fi: 0, busy: false, onEnd, reward, repeat, log: `${foe[0].name} ท้าสู้! เลือกท่าได้เลย` };
    root.classList.remove('hidden');
    renderBattle();
    show('bat');
  }
  function hpBox(f, team, idx, mine) {
    const pct = (f.hp / f.max) * 100;
    return `<div class="g-hpbox"><div class="g-hpn"><b>${esc(f.name)}</b><small>Lv ${f.lv} ${EL[f.el][0]}</small></div>
      <div class="g-hp"><span style="width:${pct}%;background:${pct > 50 ? '#2bb673' : pct > 20 ? '#ffb020' : '#ff4d4d'}"></span></div>
      <div class="g-hpn"><small>${f.hp}/${f.max}</small><span class="g-dots">${team.map((x, i) => `<i class="${x.hp <= 0 ? 'g-ko' : i === idx ? 'g-cur' : ''}"></i>`).join('')}</span>
      ${mine ? `<small class="g-chg">💥 ${'●'.repeat(f.charge)}${'○'.repeat(2 - f.charge)}</small>` : ''}</div></div>`;
  }
  function renderBattle() {
    const me = B.me[B.mi], foe = B.foe[B.fi];
    batEl.innerHTML = `
      <div class="g-top"><button class="g-x" data-b="flee" aria-label="ยอมแพ้">🏳️</button><div class="g-title">${esc(B.title)}</div></div>
      <div class="g-arena">
        <div class="g-foe">${hpBox(foe, B.foe, B.fi, false)}<div class="g-fmon" id="gFoeMon">${art(foe.id, foe.st)}</div></div>
        <div class="g-me"><div class="g-fmon" id="gMeMon">${art(me.id, me.st)}</div>${hpBox(me, B.me, B.mi, true)}</div>
      </div>
      <div class="g-log" id="gLog">${esc(B.log)}</div>
      <div class="g-acts ${B.busy ? 'g-busy' : ''}">
        <button data-b="atk">👊 ตี<small>ชาร์จ +1</small></button>
        <button data-b="sp" ${me.charge < 2 ? 'disabled' : ''}>💥 ท่า${EL[me.el][1]}<small>${me.charge < 2 ? `ชาร์จ ${me.charge}/2` : 'พร้อมแล้ว!'}</small></button>
        <button data-b="def">🛡️ ป้องกัน<small>รับแค่ 40%</small></button>
      </div>
      <div class="g-swap ${B.busy ? 'g-busy' : ''}">${B.me.map((f, i) => `<button data-swap="${i}" ${f.hp <= 0 || i === B.mi ? 'disabled' : ''}><div class="g-sm">${art(f.id, f.st)}</div><small>${f.hp <= 0 ? 'หมดแรง' : i === B.mi ? 'กำลังสู้' : 'สลับตัว'}</small></button>`).join('')}</div>
      <p class="g-note">ธาตุแพ้ทาง ตีถูกทางแรง ×2: 🔥›🌿›💧›🔥 · 🍃⇄✨ · ⚡›💧🍃 · 🪨›🔥⚡ · 🌿💧›🪨 · บอส ☀️🌙 แรงกับทุกธาตุ</p>`;
  }
  function say(t) { B.log = t; const l = $g('#gLog'); if (l) l.textContent = t; }
  function pop(el, t, big) {
    if (!el) return;
    const s = document.createElement('div');
    s.className = 'g-dmg' + (big ? ' g-dmg-big' : '');
    s.textContent = t;
    el.appendChild(s);
  }
  async function move(att, def, type, mine) {
    att.guard = false;
    const attEl = $g(mine ? '#gMeMon' : '#gFoeMon'), defEl = $g(mine ? '#gFoeMon' : '#gMeMon');
    if (type === 'def') {
      att.guard = true; att.charge = Math.min(2, att.charge + 1);
      attEl?.classList.add('g-guard'); say(`${att.name} ตั้งท่าป้องกัน 🛡️`);
      await wait(850); return;
    }
    const sp = type === 'sp', m = mult(att.el, def.el);
    att.charge = sp ? 0 : Math.min(2, att.charge + 1);
    let dmg = Math.max(1, Math.round(att.atk * (sp ? 2.2 : 1) * m * (0.85 + Math.random() * 0.3)));
    if (def.guard) dmg = Math.max(1, Math.round(dmg * 0.4));
    attEl?.classList.add(mine ? 'g-lunge-up' : 'g-lunge-down');
    if (sp) fxAt(attEl, EL[att.el][0]);
    await wait(280);
    def.hp = Math.max(0, def.hp - dmg);
    defEl?.classList.add('g-shake');
    pop(defEl, `-${dmg}`, sp || m > 1);
    say(`${att.name} ${sp ? `ใช้ท่า${EL[att.el][1]} ${EL[att.el][0]}` : 'โจมตี'}!${m > 1 ? ' ได้ผลดีมาก!' : m < 1 ? ' ไม่ค่อยได้ผล…' : ''}${def.guard ? ' (โดนกันไว้)' : ''}`);
    await wait(800);
    renderBattle();
    await wait(200);
  }
  function fxAt(el, ch) {
    if (!el) return;
    for (let i = 0; i < 6; i++) {
      const s = document.createElement('span');
      s.className = 'g-spfx'; s.textContent = ch;
      s.style.setProperty('--dx', `${(Math.random() - 0.5) * 160}px`); s.style.setProperty('--dy', `${(Math.random() - 0.5) * 160}px`);
      el.appendChild(s);
    }
  }
  async function faint(mine) {
    const team = mine ? B.me : B.foe, k = mine ? 'mi' : 'fi';
    say(`${team[B[k]].name} หมดแรง! 💫`); renderBattle(); await wait(900);
    const nxt = team.findIndex((f) => f.hp > 0);
    if (nxt < 0) return false;
    B[k] = nxt;
    say(mine ? `ไปเลย ${team[nxt].name}!` : `ฝ่ายตรงข้ามส่ง ${team[nxt].name} ออกมา!`);
    renderBattle(); await wait(800);
    return true;
  }
  async function turn(action, swapTo) {
    if (!B || B.busy) return;
    B.busy = true;
    root.querySelectorAll('.g-acts, .g-swap').forEach((el) => el.classList.add('g-busy'));
    const me = () => B.me[B.mi], foe = () => B.foe[B.fi];
    if (action === 'swap') { B.mi = swapTo; say(`กลับมาก่อน! ไปเลย ${me().name}!`); renderBattle(); await wait(800); }
    else {
      await move(me(), foe(), action, true);
      if (foe().hp <= 0 && !(await faint(false))) return finish(true);
    }
    const f = foe();
    const ai = f.charge >= 2 && Math.random() < 0.7 ? 'sp' : f.hp < f.max * 0.3 && Math.random() < 0.3 ? 'def' : 'atk';
    await move(f, me(), ai, false);
    if (me().hp <= 0 && !(await faint(true))) return finish(false);
    B.busy = false;
    renderBattle();
  }
  function finish(win) {
    // rematches of a gym / route already beaten give a quarter, so points still come mostly from travelling
    const xp = Math.round(B.foe.reduce((s, f) => s + f.lv * 12 + 20, 0) * (win ? 1 : 0.3) * (B.repeat ? 0.25 : 1));
    for (const f of B.me) if (S.mons[f.id]) gainXp(f.id, xp);
    const extra = win && B.reward ? B.reward() : '';
    save();
    const { onEnd } = B, shown = B.me.find((f) => f.hp > 0) || B.me[0];
    B.busy = true;
    B.done = () => { B = null; evoQueue.length ? showEvo(() => onEnd(win)) : onEnd(win); };
    batEl.innerHTML = `<div class="g-card g-center g-result" style="margin-top:12vh">
      <div class="g-big-t">${win ? '🏆 ชนะแล้ว!' : '💫 แพ้ซะแล้ว…'}</div>
      <div class="g-pmon">${art(shown.id, shown.st)}</div>
      <div class="g-stats g-center-row"><span>ทีมได้ตัวละ +${xp} แต้ม</span>${extra}</div>
      ${win ? '' : '<div class="g-sub">เลี้ยงทีมให้เก่งขึ้น หรือจัดทีมให้ถูกธาตุ แล้วกลับมาสู้ใหม่นะ</div>'}
      <button class="g-big" data-b="done">ไปต่อ</button></div>`;
  }

  /* ---------------- arena: city gyms + trip route guardians ---------------- */
  const ROUTE = [['ผู้คุมด่าน 1', 3], ['ผู้คุมด่าน 2', 6], ['👑 บอสปลายทาง', 10]];
  function gymBattle(city) {
    const L = avgLv() + 2, pool = shuffled(FOE_POOL);
    startBattle({
      title: `🏯 ด่าน${city}`, repeat: !!S.badges[city],
      foe: [fighter(pool[0], L - 1, stForLv(L - 1)), fighter(pool[1], L, stForLv(L)), fighter(cityIdOf(city, {}), L + 1, 2)],
      reward: () => {
        if (S.badges[city]) return '';
        S.badges[city] = Date.now(); S.balls += 10; S.candy += 5;
        return `<span class="g-hot">🏅 ได้เหรียญตรา${esc(city)}!</span><span>☀️+10 🍬+5</span>`;
      },
      onEnd: renderArena,
    });
  }
  function tripBattle(tripId, name, step) {
    const L = avgLv() + [0, 2, 4][step];
    const foe = shuffled(FOE_POOL).slice(0, step + 1).map((id, i) => fighter(id, L - 1 + i, stForLv(L - 1 + i)));
    if (step === 2) foe[2] = fighter(rnd(BOSSES).id, L + 2, 2);
    startBattle({
      title: `🗺️ ${name} · ${ROUTE[step][0]}`, foe, repeat: !!S.tripWins[tripId]?.[step],
      reward: () => {
        const w = (S.tripWins[tripId] = S.tripWins[tripId] || [false, false, false]);
        if (w[step]) return '';
        w[step] = true; S.balls += 5 * (step + 1); S.candy += 2 * (step + 1);
        return `<span class="g-hot">${step === 2 ? '⭐ ทริปนี้ได้ดาว!' : '✅ ผ่านด่านแล้ว!'}</span><span>☀️+${5 * (step + 1)} 🍬+${2 * (step + 1)}</span>`;
      },
      onEnd: renderArena,
    });
  }
  async function renderArena() {
    const t = teamIds(), L = avgLv();
    const trips = (await dbAll('trips')).sort((a, b) => b.created - a.created), pins = await dbAll('pins');
    const cities = Object.keys(S.cities).sort((a, b) => S.cities[b] - S.cities[a]);
    const tripRow = (tr) => {
      const n = pins.filter((p) => p.tripId === tr.id).length, w = S.tripWins[tr.id] || [];
      return `<div class="g-trip"><div><b>${w[2] ? '⭐ ' : ''}📖 ${esc(tr.name)}</b> <span class="g-sc">· ปักแล้ว ${n} ที่</span></div><div class="g-steps">${ROUTE.map(([lab, need], i) => {
        if (w[i] || (n >= need && (i === 0 || w[i - 1]))) return `<button class="g-step ${w[i] ? 'g-won' : 'g-open'}" data-trip="${tr.id}" data-step="${i}" data-name="${esc(tr.name)}" ${t.length ? '' : 'disabled'}>${w[i] ? '✅' : '⚔️'} ${lab}<small>${w[i] ? 'สู้ซ้ำได้' : `ศัตรู Lv ~${L + [0, 2, 4][i]}`}</small></button>`;
        return `<div class="g-step g-lock">🔒 ${lab}<small>${n < need ? `ปักอีก ${need - n} ที่` : 'ผ่านด่านก่อนหน้าก่อน'}</small></div>`;
      }).join('')}</div></div>`;
    };
    main.innerHTML = `
      <div class="g-top"><button class="g-x" data-g="home" aria-label="กลับ">‹</button><div class="g-title">⚔️ สนามประลอง</div></div>
      <div class="g-card"><h4>ทีมของเรา (${t.length}/3) · Lv เฉลี่ย ${L}</h4>
        ${t.length ? `<div class="g-grid">${t.map((id) => slot(id, '')).join('')}</div>` : '<p class="g-note">ยังไม่มีภูต — เช็คอินจับตัวแรกก่อนนะ</p>'}
        <p class="g-note">จัดทีม: เข้า 📦 คลังภูต → แตะภูต → "ใส่ในทีมต่อสู้" · ทุกตัวในทีมได้แต้มทุกครั้งที่สู้</p></div>
      <div class="g-card"><h4>🏯 ด่านประจำเมือง <small>· เหรียญตรา ${Object.keys(S.badges).length}/${cities.length}</small></h4>
        ${cities.length ? cities.map((c) => `<div class="g-line"><div><b>${S.badges[c] ? '🏅' : '🏯'} ${esc(c)}</b><div class="g-sc">${S.badges[c] ? 'ได้เหรียญตราแล้ว · สู้ซ้ำเก็บแต้มได้' : `ศัตรู 3 ตัว Lv ~${L + 2} · หัวหน้าด่านคือภูตประจำเมืองร่าง 3`}</div></div>
          <button class="g-btn" data-gym="${esc(c)}" ${t.length ? '' : 'disabled'}>${S.badges[c] ? 'สู้ซ้ำ' : 'ท้าสู้'}</button></div>`).join('') : '<p class="g-note">เช็คอินในเมืองไหน ด่านของเมืองนั้นจะเปิดให้ท้าสู้</p>'}</div>
      <div class="g-card"><h4>🗺️ ผู้คุมเส้นทาง</h4>
        ${trips.length ? trips.map(tripRow).join('') : '<p class="g-note">เริ่มทริปใน 📚 สมุดทริป แล้วปักหมุดระหว่างทาง</p>'}
        <p class="g-note">ปักหมุดในทริปเดียวกันครบ 3 · 6 · 10 ที่ ด่านจะเปิดทีละด่าน · ชนะบอสปลายทาง ทริปได้ดาว ⭐ ในสมุดทริป</p></div>`;
    show('main');
  }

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
    const t = e.target.closest('[data-g],[data-tab],[data-mon],[data-b],[data-swap],[data-gym],[data-trip]');
    if (!t || t.disabled) return;
    if (t.dataset.b) {
      const b = t.dataset.b;
      if (b === 'done') return B?.done();
      if (b === 'flee') { if (B && !B.busy && confirm('ยอมแพ้และออกจากการต่อสู้?')) finish(false); return; }
      return turn(b);
    }
    if (t.dataset.swap) return turn('swap', +t.dataset.swap);
    if (t.dataset.gym) return gymBattle(t.dataset.gym);
    if (t.dataset.trip) return tripBattle(t.dataset.trip, t.dataset.name, +t.dataset.step);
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
    if (g === 'arena') renderArena();
    if (g === 'catchNow') { enc.phase = 'catch'; setChoice(false); }
    if (g === 'fightWild') fightWild();
    if (g === 'team') {
      const id = t.dataset.id, cur = teamIds();
      if (cur.includes(id)) S.team = cur.filter((x) => x !== id);
      else if (cur.length >= 3) return toast('ทีมเต็มแล้ว (3 ตัว) — เอาตัวอื่นออกก่อนนะ', 3000);
      else S.team = [...cur, id];
      save(); return renderDetail(id);
    }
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
    S.badges = { ...(d.badges || {}), ...S.badges };
    for (const [k, w] of Object.entries(d.tripWins || {})) S.tripWins[k] = [0, 1, 2].map((i) => !!(w[i] || S.tripWins[k]?.[i]));
    if (!S.team.length && d.team) S.team = d.team;
    save();
  }

  return { open, checkIn, exportData: () => S, importData, tripStar: (id) => !!S.tripWins[id]?.[2],
    partnerArt: () => (S.partner && S.mons[S.partner] ? art(S.partner, stageOf(S.partner, S.mons[S.partner].xp)) : '') };
})();
