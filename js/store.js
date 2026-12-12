/* Hobbygachi — durable saving on the phone.
 *
 * Two copies of every save:
 *   1. localStorage (instant, synchronous; what the game reads at boot)
 *   2. IndexedDB    (sturdier; survives if localStorage gets cleared)
 * Plus one automatic snapshot per day (last 14 days) in IndexedDB.
 * We also ask the browser to mark storage as "persistent" so it isn't
 * evicted when the phone is low on space.
 *
 * iPhone notes: an app added to the Home Screen keeps its own storage and
 * is exempt from Safari's 7-day cleanup. Safari tabs and the Home Screen
 * app do NOT share storage: use backup / save code to move between them. */
const Store = (() => {
  // Inside the iPhone app (Capacitor), saves also go to native app storage
  // (iOS UserDefaults), which iOS never clears the way it can clear web storage.
  const native = () => !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
  const prefs = () => (native() && window.Capacitor.Plugins && window.Capacitor.Plugins.Preferences) || null;
  const DB = 'hobbygachi-save', OS = 'kv', KEEP_SNAPS = 14;
  let dbp = null;
  function db() {
    if (dbp) return dbp;
    dbp = new Promise((res, rej) => {
      if (!('indexedDB' in window)) return rej(new Error('no idb'));
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(OS);
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    dbp.catch(() => { dbp = null; });
    return dbp;
  }
  async function idb(mode, fn) {
    const d = await db();
    return new Promise((res, rej) => {
      const tx = d.transaction(OS, mode);
      const out = fn(tx.objectStore(OS));
      tx.oncomplete = () => res(out && 'result' in out ? out.result : undefined);
      tx.onerror = () => rej(tx.error);
    });
  }
  const get = k => idb('readonly', s => s.get(k));
  const put = (k, v) => idb('readwrite', s => s.put(v, k));
  const del = k => idb('readwrite', s => s.delete(k));
  const keys = () => idb('readonly', s => s.getAllKeys());

  const status = { idb: false, persisted: false, native: false, lastIdbSave: 0, lastError: null };

  let pending = null, timer = null;
  function mirror(json) {
    pending = json;
    clearTimeout(timer);
    timer = setTimeout(flush, 400);
  }
  async function flush() {
    clearTimeout(timer);
    if (!pending) return;
    const json = pending; pending = null;
    const P = prefs();
    if (P) { try { await P.set({ key: 'state', value: json }); status.native = true; } catch (e) { status.lastError = String(e); } }
    try {
      await put('state', json);
      status.idb = true; status.lastIdbSave = Date.now();
      const day = new Date().toISOString().slice(0, 10);
      await put('snap-' + day, json);
      const snaps = (await keys()).filter(k => String(k).startsWith('snap-')).sort();
      for (const k of snaps.slice(0, Math.max(0, snaps.length - KEEP_SNAPS))) await del(k);
    } catch (e) { status.lastError = String(e); }
  }
  const savedAtOf = json => { try { return JSON.parse(json).savedAt || 0; } catch (e) { return -1; } };
  // Returns the newest backup copy (IndexedDB, or native storage in the app).
  async function loadIdb() {
    let a = null, b = null;
    try { a = await get('state'); status.idb = true; } catch (e) { status.lastError = String(e); }
    const P = prefs();
    if (P) { try { b = (await P.get({ key: 'state' })).value; status.native = true; } catch (e) { status.lastError = String(e); } }
    if (a && b) return savedAtOf(b) > savedAtOf(a) ? b : a;
    return a || b || null;
  }
  async function snapshots() {
    try {
      const ks = (await keys()).filter(k => String(k).startsWith('snap-')).sort().reverse();
      const out = [];
      for (const k of ks) {
        const json = await get(k);
        let info = {};
        try { const st = JSON.parse(json); info = { creatures: (st.creatures || []).length, sessions: (st.sessions || []).length, savedAt: st.savedAt || 0 }; } catch (e) { /* skip */ }
        out.push({ key: k, day: String(k).slice(5), json, ...info });
      }
      return out;
    } catch (e) { return []; }
  }
  async function persist() {
    if (native()) { status.persisted = true; return true; }
    try {
      if (navigator.storage && navigator.storage.persisted) {
        status.persisted = await navigator.storage.persisted();
        if (!status.persisted && navigator.storage.persist) status.persisted = await navigator.storage.persist();
      }
    } catch (e) { /* not supported */ }
    return status.persisted;
  }
  const standalone = () => native() || (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  return { mirror, flush, loadIdb, snapshots, persist, status, standalone, isIOS, native };
})();
