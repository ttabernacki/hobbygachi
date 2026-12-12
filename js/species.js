/* Hobbygachi — species art for Lydia's six featured hobbies.
 * Same 32×32 grid and stage sizes as the generic creature, but every
 * species has its own silhouette, colors and per-stage evolution. */

// ---------- mask helpers ----------
function spInside(body, x, y) { return y >= 0 && y < 32 && x >= 0 && x < 32 && !!body[y][x]; }
function fillProfile(body, top, bottom, half, tag = 'b', cx = 16) {
  for (let y = Math.max(0, top); y <= Math.min(31, bottom); y++) {
    const t = (y + 0.5 - top) / (bottom + 1 - top);
    const hw = half(t);
    if (!(hw > 0)) continue;
    for (let x = 0; x < 32; x++) if (Math.abs(x + 0.5 - cx) <= hw) body[y][x] = tag;
  }
}
function fillBlob(body, cx, cy, rx, ry, tag, p = 2, onlyEmpty = true) {
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    const nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - cy) / ry;
    if (Math.pow(Math.abs(nx), p) + Math.pow(Math.abs(ny), p) <= 1 && (!onlyEmpty || !body[y][x])) body[y][x] = tag;
  }
}
function setEmpty(body, x, y, tag) { if (y >= 0 && y < 32 && x >= 0 && x < 32 && !body[y][x]) body[y][x] = tag; }
function addFeet(body, k, tag = 'f') {
  const off = Math.round(k.rx * 0.5);
  for (const fx of [15 - off, 16 + off]) {
    for (let dx = -1; dx <= 1; dx++) body[30][fx + dx] = tag;
    if (!body[29][fx]) body[29][fx] = tag;
  }
}
// Pointy ears / tufts that lean outward.
function addEars(body, k, h, hb, tag, lean = 0.3, spread = 0.55) {
  const off = k.rx * spread;
  for (const s of [-1, 1]) {
    const ex = 16 + s * off;
    let base = k.top;
    const col = Math.floor(ex);
    for (let y = 0; y < 32; y++) if (body[y][col]) { base = y; break; }
    for (let i = 0; i <= h; i++) {
      const y = base + 1 - i, half = hb * (1 - i / (h + 1)), c = ex + s * i * lean;
      for (let x = 0; x < 32; x++) if (Math.abs(x + 0.5 - c) <= half + 0.25) setEmpty(body, x, y, tag);
    }
  }
}
function eyeCenters(k, stage) {
  const d = Math.round(k.rx * 0.42), big = stage >= 2;
  return big ? [15 - d, 17 + d] : [15.5 - d, 16.5 + d];
}
function shadeKind(k, x, y) {
  const nx = (x + 0.5 - k.cx) / k.rx, ny = (y + 0.5 - k.cy) / k.ry;
  if (nx * 0.45 + ny * 0.85 > 0.62) return 's';
  if ((nx + 0.42) ** 2 + (ny + 0.5) ** 2 < 0.05) return 'h';
  return 'm';
}
function hash2(x, y, s = 0) { let h = (x * 374761393 + y * 668265263 + s * 2147483647) >>> 0; h = (h ^ (h >>> 13)) * 1274126177 >>> 0; return (h & 1023) / 1023; }
function sparkle(g, x, y) { gset(g, x, y, PX.gold); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) gset(g, x + dx, y + dy, '#fff3b0'); }

// ---------- face ----------
function drawFace2(g, k, expr, stage, opt = {}) {
  const d = Math.round(k.rx * 0.42);
  const ey = k.faceY != null ? k.faceY : Math.round(k.cy - k.ry * 0.12);
  const big = stage >= 2;
  const L = big ? [15 - d - 1, 15 - d] : [15 - d];
  const R = big ? [16 + d, 16 + d + 1] : [16 + d];
  const eyes = [L, R], E = PX.eye;
  if (expr === 'thrilled') {
    eyes.forEach(cols => {
      const a = cols[0] - (big ? 0 : 1), b = cols[cols.length - 1] + (big ? 0 : 1);
      gset(g, a, ey + 1, E); gset(g, b, ey + 1, E);
      for (let x = a + 1; x < b; x++) gset(g, x, ey, E);
      if (a + 1 === b) gset(g, a, ey, E);
    });
  } else if (expr === 'sleepy' || expr === 'blink') {
    eyes.forEach(cols => cols.forEach(x => gset(g, x, ey + 1, E)));
  } else {
    eyes.forEach(cols => {
      cols.forEach(x => { gset(g, x, ey, E); gset(g, x, ey + 1, E); });
      if (big) gset(g, cols[0], ey, PX.white);
    });
  }
  if (expr === 'sad') gset(g, R[R.length - 1], ey + 2, PX.tear);
  if (!opt.noCheeks) {
    const cy = ey + 2, cc = opt.cheek || PX.cheek;
    gset(g, L[0] - 1, cy, cc); gset(g, R[R.length - 1] + 1, cy, cc);
  }
  const my = ey + 3;
  if (opt.beak === 'owl') {
    const o = '#f4a340', od = '#c97a20';
    gset(g, 15, ey + 1, o); gset(g, 16, ey + 1, o); gset(g, 15, ey + 2, od); gset(g, 16, ey + 2, od);
    if (expr === 'thrilled') { gset(g, 15, ey + 3, '#c2455e'); gset(g, 16, ey + 3, '#c2455e'); }
  } else if (opt.beak === 'parrot') {
    const c = '#fff1d6', cs = '#e2cba4', lo = '#3a2433';
    gset(g, 15, ey + 1, c); gset(g, 16, ey + 1, c);
    gset(g, 14, ey + 2, c); gset(g, 15, ey + 2, c); gset(g, 16, ey + 2, cs); gset(g, 17, ey + 2, cs);
    gset(g, 16, ey + 3, cs);
    if (expr === 'thrilled') { gset(g, 15, ey + 3, '#ff8fa8'); gset(g, 14, ey + 3, lo); gset(g, 15, ey + 4, lo); gset(g, 16, ey + 4, lo); }
    else if (expr === 'sad') { gset(g, 15, ey + 3, lo); }
    else { gset(g, 15, ey + 3, lo); gset(g, 14, ey + 3, lo); }
  } else {
    const mc = E;
    if (expr === 'thrilled') {
      gset(g, 14, my, mc); gset(g, 17, my, mc); gset(g, 15, my, PX.mouth); gset(g, 16, my, PX.mouth); gset(g, 15, my + 1, mc); gset(g, 16, my + 1, mc);
    } else if (expr === 'happy' || expr === 'blink') {
      gset(g, 14, my, mc); gset(g, 15, my + 1, mc); gset(g, 16, my + 1, mc); gset(g, 17, my, mc);
    } else if (expr === 'sad') {
      gset(g, 14, my + 1, mc); gset(g, 15, my, mc); gset(g, 16, my, mc); gset(g, 17, my + 1, mc);
    } else { gset(g, 15, my, mc); gset(g, 16, my, mc); }
  }
  return { ey, L, R };
}

// ---------- shared pipeline ----------
function buildSpecies(spec, stage, expr, hat) {
  const g = makeGrid(32, 32);
  const k = spec.shape(stage);
  const P = spec.colors(stage);
  const inside = (x, y) => spInside(k.body, x, y);
  if (spec.behind) spec.behind(g, stage, k, P);
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    const t = k.body[y][x];
    if (t) g[y][x] = spec.paint(x, y, t, k, P, stage);
  }
  const shellOn = stage === 0;
  if (shellOn) {
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
      if (k.body[y][x] !== 'b') continue;
      const edge = k.cy + k.ry * 0.62 + ((x % 3 === 0) ? -1 : (x % 3 === 1 ? 0 : 1));
      if (y >= edge) g[y][x] = y >= k.cy + k.ry * 0.88 ? '#eadcc4' : '#fff6e6';
    }
  }
  const outline = P.outline;
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    if (k.body[y][x]) continue;
    if (inside(x - 1, y) || inside(x + 1, y) || inside(x, y - 1) || inside(x, y + 1)) g[y][x] = spec.outlineAt ? spec.outlineAt(x, y, g, k, P) : outline;
  }
  if (shellOn) {
    for (let x = 0; x < 32; x++) for (let y = 1; y < 32; y++) {
      const above = g[y - 1][x];
      if (g[y][x] === '#fff6e6' && above && above !== '#fff6e6' && k.body[y - 1][x]) g[y - 1][x] = '#d8c6a8';
    }
  }
  k.face = drawFace2(g, k, expr, stage, spec.face ? spec.face(stage) : {});
  if (spec.front) spec.front(g, stage, k, P, expr);
  if (stage === 4) for (const [x, y] of [[3, 12], [28, 9], [5, 22], [27, 20]]) if (!k.body[y][x] && !g[y][x]) sparkle(g, x, y);
  if (hat) drawHat(g, hat, k.top);
  return g;
}

const SPECIES = {};

// ======================================================================
// Strumbun — guitar-pick fox kit
// ======================================================================
SPECIES.guitar = {
  shape(stage) {
    const { rx, ry } = STAGE_SHAPES[stage];
    const bottom = stage >= 2 ? 29 : 30, top = Math.round(bottom - 2 * ry) + 1;
    const body = makeGrid(32, 32);
    fillProfile(body, top, bottom, t => rx * (1.02 - 0.4 * Math.pow(t, 1.6)) * Math.sqrt(Math.max(0, 1 - Math.pow((t - 0.5) / 0.5, 6))));
    const k = { body, cx: 16, cy: (top + bottom) / 2, rx, ry: (bottom - top) / 2, top, bottom };
    k.faceY = Math.round(k.cy - k.ry * 0.18);
    if (stage >= 1) addEars(body, k, 1 + stage, stage >= 3 ? 2.2 : 1.7, 'e', 0.35, 0.58);
    if (stage >= 2) {
      const tx = 16 - rx - 1.2 - (stage - 2) * 0.4, ty = bottom - 4.5;
      fillBlob(body, tx, ty, 2.4 + (stage - 2) * 0.5, 4 + (stage - 2) * 0.4, 'T', 2);
      for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) if (body[y][x] === 'T' && y < ty - 2) body[y][x] = 'w';
      addFeet(body, k);
    }
    return k;
  },
  colors(stage) {
    return { main: '#ffa25c', shade: '#e07a3a', hi: '#ffd7b0', cream: '#fff1e0', inner: '#ffc7b8', outline: mix('#e07a3a', '#3a2433', 0.72) };
  },
  paint(x, y, t, k, P, stage) {
    if (t === 'f') return P.shade;
    if (t === 'w') return P.cream;
    if (t === 'T') return y > k.bottom - 4 ? P.shade : P.main;
    if (t === 'e') {
      const left = x < 16;
      const inner = spInside(k.body, x + (left ? 1 : -1), y) && spInside(k.body, x + (left ? -1 : 1), y) && k.body[y + 1] && k.body[y + 1][x] === 'e';
      return inner ? P.inner : P.main;
    }
    const nx = (x + 0.5 - k.cx) / k.rx, ny = (y + 0.5 - k.cy) / k.ry;
    // muzzle + chest
    if (stage >= 1 && ((nx / 0.32) ** 2 + ((y + 0.5 - (k.faceY + 3.2)) / 1.9) ** 2 < 1)) return P.cream;
    if (stage >= 1 && (nx / 0.42) ** 2 + ((ny - 0.62) / 0.4) ** 2 < 1) return P.cream;
    const s = shadeKind(k, x, y);
    return s === 's' ? P.shade : s === 'h' ? P.hi : P.main;
  },
  front(g, stage, k) {
    const O = ACC_O;
    if (stage === 1) stamp(g, ['..oo', '..ok', '..o.', 'ooo.', 'okk.', 'ooo.'].map(r => r.replace(/o/g, 'k')), 23, k.top - 1, { k: '#7a4a2c' });
    if (stage === 2) stamp(g, ['..o..', '.oko.', '.oko.', '.oko.', 'obbbo', 'obkbo', 'obbbo', '.ooo.'], 25, 17, { o: O, b: '#f0c27a', k: '#5a3420' });
    if (stage >= 3) {
      const gold = stage === 4;
      stamp(g, ['..oo...', '..oko..', '..oko..', '..oko..', '..oko..', '.obbbo.', 'obbbbbo', 'obkkbbo', 'obkkbbo', 'obbbbbo', '.obbbo.', '..ooo..'],
        25, 14, { o: gold ? '#8a5a10' : O, b: gold ? '#ffd24a' : '#d98a45', k: gold ? '#b07a12' : '#5a3420' });
    }
  },
};

// ======================================================================
// Bookwyrm — little book dragon
// ======================================================================
SPECIES.reading = {
  shape(stage) {
    const { rx, ry } = STAGE_SHAPES[stage];
    const bottom = stage >= 2 ? 29 : 30, cy = bottom - ry;
    const body = makeGrid(32, 32);
    fillBlob(body, 16, cy, rx, ry, 'b', 2.4, false);
    let top = 32; for (let y = 0; y < 32; y++) if (body[y][15]) { top = y; break; }
    const k = { body, cx: 16, cy, rx, ry, top, bottom };
    if (stage >= 1) {
      const hx = Math.round(rx * 0.42), h = stage >= 4 ? 4 : stage >= 2 ? 3 : 2;
      for (const s of [-1, 1]) {
        const x0 = s < 0 ? 15 - hx : 16 + hx;
        let base = top; for (let y = 0; y < 32; y++) if (body[y][x0]) { base = y; break; }
        for (let i = 1; i <= h; i++) { setEmpty(body, x0 + s * Math.floor(i / 2), base - i, 'h'); if (i === 1) setEmpty(body, x0 - s, base - 1, 'h'); }
      }
    }
    if (stage >= 2) {
      // wings
      const W = 3 + stage - 1, wy = Math.round(cy - ry * 0.55);
      for (const s of [-1, 1]) {
        const xe = s < 0 ? Math.floor(16 - rx) + 1 : Math.ceil(16 + rx) - 2;
        for (let dx = 1; dx <= W; dx++) {
          const x = xe + s * dx, t0 = wy - Math.round(dx * 0.6), t1 = wy + Math.round((W - dx) * 0.9) + 1 + (dx % 2);
          for (let y = t0; y <= t1; y++) setEmpty(body, x, y, dx % 2 === 0 && y > t0 ? 'W' : 'w');
        }
      }
      // tail with ribbon bookmark
      const L = 3 + stage;
      let tx = 0, ty = 0;
      for (let i = 0; i < L; i++) {
        tx = Math.floor(16 - rx) - i + 1; ty = bottom - 1 - Math.floor(i * 0.55);
        setEmpty(body, tx, ty, 't'); if (i < L - 2) setEmpty(body, tx, ty + 1, 't');
      }
      k.tail = [tx, ty];
      addFeet(body, k);
    }
    return k;
  },
  colors() { return { main: '#b9a3f0', shade: '#8f78d6', hi: '#e9e0ff', belly: '#fff0c2', bellyLine: '#f0d48a', horn: '#fff1d0', wing: '#a58fe6', rib: '#7c64c4', outline: mix('#8f78d6', '#3a2433', 0.72) }; },
  paint(x, y, t, k, P, stage) {
    if (t === 'f' || t === 't') return P.shade;
    if (t === 'h') return P.horn;
    if (t === 'w') return P.wing;
    if (t === 'W') return P.rib;
    const nx = (x + 0.5 - k.cx) / k.rx, ny = (y + 0.5 - k.cy) / k.ry;
    if (stage >= 1 && (nx / 0.48) ** 2 + ((ny - 0.5) / 0.48) ** 2 < 1) return (y % 2 === 0) ? P.bellyLine : P.belly;
    const s = shadeKind(k, x, y);
    return s === 's' ? P.shade : s === 'h' ? P.hi : P.main;
  },
  front(g, stage, k) {
    if (k.tail) { const [tx, ty] = k.tail; const rb = '#e8506e'; for (let i = 1; i <= 3; i++) gset(g, tx, ty + i, rb); gset(g, tx - 1, ty + 4, rb); gset(g, tx + 1, ty + 4, rb); }
    if (stage >= 3) {
      const fc = '#7a4a8a', i = k.face;
      for (const cols of [i.L, i.R]) {
        const a = cols[0] - 1, b = cols[cols.length - 1] + 1;
        for (let x = a; x <= b; x++) { gset(g, x, i.ey - 1, fc); gset(g, x, i.ey + 2, fc); }
        for (let y = i.ey - 1; y <= i.ey + 2; y++) { gset(g, a, y, fc); gset(g, b, y, fc); }
      }
      for (let x = i.L[i.L.length - 1] + 2; x <= i.R[0] - 2; x++) gset(g, x, i.ey, fc);
    }
    if (stage === 3) stamp(g, ['ooooo', 'orrro', 'oryro', 'orrwo', 'orrwo', 'ooooo'], 24, 21, { o: ACC_O, r: '#5bb3a0', y: '#ffd24a', w: '#fff8ec' });
    if (stage === 4) stamp(g, ['.oooooo', '.orrrro', 'oooooo.', 'obbbbbo', 'ooooooo', '.oyyyyo', '.oooooo'], 24, 23,
      { o: ACC_O, r: '#e8506e', b: '#5bb3a0', y: '#ffd24a' });
  },
};

// ======================================================================
// Clayling — lump → pinch pot → bisque mug → celadon vase → kintsugi
// ======================================================================
SPECIES.ceramics = {
  shape(stage) {
    const { rx, ry } = STAGE_SHAPES[stage];
    const bottom = stage >= 2 ? 29 : 30;
    const body = makeGrid(32, 32);
    let top, k;
    if (stage === 0) {
      top = Math.round(bottom - 2 * ry) + 1;
      fillProfile(body, top, bottom, t => rx * Math.sqrt(Math.max(0, 1 - ((t - 0.55) / 0.55) ** 2)) * (1 + 0.07 * Math.sin(t * 13)));
    } else if (stage === 1) {
      top = Math.round(bottom - 1.8 * ry) + 1;
      fillProfile(body, top, bottom, t => rx * (t < 0.12 ? 0.94 : Math.sqrt(Math.max(0, 1 - Math.pow((t - 0.12) / 0.9, 2.4)))));
    } else if (stage === 2) {
      top = Math.round(bottom - 2 * ry) + 1;
      const w = rx * 0.8;
      fillProfile(body, top, bottom, t => t > 0.9 ? w - 1 : w);
      // handle: a loop on the right
      const hx = Math.floor(16 + w), hy0 = top + 3, hy1 = bottom - 4;
      for (let y = hy0; y <= hy1; y++) for (let x = hx; x <= hx + 3; x++) {
        const ring = y === hy0 || y === hy1 || x === hx + 3 || x === hx;
        if (ring && !(x === hx + 3 && (y === hy0 || y === hy1))) setEmpty(body, x, y, 'H');
      }
    } else {
      top = Math.round(bottom - 2.15 * ry) + 1;
      fillProfile(body, top, bottom, t => {
        if (t < 0.1) return rx * 0.55;
        const neck = rx * 0.36, belly = rx * Math.sqrt(Math.max(0, 1 - ((t - 0.63) / 0.43) ** 2));
        return t > 0.95 ? rx * 0.55 : Math.max(neck, belly);
      });
    }
    k = { body, cx: 16, top, bottom, rx, cy: (top + bottom) / 2, ry: (bottom - top) / 2 };
    if (stage === 1) k.faceY = Math.round(top + (bottom - top) * 0.38);
    else if (stage === 2) k.faceY = Math.round(top + (bottom - top) * 0.36);
    else if (stage >= 3) { k.faceY = Math.round(top + (bottom - top) * 0.55); k.cy = top + (bottom - top) * 0.62; k.ry = (bottom - top) * 0.4; }
    if (stage === 2) k.rx = rx * 0.8;
    return k;
  },
  colors(stage) {
    const C = [
      { main: '#c97b5a', shade: '#a65e42', hi: '#e3a080' },
      { main: '#cf8a68', shade: '#ad6a4c', hi: '#eab79c', inside: '#7a4630' },
      { main: '#f3dccb', shade: '#dcbba5', hi: '#fff4ec', inside: '#b8927a', speck: '#c9a48c' },
      { main: '#a8d8c4', shade: '#7fb8a3', hi: '#e2f5ec', glaze: '#4f9c8a', glazeHi: '#6fb8a6', inside: '#2f6a5e' },
      { main: '#9fd0c8', shade: '#72aea5', hi: '#e2f5f2', glaze: '#2f6f7a', glazeHi: '#4a8f98', inside: '#1f4a52', gold: '#ffd24a', goldHi: '#fff3b0' },
    ][stage];
    C.outline = mix(C.shade, '#3a2433', 0.68);
    return C;
  },
  paint(x, y, t, k, P, stage) {
    if (t === 'H') return y > k.bottom - 6 ? P.shade : P.main;
    const s = shadeKind(k, x, y);
    let c = s === 's' ? P.shade : s === 'h' ? P.hi : P.main;
    if (stage === 0 && hash2(x, y) > 0.9) c = P.shade; // fingerprints
    if (stage >= 1 && y === k.top) {
      // rim with the opening showing
      const half = (stage >= 3 ? k.rx * 0.55 : k.rx) - 1.5;
      c = Math.abs(x + 0.5 - 16) < half ? P.inside : P.hi;
    }
    if (stage === 1 && hash2(x, y, 3) > 0.93 && y > k.top + 1) c = P.shade;
    if (stage === 2 && hash2(x, y, 5) > 0.92 && y > k.top) c = P.speck;
    if (stage >= 3 && y > k.top) {
      const drip = [0, 2, 1, 4, 0, 1, 3, 0, 2, 5, 1, 0][x % 12];
      const line = k.top + Math.round((k.bottom - k.top) * 0.28) + drip;
      if (y <= line) c = (x + y) % 5 === 0 ? P.glazeHi : P.glaze;
      if (y === k.bottom) c = '#d9b896'; // unglazed foot
    }
    return c;
  },
  front(g, stage, k, P) {
    if (stage === 4) {
      const paths = [
        [[8, 18], [9, 18], [10, 19], [11, 19], [12, 20], [12, 21], [13, 22]],
        [[24, 20], [23, 21], [22, 21], [21, 22], [21, 23], [20, 24], [19, 24], [18, 25], [18, 26]],
        [[14, 27], [15, 26], [16, 27], [17, 28]],
      ];
      paths.forEach(p => p.forEach(([x, y], i) => { if (spInside(k.body, x, y) && !(y >= k.face.ey - 1 && y <= k.face.ey + 3 && x > 11 && x < 21)) gset(g, x, y, i % 3 === 0 ? P.goldHi : P.gold); }));
    }
  },
  face(stage) { return stage >= 3 ? { cheek: '#f29aa8' } : {}; },
};

// ======================================================================
// Blotto — a watercolor drop that blooms more colors as it grows
// ======================================================================
const BLOTTO_WASH = [
  ['#8fc8f0', '#a9d6f5'],
  ['#8fc8f0', '#f5a3c0'],
  ['#8fc8f0', '#c0a6f0', '#f5a3c0'],
  ['#7fbdf0', '#b9a3f0', '#f5a3c0', '#ffd08a'],
  ['#ff9aa8', '#ffc78a', '#ffe98a', '#a8e6a0', '#8fc8f0', '#c0a6f0'],
];
function washAt(list, u) {
  u = Math.max(0, Math.min(0.999, u)) * (list.length - 1);
  const i = Math.floor(u);
  return list.length === 1 ? list[0] : mix(list[i], list[Math.min(list.length - 1, i + 1)], u - i);
}
SPECIES.watercolor = {
  shape(stage) {
    const { rx, ry } = STAGE_SHAPES[stage];
    const bottom = stage >= 2 ? 29 : 30, top = Math.round(bottom - 2.3 * ry) + 1;
    const body = makeGrid(32, 32);
    fillProfile(body, top, bottom, t => t < 0.42 ? rx * Math.pow(t / 0.42, 0.8) : rx * Math.sqrt(Math.max(0, 1 - Math.pow((t - 0.42) / 0.6, 2.2))));
    let realTop = 32; for (let y = 0; y < 32; y++) if (body[y][15] || body[y][16]) { realTop = y; break; }
    const k = { body, cx: 16, top: realTop, bottom, rx, cy: top + (bottom - top) * 0.62, ry: (bottom - top) * 0.4 };
    k.faceY = Math.round(k.cy - k.ry * 0.15);
    if (stage >= 1) { setEmpty(body, 17, realTop - 1, 'b'); }
    if (stage >= 2) { setEmpty(body, 18, realTop - 2, 'b'); addFeet(body, k); }
    return k;
  },
  colors(stage) { return { wash: BLOTTO_WASH[stage], outline: '#5a6a9a' }; },
  behind(g, stage) {
    if (stage < 4) return;
    const cols = ['#ff8fa0', '#ffb877', '#ffe36e', '#8fdc86', '#7fbdf0', '#b39cf0'];
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
      const r = Math.hypot(x + 0.5 - 16, y + 0.5 - 30);
      const band = Math.floor(15.5 - r);
      if (band >= 0 && band < cols.length && y < 27) g[y][x] = mix(cols[band], '#ffffff', 0.25);
    }
  },
  paint(x, y, t, k, P, stage) {
    if (t === 'f') return mix(washAt(P.wash, 1), '#3a2433', 0.25);
    const u = (y - k.top) / (k.bottom - k.top) * 0.85 + (x - 16) / 32 * 0.3 + (hash2(x >> 1, y >> 1, stage) - 0.5) * 0.12;
    let c = washAt(P.wash, u);
    const nx = (x + 0.5 - k.cx) / k.rx, ny = (y + 0.5 - k.cy) / k.ry;
    // paper-white highlight + edge darkening (how real washes dry)
    if ((nx + 0.38) ** 2 + (ny + 0.42) ** 2 < 0.035 || (nx + 0.12) ** 2 + (ny + 0.62) ** 2 < 0.008) return '#ffffff';
    const edge = !spInside(k.body, x - 1, y) || !spInside(k.body, x + 1, y) || !spInside(k.body, x, y - 1) || !spInside(k.body, x, y + 1);
    if (edge) c = mix(c, '#3a2433', 0.15);
    else if (nx * 0.45 + ny * 0.85 > 0.7) c = mix(c, '#5a4a8a', 0.12);
    return c;
  },
  outlineAt(x, y, g, k) {
    for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 1]]) {
      if (spInside(k.body, x + dx, y + dy) && g[y + dy][x + dx]) return mix(g[y + dy][x + dx], '#3a2433', 0.55);
    }
    return '#5a6a9a';
  },
  face() { return { cheek: '#ff8fb0' }; },
  front(g, stage, k, P) {
    const spl = [[5, 21], [27, 13], [7, 13], [26, 26], [3, 27], [29, 19]];
    spl.slice(0, stage + 1).forEach(([x, y], i) => {
      if (k.body[y][x] || g[y][x]) return;
      const c = P.wash[i % P.wash.length];
      gset(g, x, y, c); if (i % 2 === 0) gset(g, x + 1, y, c);
    });
    if (stage === 2) stamp(g, ['.p.', 'opo', 'opo', 'oko', 'oko', 'oko', 'oko', 'oko', '.o.'], 25, 15, { o: ACC_O, p: P.wash[2], k: '#c98a55' });
    if (stage >= 3) stamp(g, ['.oooooo.', 'owrwbwwo', 'owwwwwyo', '.owgwwo.', '..oooo..'], 22, 22,
      { o: ACC_O, w: '#fffaf0', r: '#ff8fa0', b: '#7fbdf0', y: '#ffd24a', g: '#8fdc86' });
    if (stage >= 3) stamp(g, ['o', 'k', 'k', 'k', 'p'], 29, 17, { o: ACC_O, k: '#c98a55', p: P.wash[0] });
  },
};

// ======================================================================
// Inkling — notebook-paper owl learning to write with its other wing
// ======================================================================
SPECIES.offhand = {
  shape(stage) {
    const { rx, ry } = STAGE_SHAPES[stage];
    const bottom = stage >= 2 ? 29 : 30, ryy = ry * 1.06, cy = bottom - ryy;
    const body = makeGrid(32, 32);
    fillBlob(body, 16, cy, rx, ryy, 'b', 2.6, false);
    let top = 32; for (let y = 0; y < 32; y++) if (body[y][15]) { top = y; break; }
    const k = { body, cx: 16, cy, rx, ry: ryy, top, bottom };
    k.faceY = Math.round(cy - ryy * 0.2);
    if (stage >= 1) addEars(body, k, stage >= 3 ? 3 : 2, 1.6, 'e', 0.45, 0.62);
    if (stage >= 2) addFeet(body, k);
    k.eyes = eyeCenters(k, stage);
    return k;
  },
  colors() { return { main: '#f3e9cf', shade: '#ddcfab', hi: '#fffaf0', line: '#a9c4ee', margin: '#ef8f8f', disc: '#ffffff', ring: '#c9b48a', wing: '#e3d5b2', ear: '#cdb88e', talon: '#f4a340', outline: '#6a5a6e' }; },
  paint(x, y, t, k, P, stage) {
    if (t === 'f') return P.talon;
    if (t === 'e') return P.ear;
    const discR = stage >= 2 ? 2.7 : 2.1;
    const ey = k.faceY + 0.5;
    for (const ex of k.eyes) { const d2 = (x + 0.5 - ex) ** 2 + (y + 0.5 - ey - 0.5) ** 2; if (d2 < discR * discR) return P.disc; if (d2 < (discR + 0.9) ** 2) return P.ring; }
    const nx = (x + 0.5 - k.cx) / k.rx, ny = (y + 0.5 - k.cy) / k.ry;
    let c = shadeKind(k, x, y) === 's' ? P.shade : P.main;
    if (Math.abs(nx) > 0.7 && ny > -0.1) c = (y % 2) ? P.wing : P.shade;
    if ((y - k.top) % 3 === 2 && y > k.top + 1) c = mix(c, P.line, 0.75);
    if (x === 16 + Math.round(k.rx * 0.62) && y > k.top + 1) c = P.margin;
    return c;
  },
  face() { return { beak: 'owl', cheek: '#ffb0c0' }; },
  front(g, stage, k) {
    const ink = '#3d4a7a';
    const blots = [[Math.round(16 - k.rx * 0.45), Math.round(k.cy + k.ry * 0.45)], [Math.round(16 + k.rx * 0.25), Math.round(k.cy + k.ry * 0.62)], [Math.round(16 - k.rx * 0.05), Math.round(k.cy + k.ry * 0.78)]];
    blots.slice(0, [3, 3, 2, 1, 0][stage]).forEach(([x, y]) => {
      if (stage === 0 && y > k.cy + k.ry * 0.55) return; // hidden by the shell anyway
      gset(g, x, y, ink); gset(g, x + 1, y, ink); gset(g, x, y + 1, ink);
    });
    const star = (x, y) => { gset(g, x, y, PX.gold); gset(g, x - 1, y, PX.gold); gset(g, x + 1, y, PX.gold); gset(g, x, y - 1, PX.gold); gset(g, x, y + 1, '#e0a020'); };
    if (stage === 1) stamp(g, ['o', 'y', 'y', 'k'], 24, 22, { o: '#ff9fb5', y: '#ffd24a', k: '#3a2433' });
    if (stage === 2 || stage === 3) stamp(g, ['.oo.', 'oppo', 'osso', 'oyyo', 'oyyo', 'oyyo', 'owwo', '.ok.'], 24, 16, { o: ACC_O, p: '#ff9fb5', s: '#c9ced6', y: '#ffd24a', w: '#f2d6b0', k: '#3a2433' });
    if (stage >= 3) { star(Math.round(16 - k.rx * 0.5), Math.round(k.cy + k.ry * 0.5)); }
    if (stage === 4) {
      star(Math.round(16 + k.rx * 0.15), Math.round(k.cy + k.ry * 0.7)); star(Math.round(16 - k.rx * 0.1), Math.round(k.cy + k.ry * 0.35) + 1);
      stamp(g, ['.oo.', 'onno', 'onno', 'oggo', 'onno', 'onno', 'onno', '.oo.', '.og.', '..o.'], 24, 15, { o: ACC_O, n: '#2e3a6b', g: '#ffd24a' });
    }
  },
};

// ======================================================================
// Chispa — chatty macaw
// ======================================================================
SPECIES.spanish = {
  shape(stage) {
    const { rx, ry } = STAGE_SHAPES[stage];
    const bottom = stage >= 2 ? 29 : 30, rxx = rx * 0.95, ryy = ry * 1.04, cy = bottom - ryy;
    const body = makeGrid(32, 32);
    fillBlob(body, 16, cy, rxx, ryy, 'b', 2.3, false);
    let top = 32; for (let y = 0; y < 32; y++) if (body[y][15]) { top = y; break; }
    const k = { body, cx: 16, cy, rx: rxx, ry: ryy, top, bottom };
    k.faceY = Math.round(cy - ryy * 0.22);
    // crest
    const feathers = [[16, 2], [14, 3], [18, 3], [12, 4], [17, 5]].slice(0, [1, 2, 3, 4, 5][stage]);
    const hs = [2, 3, 4, 5, 6][stage];
    feathers.forEach(([bx], j) => {
      const h = hs - (j % 2);
      for (let i = 0; i < h; i++) {
        const x = bx - Math.round(i * 0.45), y = top - 1 - i;
        setEmpty(body, x, y, i >= h - 1 && stage >= 3 ? 'C' : 'c');
        if (i < h / 2) setEmpty(body, x + 1, y, 'c');
      }
    });
    if (stage >= 2) {
      // long tail feathers trailing behind on the left
      for (let i = 0; i < 4 + stage; i++) {
        const x = Math.floor(16 - rxx) + 2 - i, y = bottom - 3 + Math.floor(i * 0.5);
        if (y > 30) break;
        setEmpty(body, x, y, 'tb'); setEmpty(body, x, y - 1, 'tr');
      }
      addFeet(body, k);
    }
    k.eyes = eyeCenters(k, stage);
    return k;
  },
  colors(stage) { return { main: '#f0584a', shade: '#c93c3a', hi: '#ffb0a0', yellow: '#ffd24a', green: '#5cc46a', blue: '#3f8fe0', patch: '#fff7ee', crestTip: stage === 4 ? '#ffd24a' : '#ffd24a', talon: '#8a7a80', outline: mix('#c93c3a', '#3a2433', 0.7) }; },
  paint(x, y, t, k, P, stage) {
    if (t === 'f') return P.talon;
    if (t === 'c') return P.main;
    if (t === 'C') return P.crestTip;
    if (t === 'tb') return P.blue;
    if (t === 'tr') return P.shade;
    const ey = k.faceY + 1;
    for (const ex of k.eyes) if ((x + 0.5 - ex) ** 2 / 4.8 + (y + 0.5 - ey) ** 2 / 3.6 < 1) return P.patch;
    const nx = (x + 0.5 - k.cx) / k.rx, ny = (y + 0.5 - k.cy) / k.ry;
    if (stage >= 1 && ny > 0.05) {
      const a = Math.abs(nx) + (ny - 0.05) * 0.25;
      if (a > 0.9) return P.blue;
      if (a > 0.8) return P.yellow;
    }
    const s = shadeKind(k, x, y);
    return s === 's' ? P.shade : s === 'h' ? P.hi : P.main;
  },
  face() { return { beak: 'parrot', noCheeks: true }; },
  front(g, stage, k) {
    if (stage >= 2) {
      const band = stage === 4 ? '#e0a020' : '#3a3f6b', cup = stage === 4 ? '#ffd24a' : '#5aa9ff';
      const w = Math.round(k.rx * 0.75), y0 = k.top - 1;
      for (let x = 16 - w; x < 16 + w; x++) gset(g, x, y0, band);
      gset(g, 16 - w - 1, y0 + 1, band); gset(g, 16 + w, y0 + 1, band);
      const ey = k.face.ey;
      for (const s of [-1, 1]) {
        const xe = s < 0 ? Math.floor(16 - k.rx) - 1 : Math.ceil(16 + k.rx) - 1;
        for (let y = y0 + 2; y < ey - 1; y++) gset(g, s < 0 ? 16 - w - 1 - (y > y0 + 3 ? 1 : 0) : 16 + w + (y > y0 + 3 ? 1 : 0), y, band);
        for (let y = ey - 1; y <= ey + 2; y++) { gset(g, xe, y, cup); gset(g, xe + s, y, ACC_O); }
        gset(g, xe, ey - 2, ACC_O); gset(g, xe, ey + 3, ACC_O);
      }
    }
    if (stage >= 3) stamp(g, ['ooooo', 'orrro', 'oyyro', 'orrro', 'oyyyo', 'ooooo'], 24, 22, { o: ACC_O, r: '#e8506e', y: '#ffd24a' });
  },
};

// Species name helper for UI
function speciesName(hobby) { return (typeof FEATURED !== 'undefined' && FEATURED[hobby]) ? FEATURED[hobby].species : null; }
