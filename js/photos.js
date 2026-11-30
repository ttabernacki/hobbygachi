/* Hobbygachi — photo memories stored in IndexedDB (they're too big for localStorage). */
const Photos = (() => {
  let dbp = null;
  function db() {
    if (!dbp) dbp = new Promise((res, rej) => {
      const req = indexedDB.open('hobbygachi-photos', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('photos');
      req.onsuccess = () => res(req.result);
      req.onerror = () => rej(req.error);
    });
    return dbp;
  }
  async function tx(mode, fn) {
    const d = await db();
    return new Promise((res, rej) => {
      const t = d.transaction('photos', mode);
      const out = fn(t.objectStore('photos'));
      t.oncomplete = () => res(out && out.result);
      t.onerror = () => rej(t.error);
    });
  }
  // Shrink a picked image file to a JPEG data URL (max 900px on the long side).
  function shrink(file, max = 900) {
    return new Promise((res, rej) => {
      const img = new Image();
      img.onload = () => {
        const s = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(img.src);
        res(c.toDataURL('image/jpeg', 0.78));
      };
      img.onerror = rej;
      img.src = URL.createObjectURL(file);
    });
  }
  const cache = new Map();
  return {
    shrink,
    put: (id, dataUrl) => { cache.set(id, dataUrl); return tx('readwrite', s => s.put(dataUrl, id)); },
    get: async id => { if (cache.has(id)) return cache.get(id); const v = await tx('readonly', s => s.get(id)); if (v) cache.set(id, v); return v; },
    del: id => { cache.delete(id); return tx('readwrite', s => s.delete(id)); },
  };
})();
