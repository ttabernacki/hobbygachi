/* Hobbygachi — procedural pixel art.
 * Creatures are generated on a 32×32 grid so they can grow smoothly through
 * stages. Hats are tiny hand-made sprites; decor is drawn with rectangles. */

const PX = {
  outlineFor(hex) { return mix(hex, '#3a2433', 0.72); },
  cheek: '#ff8fa8',
  eye: '#3a2433',
  white: '#ffffff',
  tear: '#7cc8ff',
  mouth: '#c2455e',
  gold: '#ffd24a',
};

function hexToRgb(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function rgbToHex(r, g, b) { return '#' + [r, g, b].map(v => Math.round(v).toString(16).padStart(2, '0')).join(''); }
function mix(a, b, t) { const A = hexToRgb(a), B = hexToRgb(b); return rgbToHex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t); }

function makeGrid(w, h) { return Array.from({ length: h }, () => new Array(w).fill(null)); }
function gset(g, x, y, c) { if (y >= 0 && y < g.length && x >= 0 && x < g[0].length) g[y][x] = c; }

function gridToCanvas(g) {
  const c = document.createElement('canvas');
  c.width = g[0].length; c.height = g.length;
  const ctx = c.getContext('2d');
  for (let y = 0; y < g.length; y++) for (let x = 0; x < g[0].length; x++) {
    if (g[y][x]) { ctx.fillStyle = g[y][x]; ctx.fillRect(x, y, 1, 1); }
  }
  return c;
}

// Paste a string sprite into a grid. Rows are strings; '.' is transparent.
function stamp(g, rows, ox, oy, colors) {
  rows.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch !== '.' && colors[ch]) gset(g, ox + x, oy + y, colors[ch]);
  }));
}

// ---------- Creature ----------
const STAGE_SHAPES = [
  { rx: 6.4, ry: 5.8 },
  { rx: 7.8, ry: 6.6 },
  { rx: 9.0, ry: 7.6 },
  { rx: 10.2, ry: 8.6 },
  { rx: 10.6, ry: 9.0 },
];

function creatureMask(stage) {
  const { rx, ry } = STAGE_SHAPES[stage];
  const cx = 16;
  const bottom = stage >= 2 ? 29 : 30;
  const cy = bottom - ry;
  const p = 2.4; // superellipse = squishy mochi shape
  const body = makeGrid(32, 32);
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    const nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - cy) / ry;
    if (Math.pow(Math.abs(nx), p) + Math.pow(Math.abs(ny), p) <= 1) body[y][x] = 'b';
  }
  let top = 32;
  for (let y = 0; y < 32; y++) if (body[y][15] || body[y][16]) { top = y; break; }

  // Ears from Teen up: little pointy bean ears that lean outward.
  if (stage >= 2) {
    const off = Math.round(rx * 0.55);
    for (const s of [-1, 1]) {
      const ex = s < 0 ? 15 - off : 16 + off;
      let ey = 32;
      for (let y = 0; y < 32; y++) if (body[y][ex]) { ey = y; break; }
      const rows = stage >= 3 ? [[-1, 0, 1], [0, s], [s]] : [[-1, 0, 1], [s]];
      rows.forEach((cols, i) => cols.forEach(dx => {
        const x = ex + dx;
        for (let y = ey - 1 - i; y < 32 && !body[y][x]; y++) body[y][x] = 'e';
      }));
    }
  }
  // Feet from Teen up
  const feet = [];
  if (stage >= 2) {
    const off = Math.round(rx * 0.5);
    for (const fx of [15 - off, 16 + off]) {
      for (let dx = -1; dx <= 1; dx++) { gset(body, fx + dx, 30, 'f'); feet.push([fx + dx, 30]); }
      gset(body, fx, 29, body[29][fx] || 'f');
    }
  }
  return { body, cx, cy, rx, ry, top, bottom };
}

function buildCreature(stage, palette, expr, hat) {
  const [main, shade, hi, accent] = palette;
  const outline = PX.outlineFor(shade);
  const m = creatureMask(stage);
  const g = makeGrid(32, 32);
  const inside = (x, y) => y >= 0 && y < 32 && x >= 0 && x < 32 && !!m.body[y][x];

  // Fill + shading
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    const t = m.body[y][x];
    if (!t) continue;
    const nx = (x + 0.5 - m.cx) / m.rx, ny = (y + 0.5 - m.cy) / m.ry;
    let c = main;
    if (t === 'f') c = shade;
    else if (t === 'e') c = main;
    else if (nx * 0.45 + ny * 0.85 > 0.62) c = shade;
    else if ((nx + 0.42) ** 2 + (ny + 0.5) ** 2 < 0.05) c = hi;
    // belly patch for Grown-up+
    if (stage >= 3 && t === 'b' && (nx / 0.5) ** 2 + ((ny - 0.45) / 0.42) ** 2 < 1) c = hi;
    g[y][x] = c;
  }
  // inner ear color
  if (stage >= 2) for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    if (m.body[y][x] === 'e' && inside(x, y - 1) === false && inside(x, y + 1)) g[y][x] = mix(main, PX.cheek, 0.45);
  }

  // Hatchling wears the bottom of its eggshell
  if (stage === 0) {
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
      if (!m.body[y][x]) continue;
      const edge = m.cy + m.ry * 0.62 + ((x % 3 === 0) ? -1 : (x % 3 === 1 ? 0 : 1));
      if (y >= edge) g[y][x] = y >= m.cy + m.ry * 0.88 ? '#eadcc4' : '#fff6e6';
    }
  }

  // Outline
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    if (m.body[y][x]) continue;
    if (inside(x - 1, y) || inside(x + 1, y) || inside(x, y - 1) || inside(x, y + 1)) g[y][x] = outline;
  }
  // Eggshell zigzag line
  if (stage === 0) {
    for (let x = 0; x < 32; x++) for (let y = 1; y < 32; y++) {
      if (g[y][x] === '#fff6e6' && g[y - 1][x] && g[y - 1][x] !== '#fff6e6' && g[y - 1][x] !== outline) g[y - 1][x] = '#d8c6a8';
    }
  }

  // Sprout on head (Sprout stage) / curly tuft (Grown-up+)
  const t = m.top;
  if (stage === 1) {
    const leaf = '#7cc472', dark = '#3f7a3a';
    stamp(g, ['ll..ll', '.llll.', '..ss..', '..ss..'], 13, t - 4, { l: leaf, s: dark });
  }
  if (stage >= 3) {
    stamp(g, ['..aa.', '.a..a', '....a', '...a.'], 14, t - 4, { a: accent });
  }

  // Face
  const d = Math.round(m.rx * 0.42);
  const ey = Math.round(m.cy - m.ry * 0.12);
  const big = stage >= 2;
  const L = big ? [15 - d - 1, 15 - d] : [15 - d];
  const R = big ? [16 + d, 16 + d + 1] : [16 + d];
  const eyes = [L, R];
  const closedLine = () => eyes.forEach(cols => cols.forEach(x => gset(g, x, ey + 1, PX.eye)));

  if (expr === 'thrilled') {
    eyes.forEach(cols => {
      const a = cols[0] - (big ? 0 : 1), b = cols[cols.length - 1] + (big ? 0 : 1);
      gset(g, a, ey + 1, PX.eye); gset(g, b, ey + 1, PX.eye);
      for (let x = a + 1; x < b; x++) gset(g, x, ey, PX.eye);
      if (a + 1 === b) { gset(g, a, ey, PX.eye); }
    });
  } else if (expr === 'sleepy' || expr === 'blink') {
    closedLine();
  } else {
    eyes.forEach(cols => {
      cols.forEach(x => { gset(g, x, ey, PX.eye); gset(g, x, ey + 1, PX.eye); });
      if (big) gset(g, cols[0], ey, PX.white);
    });
  }
  if (expr === 'sad') gset(g, R[R.length - 1], ey + 2, PX.tear);

  // Cheeks
  const cheekY = ey + 2;
  gset(g, L[0] - 1, cheekY, PX.cheek); gset(g, R[R.length - 1] + 1, cheekY, PX.cheek);
  if (big) { gset(g, L[0], cheekY, mix(PX.cheek, main, 0.4)); gset(g, R[R.length - 1], cheekY, mix(PX.cheek, main, 0.4)); }

  // Mouth
  const my = ey + 3;
  const mc = PX.eye;
  if (expr === 'thrilled') {
    gset(g, 14, my, mc); gset(g, 17, my, mc);
    gset(g, 15, my, PX.mouth); gset(g, 16, my, PX.mouth);
    gset(g, 15, my + 1, mc); gset(g, 16, my + 1, mc);
  } else if (expr === 'happy' || expr === 'blink') {
    gset(g, 14, my, mc); gset(g, 15, my + 1, mc); gset(g, 16, my + 1, mc); gset(g, 17, my, mc);
  } else if (expr === 'sad') {
    gset(g, 14, my + 1, mc); gset(g, 15, my, mc); gset(g, 16, my, mc); gset(g, 17, my + 1, mc);
  } else if (expr === 'sleepy') {
    gset(g, 15, my, mc); gset(g, 16, my, mc);
  } else { // ok
    gset(g, 15, my, mc); gset(g, 16, my, mc);
  }

  // Legend sparkles
  if (stage === 4) {
    for (const [x, y] of [[3, 12], [28, 9], [5, 22], [27, 20]]) {
      gset(g, x, y, PX.gold); gset(g, x - 1, y, '#fff3b0'); gset(g, x + 1, y, '#fff3b0');
      gset(g, x, y - 1, '#fff3b0'); gset(g, x, y + 1, '#fff3b0');
    }
  }

  if (hat) drawHat(g, hat, m.top);
  return g;
}

// ---------- Hats ----------
const HAT_SPRITES = {
  beanie: { rows: [
    '.....oo.....',
    '....owwo....',
    '...oorroo...',
    '..orrrrrro..',
    '.orrrrrrrro.',
    '.orrrrrrrro.',
    'owcwcwcwcwco',
    'oooooooooooo'], colors: { o: '#5a2a35', r: '#e85d75', w: '#fff4e6', c: '#f2c9d0' }, sink: 3 },
  bow: { rows: [
    'oo........oo',
    'opoo.oo.oopo',
    'opppoppopppo',
    'opppoppopppo',
    'opoo.oo.oopo',
    'oo........oo'], colors: { o: '#8a2f57', p: '#ff8fb8' }, sink: 2 },
  party: { rows: [
    '...yy...',
    '...oo...',
    '..obbo..',
    '..oyyo..',
    '.obbbbo.',
    '.oyyyyo.',
    'obbbbbbo',
    'oyyyyyyo',
    'oooooooo'], colors: { o: '#3b4a7a', b: '#6fb7ff', y: '#ffd95c' }, sink: 2 },
  flowers: { rows: [
    '.ppp..bbb..ppp..',
    '.pyp..byb..pyp..',
    'gpppggbbbggpppgg'], colors: { p: '#ff9fc0', b: '#c9a7ff', y: '#ffe066', g: '#5aa84a' }, sink: 1, shift: 0 },
  frog: { rows: [
    '..ooo....ooo..',
    '.owwwo..owwwo.',
    '.owkwooooowkwo'.slice(0, 14),
    'ogggggggggggo.',
    'oggkggggggkggo',
    'ogggkkkkkkgggo',
    'oooooooooooooo'], colors: { o: '#2f5a2a', g: '#7fd36a', w: '#ffffff', k: '#2a2a2a' }, sink: 3 },
  tophat: { rows: [
    '..oooooo..',
    '..okkkko..',
    '..okkkko..',
    '..okkkko..',
    '..orrrro..',
    'oooooooooo',
    'okkkkkkkko',
    'oooooooooo'], colors: { o: '#1e1a24', k: '#3d3547', r: '#e85d75' }, sink: 2 },
  wizard: { rows: [
    '........oo..',
    '.......obo..',
    '......obbo..',
    '.....obbbo..',
    '.....obybo..',
    '....obbbbo..',
    '....obbbbbo.',
    '...obbybbbo.',
    '..obbbbbbbbo',
    'oooooooooooo',
    'obbbbbbbbbbo',
    'oooooooooooo'], colors: { o: '#2e2357', b: '#7b6bd6', y: '#ffd95c' }, sink: 3 },
  crown: { rows: [
    'o...oo...o',
    'oyooyyooyo',
    'oyyyyyyyyo',
    'oyryyyyryo',
    'oyyyyyyyyo',
    'oooooooooo'], colors: { o: '#8a5a10', y: '#ffd24a', r: '#e8506e' }, sink: 2 },
};

function drawHat(g, id, top) {
  const h = HAT_SPRITES[id];
  if (!h) return;
  const w = h.rows[0].length;
  const ox = 16 - w / 2 + (h.shift || 0);
  const oy = top - h.rows.length + (h.sink || 0);
  stamp(g, h.rows, Math.round(ox), oy, h.colors);
}

function hatOnCreature(id) {
  return gridToCanvas(buildCreature(2, HOBBIES.guitar.palette, 'happy', id));
}
function hatPreview(id) {
  const h = HAT_SPRITES[id];
  const g = makeGrid(h.rows[0].length, h.rows.length);
  stamp(g, h.rows, 0, 0, h.colors);
  return gridToCanvas(g);
}

// ---------- Egg ----------
function buildEgg(palette, cracks) {
  const [main, shade] = palette;
  const g = makeGrid(32, 32);
  const cx = 16, cy = 20, rx = 8, ry = 10;
  const inside = (x, y) => {
    const ny = (y + 0.5 - cy) / ry;
    const r = rx * (1 + 0.16 * ny);
    const nx = (x + 0.5 - cx) / r;
    return nx * nx + ny * ny <= 1;
  };
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    if (inside(x, y)) {
      const nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - cy) / ry;
      let c = '#fff6e6';
      if (nx * 0.5 + ny * 0.8 > 0.55) c = '#ecdcc0';
      if ((nx + 0.4) ** 2 + (ny + 0.45) ** 2 < 0.04) c = '#ffffff';
      // spots
      for (const [sx, sy, sr] of [[12, 14, 2.2], [19, 19, 2.6], [13, 24, 1.8], [20, 12, 1.5]]) {
        if ((x - sx) ** 2 + (y - sy) ** 2 < sr * sr) c = (nx * 0.5 + ny * 0.8 > 0.55) ? shade : main;
      }
      g[y][x] = c;
    }
  }
  const outline = PX.outlineFor(shade);
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    if (g[y][x]) continue;
    if (inside(x - 1, y) || inside(x + 1, y) || inside(x, y - 1) || inside(x, y + 1)) g[y][x] = outline;
  }
  const crackPaths = [
    [[11, 17], [12, 16], [13, 17], [14, 16], [15, 17]],
    [[16, 17], [17, 16], [18, 17], [19, 16], [20, 17], [21, 16]],
    [[13, 18], [13, 19], [14, 20]],
    [[19, 18], [19, 19], [18, 20], [18, 21]],
    [[15, 11], [16, 12], [16, 13], [17, 14]],
  ];
  for (let i = 0; i < Math.min(cracks, crackPaths.length); i++) crackPaths[i].forEach(([x, y]) => gset(g, x, y, outline));
  return g;
}

// ---------- Small icons ----------
function heartGrid(color) {
  const g = makeGrid(7, 6);
  stamp(g, ['.oo.oo.', 'ohppppo', 'opppppo', '.opppo.', '..opo..', '...o...'], 0, 0, { o: '#8a2f57', p: color, h: '#ffd6e4' });
  return g;
}

// ---------- Sprite cache ----------
const _spriteCache = new Map();
function creatureSprite(stage, palette, expr, hat) {
  const key = `${stage}|${palette.join(',')}|${expr}|${hat || ''}`;
  if (!_spriteCache.has(key)) _spriteCache.set(key, gridToCanvas(buildCreature(stage, palette, expr, hat)));
  return _spriteCache.get(key);
}
function eggSprite(palette, cracks) {
  const key = `egg|${palette.join(',')}|${cracks}`;
  if (!_spriteCache.has(key)) _spriteCache.set(key, gridToCanvas(buildEgg(palette, cracks)));
  return _spriteCache.get(key);
}
let _heart;
function heartSprite() { return _heart || (_heart = gridToCanvas(heartGrid('#ff6f91'))); }

// ---------- Room ----------
const ROOM_W = 160, ROOM_H = 120, FLOOR_Y = 84;

function r(ctx, x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); }

function skyKind(hour) {
  if (hour >= 20 || hour < 6) return 'night';
  if (hour >= 17) return 'sunset';
  return 'day';
}

const DECOR_ART = {
  window: { box: [56, 8, 48, 40], draw(ctx, sky) {
    const x = 62, y = 12, w = 36, h = 28;
    // curtains
    r(ctx, 56, 9, 48, 2, '#b98d6a');
    r(ctx, x + 1, y + 1, w - 2, h - 2, sky === 'night' ? '#2d3a6b' : sky === 'sunset' ? '#ffc6a0' : '#bfe6ff');
    if (sky === 'day') { r(ctx, x + 1, y + h - 8, w - 2, 7, '#d9f0ff'); r(ctx, x + 6, y + 6, 8, 3, '#ffffff'); r(ctx, x + 8, y + 5, 4, 1, '#ffffff'); r(ctx, x + 22, y + 10, 7, 2, '#ffffff'); }
    if (sky === 'sunset') { r(ctx, x + 1, y + h - 9, w - 2, 8, '#ff9f8a'); r(ctx, x + 24, y + h - 12, 6, 4, '#ffe08a'); }
    if (sky === 'night') {
      r(ctx, x + 24, y + 4, 5, 5, '#fff3c4'); r(ctx, x + 26, y + 4, 3, 3, '#2d3a6b');
      for (const [sx, sy] of [[6, 5], [12, 12], [18, 4], [8, 19], [30, 18], [20, 20]]) r(ctx, x + sx, y + sy, 1, 1, '#ffffff');
    }
    // frame
    r(ctx, x, y, w, 1, '#fff7ee'); r(ctx, x, y + h - 1, w, 1, '#fff7ee'); r(ctx, x, y, 1, h, '#fff7ee'); r(ctx, x + w - 1, y, 1, h, '#fff7ee');
    r(ctx, x + w / 2 - 1, y, 2, h, '#fff7ee'); r(ctx, x, y + h / 2 - 1, w, 2, '#fff7ee');
    r(ctx, x - 2, y + h, w + 4, 3, '#e8cdb3'); r(ctx, x - 2, y + h + 3, w + 4, 1, '#c9a585');
    // curtains
    r(ctx, 57, 11, 6, 32, '#f3a6b9'); r(ctx, 97, 11, 6, 32, '#f3a6b9');
    r(ctx, 59, 11, 1, 32, '#e98aa2'); r(ctx, 100, 11, 1, 32, '#e98aa2');
    r(ctx, 57, 32, 6, 2, '#e07890'); r(ctx, 97, 32, 6, 2, '#e07890');
  } },
  rug: { box: [34, 94, 92, 20], draw(ctx) {
    ellipse(ctx, 80, 104, 44, 9, '#e9a2b5');
    ellipse(ctx, 80, 104, 36, 7, '#f5c6d2');
    ellipse(ctx, 80, 104, 26, 5, '#e9a2b5');
    ellipse(ctx, 80, 104, 16, 3, '#fbe0e7');
  } },
  plant: { box: [0, 44, 22, 42], draw(ctx) {
    const leaf = '#6cbf5a', dark = '#4a9a42';
    for (const [x, y, w, h, c] of [[8, 48, 3, 14, leaf], [3, 54, 5, 3, dark], [2, 52, 3, 3, leaf], [12, 52, 6, 3, leaf], [16, 49, 3, 4, dark],
      [5, 58, 4, 6, leaf], [12, 57, 4, 7, dark], [9, 45, 3, 4, leaf], [14, 60, 4, 3, leaf], [4, 62, 4, 3, dark]]) r(ctx, x, y, w, h, c);
    r(ctx, 3, 66, 16, 3, '#d9774f'); r(ctx, 4, 69, 14, 15, '#e8875c'); r(ctx, 4, 69, 3, 15, '#f29b72'); r(ctx, 15, 69, 3, 15, '#cf6a45');
    r(ctx, 5, 84, 12, 2, 'rgba(60,30,30,0.15)');
  } },
  lights: { box: [0, 0, 160, 14], draw(ctx, sky) {
    const cols = ['#ff8fb8', '#ffd95c', '#8fd6ff', '#a6e39a', '#c9a7ff'];
    for (let x = 0; x < 160; x++) {
      const y = 3 + Math.round(4 * Math.sin((x % 40) / 40 * Math.PI));
      r(ctx, x, y, 1, 1, '#6b5a4e');
      if (x % 10 === 5) {
        const c = cols[(x / 10 | 0) % cols.length];
        if (sky === 'night') { ctx.fillStyle = c + '55'; ctx.fillRect(x - 2, y, 5, 5); }
        r(ctx, x - 1, y + 1, 3, 3, c); r(ctx, x - 1, y + 1, 1, 1, '#ffffff');
      }
    }
  } },
  lamp: { box: [136, 30, 24, 58], draw(ctx, sky) {
    if (sky !== 'day') { ctx.fillStyle = 'rgba(255,220,150,0.18)'; ctx.beginPath(); ctx.arc(148, 46, 22, 0, Math.PI * 2); ctx.fill(); }
    r(ctx, 147, 44, 2, 38, '#6b5a4e'); r(ctx, 142, 82, 12, 3, '#6b5a4e');
    r(ctx, 141, 32, 14, 2, '#f2c46f'); r(ctx, 140, 34, 16, 4, '#ffd98a'); r(ctx, 139, 38, 18, 5, '#ffe7ae');
    r(ctx, 139, 42, 18, 1, '#e8b860');
  } },
  shelf: { box: [18, 22, 30, 42], draw(ctx) {
    r(ctx, 20, 26, 26, 34, '#b98d6a'); r(ctx, 22, 28, 22, 30, '#8f6a4d');
    r(ctx, 22, 42, 22, 2, '#b98d6a');
    const books = ['#e85d75', '#6fb7ff', '#ffd95c', '#a6e39a', '#c9a7ff', '#ff9f6a'];
    let x = 23;
    books.forEach((c, i) => { const h = 9 + (i % 3); r(ctx, x, 42 - h, 3, h, c); x += 3 + (i === 2 ? 1 : 0); });
    r(ctx, 34, 47, 6, 5, '#e8875c'); r(ctx, 35, 45, 4, 2, '#6cbf5a');
    x = 24; books.slice(0, 3).reverse().forEach((c, i) => { r(ctx, x, 58 - 8 - i, 3, 8 + i, c); x += 3; });
  } },
  frame: { box: [108, 14, 24, 22], draw(ctx) {
    r(ctx, 110, 16, 20, 16, '#d6a94e'); r(ctx, 112, 18, 16, 12, '#bfe6ff');
    r(ctx, 112, 25, 16, 5, '#8fd18a'); r(ctx, 115, 21, 5, 4, '#9aa7c7'); r(ctx, 116, 20, 3, 1, '#ffffff');
    r(ctx, 121, 22, 6, 3, '#7f8fb5'); r(ctx, 124, 19, 2, 2, '#ffe08a');
  } },
  cushion: { box: [108, 86, 34, 16], draw(ctx) {
    ellipse(ctx, 124, 95, 14, 5, '#b5a0e6'); ellipse(ctx, 124, 94, 12, 4, '#cbb8f5');
    r(ctx, 123, 93, 2, 2, '#8a74c9');
  } },
};

function ellipse(ctx, cx, cy, rx, ry, c) {
  ctx.fillStyle = c;
  for (let y = -ry; y <= ry; y++) {
    const w = Math.round(rx * Math.sqrt(1 - (y * y) / (ry * ry)));
    ctx.fillRect(cx - w, cy + y, w * 2, 1);
  }
}

function drawRoomBackground(ctx, placedDecor, sky) {
  // wall
  r(ctx, 0, 0, ROOM_W, FLOOR_Y, '#f6e3d3');
  for (let x = 0; x < ROOM_W; x += 10) r(ctx, x, 0, 3, FLOOR_Y, '#f2dac7');
  // little wallpaper dots
  for (let y = 6; y < FLOOR_Y - 6; y += 12) for (let x = 5 + ((y / 12) % 2) * 5; x < ROOM_W; x += 10) r(ctx, x, y, 1, 1, '#ecc9b5');
  // floor
  r(ctx, 0, FLOOR_Y, ROOM_W, ROOM_H - FLOOR_Y, '#dcae80');
  for (let y = FLOOR_Y + 5; y < ROOM_H; y += 6) r(ctx, 0, y, ROOM_W, 1, '#c99466');
  for (let row = 0; row * 6 + FLOOR_Y < ROOM_H; row++) {
    for (let x = (row % 2) * 20; x < ROOM_W; x += 40) r(ctx, x, FLOOR_Y + row * 6, 1, 5, '#c99466');
  }
  // baseboard
  r(ctx, 0, FLOOR_Y - 3, ROOM_W, 3, '#fff3e6'); r(ctx, 0, FLOOR_Y, ROOM_W, 1, '#c9a585');

  const order = ['window', 'frame', 'shelf', 'lights', 'rug', 'plant', 'lamp', 'cushion'];
  for (const id of order) if (placedDecor.includes(id)) DECOR_ART[id].draw(ctx, sky);
  if (sky === 'night') { ctx.fillStyle = 'rgba(40,40,90,0.16)'; ctx.fillRect(0, 0, ROOM_W, ROOM_H); }
}

function decorPreview(id) {
  const d = DECOR_ART[id];
  const [x, y, w, h] = d.box;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  ctx.translate(-x, -y);
  d.draw(ctx, 'day');
  return c;
}
