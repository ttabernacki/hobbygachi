/* Hobbygachi — game logic + UI. */
(() => {
'use strict';

const SAVE_KEY = 'hobbygachi-v1';
const DEBUG = new URLSearchParams(location.search).has('debug');
const HOUR = 3600e3, DAY = 24 * HOUR;

// ======================================================================
// State
// ======================================================================
function defaultState() {
  return {
    version: 1,
    creatures: [],
    sessions: [],
    coins: 0,
    ownedHats: [],
    ownedDecor: ['window'],
    placedDecor: ['window'],
    busy: { on: false, since: 0 },
    surprisesSeen: [],
    dateSurprisesSeen: [],   // e.g. 'birthday-2026'
    letters: [],             // every note she's received, to re-read later
    giftsRedeemed: [],
    events: [],              // { type: 'hatch'|'evolve', creatureId, stage?, at }
    stats: { pets: 0, treats: 0 },
    lastRecapMonth: null,
    debugOffset: 0,
  };
}

let state = load();
function load() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) { const st = Object.assign(defaultState(), JSON.parse(raw)); st.stats = Object.assign({ pets: 0, treats: 0 }, st.stats); return st; }
  } catch (e) { /* storage unavailable: play without saving */ }
  return defaultState();
}
function save() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch (e) { /* ignore */ }
}

const now = () => Date.now() + (state.debugOffset || 0);
const uid = () => Math.random().toString(36).slice(2, 10);
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (sel, root = document) => root.querySelector(sel);

function hobbyOf(c) { return HOBBIES[c.hobby] || HOBBIES.custom; }
function hobbyLabel(c) { return c.hobbyLabel || hobbyOf(c).label; }
function say(c, kind, friend) {
  return pick(LINES[kind]).replace('{owner}', OWNER_NAME).replace('{hobby}', hobbyLabel(c).toLowerCase()).replace('{friend}', friend ? friend.name : '');
}

// ---------- Calendar occasions ----------
const pad2 = n => String(n).padStart(2, '0');
function mmdd(d) { return pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
function occasion() {
  const d = new Date(now()), m = d.getMonth(), md = mmdd(d);
  return {
    season: m === 11 || m <= 1 ? 'winter' : m <= 4 ? 'spring' : m <= 7 ? 'summer' : 'autumn',
    birthday: !!BIRTHDAY && md === BIRTHDAY,
    valentines: md === '02-14',
    christmasy: m === 11,
    halloween: m === 9,
  };
}
function hatFor(c) { return c.hat || (occasion().birthday ? 'party' : null); }
function spriteFor(c, expr) { return creatureSprite(stageOf(c.xp), hobbyOf(c).palette, expr, hatFor(c), c.hobby); }

// ---------- Friendships: both creatures done in the same week, two weeks or more ----------
function weekKey(ts) { const d = new Date(ts); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - d.getDay()); return d.getTime(); }
function friendships() {
  const weeks = {};
  for (const s of state.sessions) (weeks[s.creatureId] = weeks[s.creatureId] || new Set()).add(weekKey(s.at));
  const pairs = [];
  const cs = state.creatures.filter(c => !c.egg);
  for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++) {
    const a = weeks[cs[i].id], b = weeks[cs[j].id];
    if (!a || !b) continue;
    let shared = 0; a.forEach(w => { if (b.has(w)) shared++; });
    if (shared >= 2) pairs.push([cs[i], cs[j]]);
  }
  return pairs;
}
function friendsOf(c) { return friendships().filter(p => p.includes(c)).map(p => p[0] === c ? p[1] : p[0]); }

// ======================================================================
// Game rules
// ======================================================================
function stageOf(xp) { let s = 0; STAGES.forEach((st, i) => { if (xp >= st.xp) s = i; }); return s; }

function mood(c) {
  if (c.egg) return { value: 100, kind: 'egg' };
  if (state.busy.on) return { value: 70, kind: 'busy' };
  const last = c.lastSessionAt || c.hatchedAt;
  const elapsed = Math.max(0, now() - last);
  const ratio = elapsed / (c.rhythm * DAY);
  if (c.lastSessionAt && elapsed < 6 * HOUR) return { value: 100, kind: 'thrilled' };
  if (ratio < 1) return { value: 100 - 20 * ratio, kind: 'happy' };
  if (ratio < 2) return { value: 80 - 40 * (ratio - 1), kind: 'missing' };
  if (ratio < 3.5) return { value: 40 - 30 * (ratio - 2) / 1.5, kind: 'sad' };
  return { value: 10, kind: 'sleepy' };
}
const EXPR = { thrilled: 'thrilled', happy: 'happy', missing: 'ok', sad: 'sad', sleepy: 'sleepy', busy: 'sleepy' };
const MOOD_LABEL = { thrilled: 'Over the moon', happy: 'Happy', missing: 'Missing you a little', sad: 'Lonely', sleepy: 'Napping until you\'re back', busy: 'Napping (busy week)', egg: 'Waiting to hatch' };

function heartsStr(v) { const n = Math.round(v / 20); return '♥'.repeat(n) + '♡'.repeat(5 - n); }

function xpFor({ minutes, quality, milestone, challengeDone }) {
  const q = QUALITIES.find(q => q.id === quality) || QUALITIES[1];
  let xp = (XP.base + Math.min(XP.lengthCap, Math.floor(minutes / XP.perMinutes))) * q.mult;
  if (milestone) xp += XP.milestone;
  if (challengeDone) xp += XP.challenge;
  return Math.round(xp);
}
function starsFor({ minutes, quality, milestone, challengeDone }) {
  return 1 + (minutes >= 30 ? 1 : 0) + (quality === 3 ? 1 : 0) + (challengeDone ? 1 : 0) + (milestone ? 1 : 0);
}

function newChallenge(c) {
  const pool = [...(CHALLENGES[c.hobby] || []), ...CHALLENGES.generic];
  let text;
  do { text = pick(pool); } while (pool.length > 1 && c.challenge && text === c.challenge.text);
  c.challenge = { text, issuedAt: now() };
}

function setBusy(on) {
  if (on === state.busy.on) return;
  if (on) state.busy = { on: true, since: now() };
  else {
    const paused = now() - state.busy.since;
    state.creatures.forEach(c => {
      if (c.lastSessionAt) c.lastSessionAt += paused;
      if (c.hatchedAt) c.hatchedAt += paused;
    });
    state.busy = { on: false, since: 0 };
  }
  save();
}

function logSession(c, form) {
  const before = mood(c).kind;
  const stageBefore = stageOf(c.xp);
  const xp = xpFor(form);
  const stars = starsFor(form);
  const coins = Math.round(xp * XP.coinRate);
  const session = {
    id: uid(), creatureId: c.id, at: now(), minutes: form.minutes, quality: form.quality, photo: !!form.photo,
    milestone: form.milestone ? (form.milestoneText || 'A milestone!') : null,
    challenge: form.challengeDone ? c.challenge.text : null,
    note: form.note || '', xp, stars,
  };
  state.sessions.push(session);
  c.xp += xp;
  c.lastSessionAt = now();
  state.coins += coins;
  if (form.challengeDone) newChallenge(c);
  if (stageOf(c.xp) > stageBefore) state.events.push({ type: 'evolve', creatureId: c.id, stage: stageOf(c.xp), at: now() });
  if (state.busy.on) setBusy(false);
  save();
  return {
    xp, coins, stars, session,
    welcomeBack: before === 'sleepy' || before === 'sad',
    evolvedTo: stageOf(c.xp) > stageBefore ? stageOf(c.xp) : null,
  };
}

function surpriseProgress() {
  const hatched = state.creatures.filter(c => !c.egg);
  return {
    hatch: hatched.length,
    hobbies: hatched.length,
    sessions: state.sessions.length,
    milestone: state.sessions.filter(s => s.milestone).length,
    stars: state.sessions.reduce((a, s) => a + s.stars, 0),
    stage: hatched.reduce((a, c) => Math.max(a, stageOf(c.xp)), -1),
    friends: friendships().length,
    photos: state.sessions.filter(s => s.photo).length,
    pets: state.stats.pets,
  };
}
function pendingSurprises() {
  const p = surpriseProgress();
  const out = [];
  for (const s of SURPRISES) {
    if (state.surprisesSeen.includes(s.id)) continue;
    const w = s.when;
    const ok = w.type === 'stage' ? p.stage >= w.stage : (p[w.type] || 0) >= w.count;
    if (!ok) continue;
    state.surprisesSeen.push(s.id);
    if (s.gift && s.gift.coins) state.coins += s.gift.coins;
    if (s.gift && s.gift.hat && !state.ownedHats.includes(s.gift.hat)) state.ownedHats.push(s.gift.hat);
    out.push(s);
  }
  // once-a-year date notes
  const d = new Date(now()), md = mmdd(d), yr = d.getFullYear();
  for (const s of DATE_SURPRISES) {
    const key = `${s.id}-${yr}`;
    if (s.date() !== md || state.dateSurprisesSeen.includes(key)) continue;
    state.dateSurprisesSeen.push(key);
    if (s.gift && s.gift.coins) state.coins += s.gift.coins;
    if (s.gift && s.gift.hat && !state.ownedHats.includes(s.gift.hat)) state.ownedHats.push(s.gift.hat);
    out.push(s);
  }
  out.forEach(s => state.letters.push({ title: s.title, message: s.message, at: now() }));
  if (out.length) save();
  return out;
}

// ======================================================================
// Room scene
// ======================================================================
const roomCanvas = $('#room');
const rctx = roomCanvas.getContext('2d');
const bg = document.createElement('canvas'); bg.width = ROOM_W; bg.height = ROOM_H;
let bgKey = '';
const actors = new Map();
const particles = [];

function actorFor(c, i, n) {
  let a = actors.get(c.id);
  if (!a) {
    const span = ROOM_W - 40;
    a = { x: 20 + (n <= 1 ? span / 2 : span * i / (n - 1)), ground: 106 + (i % 2) * 8, dir: 1, target: null,
      nextBlink: performance.now() + 1000 + Math.random() * 3000, blinkUntil: 0, hopUntil: 0, wobbleUntil: 0, say: null, idleUntil: 0 };
    actors.set(c.id, a);
  }
  return a;
}

function currentSky() { return skyKind(new Date(now()).getHours()); }

function drawRoom(t) {
  const sky = currentSky();
  const occ = occasion();
  const key = sky + '|' + state.placedDecor.join(',') + '|' + JSON.stringify(occ);
  if (key !== bgKey) {
    const b = bg.getContext('2d'); b.clearRect(0, 0, ROOM_W, ROOM_H);
    drawRoomBackground(b, state.placedDecor, sky); drawSeasonalStatic(b, occ); bgKey = key;
  }
  rctx.clearRect(0, 0, ROOM_W, ROOM_H);
  rctx.drawImage(bg, 0, 0);
  if (state.placedDecor.includes('window')) drawWindowWeather(rctx, t, occ, sky);

  const list = state.creatures;
  const drawn = list.map((c, i) => ({ c, a: actorFor(c, i, list.length) })).sort((p, q) => p.a.ground - q.a.ground);
  for (const { c, a } of drawn) {
    const m = mood(c);
    const moving = !c.egg && (m.kind === 'happy' || m.kind === 'thrilled' || m.kind === 'missing');
    // wandering
    if (moving && t > a.idleUntil) {
      if (a.target == null || Math.abs(a.target - a.x) < 1) {
        if (a.target != null) { a.idleUntil = t + 1500 + Math.random() * 4000; a.target = null; }
        else a.target = 14 + Math.random() * (ROOM_W - 28);
      } else {
        const speed = m.kind === 'missing' ? 0.12 : 0.25;
        a.dir = a.target > a.x ? 1 : -1;
        a.x += a.dir * speed;
      }
    }
    if (t > a.nextBlink) { a.blinkUntil = t + 140; a.nextBlink = t + 2000 + Math.random() * 4000; }
    const step = Math.floor(t / 400 + a.x) % 2;
    let yOff = moving ? -step : 0;
    if (t < a.hopUntil) yOff = -Math.round(6 * Math.sin((1 - (a.hopUntil - t) / 400) * Math.PI));

    let sprite;
    if (c.egg) {
      sprite = eggSprite(hobbyOf(c).palette, c.egg.taps);
      const wob = Math.sin(t / 120) * (t < a.wobbleUntil ? 2 : (Math.floor(t / 1500) % 3 === 0 ? 1 : 0));
      rctx.fillStyle = 'rgba(80,40,40,0.15)'; rctx.fillRect(Math.round(a.x) - 8, a.ground - 1, 16, 2);
      rctx.save(); rctx.translate(Math.round(a.x), a.ground); rctx.rotate(wob * 0.06); rctx.drawImage(sprite, -16, -32); rctx.restore();
      continue;
    }
    let expr = EXPR[m.kind];
    if (t < a.blinkUntil && expr !== 'sleepy' && expr !== 'thrilled') expr = 'blink';
    if (t < a.hopUntil) expr = 'thrilled';
    sprite = spriteFor(c, expr);
    const x = Math.round(a.x), y = a.ground;
    rctx.fillStyle = 'rgba(80,40,40,0.15)'; rctx.fillRect(x - 9, y - 1, 18, 2);
    rctx.save();
    rctx.translate(x, y + yOff);
    if (a.dir < 0) rctx.scale(-1, 1);
    rctx.drawImage(sprite, -16, -32);
    rctx.restore();
    if (m.kind === 'sleepy' || m.kind === 'busy') {
      const zt = (t / 900 + a.x) % 3;
      rctx.fillStyle = '#7b6bd6';
      drawZ(rctx, x + 9 + Math.round(zt * 2), y - 26 - Math.round(zt * 4));
    }
  }
  drawParticles(rctx, t);
  updateBubbles(t);
}

function drawZ(ctx, x, y) { ctx.fillRect(x, y, 4, 1); ctx.fillRect(x + 2, y + 1, 1, 1); ctx.fillRect(x + 1, y + 2, 1, 1); ctx.fillRect(x, y + 3, 4, 1); }

function spawnHearts(x, y, n = 6, target = particles) {
  for (let i = 0; i < n; i++) target.push({ x: x + (Math.random() - 0.5) * 16, y: y - Math.random() * 6, vy: -0.25 - Math.random() * 0.3, born: performance.now() + i * 90, life: 1400 });
}
function drawParticles(ctx, t, list = particles) {
  const h = heartSprite();
  for (let i = list.length - 1; i >= 0; i--) {
    const p = list[i];
    const age = t - p.born;
    if (age < 0) continue;
    if (age > p.life) { list.splice(i, 1); continue; }
    ctx.globalAlpha = 1 - age / p.life;
    ctx.drawImage(h, Math.round(p.x - 3), Math.round(p.y + p.vy * age / 16));
    ctx.globalAlpha = 1;
  }
}

// Speech bubbles (DOM, so text is readable)
const bubbleLayer = $('#bubbles');
let nextChatter = performance.now() + 2500;
function updateBubbles(t) {
  if (t > nextChatter && state.creatures.length) {
    const pairs = state.busy.on ? [] : friendships();
    if (pairs.length && Math.random() < 0.4) {
      const [c1, c2] = pick(pairs).sort(() => Math.random() - 0.5);
      const a1 = actors.get(c1.id), a2 = actors.get(c2.id);
      if (a1 && a2 && !a1.say && !a2.say) {
        a1.say = { text: say(c1, 'friendHello', c2), until: t + 2200 };
        a2.say = { text: say(c2, 'friendReply', c1), until: t + 4800, from: t + 2200 };
        a1.target = clamp(a2.x + (a1.x < a2.x ? -14 : 14), 14, ROOM_W - 14); a1.idleUntil = 0;
        a2.hopUntil = t + 2600;
      }
    } else {
      const c = pick(state.creatures);
      const a = actors.get(c.id);
      if (a && !a.say) a.say = { text: c.egg ? pick(LINES.egg) : say(c, mood(c).kind === 'busy' ? 'busy' : mood(c).kind), until: t + 3500 };
    }
    nextChatter = t + 6000 + Math.random() * 6000;
  }
  const want = new Set();
  for (const c of state.creatures) {
    const a = actors.get(c.id);
    if (!a || !a.say) continue;
    if (t > a.say.until) { a.say = null; continue; }
    if (a.say.from && t < a.say.from) continue;
    want.add(c.id);
    let el = bubbleLayer.querySelector(`[data-id="${c.id}"]`);
    if (!el) { el = document.createElement('div'); el.className = 'bubble'; el.dataset.id = c.id; bubbleLayer.appendChild(el); }
    if (el.textContent !== a.say.text) el.textContent = a.say.text;
    el.style.left = (clamp(a.x, 30, ROOM_W - 30) / ROOM_W * 100) + '%';
    el.style.top = ((a.ground - (c.egg ? 30 : 28 + stageOf(c.xp) * 2)) / ROOM_H * 100) + '%';
  }
  bubbleLayer.querySelectorAll('.bubble').forEach(el => { if (!want.has(el.dataset.id)) el.remove(); });
}

roomCanvas.addEventListener('click', e => {
  const rect = roomCanvas.getBoundingClientRect();
  const x = (e.clientX - rect.left) / rect.width * ROOM_W;
  const y = (e.clientY - rect.top) / rect.height * ROOM_H;
  let best = null, bd = 1e9;
  for (const c of state.creatures) {
    const a = actors.get(c.id);
    if (!a) continue;
    if (Math.abs(x - a.x) < 14 && y > a.ground - 28 && y < a.ground + 4) {
      const d = Math.abs(x - a.x); if (d < bd) { bd = d; best = c; }
    }
  }
  if (best) {
    const a = actors.get(best.id);
    a.hopUntil = performance.now() + 400;
    if (!best.egg) spawnHearts(a.x, a.ground - 24, 3);
    Sfx.tap();
    openCreature(best.id);
  }
});

// ======================================================================
// Stage view (creature close-up inside sheets)
// ======================================================================
let stageScene = null; // { canvas, ctx, c, particles, hopUntil, expr? }
function mountStage(container, c, opts = {}) {
  const wrap = document.createElement('div');
  wrap.className = 'stage-view';
  const cv = document.createElement('canvas'); cv.width = 52; cv.height = 38;
  wrap.appendChild(cv);
  const bub = document.createElement('div'); bub.className = 'bubble'; bub.textContent = opts.line || '';
  if (!opts.line) bub.style.display = 'none';
  wrap.appendChild(bub);
  const food = document.createElement('div'); food.className = 'food hidden'; wrap.appendChild(food);
  container.appendChild(wrap);
  stageScene = { canvas: cv, ctx: cv.getContext('2d'), c, particles: [], hopUntil: 0, forceExpr: opts.expr || null, flashUntil: 0, nextBlink: 0, blinkUntil: 0,
    bubble: bub, food, munchUntil: 0,
    say(text) { bub.textContent = text; bub.style.display = ''; bub.style.animation = 'none'; void bub.offsetWidth; bub.style.animation = ''; } };
  if (opts.hearts) { stageScene.hopUntil = performance.now() + 500; spawnHearts(26, 10, 8, stageScene.particles); }
  cv.addEventListener('click', () => onStageTap());
  return stageScene;
}

function drawStage(t) {
  const s = stageScene;
  if (!s || !document.body.contains(s.canvas)) { stageScene = null; return; }
  const ctx = s.ctx, c = s.c;
  ctx.clearRect(0, 0, 52, 38);
  ellipse(ctx, 26, 35, 15, 2, '#f5c6d2');
  let y = 36;
  if (t < s.hopUntil) y -= Math.round(4 * Math.sin((1 - (s.hopUntil - t) / 500) * Math.PI));
  if (c.egg) {
    const wob = t < s.wobbleUntil ? Math.sin(t / 50) * 0.12 : Math.sin(t / 400) * 0.03;
    ctx.save(); ctx.translate(26, 36); ctx.rotate(wob); ctx.drawImage(eggSprite(hobbyOf(c).palette, c.egg.taps), -16, -32); ctx.restore();
  } else {
    let expr = s.forceExpr || EXPR[mood(c).kind];
    if (t > s.nextBlink) { s.blinkUntil = t + 140; s.nextBlink = t + 2500 + Math.random() * 3000; }
    if (t < s.blinkUntil && expr !== 'sleepy' && expr !== 'thrilled') expr = 'blink';
    if (t < s.hopUntil) expr = 'thrilled';
    if (t < s.munchUntil) expr = Math.floor(t / 150) % 2 ? 'thrilled' : 'happy';
    const bob = (expr === 'sleepy') ? 0 : Math.floor(t / 450) % 2;
    ctx.drawImage(spriteFor(c, expr), 10, y - 32 - bob);
    if (expr === 'sleepy') { ctx.fillStyle = '#7b6bd6'; const zt = (t / 900) % 3; drawZ(ctx, 38 + Math.round(zt * 2), 10 - Math.round(zt * 3)); }
  }
  if (t < s.flashUntil) { ctx.fillStyle = `rgba(255,255,255,${Math.min(1, (s.flashUntil - t) / 600)})`; ctx.fillRect(0, 0, 52, 38); }
  drawParticles(ctx, t, s.particles);
}

let onStageTap = () => {};

// ======================================================================
// Main loop
// ======================================================================
let lastFrame = 0;
function loop(t) {
  requestAnimationFrame(loop);
  if (t - lastFrame < 50) return; // ~20fps feels nicely retro
  lastFrame = t;
  if ($('#tab-room').classList.contains('active')) drawRoom(t);
  if (stageScene) drawStage(t);
}

// ======================================================================
// UI helpers
// ======================================================================
const sheet = $('#sheet');
const sheetBody = $('.sheet-body', sheet);
let sheetOnClose = null;
function openSheet(html, { center = false, onClose = null } = {}) {
  sheetBody.className = 'sheet-body' + (center ? ' center' : '');
  sheetBody.innerHTML = `<button class="close" aria-label="Close">✕</button>` + html;
  sheet.classList.remove('hidden');
  sheetBody.scrollTop = 0;
  $('.close', sheetBody).onclick = closeSheet;
  sheetOnClose = onClose;
  onStageTap = () => {};
  return sheetBody;
}
function closeSheet() {
  sheet.classList.add('hidden');
  sheetBody.innerHTML = '';
  stageScene = null;
  const cb = sheetOnClose; sheetOnClose = null;
  renderAll();
  if (cb) cb();
}
$('.sheet-backdrop', sheet).onclick = closeSheet;

let toastTimer;
function toast(msg) {
  const el = $('#toast'); el.textContent = msg; el.classList.remove('hidden');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.add('hidden'), 2200);
}

function miniCanvas(c, size = 32) {
  const cv = document.createElement('canvas'); cv.width = size; cv.height = size;
  const ctx = cv.getContext('2d');
  if (c.egg) ctx.drawImage(eggSprite(hobbyOf(c).palette, c.egg.taps), 0, 0);
  else ctx.drawImage(spriteFor(c, EXPR[mood(c).kind]), 0, 0);
  return cv;
}

function fmtAgo(ts) {
  if (!ts) return 'not yet';
  const d = now() - ts;
  if (d < HOUR) return 'just now';
  if (d < DAY) return Math.round(d / HOUR) + 'h ago';
  const days = Math.round(d / DAY);
  return days === 1 ? 'yesterday' : days + ' days ago';
}
function rhythmLabel(days) { const r = RHYTHMS.find(r => r.days === days); return r ? r.label.toLowerCase() : `every ${days} days`; }
function dayKey(ts) { const d = new Date(ts); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; }

function xpProgress(c) {
  const s = stageOf(c.xp);
  if (s >= STAGES.length - 1) return { pct: 100, text: `${c.xp} XP · fully grown legend!` };
  const lo = STAGES[s].xp, hi = STAGES[s + 1].xp;
  return { pct: Math.round((c.xp - lo) / (hi - lo) * 100), text: `${c.xp} / ${hi} XP to ${STAGES[s + 1].name}` };
}

// Run a queue of modal steps one after another.
function runQueue(steps) {
  const next = steps.shift();
  if (next) next(() => runQueue(steps));
}

// ======================================================================
// Room tab
// ======================================================================
function renderRoomTab() {
  $('#busyBanner').classList.toggle('hidden', !state.busy.on);
  const list = $('#creatureList');
  list.innerHTML = '';
  state.creatures.forEach(c => {
    const b = document.createElement('button');
    b.className = 'card ccard';
    const m = mood(c);
    const prog = c.egg ? null : xpProgress(c);
    b.appendChild(miniCanvas(c));
    const info = document.createElement('div'); info.className = 'info';
    info.innerHTML = c.egg
      ? `<div class="name">${esc(c.name)}</div><div class="sub">${hobbyOf(c).emoji} ${esc(hobbyLabel(c))} · an egg! Tap to hatch</div>`
      : `<div class="name">${esc(c.name)} <span class="pill">${STAGES[stageOf(c.xp)].name}</span></div>
         <div class="sub">${hobbyOf(c).emoji} ${esc(hobbyLabel(c))} · <span class="hearts" style="color:#e8789a">${heartsStr(m.value)}</span></div>
         <div class="bar"><i style="width:${prog.pct}%"></i></div>`;
    b.appendChild(info);
    b.onclick = () => openCreature(c.id);
    list.appendChild(b);
  });
  const h = document.createElement('button');
  h.className = 'card ccard hatch-card';
  h.textContent = state.creatures.length ? '🥚 Hatch a new hobby friend' : '🥚 Hatch your first hobby friend!';
  h.onclick = openHatch;
  list.appendChild(h);
}

// ======================================================================
// Creature sheet
// ======================================================================
function openCreature(id) {
  const c = state.creatures.find(c => c.id === id);
  if (!c) return;
  if (c.egg) return openEgg(c);
  const m = mood(c);
  const prog = xpProgress(c);
  const body = openSheet(`
    <h2>${esc(c.name)} <span class="pill">${STAGES[stageOf(c.xp)].name}</span></h2>
    <div class="sub" style="color:var(--muted);font-size:14px">${hobbyOf(c).emoji} ${esc(hobbyLabel(c))} friend</div>
    <div id="stageMount"></div>
    <div class="stats">
      <div class="row"><span>Mood</span><span><span class="hearts" style="color:#e8789a">${heartsStr(m.value)}</span> ${MOOD_LABEL[m.kind]}</span></div>
      <div class="row"><span>Likes ${esc(hobbyLabel(c).toLowerCase())}</span><span>${rhythmLabel(c.rhythm)}</span></div>
      <div class="row"><span>Last session</span><span>${fmtAgo(c.lastSessionAt)}</span></div>
      ${friendsOf(c).length ? `<div class="row"><span>Best friends</span><span>💞 ${friendsOf(c).map(f => esc(f.name)).join(', ')}</span></div>` : ''}
      <div><div class="row"><span>Growing</span><span>${prog.text}</span></div><div class="bar gold"><i style="width:${prog.pct}%"></i></div></div>
    </div>
    <div class="challenge">
      <div class="t">${esc(c.name.toUpperCase())}'S CHALLENGE · +${XP.challenge} XP</div>
      <div class="row"><span>${esc(c.challenge.text)}</span><button class="btn soft small" id="reroll" title="Different idea">🎲</button></div>
    </div>
    <button class="btn block" id="logBtn">✨ Log ${esc(hobbyLabel(c).toLowerCase())} time</button>
    <div class="actions three">
      <button class="btn soft" id="treatBtn">🍪 Treat</button>
      <button class="btn soft" id="hatBtn">🎩 Hats</button>
      <button class="btn soft" id="editBtn">✏️ Edit</button>
    </div>
    <p class="hint-line">Tap ${esc(c.name)} to give pets ♥</p>
  `);
  const kind = m.kind === 'busy' ? 'busy' : m.kind;
  mountStage($('#stageMount', body), c, { line: say(c, kind) });
  let lastPet = 0;
  onStageTap = () => {
    const t = performance.now();
    stageScene.hopUntil = t + 500; spawnHearts(26, 8, 3, stageScene.particles);
    if (t - lastPet < 250) return;
    lastPet = t;
    state.stats.pets++; save(); Sfx.pet();
    if (Math.random() < 0.5) stageScene.say(say(c, 'pet'));
    if (state.stats.pets % 10 === 0) { const notes = pendingSurprises(); if (notes.length) afterEventWith(notes, () => openCreature(c.id)); }
  };
  $('#treatBtn', body).onclick = () => openTreats(c);
  $('#reroll', body).onclick = () => { newChallenge(c); save(); openCreature(c.id); };
  $('#logBtn', body).onclick = () => openLog(c);
  $('#hatBtn', body).onclick = () => openHats(c);
  $('#editBtn', body).onclick = () => openEdit(c);
}

function favoriteTreat(c) { let h = 0; for (const ch of c.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return TREATS[h % TREATS.length]; }
function openTreats(c) {
  const today = dayKey(now());
  const full = c.lastTreatDay === today;
  const body = openSheet(`<h2>Treat for ${esc(c.name)}</h2>
    <div id="stageMount"></div>
    <p class="hint-line">${full ? `${esc(c.name)} already had a treat today. Tomorrow! ♥` : 'One treat a day. Just because you love them.'}</p>
    <div class="treat-grid" id="tg">${TREATS.map(t => `<button data-t="${t.id}" ${full ? 'disabled' : ''}><span>${t.emoji}</span>${t.name}</button>`).join('')}</div>
    <div style="height:10px"></div><button class="btn soft block" id="back">Back</button>`);
  const st = mountStage($('#stageMount', body), c, { line: full ? pick(LINES.fullTummy) : null });
  onStageTap = () => { st.hopUntil = performance.now() + 500; spawnHearts(26, 8, 3, st.particles); Sfx.pet(); };
  body.querySelectorAll('#tg button').forEach(b => b.onclick = () => {
    if (c.lastTreatDay === dayKey(now())) return;
    const t = TREATS.find(x => x.id === b.dataset.t);
    const fav = favoriteTreat(c).id === t.id;
    c.lastTreatDay = dayKey(now()); state.stats.treats++; save();
    body.querySelectorAll('#tg button').forEach(x => x.disabled = true);
    st.food.textContent = t.emoji; st.food.classList.remove('hidden'); st.food.classList.add('drop');
    setTimeout(() => {
      st.food.classList.add('hidden'); st.food.classList.remove('drop');
      st.munchUntil = performance.now() + 900; Sfx.munch();
      setTimeout(() => {
        st.hopUntil = performance.now() + 500; spawnHearts(26, 8, fav ? 10 : 5, st.particles);
        st.say(fav ? pick(LINES.favorite) : say(c, 'treat'));
        if (fav) $('.hint-line', body).textContent = `${t.emoji} is ${c.name}'s favorite!`;
      }, 900);
    }, 650);
  });
  $('#back', body).onclick = () => openCreature(c.id);
}

function openHats(c) {
  const body = openSheet(`<h2>${esc(c.name)}'s hats</h2><div id="stageMount"></div><div class="hat-pick" id="hp"></div>
    <p style="font-size:13px;color:var(--muted)">Get more hats in the 🎀 Shop.</p>
    <button class="btn block" id="done">Done</button>`);
  mountStage($('#stageMount', body), c);
  const hp = $('#hp', body);
  const opts = [{ id: null, name: 'None' }, ...HATS.filter(h => state.ownedHats.includes(h.id))];
  opts.forEach(h => {
    const b = document.createElement('button');
    b.className = (c.hat || null) === h.id ? 'on' : '';
    if (h.id) b.appendChild(hatOnCreature(h.id)); else b.innerHTML = '<div style="font-size:20px;height:28px">🚫</div>';
    b.appendChild(document.createTextNode(h.name));
    b.onclick = () => { c.hat = h.id; save(); hp.querySelectorAll('button').forEach(x => x.classList.remove('on')); b.classList.add('on'); stageScene.hopUntil = performance.now() + 500; };
    hp.appendChild(b);
  });
  $('#done', body).onclick = () => openCreature(c.id);
}

function openEdit(c) {
  const body = openSheet(`<h2>${esc(c.name)}'s settings</h2>
    <label class="field">Name</label><input type="text" id="nm" maxlength="16" value="${esc(c.name)}">
    <label class="field">How often ${esc(c.name)} likes ${esc(hobbyLabel(c).toLowerCase())}</label>
    <select id="rh">${RHYTHMS.map(r => `<option value="${r.days}" ${r.days === c.rhythm ? 'selected' : ''}>${r.label}</option>`).join('')}</select>
    <div style="height:16px"></div>
    <button class="btn block" id="sv">Save</button>
    <div style="height:24px"></div>
    <button class="btn soft block" id="bye" style="color:#b0566e">Say goodbye to ${esc(c.name)}…</button>`);
  $('#sv', body).onclick = () => {
    c.name = $('#nm', body).value.trim() || c.name;
    c.rhythm = parseFloat($('#rh', body).value);
    save(); openCreature(c.id);
  };
  $('#bye', body).onclick = () => {
    if (!confirm(`Let ${c.name} go? Their logbook entries will stay.`)) return;
    state.creatures = state.creatures.filter(x => x.id !== c.id);
    actors.delete(c.id);
    save(); closeSheet();
  };
}

// ======================================================================
// Hatching
// ======================================================================
function openHatch() {
  let chosen = null;
  const body = openSheet(`<h2>A new egg! 🥚</h2>
    <p style="margin:4px 0;color:var(--muted);font-size:14px">Which hobby will this little one love?</p>
    <div class="hobby-grid" id="hg"></div>
    <div id="custom" class="hidden"><label class="field">What's the hobby?</label><input type="text" id="cl" maxlength="20" placeholder="e.g. Pottery"></div>
    <label class="field">Name</label>
    <div style="display:flex;gap:8px"><input type="text" id="nm" maxlength="16" value="${pick(NAME_IDEAS)}"><button class="btn soft small" id="rn">🎲</button></div>
    <label class="field">How often do they like it?</label>
    <select id="rh">${RHYTHMS.map(r => `<option value="${r.days}">${r.label}</option>`).join('')}</select>
    <div style="height:16px"></div>
    <button class="btn block" id="go" disabled>Get the egg</button>`);
  const hg = $('#hg', body);
  Object.entries(HOBBIES).forEach(([key, h]) => {
    const b = document.createElement('button');
    b.innerHTML = `<span>${h.emoji}</span>${h.label}`;
    b.onclick = () => {
      chosen = key;
      hg.querySelectorAll('button').forEach(x => x.classList.remove('on')); b.classList.add('on');
      $('#custom', body).classList.toggle('hidden', key !== 'custom');
      $('#rh', body).value = String(h.rhythm);
      $('#go', body).disabled = false;
    };
    hg.appendChild(b);
  });
  $('#rn', body).onclick = () => { $('#nm', body).value = pick(NAME_IDEAS); };
  $('#go', body).onclick = () => {
    if (!chosen) return;
    const c = {
      id: uid(), name: $('#nm', body).value.trim() || pick(NAME_IDEAS), hobby: chosen,
      hobbyLabel: chosen === 'custom' ? ($('#cl', body).value.trim() || 'My hobby') : null,
      rhythm: parseFloat($('#rh', body).value), xp: 0, hat: null,
      egg: { taps: 0 }, bornAt: now(), hatchedAt: null, lastSessionAt: null, challenge: null,
    };
    newChallenge(c);
    state.creatures.push(c);
    save();
    openEgg(c);
  };
}

const TAPS_TO_HATCH = 6;
function openEgg(c) {
  const body = openSheet(`<h2>${esc(c.name)}'s egg</h2>
    <div class="sub" style="color:var(--muted);font-size:14px">${hobbyOf(c).emoji} ${esc(hobbyLabel(c))}</div>
    <div id="stageMount"></div>
    <p class="pixel" style="text-align:center;font-size:18px;margin:4px 0" id="hint">Tap the egg to help it hatch!</p>`);
  mountStage($('#stageMount', body), c);
  onStageTap = () => {
    if (!c.egg) return;
    c.egg.taps++;
    stageScene.wobbleUntil = performance.now() + 350;
    Sfx.crack();
    const left = TAPS_TO_HATCH - c.egg.taps;
    $('#hint', body).textContent = left > 3 ? 'Keep going…' : left > 0 ? 'It\'s moving!!' : '!!!';
    if (left <= 0) {
      c.egg = null;
      c.hatchedAt = now();
      state.events.push({ type: 'hatch', creatureId: c.id, at: now() });
      save();
      Sfx.hatch();
      stageScene.flashUntil = performance.now() + 600;
      stageScene.hopUntil = performance.now() + 500;
      spawnHearts(26, 8, 10, stageScene.particles);
      $('#hint', body).innerHTML = `Say hi to <b>${esc(c.name)}</b>! ♥`;
      const go = document.createElement('button');
      go.className = 'btn block'; go.textContent = 'Hi ' + c.name + '!';
      go.onclick = () => afterEvent(() => openCreature(c.id));
      body.appendChild(go);
    } else save();
  };
}

// ======================================================================
// Logging
// ======================================================================
const MILESTONE_HINTS = {
  guitar: 'Learned a new song!', piano: 'Learned a new piece!', singing: 'Nailed a tricky note!', reading: 'Finished a book!',
  writing: 'Finished a chapter!', drawing: 'Finished a piece!', knitting: 'Finished a project!', baking: 'Nailed a new recipe!',
  cooking: 'Made a new dish!', gardening: 'First harvest!', running: 'New distance!', climbing: 'Sent my project!',
  yoga: 'Got a new pose!', dance: 'Learned a full routine!', photo: 'Got a favorite shot!',
};

function openLog(c) {
  const f = { minutes: 30, quality: 2, milestone: false, milestoneText: '', challengeDone: false, note: '' };
  const body = openSheet(`<h2>Log ${esc(hobbyLabel(c).toLowerCase())} ✨</h2>
    <div class="sub" style="color:var(--muted);font-size:14px">${esc(c.name)} is so excited</div>
    <label class="field">How long?</label>
    <div class="chips" id="mins">${[10, 20, 30, 45, 60, 90, 120].map(m => `<button class="chip ${m === 30 ? 'on' : ''}" data-m="${m}">${m < 60 ? m + 'm' : (m / 60) + 'h'}</button>`).join('')}</div>
    <label class="field">How did it feel?</label>
    <div class="quality" id="q">${QUALITIES.map(q => `<button data-q="${q.id}" class="${q.id === 2 ? 'on' : ''}"><span>${q.icon}</span>${q.label}</button>`).join('')}</div>
    <button class="toggle" id="ch"><span class="box">✓</span><span><b>Did ${esc(c.name)}'s challenge</b><br><small>${esc(c.challenge.text)}</small></span></button>
    <button class="toggle" id="ms"><span class="box">✓</span><span><b>🏆 A milestone!</b><br><small>Something big: a new song, a finished project…</small></span></button>
    <div id="msWrap" class="hidden"><input type="text" id="msT" maxlength="60" placeholder="${esc(MILESTONE_HINTS[c.hobby] || 'Learned something new!')}" style="margin-top:8px"></div>
    <label class="field">Little note (optional)</label>
    <textarea id="note" maxlength="280" placeholder="What did you play / make / learn?"></textarea>
    <label class="photo-pick" id="pp"><input type="file" accept="image/*" id="ph" hidden><span id="phL">📸 Add a photo memory (optional)</span><img id="phImg" class="hidden" alt=""></label>
    <div style="height:14px"></div>
    <button class="btn block" id="save">Give ${esc(c.name)} the energy ✨</button>`);
  body.querySelectorAll('#mins .chip').forEach(b => b.onclick = () => {
    f.minutes = +b.dataset.m; body.querySelectorAll('#mins .chip').forEach(x => x.classList.toggle('on', x === b));
  });
  body.querySelectorAll('#q button').forEach(b => b.onclick = () => {
    f.quality = +b.dataset.q; body.querySelectorAll('#q button').forEach(x => x.classList.toggle('on', x === b));
  });
  $('#ch', body).onclick = e => { f.challengeDone = !f.challengeDone; e.currentTarget.classList.toggle('on', f.challengeDone); };
  $('#ms', body).onclick = e => { f.milestone = !f.milestone; e.currentTarget.classList.toggle('on', f.milestone); $('#msWrap', body).classList.toggle('hidden', !f.milestone); };
  let photoData = null;
  $('#ph', body).onchange = async e => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      photoData = await Photos.shrink(file);
      $('#phImg', body).src = photoData; $('#phImg', body).classList.remove('hidden');
      $('#phL', body).textContent = '📸 Photo added (tap to change)';
    } catch (err) { toast('Couldn\'t read that photo.'); }
  };
  $('#save', body).onclick = async () => {
    f.note = $('#note', body).value.trim();
    f.milestoneText = $('#msT', body).value.trim() || $('#msT', body).placeholder;
    f.photo = !!photoData;
    const res = logSession(c, f);
    if (photoData) { try { await Photos.put(res.session.id, photoData); } catch (err) { res.session.photo = false; save(); toast('Photo couldn\'t be saved on this device.'); } }
    Sfx.log();
    const a = actors.get(c.id); if (a) { a.hopUntil = performance.now() + 400; spawnHearts(a.x, a.ground - 24, 5); }
    showCelebration(c, res);
  };
}

function showCelebration(c, res) {
  const steps = [];
  steps.push(next => {
    const line = res.welcomeBack ? pick(LINES.welcomeBack) : say(c, 'thrilled');
    const body = openSheet(`<div class="celebrate">
      <div class="big">${res.session.milestone ? '🏆 ' + esc(res.session.milestone) : esc(c.name) + ' feels amazing!'}</div>
      <div id="stageMount"></div>
      <div class="rewards"><span>+${res.xp} XP</span><span style="color:#b07a12">✦${res.coins}</span><span style="color:var(--gold)">${'★'.repeat(res.stars)}</span></div>
      <button class="btn block" id="ok">Yay!</button></div>`, { center: true });
    mountStage($('#stageMount', body), c, { line, hearts: true, expr: 'thrilled' });
    onStageTap = () => { stageScene.hopUntil = performance.now() + 500; spawnHearts(26, 8, 4, stageScene.particles); };
    $('#ok', body).onclick = next;
  });
  if (res.evolvedTo != null) steps.push(next => showEvolution(c, res.evolvedTo, next));
  steps.push(next => afterEvent(() => openCreature(c.id)));
  runQueue(steps);
}

function showEvolution(c, stage, next) {
  const body = openSheet(`<div class="celebrate">
    <div class="big">✨ ${esc(c.name)} is growing! ✨</div>
    <div id="stageMount"></div>
    <p class="pixel" style="font-size:18px;margin:6px 0">${esc(c.name)} became a <b>${STAGES[stage].name}</b>!</p>
    ${stage === 3 ? `<p style="margin:0 0 10px">…and got ${ACCESSORY_NAMES[c.hobby] || ACCESSORY_NAMES.custom}! 🎁</p>` : ''}
    <button class="btn block" id="ok">So proud of you!</button></div>`, { center: true });
  const s = mountStage($('#stageMount', body), c, { expr: 'thrilled' });
  s.flashUntil = performance.now() + 600; s.hopUntil = performance.now() + 500;
  spawnHearts(26, 8, 10, s.particles);
  Sfx.evolve();
  $('#ok', body).onclick = next;
}

// After hatching/logging: show any surprise notes, then continue.
function afterEvent(then) { afterEventWith(pendingSurprises(), then); }
function showLetter(s, next) {
  Sfx.letter();
  const g = s.gift || {};
  const gift = (g.coins ? `<p class="pixel" style="color:#b07a12;font-size:18px;margin:6px 0">+✦${g.coins} sparkles</p>` : '')
    + (g.hat ? `<p class="pixel" style="font-size:18px;margin:6px 0">🎁 You got the ${esc((HATS.find(h => h.id === g.hat) || {}).name || 'gift')}!</p>` : '');
  const body = openSheet(`<div class="celebrate"><div class="envelope">💌</div>
    <div class="big">${esc(s.title)}</div>
    <div class="letter">${esc(s.message)}</div>${gift}
    <button class="btn block" id="ok">♥</button></div>`, { center: true, onClose: next });
  $('#ok', body).onclick = () => closeSheet();
}
function afterEventWith(notes, then) {
  const steps = notes.map(s => next => showLetter(s, next));
  steps.push(() => then());
  runQueue(steps);
}
// ======================================================================
// Logbook tab
// ======================================================================
let calMonth = null;
function renderLogTab() {
  const el = $('#tab-log');
  const sessions = [...state.sessions].sort((a, b) => b.at - a.at);
  const totalStars = sessions.reduce((a, s) => a + s.stars, 0);
  const milestones = sessions.filter(s => s.milestone);
  if (!calMonth) { const d = new Date(now()); calMonth = { y: d.getFullYear(), m: d.getMonth() }; }

  const byDay = {};
  sessions.forEach(s => { const k = dayKey(s.at); byDay[k] = (byDay[k] || 0) + s.stars; });
  const first = new Date(calMonth.y, calMonth.m, 1);
  const daysIn = new Date(calMonth.y, calMonth.m + 1, 0).getDate();
  const todayKey = dayKey(now());
  let cells = ['S', 'M', 'T', 'W', 'T', 'F', 'S'].map(d => `<div class="dow">${d}</div>`).join('');
  for (let i = 0; i < first.getDay(); i++) cells += '<div class="day empty"></div>';
  for (let d = 1; d <= daysIn; d++) {
    const k = `${calMonth.y}-${calMonth.m}-${d}`;
    const st = byDay[k] || 0;
    cells += `<div class="day ${st ? 'has' : ''} ${k === todayKey ? 'today' : ''}">${d}${st ? `<span class="s">${st >= 4 ? '🌟' : '⭐'}</span>` : ''}</div>`;
  }
  const cName = id => { const c = state.creatures.find(c => c.id === id); return c ? c : { name: 'an old friend', hobby: 'custom' }; };

  el.innerHTML = `
    <div class="summary">
      <div class="card"><b style="color:var(--gold)">${totalStars}</b><small>gold stars</small></div>
      <div class="card"><b>${sessions.length}</b><small>sessions</small></div>
      <div class="card"><b>${milestones.length}</b><small>milestones</small></div>
    </div>
    <div class="section-title cal-head"><button id="pm">‹</button><span>${first.toLocaleString(undefined, { month: 'long', year: 'numeric' })}</span><button id="nm">›</button></div>
    <div class="card"><div class="cal">${cells}</div></div>
    <button class="btn soft block" id="recapBtn" style="margin-top:10px">📅 ${first.toLocaleString(undefined, { month: 'long' })} recap</button>
    <div class="section-title">🏆 Trophy shelf</div>
    <div class="card">${milestones.length ? milestones.map(s => { const c = cName(s.creatureId); return `<div class="trophy">${s.photo ? `<img class="thumb" data-photo="${s.id}" alt="">` : '<span style="font-size:24px">🏆</span>'}<div><div>${esc(s.milestone)}</div><div style="font-size:12px;color:var(--muted)">${esc(c.name)} · ${new Date(s.at).toLocaleDateString()}</div></div></div>`; }).join('') : '<div class="empty-note">Milestones you log will sit here, all shiny.</div>'}</div>
    <div class="section-title">📖 Logbook</div>
    <div class="card" id="entries">${sessions.length ? '' : '<div class="empty-note">No entries yet. Every session earns a gold star ⭐</div>'}</div>
    <div style="height:12px"></div>`;
  const entries = $('#entries', el);
  sessions.slice(0, 100).forEach(s => {
    const c = cName(s.creatureId);
    const q = QUALITIES.find(q => q.id === s.quality) || QUALITIES[1];
    const row = document.createElement('div');
    row.className = 'entry';
    row.innerHTML = `<div class="em">${(HOBBIES[c.hobby] || HOBBIES.custom).emoji}</div>
      <div class="main">
        <div><b>${esc(c.name)}</b> · ${s.minutes} min ${q.icon} <span class="stars">${'★'.repeat(s.stars)}</span></div>
        <div class="meta">${new Date(s.at).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}${s.challenge ? ' · ✅ ' + esc(s.challenge) : ''}</div>
        ${s.milestone ? `<div class="note">🏆 ${esc(s.milestone)}</div>` : ''}
        ${s.note ? `<div class="note">${esc(s.note)}</div>` : ''}
        ${s.photo ? `<img class="thumb big" data-photo="${s.id}" alt="">` : ''}
      </div>
      <button class="del" title="Delete entry">✕</button>`;
    $('.del', row).onclick = () => {
      if (!confirm('Delete this entry?')) return;
      state.sessions = state.sessions.filter(x => x.id !== s.id);
      const cc = state.creatures.find(x => x.id === s.creatureId);
      if (cc) cc.xp = Math.max(0, cc.xp - s.xp);
      if (s.photo) Photos.del(s.id).catch(() => {});
      save(); renderAll();
    };
    entries.appendChild(row);
  });
  el.querySelectorAll('img[data-photo]').forEach(img => {
    Photos.get(img.dataset.photo).then(src => { if (src) img.src = src; else img.remove(); }).catch(() => img.remove());
    img.onclick = () => { if (img.src) openSheet(`<img class="photo-view" src="${img.src}" alt="">`, { center: true }); };
  });
  $('#recapBtn', el).onclick = () => openRecap(calMonth.y, calMonth.m);
  $('#pm', el).onclick = () => { calMonth.m--; if (calMonth.m < 0) { calMonth.m = 11; calMonth.y--; } renderLogTab(); };
  $('#nm', el).onclick = () => { calMonth.m++; if (calMonth.m > 11) { calMonth.m = 0; calMonth.y++; } renderLogTab(); };
}

// ======================================================================
// Shop tab
// ======================================================================
function renderShopTab() {
  const el = $('#tab-shop');
  el.innerHTML = `<p style="color:var(--muted);font-size:14px;margin:4px 0 0">Earn sparkles ✦ by doing your hobbies.</p>
    <div class="section-title">🎩 Hats</div><div class="shop-grid" id="hats"></div>
    <div class="section-title">🪴 Room decor</div><div class="shop-grid" id="decor"></div><div style="height:12px"></div>`;
  const hats = $('#hats', el);
  HATS.forEach(h => {
    const owned = state.ownedHats.includes(h.id);
    if (h.price == null && !owned) {
      const d = document.createElement('div'); d.className = 'card shop-item';
      d.innerHTML = `<div style="font-size:40px;height:56px;line-height:56px">🎁</div><div class="n">Mystery hat</div><div class="owned" style="color:var(--muted)">A surprise for later…</div>`;
      hats.appendChild(d); return;
    }
    hats.appendChild(shopItem(hatOnCreature(h.id), h.name, h.price, owned, owned ? 'Owned ♥' : null, () => {
      state.coins -= h.price; state.ownedHats.push(h.id); save(); Sfx.coin(); toast(`Got the ${h.name}! Put it on in a creature's 🎩 Hats.`); renderAll();
    }));
  });
  const decor = $('#decor', el);
  DECOR.forEach(d => {
    const owned = state.ownedDecor.includes(d.id);
    const placed = state.placedDecor.includes(d.id);
    const item = shopItem(decorPreview(d.id), d.name, d.price, owned, null, () => {
      state.coins -= d.price; state.ownedDecor.push(d.id); state.placedDecor.push(d.id); save(); Sfx.coin(); toast(`${d.name} added to the room!`); renderAll();
    });
    if (owned) {
      const t = document.createElement('button');
      t.className = 'btn soft small'; t.textContent = placed ? 'In room ✓' : 'Put in room';
      t.onclick = () => {
        state.placedDecor = placed ? state.placedDecor.filter(x => x !== d.id) : [...state.placedDecor, d.id];
        save(); renderAll();
      };
      item.appendChild(t);
    }
    decor.appendChild(item);
  });
}

function shopItem(preview, name, price, owned, ownedLabel, onBuy) {
  const d = document.createElement('div'); d.className = 'card shop-item';
  d.appendChild(preview);
  const n = document.createElement('div'); n.className = 'n'; n.textContent = name; d.appendChild(n);
  if (owned) {
    if (ownedLabel) { const o = document.createElement('div'); o.className = 'owned'; o.textContent = ownedLabel; d.appendChild(o); }
  } else {
    const b = document.createElement('button');
    b.className = 'btn small'; b.textContent = `✦ ${price}`;
    b.disabled = state.coins < price;
    b.onclick = onBuy;
    d.appendChild(b);
  }
  return d;
}

// ======================================================================
// More tab
// ======================================================================
function renderMoreTab() {
  const el = $('#tab-more');
  el.innerHTML = `<div class="more">
    <div class="section-title">🌙 Busy-week mode</div>
    <div class="card">
      <p style="margin-top:0">Life gets busy. Turn this on and your friends take a cozy nap: no one gets lonely, and the clock stops until you're back. Logging any session turns it off.</p>
      <button class="btn block ${state.busy.on ? 'soft' : ''}" id="busy">${state.busy.on ? '☀️ I\'m back! Wake everyone up' : '🌙 Start busy-week mode'}</button>
    </div>
    <div class="section-title">💌 Letters</div>
    <div class="card">
      <p style="margin-top:0">Every note you've received, to read again whenever.</p>
      <button class="btn soft block" id="letters">Open letters (${state.letters.length})</button>
    </div>
    <div class="section-title">🔊 Sound</div>
    <div class="card"><button class="btn soft block" id="snd">${Sfx.muted ? '🔇 Sound is off (tap to turn on)' : '🔊 Sound is on (tap to mute)'}</button></div>
    <div class="section-title">💾 Your data</div>
    <div class="card">
      <p style="margin-top:0">Everything is saved on this phone. Save a backup file now and then, or use it to move to a new phone. (Photos stay on this phone.)</p>
      <div class="actions"><button class="btn soft" id="exp">Save backup</button><label class="btn soft" for="impF">Restore</label></div>
      <input type="file" id="impF" accept=".json,application/json" hidden>
    </div>
    ${DEBUG ? `<div class="section-title">🛠 Debug</div><div class="card"><p style="margin-top:0">Time offset: ${(state.debugOffset / DAY).toFixed(1)} days</p>
      <div class="actions"><button class="btn soft" id="tw1">+1 day</button><button class="btn soft" id="tw0">Reset time</button>
      <button class="btn soft" id="c500">+500 ✦</button><button class="btn soft" id="wipe">Wipe all</button></div></div>` : ''}
    <p style="text-align:center;margin-top:24px">Made with ♥ for ${esc(OWNER_NAME)}</p>
  </div>`;
  $('#busy', el).onclick = () => { setBusy(!state.busy.on); toast(state.busy.on ? 'Shh… everyone\'s napping 🌙' : 'Good morning, friends! ☀️'); renderAll(); };
  $('#letters', el).onclick = openLetters;
  $('#snd', el).onclick = () => { Sfx.setMuted(!Sfx.muted); Sfx.tap(); renderAll(); };
  $('#exp', el).onclick = () => {
    const blob = new Blob([JSON.stringify(state)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `hobbygachi-backup-${new Date(now()).toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    toast('Backup saved ♥');
  };
  $('#impF', el).onchange = async e => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      const st = Object.assign(defaultState(), JSON.parse(await file.text()));
      if (!Array.isArray(st.creatures)) throw new Error('bad');
      if (!confirm('Replace everything on this phone with this backup?')) return;
      state = st; actors.clear(); save(); toast('Restored ♥'); renderAll();
    } catch (err) { toast('That backup didn\'t look right.'); }
  };
  if (DEBUG) {
    $('#tw1', el).onclick = () => { state.debugOffset += DAY; save(); renderAll(); };
    $('#tw0', el).onclick = () => { state.debugOffset = 0; save(); renderAll(); };
    $('#c500', el).onclick = () => { state.coins += 500; save(); renderAll(); };
    $('#wipe', el).onclick = () => { if (confirm('Wipe everything?')) { state = defaultState(); actors.clear(); save(); renderAll(); } };
  }
}

// ======================================================================
// Tabs + boot
// ======================================================================
let activeTab = 'room';
document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => {
  activeTab = b.dataset.tab;
  document.querySelectorAll('.tabs button').forEach(x => x.classList.toggle('active', x === b));
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.id === 'tab-' + activeTab));
  renderAll();
  window.scrollTo(0, 0);
});

function renderAll() {
  $('#coins span').textContent = state.coins;
  if (activeTab === 'room') renderRoomTab();
  if (activeTab === 'log') renderLogTab();
  if (activeTab === 'shop') renderShopTab();
  if (activeTab === 'more') renderMoreTab();
}

// Refresh moods when coming back to the app
document.addEventListener('visibilitychange', () => { if (!document.hidden && sheet.classList.contains('hidden')) renderAll(); });

// ======================================================================
// Letters box
// ======================================================================
function openLetters() {
  const list = [...state.letters].reverse();
  const body = openSheet(`<h2>💌 Letters</h2>
    ${list.length ? list.map((l, i) => `<details class="letter-item" ${i === 0 ? 'open' : ''}><summary><b>${esc(l.title)}</b><small>${new Date(l.at).toLocaleDateString()}</small></summary><div class="letter">${esc(l.message)}</div></details>`).join('')
      : '<div class="empty-note">No letters yet… keep going ♥</div>'}`);
  return body;
}

// ======================================================================
// Gift links (made with gift.html)
// ======================================================================
function decodeGift(code) {
  const b64 = code.replace(/-/g, '+').replace(/_/g, '/');
  return JSON.parse(decodeURIComponent(escape(atob(b64))));
}
function takeGiftFromUrl() {
  const params = new URLSearchParams(location.search);
  const code = params.get('gift');
  if (!code) return null;
  params.delete('gift');
  history.replaceState(null, '', location.pathname + (params.toString() ? '?' + params : '') + location.hash);
  try {
    const g = decodeGift(code);
    if (!g.i || state.giftsRedeemed.includes(g.i)) return null;
    state.giftsRedeemed.push(g.i);
    const gift = {};
    if (g.c) { gift.coins = +g.c || 0; state.coins += gift.coins; }
    if (g.h && HATS.some(h => h.id === g.h)) { gift.hat = g.h; if (!state.ownedHats.includes(g.h)) state.ownedHats.push(g.h); }
    const letter = { title: g.t || 'A little surprise 💌', message: g.m || '♥', gift: (gift.coins || gift.hat) ? gift : null };
    state.letters.push({ title: letter.title, message: letter.message, at: now() });
    save();
    return letter;
  } catch (e) { return null; }
}

// ======================================================================
// Monthly recap
// ======================================================================
function monthStats(y, m) {
  const start = new Date(y, m, 1).getTime(), end = new Date(y, m + 1, 1).getTime();
  const ss = state.sessions.filter(s => s.at >= start && s.at < end);
  const per = {};
  ss.forEach(s => { per[s.creatureId] = (per[s.creatureId] || 0) + 1; });
  const ranked = Object.entries(per).sort((a, b) => b[1] - a[1])
    .map(([id, n]) => ({ c: state.creatures.find(c => c.id === id), n })).filter(x => x.c);
  const grew = state.events.filter(e => e.type === 'evolve' && e.at >= start && e.at < end)
    .map(e => ({ c: state.creatures.find(c => c.id === e.creatureId), stage: e.stage })).filter(x => x.c);
  const hatched = state.events.filter(e => e.type === 'hatch' && e.at >= start && e.at < end)
    .map(e => state.creatures.find(c => c.id === e.creatureId)).filter(Boolean);
  return {
    sessions: ss.length, stars: ss.reduce((a, s) => a + s.stars, 0),
    minutes: ss.reduce((a, s) => a + s.minutes, 0),
    milestones: ss.filter(s => s.milestone).map(s => s.milestone),
    ranked, grew, hatched,
  };
}

async function renderRecapImage(y, m) {
  try { await document.fonts.load('700 20px "Pixelify Sans"'); } catch (e) { /* ok */ }
  const st = monthStats(y, m);
  const W = 360;
  const lines = [];
  if (st.ranked[0]) lines.push(`Most loved: ${hobbyLabel(st.ranked[0].c)} ${hobbyOf(st.ranked[0].c).emoji} (${st.ranked[0].n}×)`);
  st.hatched.forEach(c => lines.push(`Hatched: ${c.name} ${hobbyOf(c).emoji}`));
  st.grew.forEach(g => lines.push(`${g.c.name} grew into a ${STAGES[g.stage].name}!`));
  st.milestones.slice(0, 4).forEach(t => lines.push(`🏆 ${t}`));
  const H = 330 + lines.length * 26 + 70;
  const c = document.createElement('canvas'); c.width = W * 2; c.height = H * 2;
  const x = c.getContext('2d'); x.scale(2, 2); x.imageSmoothingEnabled = false;
  x.fillStyle = '#fdf3e7'; x.fillRect(0, 0, W, H);
  x.fillStyle = '#fffaf3'; x.strokeStyle = '#f0dccb'; x.lineWidth = 3;
  x.beginPath(); x.roundRect(10, 10, W - 20, H - 20, 18); x.fill(); x.stroke();
  x.textAlign = 'center';
  x.fillStyle = '#c9587c'; x.font = '700 30px "Pixelify Sans", sans-serif';
  x.fillText(`Your ${new Date(y, m, 1).toLocaleString(undefined, { month: 'long' })}`, W / 2, 56);
  x.fillStyle = '#9a8088'; x.font = '600 14px Nunito, sans-serif'; x.fillText(`${OWNER_NAME}'s Hobbygachi · ${y}`, W / 2, 78);
  // creatures on a little rug
  const crew = st.ranked.slice(0, 4);
  x.fillStyle = '#f5c6d2'; x.beginPath(); x.ellipse(W / 2, 178, 150, 14, 0, 0, Math.PI * 2); x.fill();
  const show = crew.length ? crew : state.creatures.filter(cc => !cc.egg).slice(0, 4).map(cc => ({ c: cc, n: 0 }));
  show.forEach((r, i) => {
    const cx = W / 2 + (i - (show.length - 1) / 2) * 78;
    x.drawImage(spriteFor(r.c, 'thrilled'), Math.round(cx - 32), 116, 64, 64);
  });
  // stats
  const box = (bx, label, val) => {
    x.fillStyle = '#ffffff'; x.strokeStyle = '#f0dccb'; x.lineWidth = 2;
    x.beginPath(); x.roundRect(bx, 204, 74, 62, 12); x.fill(); x.stroke();
    x.fillStyle = label === 'stars' ? '#e0a020' : '#4a3640'; x.font = '700 22px "Pixelify Sans", sans-serif'; x.fillText(val, bx + 37, 234);
    x.fillStyle = '#9a8088'; x.font = '600 12px Nunito, sans-serif'; x.fillText(label, bx + 37, 254);
  };
  box(26, 'stars', String(st.stars)); box(106, 'sessions', String(st.sessions));
  box(186, 'hours', (st.minutes / 60).toFixed(st.minutes % 60 ? 1 : 0)); box(266, 'milestones', String(st.milestones.length));
  x.textAlign = 'left'; x.fillStyle = '#4a3640'; x.font = '700 15px Nunito, sans-serif';
  lines.forEach((l, i) => x.fillText(l, 30, 300 + i * 26));
  x.textAlign = 'center'; x.fillStyle = '#c9587c'; x.font = '700 18px "Pixelify Sans", sans-serif';
  x.fillText(pick(RECAP_SIGNOFFS), W / 2, H - 40);
  return { url: c.toDataURL('image/png'), st };
}

async function openRecap(y, m, onClose) {
  const { url, st } = await renderRecapImage(y, m);
  const body = openSheet(`<h2>📅 Monthly recap</h2>
    ${st.sessions ? '' : '<p class="hint-line">No sessions this month yet, but here\'s your crew ♥</p>'}
    <img class="recap-img" src="${url}" alt="Monthly recap">
    <p class="hint-line">Long-press the picture to save it.</p>
    ${navigator.share ? '<button class="btn block" id="share">Share</button>' : ''}`, { onClose });
  Sfx.letter();
  const sh = $('#share', body);
  if (sh) sh.onclick = async () => {
    try {
      const blob = await (await fetch(url)).blob();
      const file = new File([blob], 'hobbygachi-recap.png', { type: 'image/png' });
      await navigator.share({ files: [file], title: 'My Hobbygachi month' });
    } catch (e) { /* cancelled */ }
  };
}

// ======================================================================
// Boot
// ======================================================================
const soundBtn = $('#soundBtn');
function paintSound() { soundBtn.textContent = Sfx.muted ? '🔇' : '🔊'; }
soundBtn.onclick = () => { Sfx.setMuted(!Sfx.muted); paintSound(); Sfx.tap(); if (activeTab === 'more') renderAll(); };
paintSound();

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

renderAll();
requestAnimationFrame(loop);

(function bootQueue() {
  const steps = [];
  const gift = takeGiftFromUrl();
  if (gift) steps.push(next => showLetter(gift, next));
  const notes = pendingSurprises();
  notes.forEach(n => steps.push(next => showLetter(n, next)));
  const d = new Date(now());
  const curKey = `${d.getFullYear()}-${d.getMonth()}`;
  if (state.lastRecapMonth !== curKey) {
    const hadRecap = state.lastRecapMonth !== null || state.sessions.length > 0;
    state.lastRecapMonth = curKey; save();
    const py = d.getMonth() === 0 ? d.getFullYear() - 1 : d.getFullYear(), pm = (d.getMonth() + 11) % 12;
    if (hadRecap && monthStats(py, pm).sessions > 0) steps.push(next => openRecap(py, pm, next));
  }
  if (steps.length) { steps.push(() => renderAll()); runQueue(steps); }
})();
window.__hobbygachi = { get state() { return state; }, stageOf, mood };
})();
