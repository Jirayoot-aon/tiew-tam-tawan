/* Many more shops and places than OpenStreetMap alone. The heavy work is in shops-worker.js;
   this file only passes questions to it. Loaded before app.js. */
'use strict';
const Shops = (() => {
  let w = null, seq = 0;
  const wait = new Map();
  try {
    w = new Worker('shops-worker.js');
    w.onmessage = ({ data }) => {
      const p = wait.get(data.id);
      wait.delete(data.id);
      if (p) data.err ? p[1](new Error(data.err)) : p[0](data.r);
    };
    w.onerror = () => { w = null; wait.forEach((p) => p[1](new Error('worker'))); wait.clear(); };
  } catch { w = null; } // very old browser: the app falls back to the plain map
  const ask = (op, ...args) => new Promise((ok, no) => {
    if (!w) return no(new Error('worker'));
    wait.set(++seq, [ok, no]);
    w.postMessage({ id: seq, op, args });
  });
  maplibregl.addProtocol('shops', async ({ url }) => {
    const [, x, y] = url.replace('shops://', '').split('/').map(Number);
    return { data: await ask('tile', x, y) };
  });
  return {
    init: (cfg) => ask('init', cfg).catch(() => {}),
    detail: (r) => ask('detail', ...r.split('/').map(Number)),
    near: (...a) => ask('near', ...a),
    search: (...a) => ask('search', ...a),
    names: (list) => ask('names', list),
  };
})();
