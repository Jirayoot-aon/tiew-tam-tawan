// ภูตเที่ยว — art kit + every creature, drawn as SVG strings (shared by the design page and the app)
(function (G) {
  const INK = '#2b2140';
  const O = `stroke="${INK}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"`;
  let uid = 0;
  function mix(hex, t) {
    const n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    const f = (c) => Math.round(t < 0 ? c * (1 + t) : c + (255 - c) * t);
    return '#' + [f(r), f(g), f(b)].map((v) => v.toString(16).padStart(2, '0')).join('');
  }
  const attrs = (a) => Object.entries(a).map(([k, v]) => `${k}="${v}"`).join(' ');
  // cel-shaded shape: dark crescent bottom-right, soft highlight top-left, ink outline
  function S(tag, a, color, { hi = true, sh = 0.22, off = 6 } = {}) {
    const id = 'gk' + uid++, at = attrs(a);
    const cx = a.cx ?? 80, cy = a.cy ?? 80, rx = a.rx ?? a.r ?? 20, ry = a.ry ?? a.r ?? 20;
    const hx = cx - rx * 0.42, hy = cy - ry * 0.5;
    return `<clipPath id="${id}"><${tag} ${at}/></clipPath><g clip-path="url(#${id})"><${tag} ${at} fill="${mix(color, -sh)}"/><${tag} ${at} fill="${color}" transform="translate(${-off} ${-off})"/>`
      + (hi ? `<ellipse cx="${hx}" cy="${hy}" rx="${rx * 0.28}" ry="${ry * 0.16}" fill="#fff" opacity=".45" transform="rotate(-30 ${hx} ${hy})"/>` : '')
      + `</g><${tag} ${at} fill="none" ${O}/>`;
  }
  const E = (cx, cy, rx, ry, c, o = {}) => S('ellipse', { cx, cy, rx, ry }, c, o);
  const C = (cx, cy, r, c, o = {}) => S('circle', { cx, cy, r }, c, o);
  const P = (d, c, o = {}) => S('path', { d }, c, { hi: false, ...o });
  const flat = (d, c, w = 4) => `<path d="${d}" fill="${c}" stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;
  const line = (d, c = INK, w = 3.5) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const tube = (d, c, w = 10) => line(d, INK, w + 8) + line(d, c, w) + line(d, mix(c, 0.35), w * 0.3);
  const spark = (x, y, s = 1, c = '#fff6a8') => flat(`M${x} ${y - 9 * s} Q${x + 2 * s} ${y - 2 * s} ${x + 9 * s} ${y} Q${x + 2 * s} ${y + 2 * s} ${x} ${y + 9 * s} Q${x - 2 * s} ${y + 2 * s} ${x - 9 * s} ${y} Q${x - 2 * s} ${y - 2 * s} ${x} ${y - 9 * s}Z`, c, 2.5);

  function eyes({ ey = 70, gap = 14, iris = '#3b82f6', mood = 'cute', skin = '#fff', size = 1 } = {}) {
    let s = '';
    for (const side of [-1, 1]) {
      const x = 80 + side * gap, rx = 7.5 * size, ry = 9.5 * size;
      s += `<ellipse cx="${x}" cy="${ey}" rx="${rx}" ry="${ry}" fill="#fff" stroke="${INK}" stroke-width="3"/>`;
      s += `<ellipse cx="${x + side * 0.8}" cy="${ey + 1.5}" rx="${rx * 0.72}" ry="${ry * 0.74}" fill="${iris}"/>`;
      s += `<ellipse cx="${x + side * 0.8}" cy="${ey + 4}" rx="${rx * 0.5}" ry="${ry * 0.35}" fill="${mix(iris, 0.45)}" opacity=".8"/>`;
      s += `<ellipse cx="${x + side * 0.8}" cy="${ey + 1}" rx="${rx * 0.36}" ry="${ry * 0.44}" fill="${INK}"/>`;
      s += `<circle cx="${x + 2.4 * size}" cy="${ey - 3.2 * size}" r="${2.6 * size}" fill="#fff"/><circle cx="${x - 2.4 * size}" cy="${ey + 4 * size}" r="${1.2 * size}" fill="#fff"/>`;
      if (mood === 'cool') {
        s += `<path d="M${x - side * 11} ${ey - 13} L${x + side * 11} ${ey - 13} L${x + side * 11} ${ey - 6} L${x - side * 11} ${ey - 1}Z" fill="${skin}"/>`;
        s += line(`M${x - side * 10} ${ey - 1.5} L${x + side * 10} ${ey - 6.5}`, INK, 4);
      }
    }
    return s;
  }
  const blush = (ey = 70, gap = 14) => `<ellipse cx="${80 - gap - 8}" cy="${ey + 12}" rx="6" ry="3.5" fill="#ff6f91" opacity=".5"/><ellipse cx="${80 + gap + 8}" cy="${ey + 12}" rx="6" ry="3.5" fill="#ff6f91" opacity=".5"/>`;
  function mouth(type, y = 86) {
    if (!type) return '';
    return {
      smile: line(`M74 ${y} Q80 ${y + 6} 86 ${y}`),
      open: flat(`M73 ${y - 1} Q80 ${y + 12} 87 ${y - 1}Z`, '#ff6b81', 3) + `<path d="M76 ${y + 4} Q80 ${y + 9} 84 ${y + 4}" fill="#ff9aa8"/>`,
      fang: flat(`M72 ${y - 1} Q80 ${y + 11} 88 ${y - 1}Z`, '#ff6b81', 3) + flat(`M75 ${y} l2.5 4.5 l2.5 -4`, '#fff', 2),
      smirk: line(`M73 ${y + 1} Q81 ${y + 5} 88 ${y - 3}`) + flat(`M83 ${y + 1} l2 4 l2 -5`, '#fff', 2),
      cat: line(`M71 ${y} Q75.5 ${y + 5} 80 ${y} Q84.5 ${y + 5} 89 ${y}`),
      beak: flat(`M73 ${y - 4} L87 ${y - 4} L80 ${y + 6}Z`, '#ffa53a', 3),
    }[type];
  }
  // face by stage: stage 1-2 cute (big eyes, blush), stage 3 cool (lidded eyes, fangs)
  function F(st, { ey = 70, gap = 14, iris = '#3b82f6', skin = '#fff', cute = 'smile', cool = 'fang', my } = {}) {
    my = my ?? ey + 16;
    return eyes({ ey, gap, iris, mood: st >= 2 ? 'cool' : 'cute', skin, size: st === 0 ? 1.08 : 1 })
      + (st < 2 ? blush(ey, gap) : '') + mouth(st < 2 ? cute : cool, my);
  }
  const legs = (c) => E(66, 146, 11, 7, c, { hi: false }) + E(94, 146, 11, 7, c, { hi: false });
  const torso = (c, belly) => E(80, 120, 27, 25, c) + (belly ? `<ellipse cx="80" cy="126" rx="15" ry="14" fill="${belly}"/>` : '');
  const armsDown = (c) => E(53, 120, 8, 12, c, { hi: false }) + E(107, 120, 8, 12, c, { hi: false });
  const armWave = (c) => E(53, 120, 8, 12, c, { hi: false }) + `<g transform="rotate(-140 106 112)">${E(106, 124, 8, 13, c, { hi: false })}</g>`;
  const arms = (st, c) => (st === 0 ? armsDown(c) : armWave(c));
  const head = (c, r = 35, cy = 70) => C(80, cy, r, c);
  const earsCat = (c, inner = '#ffb3c6') => P('M50 58 L46 22 L74 44Z', c) + P('M110 58 L114 22 L86 44Z', c) + flat('M53 50 L51 31 L66 44Z', inner, 0) + flat('M107 50 L109 31 L94 44Z', inner, 0);
  const earsRound = (c, inner = '#ffb3c6') => C(50, 42, 13, c) + C(110, 42, 13, c) + `<circle cx="50" cy="42" r="6" fill="${inner}"/><circle cx="110" cy="42" r="6" fill="${inner}"/>`;
  const elephantEars = (c) => E(36, 70, 22, 26, c) + E(124, 70, 22, 26, c) + `<ellipse cx="38" cy="72" rx="12" ry="15" fill="#ffb8c9"/><ellipse cx="122" cy="72" rx="12" ry="15" fill="#ffb8c9"/>`;
  const tusks = () => line('M73 90 q-8 8 -15 5', INK, 8) + line('M73 90 q-8 8 -15 5', '#fffaf0', 4) + line('M87 90 q8 8 15 5', INK, 8) + line('M87 90 q8 8 15 5', '#fffaf0', 4);
  const whiskers = () => line('M44 82 h11 M45 89 l10 -2 M116 82 h-11 M115 89 l-10 -2', INK, 2.5);
  const flower = (x, y, k = 1) => [0, 72, 144, 216, 288].map((r) => `<ellipse cx="${x}" cy="${y - 7 * k}" rx="${4.5 * k}" ry="${7 * k}" fill="#ffe3ee" stroke="${INK}" stroke-width="2" transform="rotate(${r} ${x} ${y})"/>`).join('') + `<circle cx="${x}" cy="${y}" r="${3.6 * k}" fill="#ffd84d" stroke="${INK}" stroke-width="2"/>`;
  const crown = (y = 46, big = false) => big
    ? flat(`M62 ${y} l4 -20 l8 12 l6 -22 l6 22 l8 -12 l4 20z`, '#ffd84d', 3) + `<circle cx="80" cy="${y - 7}" r="3.5" fill="#e53935"/>`
    : flat(`M67 ${y} l3 -12 l6 7 l4 -11 l4 11 l6 -7 l3 12z`, '#ffd84d', 3);
  const mango = (x, y, k = 1, col = '#ffc93c') => `<g transform="translate(${x} ${y}) scale(${k})">${flat('M0 -10 q14 -2 14 10 q-2 12 -14 10 q-10 -8 0 -20z', col, 3)}${flat('M2 -10 q6 -8 12 -6 q-4 6 -12 6z', '#3aa655', 2)}</g>`;
  const lantern = (x, y, k = 1) => `<g transform="translate(${x} ${y}) scale(${k})"><circle cx="0" cy="2" r="17" fill="#ffe680" opacity=".35"/>${P('M-10 -10 h20 l3 20 q-13 6 -26 0z', '#ffcf3d', { sh: 0.15 })}${line('M0 10 v7', INK, 2.5)}${flat('M-4 16 h8 l-1 4 h-6z', '#ff8a3d', 2)}</g>`;
  const bolt = (x, flip) => flat(`M${x} 58 l${flip * 10} -2 l${-flip * 6} 12 l${flip * 10} -2 l${-flip * 14} 22 l${flip * 4} -15 l${-flip * 8} 2z`, '#ffe14d', 2.5);

  const EL = {
    fire: ['🔥', 'ไฟ', '#ff6b3d'], water: ['💧', 'น้ำ', '#3b9eff'], leaf: ['🌿', 'ใบไม้', '#3aa655'], wind: ['🍃', 'ลม', '#2fc9a0'],
    light: ['✨', 'แสง', '#ffb020'], volt: ['⚡', 'ไฟฟ้า', '#f5c400'], rock: ['🪨', 'ศิลา', '#b0703f'], sun: ['☀️', 'ตะวัน', '#ff9f1a'], moon: ['🌙', 'จันทร์', '#7c6cff'],
  };
  function aura(col) {
    let p = '';
    for (let i = 0; i < 32; i++) { const a = (i * Math.PI) / 16 - Math.PI / 2, r = i % 2 ? 54 : 74; p += `${(80 + r * Math.cos(a)).toFixed(1)},${(84 + r * Math.sin(a)).toFixed(1)} `; }
    return `<polygon points="${p}" fill="${mix(col, 0.55)}" opacity=".55"/><circle cx="80" cy="84" r="52" fill="${mix(col, 0.8)}" opacity=".7"/>`;
  }
  // full svg: final stage / boss gets an elemental aura, earlier stages are drawn smaller
  function render(m, st = 0, boss = false) {
    const s = boss ? 1 : [0.78, 0.9, 1][st], col = EL[m.el][2];
    return `<svg viewBox="0 0 160 160" xmlns="http://www.w3.org/2000/svg">`
      + (st === 2 || boss ? aura(col) : '')
      + `<ellipse cx="80" cy="153" rx="${42 * s}" ry="4" fill="#000" opacity=".13"/>`
      + `<g transform="translate(80 152) scale(${s}) translate(-80 -152)">${m.draw(st)}</g>`
      + (st === 1 ? spark(140, 22, 0.55) : '') + `</svg>`;
  }

  /* ======================== species by place type ======================== */
  const SPECIES = [
    { id: 'cat', tier: 'common', el: 'fire', where: 'ร้านอาหาร', names: ['เหมียวยำ', 'เหมียวต้มยำ', 'พยัคฆ์ต้มยำ'], draw(st) {
      const c = ['#ffad66', '#ff9a4d', '#ff7a33'][st];
      let s = tube('M104 140 Q144 134 138 100', c, 10);
      if (st === 2) s += flat('M138 104 q-14 -12 -6 -30 q4 10 10 8 q-2 -12 8 -18 q6 22 -2 40z', '#ffcf3d', 3);
      s += legs(c) + torso(c, '#ffe7cf') + arms(st, c) + earsCat(c) + head(c);
      if (st >= 1) s += line('M80 38 v9 M70 40 l2 8 M90 40 l-2 8', mix(c, -0.4), 4);
      if (st === 1) s += flat('M88 36 q14 -4 18 -20 q-12 6 -22 14z', '#e53935', 3) + line('M88 36 q-4 -4 -2 -8', '#3aa655', 3);
      if (st === 2) s += flat('M47 52 Q80 40 113 52 L112 59 Q80 47 48 59Z', '#e53935', 3) + flat('M112 55 l16 -8 l-2 14z', '#e53935', 3) + `<circle cx="80" cy="47" r="4.5" fill="#ffd84d" stroke="${INK}" stroke-width="2"/>`;
      return s + F(st, { iris: '#e8590c', skin: c, cute: 'cat' }) + whiskers();
    } },
    { id: 'bunny', tier: 'common', el: 'wind', where: 'คาเฟ่', names: ['ปุยฟอง', 'ลาเต้บันนี่', 'บาริสต้าราบิท'], draw(st) {
      const c = ['#f7efe6', '#efd9bf', '#dcb48a'][st];
      let s = E(64, 30, 10, 26, c, { hi: false }) + E(96, 30, 10, 26, c, { hi: false }) + `<ellipse cx="64" cy="32" rx="4.5" ry="17" fill="#ffb8c9"/><ellipse cx="96" cy="32" rx="4.5" ry="17" fill="#ffb8c9"/>`;
      s += legs(c) + torso(c, '#fffaf2');
      if (st === 2) s += flat('M60 104 h40 l-3 38 h-34z', '#6b4a32', 3) + line('M62 104 q18 -10 36 0', '#6b4a32', 3);
      if (st >= 1) s += P('M68 108 h24 l-3 24 h-18z', '#ffffff') + `<ellipse cx="80" cy="108" rx="12" ry="3.5" fill="#a0673a" stroke="${INK}" stroke-width="3"/>` + flat('M80 120 q-4 -4 -6 0 q0 3 6 7 q6 -4 6 -7 q-2 -4 -6 0z', '#ff8fa3', 1.5) + E(64, 118, 8, 10, c, { hi: false }) + E(96, 118, 8, 10, c, { hi: false });
      else s += armsDown(c);
      s += head(c) + F(st, { iris: '#16a085', skin: c, cute: 'open' }) + flat('M77 80 h6 l-3 3z', '#ff8fa3', 2);
      if (st === 2) s += `<ellipse cx="104" cy="12" rx="6" ry="8" fill="#6b4a32" stroke="${INK}" stroke-width="2.5" transform="rotate(30 104 12)"/>` + line('M102 8 q3 4 0 8', '#a0673a', 2);
      return s;
    } },
    { id: 'chick', tier: 'common', el: 'leaf', where: 'สวน/ธรรมชาติ', names: ['เจี๊ยบใบตอง', 'ไก่ใบตอง', 'พญาไก่ป่า'], draw(st) {
      const c = ['#ffe066', '#ffd23f', '#ff9f43'][st];
      let s = '';
      if (st === 2) s += [-5, 25, 55].map((r) => `<g transform="rotate(${r} 108 128)">${P('M108 128 C98 100 102 66 120 44 C136 72 124 104 108 128Z', '#3aa655')}${line('M108 124 Q112 94 116 66', '#1f7a3a', 2.5)}</g>`).join('');
      s += legs('#ffa53a') + torso(c, mix(c, 0.55)) + (st === 2 ? armWave(c) : E(52, 118, 9, 14, c, { hi: false }) + E(108, 118, 9, 14, c, { hi: false })) + head(c, 34);
      if (st === 0) s += line('M78 38 q-6 -14 4 -18 M84 37 q2 -10 10 -10', INK, 3.5);
      if (st === 1) s += flat('M46 54 Q80 14 114 54 Q80 42 46 54Z', '#5cc96b', 3) + line('M80 22 L80 46', '#2e7d32', 2.5) + line('M80 24 v-8', '#2e7d32', 3);
      if (st === 2) s += flat('M64 42 q-4 -16 8 -12 q2 -14 12 -4 q8 -10 12 4 q4 10 -2 12 Q80 36 64 42z', '#e53935', 3) + flat('M76 95 q4 10 8 0z', '#e53935', 2.5);
      return s + F(st, { iris: '#2e7d32', skin: c, cute: 'beak', cool: 'beak', my: 88 });
    } },
    { id: 'octo', tier: 'common', el: 'water', where: 'ทะเล/ริมน้ำ', names: ['หมึกจิ๋ว', 'หมึกซ่า', 'ราชันหมึกคลื่น'], draw(st) {
      const c = ['#c4a3ff', '#a685ff', '#8466f5'][st];
      let s = '';
      [[44, -1], [58, -1], [72, 1], [88, -1], [102, 1], [116, 1]].forEach(([x, d]) => { s += tube(`M${x} 116 q${d * 10} 14 ${d * 4} 28`, c, 11); });
      s += E(80, 80, 44, 42, c) + `<circle cx="58" cy="54" r="5" fill="${mix(c, 0.35)}"/><circle cx="104" cy="58" r="4" fill="${mix(c, 0.35)}"/>`;
      if (st === 1) s += flat('M56 46 Q80 32 104 46 L102 54 Q80 42 58 54Z', '#fff', 3) + line('M60 50 Q80 42 100 50', '#1e88e5', 3) + `<circle cx="80" cy="36" r="4.5" fill="#e53935" stroke="${INK}" stroke-width="2"/>`;
      if (st === 2) s += flat('M44 50 q4 -22 16 -8 q4 -20 20 -6 q12 -16 20 4 q14 -10 14 12 Q80 36 44 50Z', '#7fd8ff', 3) + line('M58 44 q4 -6 8 0 M90 42 q4 -6 8 0', '#fff', 2.5);
      return s + F(st, { ey: 82, gap: 16, iris: '#00b4d8', skin: c, cute: 'open', my: 98 })
        + `<circle cx="134" cy="40" r="6" fill="#e0f7ff" stroke="${INK}" stroke-width="2.5"/><circle cx="144" cy="26" r="3.5" fill="#e0f7ff" stroke="${INK}" stroke-width="2"/>`;
    } },
    { id: 'turtle', tier: 'mid', el: 'light', where: 'วัด/ที่เที่ยว', names: ['เต่าทองน้อย', 'เต่าช่อฟ้า', 'เต่าเจดีย์ทอง'], draw(st) {
      const c = ['#8fe39b', '#6fd17f', '#4fbf68'][st];
      let s = E(80, 112, 42, 36, '#ffc94a') + line('M44 104 l12 8 l12 -6 M116 104 l-12 8 l-12 -6 M58 140 l6 -10 M102 140 l-6 -10', '#b8860b', 3);
      s += legs(c) + torso(c, '#e8f7c8') + arms(st, c) + head(c, 32, 68);
      if (st === 1) s += P('M70 40 L80 16 L90 40Z', '#ffc94a') + line('M73 33 h14 M76 26 h8', '#b8860b', 2.5);
      if (st === 2) s += P('M66 42 L80 4 L94 42Z', '#ffc94a') + line('M70 34 h20 M73 26 h14 M76 18 h8', '#b8860b', 2.5) + `<circle cx="80" cy="39" r="4" fill="#e53935" stroke="${INK}" stroke-width="2"/>` + flat('M60 98 Q80 108 100 98 L98 104 Q80 114 62 104Z', '#ffd84d', 2.5);
      return s + F(st, { ey: 68, iris: '#b8860b', skin: c, cute: 'smile' });
    } },
    { id: 'panda', tier: 'mid', el: 'wind', where: 'ภูเขา/อากาศเย็น', names: ['หมีหมอก', 'หมีดอย', 'หมีเมฆา'], draw(st) {
      const w = '#fbfbff', d = '#3a3550';
      let s = '';
      if (st === 2) s += [[34, 100, 18], [26, 124, 15], [126, 100, 18], [134, 124, 15], [46, 80, 13], [114, 80, 13]].map(([x, y, r]) => C(x, y, r, '#e3edff', { hi: false, sh: 0.1 })).join('');
      s += legs(d) + torso(w, null) + arms(st, d) + C(50, 42, 13, d, { hi: false }) + C(110, 42, 13, d, { hi: false }) + head(w, 36)
        + `<ellipse cx="65" cy="73" rx="11" ry="13" fill="${d}" transform="rotate(25 65 73)"/><ellipse cx="95" cy="73" rx="11" ry="13" fill="${d}" transform="rotate(-25 95 73)"/>`;
      if (st >= 1) s += flat('M56 100 Q80 112 104 100 L104 108 Q80 120 56 108Z', '#7fc8ff', 3) + flat('M96 106 l8 18 l-11 -4z', '#7fc8ff', 3);
      if (st === 2) s += C(68, 36, 9, '#fff', { hi: false, sh: 0.1 }) + C(92, 36, 9, '#fff', { hi: false, sh: 0.1 }) + C(80, 30, 11, '#fff', { hi: false, sh: 0.1 });
      return s + F(st, { ey: 72, iris: '#4dabf7', skin: d, cute: 'smile', my: 90 }) + flat('M76 84 h8 l-4 4z', INK, 1);
    } },
    { id: 'elephant', tier: 'mid', el: 'leaf', where: 'ตลาด/ร้านขนม', names: ['ช้างมะม่วง', 'ช้างหวานฉ่ำ', 'คชสารมะม่วงทอง'], draw(st) {
      const c = ['#b3c4e6', '#9fb4dc', '#8aa2d4'][st];
      let s = elephantEars(c) + legs(c) + torso(c, mix(c, 0.5)) + arms(st, c) + head(c, 34);
      if (st >= 1) s += tusks();
      s += tube('M80 80 Q80 102 92 106 Q99 108 99 100', c, 11);
      if (st === 2) s += flat('M62 46 L80 32 L98 46 L80 54Z', '#ffd84d', 3) + `<circle cx="80" cy="44" r="4" fill="#e53935" stroke="${INK}" stroke-width="2"/>` + line('M46 50 q-6 10 0 18 M114 50 q6 10 0 18', '#ffd84d', 4);
      s += F(st, { ey: 66, iris: '#2f9e44', skin: c, cute: null, cool: null });
      return s + mango(st === 0 ? 104 : 108, 124, [0.7, 1, 1.15][st], st === 2 ? '#ffd84d' : '#ffc93c');
    } },
    { id: 'fox', tier: 'high', el: 'leaf', where: 'เฉพาะญี่ปุ่น 🇯🇵', names: ['คิตสึซากุ', 'จิ้งจอกบุปผา', 'จิ้งจอกพันกลีบ'], draw(st) {
      const c = ['#ffc2d9', '#ffb0cd', '#ff96bd'][st];
      const tail = (r) => `<g transform="rotate(${r} 80 136)">${P('M80 136 C66 112 62 84 80 52 C98 84 94 112 80 136Z', c)}${flat('M80 54 C87 64 87 72 80 78 C73 72 73 64 80 54Z', '#fff', 0)}</g>`;
      let s = [[50], [-48, 48], [-64, -34, 34, 64]][st].map(tail).join('');
      s += legs(c) + torso(c, '#fff5f9') + arms(st, c) + P('M48 60 L40 16 L74 44Z', c) + P('M112 60 L120 16 L86 44Z', c) + flat('M50 52 L46 28 L64 44Z', '#fff', 0) + flat('M110 52 L114 28 L96 44Z', '#fff', 0) + head(c, 34);
      s += `<path d="M58 84 Q80 104 102 84 Q96 72 80 72 Q64 72 58 84Z" fill="#fff5f9"/>`;
      if (st >= 1) s += flower(104, 40, 1);
      if (st === 2) s += flower(56, 40, 0.8) + line('M50 80 l9 2 M110 80 l-9 2', '#e53935', 3);
      return s + F(st, { ey: 68, iris: '#d6336c', skin: c, cute: 'cat', cool: 'smirk' });
    } },
    { id: 'naga', tier: 'high', el: 'water', where: 'เฉพาะไทย 🇹🇭 · วัดริมน้ำ', names: ['นาคน้อย', 'นาคา', 'พญานาคทอง'], draw(st) {
      const c = ['#5fe0c0', '#3fd0b0', '#22b89a'][st];
      let s = flat('M116 142 q22 -4 26 -24 q-10 8 -24 10z', c, 3.5);
      if (st === 2) s += P('M36 100 Q26 40 80 22 Q134 40 124 100 Q80 82 36 100Z', '#ffc94a') + line('M50 90 Q46 56 80 40 M110 90 Q114 56 80 40', '#b8860b', 3);
      s += E(80, 142, 46, 11, c, { hi: false }) + E(80, 128, 38, 11, c, { hi: false }) + E(80, 110, 24, 20, c) + `<ellipse cx="80" cy="114" rx="12" ry="13" fill="#e6fff7"/>` + head(c, 30, 72);
      s += line('M60 140 q4 -4 8 0 M90 142 q4 -4 8 0 M70 128 q4 -4 8 0', mix(c, -0.35), 2.5);
      if (st === 0) s += C(80, 42, 6, '#ffd84d', { hi: false });
      if (st === 1) s += crown(48);
      if (st === 2) s += crown(48, true);
      return s + F(st, { ey: 72, gap: 12, iris: '#0ca678', skin: c, cute: 'smile', my: 88 });
    } },
  ];

  /* ======================== bosses (one form, always cool) ======================== */
  const BOSSES = [
    { id: 'sunlion', el: 'sun', names: ['สิงห์ตะวัน'], unlock: 'ไปประเทศใหม่ครั้งแรก', draw() {
      const g = '#ffc94a', m = '#ff8a1f';
      let s = '';
      for (let i = 0; i < 16; i++) { const a = (i * Math.PI) / 8, f = (r, d) => `${(80 + r * Math.cos(a + d)).toFixed(1)} ${(70 + r * Math.sin(a + d)).toFixed(1)}`; s += flat(`M${f(40, -0.18)} L${f(64, 0)} L${f(40, 0.18)}Z`, '#ffd84d', 2.5); }
      for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; s += C(80 + 40 * Math.cos(a), 70 + 38 * Math.sin(a), 12, m, { hi: false, sh: 0.25, off: 3 }); }
      s += legs(g) + torso(g, '#fff1c4') + armWave(g) + C(54, 40, 9, g, { hi: false }) + C(106, 40, 9, g, { hi: false }) + head('#ffd36b', 33)
        + `<ellipse cx="80" cy="87" rx="16" ry="10" fill="#fff1c4"/>` + flat('M75 80 h10 l-5 5z', INK, 1) + crown(44, true)
        + C(80, 124, 8, '#ff6b00', { hi: false }) + spark(80, 124, 0.5);
      return s + F(2, { ey: 68, iris: '#ff6b00', skin: '#ffd36b', cool: 'fang', my: 89 });
    } },
    { id: 'windbird', el: 'wind', names: ['ปักษาวายุ'], unlock: 'ระบายครบ 10 ตำบล/ย่าน', draw() {
      const c = '#5fe3c0', w = '#2fc9a0';
      let s = P('M54 104 Q16 96 4 62 Q22 70 30 64 Q24 82 44 84 Q36 92 56 96Z', w) + P('M106 104 Q144 96 156 62 Q138 70 130 64 Q136 82 116 84 Q124 92 104 96Z', w)
        + line('M20 72 Q34 84 50 92 M140 72 Q126 84 110 92', mix(w, -0.35), 2.5)
        + P('M70 128 L50 154 L80 142 L110 154 L90 128Z', mix(c, -0.15)) + legs('#ffa53a') + E(80, 106, 32, 38, c) + `<ellipse cx="80" cy="116" rx="17" ry="20" fill="#e6fff7"/>`
        + P('M70 46 q-10 -30 4 -44 q2 20 8 20 q2 -20 16 -24 q-8 24 -10 46Z', w) + head(c, 30, 64);
      s += line('M8 36 q10 -8 20 0 q6 6 12 0 M120 30 q10 -8 20 0 q6 6 12 0', '#bdf5e8', 3) + spark(146, 14, 0.6);
      return s + F(2, { ey: 64, gap: 12, iris: '#1098ad', skin: c, cool: 'beak', my: 82 });
    } },
    { id: 'moondragon', el: 'moon', names: ['มังกรจันทรา'], unlock: 'เช็คอินตอนกลางคืน (นานๆ ครั้ง)', draw() {
      const c = '#7c6cff';
      let s = flat('M122 4 a22 22 0 1 0 28 30 a17 17 0 1 1 -28 -30z', '#ffe27a', 3)
        + P('M56 104 Q24 80 20 54 Q34 66 40 60 Q40 76 58 90Z', mix(c, -0.15)) + P('M104 104 Q136 80 140 54 Q126 66 120 60 Q120 76 102 90Z', mix(c, -0.15))
        + tube('M104 140 Q150 140 150 108', c, 12) + flat('M150 110 a8 8 0 1 0 2 -14 a6 6 0 1 1 -2 14z', '#ffe27a', 2.5)
        + legs(c) + torso(c, '#cfc8ff') + armWave(c)
        + P('M60 46 C52 30 56 16 64 8 C64 22 70 32 74 42Z', '#ffd84d') + P('M100 46 C108 30 104 16 96 8 C96 22 90 32 86 42Z', '#ffd84d') + head(c, 34)
        + line('M56 86 q-14 -2 -24 10 M104 86 q14 -2 24 10', '#ffe27a', 4) + spark(22, 30, 0.6) + spark(40, 12, 0.4);
      return s + F(2, { iris: '#ffd84d', skin: c, cool: 'fang' });
    } },
  ];

  /* ======================== city guardians (famous cities, hand-drawn) ======================== */
  const CITIES = [
    { id: 'bangkok', city: 'กรุงเทพฯ', cc: 'TH', flag: '🇹🇭', el: 'volt', names: ['ช้างตุ๊กตุ๊ก', 'ตุ๊กตุ๊กซิ่ง', 'คชสายฟ้านคร'], draw(st) {
      const c = ['#b8c6ef', '#a3b5e8', '#8b9fe0'][st];
      let s = (st === 2 ? bolt(16, 1) + bolt(144, -1) : '') + elephantEars(c) + legs(c) + torso(c, '#dde5f8') + arms(st, c) + head(c, 34)
        + P('M44 52 Q44 22 80 22 Q116 22 116 52 Q80 44 44 52Z', '#1fbf75') + line('M46 50 Q80 42 114 50', '#ffd84d', 4) + C(80, 22, 5, '#ffd84d', { hi: false });
      if (st >= 1) s += line('M52 34 Q80 26 108 34', '#ff4fd8', 3) + `<circle cx="52" cy="46" r="3.5" fill="#fff6a8" stroke="${INK}" stroke-width="2"/><circle cx="108" cy="46" r="3.5" fill="#fff6a8" stroke="${INK}" stroke-width="2"/>`;
      if (st >= 1) s += tusks();
      return s + tube('M80 80 Q80 100 92 104 Q99 106 99 98', c, 11) + F(st, { ey: 68, iris: '#ff7a1a', skin: c, cute: null, cool: null });
    } },
    { id: 'chiangmai', city: 'เชียงใหม่', cc: 'TH', flag: '🇹🇭', el: 'light', names: ['กระรอกยี่เป็ง', 'กระรอกโคมลอย', 'ราชันโคมพันดวง'], draw(st) {
      const c = ['#e0955c', '#d9864a', '#c8703a'][st];
      let s = tube('M104 140 C150 130 150 70 120 54 C104 46 100 62 112 66', c, 26) + line('M114 132 C140 120 140 80 122 66', mix(c, 0.3), 6)
        + lantern(128, 26) + (st >= 1 ? lantern(26, 34, 0.85) : '') + (st === 2 ? lantern(20, 92, 0.75) + lantern(146, 92, 0.7) : '')
        + legs(c) + torso(c, '#ffe9cf') + arms(st, c) + earsCat(c, '#ffd0b0') + head(c, 34) + `<ellipse cx="80" cy="84" rx="18" ry="12" fill="#ffe9cf"/>`;
      if (st === 2) s += crown(44);
      return s + F(st, { ey: 68, iris: '#8b5a2b', skin: c, cute: 'cat', my: 84 }) + flat('M77 79 h6 l-3 3z', INK, 1);
    } },
    { id: 'phuket', city: 'ภูเก็ต', cc: 'TH', flag: '🇹🇭', el: 'water', names: ['เต่าโต้คลื่น', 'เต่าเซิร์ฟ', 'จ้าวสมุทรอันดามัน'], draw(st) {
      const c = ['#6ee0b4', '#4fd1a5', '#2fbf92'][st];
      let s = st === 2 ? flat('M6 150 Q4 86 52 64 Q30 98 60 108 Q38 128 70 150Z', '#7fd8ff', 3) + line('M24 120 q10 -10 20 -6', '#fff', 3) : '';
      s += `<g transform="rotate(-28 80 90)">${P('M70 10 Q90 10 92 40 L92 150 Q80 160 68 150 L68 40 Q70 10 70 10Z', '#ff8a5c')}${line('M80 14 V152', '#fff', 4)}</g>`
        + E(80, 116, 38, 34, '#2f8f6b') + line('M52 104 l12 10 l16 -8 l16 8 l12 -10', '#1f6b4f', 3)
        + legs(c) + torso(c, '#fff1b8') + arms(st, c) + head(c, 33);
      if (st >= 1) s += flat('M48 50 Q80 34 112 50 L110 58 Q80 46 50 58Z', INK, 2) + `<ellipse cx="65" cy="50" rx="12" ry="7" fill="#2b2140"/><ellipse cx="95" cy="50" rx="12" ry="7" fill="#2b2140"/><ellipse cx="61" cy="48" rx="4" ry="2" fill="#7fd8ff"/><ellipse cx="91" cy="48" rx="4" ry="2" fill="#7fd8ff"/>`;
      return s + F(st, { ey: 72, gap: 13, iris: '#0ea5e9', skin: c, cute: 'open' });
    } },
    { id: 'ayutthaya', city: 'อยุธยา', cc: 'TH', flag: '🇹🇭', el: 'rock', names: ['สิงห์ศิลาแดง', 'สิงห์อิฐกรุงเก่า', 'ราชสีห์ศรีอยุธยา'], draw(st) {
      const c = ['#e08a62', '#d9774f', '#c9643c'][st], mane = '#9c3d24', n = [8, 12, 14][st];
      let s = '';
      for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; s += C(80 + 42 * Math.cos(a), 66 + 40 * Math.sin(a), 12, mane, { hi: false, sh: 0.25, off: 3 }); }
      s += legs(c) + torso(c, '#f5c6a5') + arms(st, c);
      if (st === 2) s += flat('M58 104 Q80 96 102 104 L100 126 Q80 136 60 126Z', '#ffc94a', 3) + `<circle cx="80" cy="114" r="5" fill="#e53935" stroke="${INK}" stroke-width="2"/>`;
      s += head(c, 34) + C(54, 38, 9, c, { hi: false }) + C(106, 38, 9, c, { hi: false }) + line('M58 92 q22 10 44 0', mane, 3);
      if (st >= 1) s += st === 2 ? P('M68 36 L80 6 L92 36Z', '#ffcf3d') + line('M72 28 h16 M75 20 h10', '#b8860b', 2.5) : P('M70 34 L80 16 L90 34Z', '#ffcf3d');
      return s + F(st, { ey: 66, iris: '#ffb020', skin: c, cute: 'smile', my: 86 }) + flat('M75 78 h10 l-5 5z', INK, 1);
    } },
    { id: 'tokyo', city: 'โตเกียว', cc: 'JP', flag: '🇯🇵', el: 'volt', names: ['แมวกวักไซเบอร์', 'แมวนีออน', 'แมวกวักเมก้า'], draw(st) {
      const c = '#f6f4ff';
      let s = tube('M104 140 Q140 132 136 106', c, 10) + (st === 2 ? line('M118 138 Q136 128 134 112', '#ff4fd8', 3) + bolt(16, 1) : '')
        + legs(c) + torso(c, null) + C(80, 124, [8, 10, 12][st], '#ffd84d', { hi: false }) + line('M76 124 h8 M80 120 v8', INK, 2.5)
        + E(53, 120, 8, 12, c, { hi: false }) + `<g transform="rotate(-150 108 112)">${E(108, 124, 9, 14, c, { hi: false })}</g>` + C(118, 90, 7, '#ffb3c6', { hi: false })
        + earsCat(c, '#ffb3c6') + head(c, 35);
      if (st >= 1) s += line('M62 40 l6 8 M98 40 l-6 8', '#ff4fd8', 3) + line('M46 66 h10 M104 66 h10', '#3ce0ff', 3);
      if (st === 2) s += flat('M48 54 Q80 46 112 54 L110 62 Q80 54 50 62Z', '#2b2140', 2) + line('M54 57 Q80 51 106 57', '#3ce0ff', 3);
      return s + F(st, { ey: 74, gap: 14, iris: '#ff4fd8', skin: c, cute: 'cat', cool: 'smirk', my: 90 });
    } },
    { id: 'kyoto', city: 'เกียวโต', cc: 'JP', flag: '🇯🇵', el: 'fire', names: ['จิ้งจอกโทริอิ', 'จิ้งจอกศาลเจ้า', 'จิ้งจอกเพลิงอินาริ'], draw(st) {
      const c = ['#ffab66', '#ff9a4d', '#ff8533'][st];
      const tail = (r) => `<g transform="rotate(${r} 80 136)">${P('M80 136 C66 110 62 82 80 50 C98 82 94 110 80 136Z', c)}${flat('M80 52 C88 64 88 72 80 80 C72 72 72 64 80 52Z', st === 2 ? '#ff3d3d' : '#fff', 0)}</g>`;
      let s = [[46], [-44, 44], [-60, 0, 60]][st].map(tail).join('')
        + legs(c) + torso(c, '#fff4e6') + arms(st, c) + P('M48 60 L40 18 L74 44Z', c) + P('M112 60 L120 18 L86 44Z', c) + flat('M44 26 L42 18 L52 24Z', INK, 0) + flat('M116 26 L118 18 L108 24Z', INK, 0)
        + head(c, 34) + `<path d="M58 84 Q80 104 102 84 Q96 70 80 70 Q64 70 58 84Z" fill="#fff4e6"/>`;
      if (st >= 1) s += flat('M54 30 Q80 22 106 30 L104 36 Q80 29 56 36Z', '#e53935', 3) + flat('M60 38 h40 v5 h-40z', '#e53935', 3) + flat('M66 36 h5 v10 h-5z M89 36 h5 v10 h-5z', '#e53935', 2.5);
      s += C(80, 102, 6, '#ffd84d', { hi: false });
      return s + F(st, { ey: 68, iris: '#e53935', skin: c, cute: 'cat', cool: 'smirk', my: 86 });
    } },
    { id: 'osaka', city: 'โอซาก้า', cc: 'JP', flag: '🇯🇵', el: 'fire', names: ['ทาโกะยากิมารุ', 'ทาโกะเชฟ', 'ราชาทาโกะโดทง'], draw(st) {
      const c = ['#ff8a8a', '#ff6b6b', '#f04f4f'][st];
      let s = '';
      [[46, -1], [60, -1], [74, 1], [88, -1], [102, 1], [114, 1]].forEach(([x, d]) => { s += tube(`M${x} 118 q${d * 10} 14 ${d * 4} 28`, c, 11); });
      s += E(80, 82, 46, 44, c);
      if (st === 2) s += P('M54 44 Q44 20 62 22 Q66 6 82 12 Q100 6 102 24 Q118 26 106 46Z', '#ffffff', { sh: 0.1 }) + line('M56 44 h50', INK, 3);
      else if (st === 1) s += flat('M36 62 Q80 44 124 62 L122 72 Q80 56 38 72Z', '#fff', 3) + flat('M118 62 l16 -8 l-2 14z', '#fff', 3) + `<circle cx="80" cy="59" r="5" fill="#e53935"/>`;
      s += C(28, 112, 10, '#c98a3a', { hi: false }) + line('M22 108 q6 -4 12 0', '#5b3a1a', 3);
      if (st >= 1) s += C(132, 112, 10, '#c98a3a', { hi: false }) + line('M126 108 q6 -4 12 0', '#5b3a1a', 3);
      if (st === 2) s += line('M132 96 V140', '#c9a26a', 3) + C(132, 92, 8, '#c98a3a', { hi: false });
      return s + F(st, { ey: 86, gap: 16, iris: '#ff9a1f', skin: c, cute: 'open', my: 100 });
    } },
    { id: 'seoul', city: 'โซล', cc: 'KR', flag: '🇰🇷', el: 'wind', names: ['เสือฮันบก', 'เสือนัมซาน', 'พยัคฆ์ราชวังโซล'], draw(st) {
      const c = '#fbfbff';
      let s = tube('M104 140 Q144 136 138 100', c, 11) + line('M126 136 l4 -6 M136 124 l5 -3 M139 110 l6 -1', INK, 3)
        + legs(c) + E(80, 120, 27, 25, ['#60a5fa', '#2563eb', '#1e40af'][st]) + flat('M58 106 L80 128 L102 106 L102 112 L80 134 L58 112Z', '#e53935', 2.5) + arms(st, ['#60a5fa', '#2563eb', '#1e40af'][st]);
      if (st >= 1) s += line('M92 128 v14', '#e53935', 3) + flat('M88 142 h8 l-2 8 h-4z', '#ffd84d', 2);
      s += earsRound(c, '#ffb3c6') + head(c, 35) + line('M80 36 v10 M70 38 l2 9 M90 38 l-2 9', INK, 4) + line('M46 66 h9 M46 74 h8 M114 66 h-9 M114 74 h-8', INK, 3.5);
      if (st === 2) s += `<ellipse cx="80" cy="38" rx="40" ry="6" fill="#2b2140" opacity=".85" stroke="${INK}" stroke-width="2"/>` + flat('M64 38 v-18 q16 -6 32 0 v18z', '#2b2140', 2) + line('M44 40 q-4 20 4 40 M116 40 q4 20 -4 40', '#2b2140', 2);
      return s + F(st, { ey: 68, iris: '#2563eb', skin: c, cute: 'smile', my: 88 }) + flat('M75 80 h10 l-5 5z', '#ff8fa3', 2);
    } },
    { id: 'paris', city: 'ปารีส', cc: 'FR', flag: '🇫🇷', el: 'leaf', names: ['หอยทากครัวซองต์', 'หอยทากบาแก็ต', 'อัศวินหอยทากหอไอเฟล'], draw(st) {
      const c = ['#a8e6a8', '#9fe0a0', '#7fd08a'][st];
      let s = '';
      [[118, 92, 30], [108, 76, 22], [96, 66, 15]].forEach(([x, y, r], i) => { s += E(x, y, r, r * 0.8, i % 2 ? '#e8a54a' : '#f2bd66', { sh: 0.2 }); });
      if (st === 2) s += flat('M110 68 Q116 40 120 10 Q124 40 130 68 L124 68 Q120 56 116 68Z', '#8d6e63', 3) + line('M113 54 h14 M116 38 h8 M118 24 h4', '#5d4037', 2.5);
      if (st >= 1) s += `<g transform="rotate(-30 128 120)">${E(128, 120, 26, 6, '#e0a95a', { hi: false })}${line('M114 118 l4 -4 M124 118 l4 -4 M134 118 l4 -4', '#a86d2a', 2)}</g>`;
      s += line('M100 104 q20 -6 30 -26', '#b8752a', 3) + P('M24 146 Q20 120 46 112 L108 120 Q132 124 130 146Z', c)
        + tube('M54 112 Q50 80 58 54', c, 22) + C(58, 50, 26, c)
        + tube('M48 30 L40 12', c, 5) + C(40, 10, 5, '#ff8fb8', { hi: false }) + tube('M66 28 L72 10', c, 5) + C(72, 8, 5, '#ff8fb8', { hi: false });
      if (st >= 1) s += flat('M30 36 Q50 18 80 30 Q72 38 32 42Z', '#2b2140', 3) + `<circle cx="56" cy="24" r="3" fill="#2b2140"/>`;
      s += `<g transform="translate(-22 -20)">${F(st, { ey: 72, gap: 11, iris: '#16a34a', skin: c, cute: 'smile', cool: 'smirk', my: 86 })}</g>`;
      if (st === 2) s += flat('M50 62 q-6 6 -12 2 q4 -6 12 -2z M58 62 q6 6 12 2 q-4 -6 -12 -2z', INK, 1.5);
      return s;
    } },
    { id: 'london', city: 'ลอนดอน', cc: 'GB', flag: '🇬🇧', el: 'light', names: ['ฮูกหอนาฬิกา', 'ฮูกบิ๊กเบน', 'ราชฮูกทาวเวอร์'], draw(st) {
      const c = ['#9c7a6c', '#8d6e63', '#7a5a4e'][st];
      let s = (st === 2 ? P('M40 80 Q30 120 44 150 L116 150 Q130 120 120 80Z', '#c62828') : '')
        + P('M30 96 Q34 64 58 70 L54 130 Q34 126 30 96Z', mix(c, -0.1)) + P('M130 96 Q126 64 102 70 L106 130 Q126 126 130 96Z', mix(c, -0.1))
        + legs('#ffa53a') + E(80, 104, 40, 44, c)
        + C(80, 120, 18, '#fff8e1', { hi: false }) + line('M80 120 V108 M80 120 L90 124', INK, 3) + `<circle cx="80" cy="120" r="2.5" fill="${INK}"/>`
        + P('M50 62 L44 40 L66 54Z', c) + P('M110 62 L116 40 L94 54Z', c)
        + `<circle cx="66" cy="78" r="15" fill="#ffe7b0" stroke="${INK}" stroke-width="3"/><circle cx="94" cy="78" r="15" fill="#ffe7b0" stroke="${INK}" stroke-width="3"/>`
        + F(st, { ey: 78, gap: 14, iris: '#ffb020', skin: '#ffe7b0', cute: 'beak', cool: 'beak', my: 96 });
      if (st >= 1) s += flat('M60 44 h40 l-3 -26 h-34z', '#2b2140', 3) + flat('M54 44 h52 v6 h-52z', '#2b2140', 3) + line('M64 36 h32', '#e53935', 4);
      if (st === 2) s += `<circle cx="94" cy="78" r="12" fill="none" stroke="#ffd84d" stroke-width="3"/>` + line('M104 84 q8 14 2 30', '#ffd84d', 2);
      return s;
    } },
    { id: 'taipei', city: 'ไทเป', cc: 'TW', flag: '🇹🇼', el: 'water', names: ['หมีชานมไข่มุก', 'หมีไข่มุกยักษ์', 'จ้าวหมีไทเป 101'], draw(st) {
      const c = ['#d4a77a', '#c99a6e', '#b78558'][st], k = [0.8, 1, 1.2][st];
      let s = legs(c) + torso(c, '#f6e3c9') + earsRound(c, '#f6c6a8') + head(c, 35) + `<ellipse cx="80" cy="84" rx="16" ry="11" fill="#f6e3c9"/>` + flat('M75 78 h10 l-5 5z', INK, 1)
        + F(st, { ey: 68, gap: 15, iris: '#8b5a2b', skin: c, cute: 'open', my: 88 });
      if (st === 2) s += [[62, 40], [72, 34], [80, 32], [88, 34], [98, 40]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5" fill="#3b2316" stroke="${INK}" stroke-width="2"/><circle cx="${x - 1.5}" cy="${y - 1.5}" r="1.5" fill="#fff" opacity=".6"/>`).join('');
      s += `<g transform="translate(107 126) scale(${k}) translate(-107 -126)">` + P('M92 104 h30 l-4 44 h-22z', '#f4e7d7', { sh: 0.12 }) + `<path d="M94 116 h26 l-3 32 h-20z" fill="#d6b48c"/>`
        + [[100, 140], [108, 142], [115, 138], [104, 132], [112, 130]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.2" fill="#3b2316"/>`).join('')
        + line('M90 104 h34', INK, 4) + tube('M110 104 L116 78', '#ff8fb8', 5) + `</g>`;
      return s + E(53, 120, 8, 12, c, { hi: false }) + E(98, 124, 8, 10, c, { hi: false });
    } },
    { id: 'hanoi', city: 'ฮานอย', cc: 'VN', flag: '🇻🇳', el: 'leaf', names: ['ควายงอบ', 'ควายนาข้าว', 'กระบือทองฮาลอง'], draw(st) {
      const c = ['#8b93a5', '#7d8597', '#6a7286'][st];
      let s = legs(c) + torso(c, '#b9bfcc') + arms(st, c)
        + tube('M50 54 Q30 50 26 30', st === 2 ? '#ffd84d' : '#fff1d6', 7) + tube('M110 54 Q130 50 134 30', st === 2 ? '#ffd84d' : '#fff1d6', 7)
        + E(46, 66, 12, 7, c, { hi: false }) + E(114, 66, 12, 7, c, { hi: false }) + head(c, 33)
        + E(80, 88, 19, 13, '#c7ccd8', { hi: false }) + `<circle cx="73" cy="88" r="2.5" fill="${INK}"/><circle cx="87" cy="88" r="2.5" fill="${INK}"/>`
        + F(st, { ey: 68, iris: '#16a34a', skin: c, cute: null, cool: null });
      if (st === 2) s += `<circle cx="80" cy="98" r="6" fill="none" stroke="#ffd84d" stroke-width="3"/>`;
      if (st >= 1) s += P('M30 48 L80 12 L130 48 Q80 56 30 48Z', '#f5d98a', { sh: 0.18 }) + line('M50 40 L80 18 M110 40 L80 18 M64 46 L80 16 M96 46 L80 16', '#c9a24c', 2);
      s += flat('M118 120 q6 -12 14 -2 q8 -8 10 6 q-12 10 -24 -4z', '#ff8fb8', 2.5) + line('M128 124 v22', '#3aa655', 3);
      if (st === 2) s += flat('M8 124 q6 -12 14 -2 q8 -8 10 6 q-12 10 -24 -4z', '#ff8fb8', 2.5) + line('M18 128 v20', '#3aa655', 3);
      return s;
    } },
  ];

  /* ======================== any other city: generated from its name ======================== */
  function rng(seed) { let h = 2166136261; for (const ch of seed) { h = Math.imul(h ^ ch.codePointAt(0), 16777619); h ^= h >>> 13; } return () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909)) >>> 0) / 4294967296; }
  const pick = (r, arr) => arr[Math.floor(r() * arr.length)];
  const BASES = {
    แมว: { ears: (c) => earsCat(c, mix(c, 0.5)), tail: (c) => tube('M104 140 Q142 132 136 100', c, 10), mouth: 'cat' },
    จิ้งจอก: { ears: (c) => P('M48 60 L40 18 L74 44Z', c) + P('M112 60 L120 18 L86 44Z', c), tail: (c) => `<g transform="rotate(48 80 136)">${P('M80 136 C66 110 62 82 80 50 C98 82 94 110 80 136Z', c)}</g>`, mouth: 'cat' },
    หมี: { ears: (c) => earsRound(c, mix(c, 0.45)), tail: () => '', mouth: 'smile' },
    กระต่าย: { ears: (c) => E(64, 28, 10, 26, c, { hi: false }) + E(96, 28, 10, 26, c, { hi: false }) + `<ellipse cx="64" cy="30" rx="4.5" ry="17" fill="${mix(c, 0.5)}"/><ellipse cx="96" cy="30" rx="4.5" ry="17" fill="${mix(c, 0.5)}"/>`, tail: () => C(110, 140, 9, '#fff', { hi: false }), mouth: 'open' },
    มังกร: { ears: () => P('M58 44 C50 28 54 16 62 8 C62 22 68 32 72 40Z', '#ffd84d') + P('M102 44 C110 28 106 16 98 8 C98 22 92 32 88 40Z', '#ffd84d'), tail: (c) => tube('M104 140 Q148 140 150 110 Q151 100 142 98', c, 12), mouth: 'open' },
    นก: { ears: (c) => P('M74 38 q-4 -26 8 -34 q0 18 6 10 q4 -12 12 -12 q-8 18 -16 38', mix(c, -0.15)), tail: (c) => P('M100 134 L140 116 L132 140 L146 146 L104 146Z', mix(c, -0.15)), mouth: 'beak' },
  };
  const ACC = [
    ['ผ้าพันคอ', (c2) => flat('M54 96 Q80 110 106 96 L106 104 Q80 118 54 104Z', c2, 3) + flat('M96 104 l10 22 l-12 -4z', c2, 3)],
    ['ดาวหน้าผาก', () => flat('M80 40 l3 6 l7 1 l-5 5 l1 7 l-6 -3 l-6 3 l1 -7 l-5 -5 l7 -1z', '#ffd84d', 2.5)],
    ['แว่นกันลม', (c2) => flat('M48 56 Q80 48 112 56 L110 64 Q80 56 50 64Z', INK, 2) + `<circle cx="66" cy="54" r="8" fill="${c2}" stroke="${INK}" stroke-width="3"/><circle cx="94" cy="54" r="8" fill="${c2}" stroke="${INK}" stroke-width="3"/>`],
    ['ใบไม้', () => flat('M82 36 q14 -16 30 -10 q-10 14 -30 10z', '#58c26b', 3) + line('M84 36 q10 -6 24 -8', '#2b7a3b', 2)],
    ['ดอกไม้', () => flower(104, 40, 1)],
    ['กระดิ่ง', () => C(80, 104, 7, '#ffd84d', { hi: false }) + line('M76 106 h8', INK, 2)],
  ];
  const PALETTE = ['#ff9a8a', '#ffb86b', '#ffd66b', '#9be27a', '#6fd6c8', '#7cc4ff', '#a99cff', '#ff9ccf', '#c9a27a', '#e8e8f4', '#8fa3c7'];
  const ELS = ['fire', 'water', 'leaf', 'wind', 'light', 'volt', 'rock'];
  function cityGuardian(cityName) {
    const r = rng(cityName + '|ภูต');
    for (let i = 0; i < 5; i++) r();
    const baseName = pick(r, Object.keys(BASES)), base = BASES[baseName];
    const c = pick(r, PALETTE), el = pick(r, ELS), acc = pick(r, ACC), acc2 = pick(r, ACC.filter((a) => a !== acc)), stripes = r() < 0.4;
    const iris = EL[el][2];
    return {
      id: 'city:' + cityName, city: cityName, el, generated: true, acc: acc[0],
      names: [`${baseName}น้อยแห่ง${cityName}`, `${baseName}พิทักษ์${cityName}`, `เทพ${baseName}แห่ง${cityName}`],
      draw(st) {
        const cc = mix(c, [0.1, 0, -0.12][st]);
        return base.tail(cc) + legs(cc) + torso(cc, mix(cc, 0.55)) + arms(st, cc) + base.ears(cc) + head(cc)
          + (stripes ? line('M80 36 v10 M70 38 l2 9 M90 38 l-2 9', mix(cc, -0.4), 4) : '')
          + F(st, { iris, skin: cc, cute: base.mouth, cool: base.mouth === 'beak' ? 'beak' : 'fang', my: base.mouth === 'beak' ? 88 : 86 })
          + (st >= 1 ? acc[1](iris) : '') + (st === 2 ? (acc2[0] === 'ดาวหน้าผาก' ? crown(42, true) : acc2[1](iris)) : '');
      },
    };
  }

  G.GHOSTS = { EL, SPECIES, BOSSES, CITIES, cityGuardian, render };
})(window);
