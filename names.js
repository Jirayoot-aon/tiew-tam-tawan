/* PlaceNames — the same place in Thai, English or the language of its country. Free sources, no key:
   the map tiles (OpenStreetMap, through shops-worker.js), Wikidata, and for the few names nobody has written down yet the free
   MyMemory translation service. What was found is remembered on the phone. Loaded after app.js, before poster.js and plan.js. */
'use strict';
const PlaceNames = (() => {
  const LANG = { JP: 'ja', KR: 'ko', KP: 'ko', CN: 'zh', TW: 'zh', HK: 'zh', MO: 'zh', VN: 'vi', TH: 'th', LA: 'lo', KH: 'km', MM: 'my', ID: 'id', MY: 'ms', IN: 'hi', NP: 'ne', LK: 'si', BD: 'bn', MN: 'mn', KZ: 'kk',
    FR: 'fr', MC: 'fr', DE: 'de', AT: 'de', CH: 'de', LI: 'de', LU: 'fr', BE: 'nl', NL: 'nl', IT: 'it', VA: 'it', SM: 'it', ES: 'es', AD: 'ca', PT: 'pt', GR: 'el', CY: 'el', CZ: 'cs', SK: 'sk', PL: 'pl', HU: 'hu', RO: 'ro', BG: 'bg', HR: 'hr', SI: 'sl', RS: 'sr', BA: 'bs', ME: 'sr', MK: 'mk', AL: 'sq',
    TR: 'tr', RU: 'ru', UA: 'uk', BY: 'be', GE: 'ka', AM: 'hy', AZ: 'az', SE: 'sv', NO: 'no', FI: 'fi', DK: 'da', IS: 'is', EE: 'et', LV: 'lv', LT: 'lt', IL: 'he', AE: 'ar', SA: 'ar', QA: 'ar', OM: 'ar', JO: 'ar', EG: 'ar', MA: 'ar', TN: 'ar', IR: 'fa', PK: 'ur',
    BR: 'pt', MX: 'es', AR: 'es', CL: 'es', PE: 'es', CO: 'es', CU: 'es', BO: 'es', EC: 'es', CR: 'es' };
  const langOf = (cc) => (cc ? LANG[cc] || 'en' : '');
  const THAI = /\p{Script=Thai}/u, OTHER = /(?=\p{L})[^\p{Script=Latin}\p{Script=Thai}\u02b0-\u02ff]/u; // OTHER: a letter most of us cannot read
  const SCRIPT = { ja: /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u, zh: /\p{Script=Han}/u, ko: /\p{Script=Hangul}/u, th: THAI, ru: /\p{Script=Cyrillic}/u, uk: /\p{Script=Cyrillic}/u, bg: /\p{Script=Cyrillic}/u, sr: /\p{Script=Cyrillic}/u, mk: /\p{Script=Cyrillic}/u, be: /\p{Script=Cyrillic}/u, mn: /\p{Script=Cyrillic}/u, kk: /\p{Script=Cyrillic}/u,
    el: /\p{Script=Greek}/u, he: /\p{Script=Hebrew}/u, ar: /\p{Script=Arabic}/u, fa: /\p{Script=Arabic}/u, ur: /\p{Script=Arabic}/u, lo: /\p{Script=Lao}/u, km: /\p{Script=Khmer}/u, my: /\p{Script=Myanmar}/u, ka: /\p{Script=Georgian}/u, hy: /\p{Script=Armenian}/u, hi: /\p{Script=Devanagari}/u, ne: /\p{Script=Devanagari}/u, bn: /\p{Script=Bengali}/u, si: /\p{Script=Sinhala}/u };
  const same = (s) => (s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, '');
  const reads = (s, lang) => (lang === 'th' ? THAI.test(s) && !OTHER.test(s) : lang === 'en' ? !!s && !THAI.test(s) && !OTHER.test(s) : false);
  const written = (s) => (OTHER.test(s) ? Object.keys(SCRIPT).find((l) => l !== 'th' && SCRIPT[l].test(s)) || '' : THAI.test(s) ? 'th' : 'en'); // which language a name is probably in

  /* ---------------- what is already known ---------------- */
  const STORE = 'place-names';
  let known = {};
  try { known = JSON.parse(localStorage.getItem(STORE)) || {}; } catch { /* broken or blocked: start again */ }
  const keyOf = (x) => `${x.kind[0]}|${x.name}|${x.lat.toFixed(2)},${x.lng.toFixed(2)}`;
  function remember() {
    const k = Object.keys(known);
    for (const old of k.slice(0, Math.max(0, k.length - 400))) delete known[old];
    try { localStorage.setItem(STORE, JSON.stringify(known)); } catch { /* full: only for now */ }
  }
  async function pool(list, n, fn) {
    let i = 0;
    await Promise.all(Array.from({ length: Math.min(n, list.length) }, async () => { while (i < list.length) await fn(list[i++]); }));
  }

  /* ---------------- Wikidata: found by name, believed only when it is in the right spot ---------------- */
  const wiki = (p) => fetchJSON(`https://www.wikidata.org/w/api.php?${new URLSearchParams({ format: 'json', formatversion: 2, origin: '*', ...p })}`, undefined, 9000);
  async function fromWikidata(list) {
    const cand = new Map();
    await pool(list, 5, async (x) => {
      const name = x.alias || x.name, w = written(name), langs = [...new Set(w === 'en' ? ['en', langOf(x.cc) || 'en'] : [w === 'zh' || w === 'ja' ? (langOf(x.cc) === 'zh' ? 'zh' : 'ja') : w || langOf(x.cc) || 'en'])];
      try {
        const got = await Promise.all(langs.map((language) => wiki({ action: 'wbsearchentities', search: name, language, uselang: 'en', type: 'item', limit: 7 })));
        cand.set(x, [...new Set(got.flatMap((j) => (j.search || []).filter((s) => same(s.match?.text) === same(name) || same(s.label) === same(name)).map((s) => s.id)))]);
      } catch { x.failed = true; }
    });
    const ids = [...new Set([...cand.values()].flat())], at = {}, names = {}, parts = [];
    for (let i = 0; i < ids.length; i += 50) parts.push(ids.slice(i, i + 50).join('|'));
    const langs = [...new Set(['th', 'en', 'mul', ...list.map((x) => langOf(x.cc)).filter(Boolean)])].join('|');
    try {
      await Promise.all(parts.flatMap((p) => [
        wiki({ action: 'query', prop: 'coordinates', titles: p, colimit: 'max' }).then((j) => { for (const q of j.query?.pages || []) if (q.coordinates?.[0]) at[q.title] = q.coordinates[0]; }),
        wiki({ action: 'wbgetentities', ids: p, props: 'labels', languages: langs }).then((j) => { for (const [id, e] of Object.entries(j.entities || {})) names[id] = e.labels || {}; }),
      ]));
      const lost = ids.filter((id) => !at[id]); // the search index misses the position of some towns, their own page has it
      if (lost.length) await Promise.all(Array.from({ length: Math.ceil(lost.length / 50) }, (_, i) => wiki({ action: 'wbgetentities', ids: lost.slice(i * 50, i * 50 + 50).join('|'), props: 'claims' }).then((j) => {
        for (const [id, e] of Object.entries(j.entities || {})) { const v = e.claims?.P625?.[0]?.mainsnak?.datavalue?.value; if (v) at[id] = { lat: v.latitude, lon: v.longitude }; }
      })));
    } catch { for (const x of cand.keys()) x.failed = true; }
    for (const [x, l] of cand) {
      const far = { city: 6e4, near: 4e4, stay: 4e4 }[x.kind] || 3000;
      const best = l.filter((id) => at[id] && names[id]).map((id) => ({ id, m: distM(x.lat, x.lng, at[id].lat, at[id].lon), exact: Object.values(names[id]).some((v) => same(v.value) === same(x.alias || x.name)) }))
        .filter((q) => q.m < far).sort((a, b) => b.exact - a.exact || a.m - b.m)[0];
      if (!best) continue;
      const n = names[best.id], lo = langOf(x.cc);
      x.wd = { q: best.id, th: n.th?.value, en: (n.en || n.mul)?.value, lo: n[lo]?.value };
    }
  }

  /* ---------------- MyMemory: a machine's guess, only for names no map or encyclopedia has in that language ---------------- */
  async function translate(s, from, to) {
    const code = (l) => (l === 'zh' ? 'zh-CN' : l);
    const j = await fetchJSON(`https://api.mymemory.translated.net/get?${new URLSearchParams({ q: s.slice(0, 200), langpair: `${code(from)}|${code(to)}` })}`, undefined, 9000);
    if (+j.responseStatus !== 200) throw new Error('translate');
    const t = (new DOMParser().parseFromString(j.responseData?.translatedText || '', 'text/html').body.textContent || '').replace(/\s+/g, ' ').trim().replace(/[.。]+$/, '');
    return !t || t.length > 90 || /mymemory|invalid|query length/i.test(t) || OTHER.test(t) || (to === 'en' && THAI.test(t)) ? '' : t;
  }

  /* ---------------- the question from outside ----------------
     list: [{ kind: 'place' | 'city' | 'near' (only roughly there) | 'stay' (a hotel, also roughly), name, lat, lng, cc }], lang: 'th' | 'en' | 'lo' (the country's own)
     → { of(kind, name): the name to show, miss: how many are still in letters we cannot read } */
  const tidy = (s) => (s && s === s.toLowerCase() && !THAI.test(s) && !OTHER.test(s) ? s.replace(/(^|[\s(/-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()) : s);
  function pick(x, k, lang) {
    if (lang === 'lo') { const w = SCRIPT[langOf(x.cc)]; return w?.test(x.name) ? x.name : k.lo || x.name; }
    if (reads(x.name, lang)) return x.name; // written that way by the owner already
    if (lang === 'en') return tidy(k.en) || k.ten || x.name;
    if (k.th || (x.kind === 'stay' && !OTHER.test(x.name))) return k.th || x.name;
    return k.tth || tidy(k.en) || k.ten || x.name;
  }
  const readable = (x, k, lang) => { const s = pick(x, k, lang); return lang === 'lo' || x.kind === 'stay' || (lang === 'en' ? reads(s, 'en') : !OTHER.test(s)); };
  const enough = (x, k, lang) => (x.kind === 'stay' ? !OTHER.test(x.name) : lang === 'th' ? reads(x.name, 'th') || !!(k.th || k.tth) : readable(x, k, lang)); // a guessed hotel name could send somebody to the wrong door: as booked
  async function get(raw, lang, tell = () => {}, gone = () => false) {
    const list = [], seen = new Map();
    for (const r of raw) if (r.name && Number.isFinite(r.lat) && !seen.has(`${r.kind}|${r.name}`)) { const x = { ...r, key: '' }; x.key = keyOf(x); seen.set(`${r.kind}|${r.name}`, x); list.push(x); }
    const ask = list.filter((x) => !known[x.key] && (x.kind === 'city' || !(lang !== 'lo' && reads(x.name, lang)))); // towns always: two spellings of one town must become one
    if (ask.length && navigator.onLine !== false) {
      tell(.1);
      const tilesOf = (l) => Promise.race([Shops.names(l.map((x) => ({ name: x.alias || x.name, lat: x.lat, lng: x.lng, lang: langOf(x.cc) }))).catch(() => null), new Promise((r) => { setTimeout(r, 12000, null); })]);
      const look = async (l) => {
        const spots = l.filter((x) => x.kind === 'place'), [t] = await Promise.all([spots.length ? tilesOf(spots) : [], fromWikidata(l)]);
        spots.forEach((x, i) => { if (t) x.osm = t[i]; else x.failed = true; });
      };
      await look(ask);
      // typed in Thai for a place abroad: no source knows that spelling, its English translation often does
      const thai = ask.filter((x) => !x.wd && !x.osm && !x.failed && x.kind !== 'stay' && written(x.name) === 'th' && langOf(x.cc) !== 'th');
      if (thai.length && !gone()) {
        await pool(thai, 4, async (x) => { try { x.alias = await translate(x.name, 'th', 'en'); } catch { x.failed = true; } });
        const l = thai.filter((x) => x.alias);
        if (l.length) await look(l);
      }
      if (gone()) return null;
      for (const x of ask) {
        const a = x.osm || {}, b = x.wd || {}, k = {};
        for (const l of ['th', 'en', 'lo']) if (a[l] || b[l]) k[l] = a[l] || b[l];
        if (b.q) k.q = b.q;
        if (x.alias) k.ten = x.alias;
        x.now = k;
        if (!x.failed) known[x.key] = k;
      }
    }
    const kOf = (x) => known[x.key] || x.now || (x.now = {});
    const todo = lang === 'lo' || navigator.onLine === false ? [] : list.filter((x) => !enough(x, kOf(x), lang)).slice(0, 60);
    let done = 0;
    await pool(todo, 4, async (x) => {
      if (gone()) return;
      const k = kOf(x), lo = langOf(x.cc), latin = reads(x.name, 'en') ? x.name : k.en, src = lang === 'th' && latin ? [latin, 'en'] : k.lo && SCRIPT[lo]?.test(k.lo) ? [k.lo, lo] : [x.name, written(x.name) === 'ja' && lo === 'zh' ? 'zh' : written(x.name) || lo]; // from the country's own name when there is one
      if (src[1] && src[1] !== lang) try { const s = await translate(...src, lang); if (s) k[`t${lang}`] = s; else if (lang === 'th' && src[1] !== 'en') { const e = await translate(...src, 'en'); if (e) k.ten = e; } } catch { /* no connection or enough for today: the name stays as it is */ }
      tell(.5 + (.5 * ++done) / todo.length);
    });
    if (gone()) return null;
    if (ask.length || todo.length) remember();
    // one town, one spelling: the owner's own when it is in the right language
    const out = new Map(list.map((x) => [`${x.kind}|${x.name}`, pick(x, kOf(x), lang)])), town = new Map();
    for (const x of list) { const q = x.kind === 'city' && kOf(x).q; if (q && (!town.has(q) || (reads(x.name, lang) && !town.get(q).own))) town.set(q, { s: out.get(`city|${x.name}`), own: reads(x.name, lang) }); }
    for (const x of list) { const q = x.kind === 'city' && kOf(x).q; if (q) out.set(`city|${x.name}`, town.get(q).s); }
    return { of: (kind, name) => out.get(`${kind}|${name}`) || name, miss: lang === 'lo' ? 0 : list.filter((x) => !readable(x, kOf(x), lang)).length };
  }
  const now = (x, lang) => (x.name && Number.isFinite(x.lat) ? pick(x, known[keyOf(x)] || {}, lang) : x.name); // at once, from what was found before
  const readableOnly = (s) => !OTHER.test(s || '');
  /* where are the towns with these names? One list per name, every town in the world that is called that. */
  async function towns(names) {
    const forms = (n) => [...new Set([n, n.replace(/^(จังหวัด|อำเภอ|เขต|เมือง|ตำบล|นคร)\s*/, ''), n.replace(/[\s-]+(district|ward|prefecture|city|province|gun|ku|shi|cho|machi|town)$/i, '')])].filter((x) => x.length > 1);
    const found = await Promise.all(names.slice(0, 4).map(async (n) => {
      const got = await Promise.all(forms(n).map((search) => wiki({ action: 'wbsearchentities', search, language: written(search) || 'en', uselang: 'en', type: 'item', limit: 12 }).then((j) => (j.search || []).filter((s) => same(s.match?.text) === same(search) || same(s.label) === same(search)))));
      const all = got.flat(), real = all.filter((s) => /\b(town|city|village|ward|district|municipality|prefecture|province|county|capital|settlement|commune|borough|subprefecture|human settlement|region|state)\b/i.test(s.description || '') && !/station|school|line|clan|domain|castle|surname|dissolved|former/i.test(s.description || ''));
      return new Map((real.length ? real : all).map((s) => [s.id, s.label || n])); // a mountain or a station of the same name only when there is no town
    }));
    const ids = [...new Set(found.flatMap((m) => [...m.keys()]))].slice(0, 50), at = {};
    if (ids.length) {
      const j = await wiki({ action: 'wbgetentities', ids: ids.join('|'), props: 'claims|labels', languages: 'th' });
      for (const [id, e] of Object.entries(j.entities || {})) { const v = e.claims?.P625?.[0]?.mainsnak?.datavalue?.value; if (v) at[id] = { lat: v.latitude, lng: v.longitude, th: e.labels?.th?.value }; }
    }
    return found.map((m) => [...m].filter(([id]) => at[id]).map(([id, name]) => ({ lat: at[id].lat, lng: at[id].lng, name: at[id].th || name })));
  }
  const label = (lang) => { try { return new Intl.DisplayNames([lang], { type: 'language' }).of(lang); } catch { return ''; } };
  return { get, now, towns, langOf, label, readableOnly };
})();
