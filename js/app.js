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
    letters: [],             // every note they've received, to re-read later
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
  state.savedAt = Date.now();
  const json = JSON.stringify(state);
  try { localStorage.setItem(SAVE_KEY, json); } catch (e) { /* full or blocked: IndexedDB copy still saves */ }
  try { Store.mirror(json); } catch (e) { /* ignore */ }
}
function hydrate(raw) {
  const st = Object.assign(defaultState(), typeof raw === 'string' ? JSON.parse(raw) : raw);
  st.stats = Object.assign({ pets: 0, treats: 0 }, st.stats);
  if (!Array.isArray(st.creatures)) throw new Error('bad save');
  return st;
}

const now = () => Date.now() + (state.debugOffset || 0);
const uid = () => Math.random().toString(36).slice(2, 10);
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (sel, root = document) => root.querySelector(sel);

function hobbyOf(c) { return HOBBIES[c.hobby] || HOBBIES.custom; }
function hobbyLabel(c) { return c.hobbyLabel || hobbyOf(c).label; }
function featured(c) { return (typeof FEATURED !== 'undefined' && FEATURED[c.hobby]) || null; }
function say(c, kind, friend) {
  const F = featured(c);
  const own = F && F.lines && F.lines[kind];
  const pool = own && (c.hobby === 'spanish' || Math.random() < 0.6) ? own : (LINES[kind] || LINES.happy);
  return pick(pool).replace(/\{owner\}/g, OWNER_NAME).replace('{hobby}', hobbyLabel(c).toLowerCase()).replace('{friend}', friend ? friend.name : '');
}
// Lines can be 'spanish|english': show the first, tap to flip.
const lineMain = s => String(s).split('|')[0];
const lineAlt = s => String(s).split('|')[1] || '';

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

function mood(c, at = now()) {
  if (c.egg) return { value: 100, kind: 'egg' };
  if (state.busy.on) return { value: 70, kind: 'busy' };
  const last = c.lastSessionAt || c.hatchedAt;
  const elapsed = Math.max(0, at - last);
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

function xpFor({ minutes, quality, milestone, challengeDone, challengeXp }) {
  const q = QUALITIES.find(q => q.id === quality) || QUALITIES[1];
  let xp = (XP.base + Math.min(XP.lengthCap, Math.floor(minutes / XP.perMinutes))) * q.mult;
  if (milestone) xp += XP.milestone;
  if (challengeDone) xp += challengeXp || XP.challenge;
  return Math.round(xp);
}
function starsFor({ minutes, quality, milestone, challengeDone }) {
  return 1 + (minutes >= 30 ? 1 : 0) + (quality === 3 ? 1 : 0) + (challengeDone ? 1 : 0) + (milestone ? 1 : 0);
}

const TIER_ORDER = ['easy', 'medium', 'stretch'];
function defaultTier(c) { const s = stageOf(c.xp || 0); return s <= 1 ? 'easy' : s === 2 ? 'medium' : 'stretch'; }
function challengeTier(c) { return (c.challenge && c.challenge.tier) || 'medium'; }
function challengeXp(c) { const t = CHALLENGE_TIERS[challengeTier(c)]; return t ? t.xp : XP.challenge; }
function newChallenge(c, tier) {
  const F = featured(c);
  tier = tier || c.tierPref || defaultTier(c);
  const pool = F ? F.challenges[tier] : [...(CHALLENGES[c.hobby] || []), ...CHALLENGES.generic];
  if (!F) tier = 'medium';
  let text;
  do { text = pick(pool); } while (pool.length > 1 && c.challenge && text === c.challenge.text);
  c.challenge = { text, tier, issuedAt: now() };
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
    kind: form.kind || null, extra: form.extra || null,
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
    const act = c.egg ? null : activityAt(c, now());
    const asleep = act && act.kind === 'sleep' && t > (a.wokeUntil || 0);
    const moving = !c.egg && !asleep && (m.kind === 'happy' || m.kind === 'thrilled' || m.kind === 'missing');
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
    let expr = asleep ? 'sleepy' : EXPR[m.kind];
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
    if (m.kind === 'sleepy' || m.kind === 'busy' || asleep) {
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
      const act = c.egg ? null : activityAt(c, now());
      const sleeping = act && act.kind === 'sleep' && t > (a && a.wokeUntil || 0);
      if (a && !a.say) a.say = { text: c.egg ? pick(LINES.egg) : sleeping ? say(c, 'sleepy') : Math.random() < 0.25 && act ? act.text : say(c, mood(c).kind === 'busy' ? 'busy' : mood(c).kind), until: t + 3500 };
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
    if (el.textContent !== lineMain(a.say.text)) el.textContent = lineMain(a.say.text);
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
    a.wokeUntil = performance.now() + 60000;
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
  const bub = document.createElement('div'); bub.className = 'bubble'; bub.textContent = lineMain(opts.line || '');
  bub.dataset.full = opts.line || '';
  if (!opts.line) bub.style.display = 'none';
  bub.onclick = e => { e.stopPropagation(); const alt = lineAlt(bub.dataset.full); if (!alt) return; bub.textContent = bub.textContent === alt ? lineMain(bub.dataset.full) : alt; };
  if (lineAlt(opts.line || '')) bub.classList.add('translatable');
  wrap.appendChild(bub);
  const food = document.createElement('div'); food.className = 'food hidden'; wrap.appendChild(food);
  container.appendChild(wrap);
  stageScene = { canvas: cv, ctx: cv.getContext('2d'), c, particles: [], hopUntil: 0, forceExpr: opts.expr || null, flashUntil: 0, nextBlink: 0, blinkUntil: 0,
    bubble: bub, food, munchUntil: 0,
    say(text) { bub.dataset.full = text; bub.textContent = lineMain(text); bub.classList.toggle('translatable', !!lineAlt(text)); bub.style.display = ''; bub.style.animation = 'none'; void bub.offsetWidth; bub.style.animation = ''; } };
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
  else if (c._preview) ctx.drawImage(creatureSprite(stageOf(c.xp), hobbyOf(c).palette, 'happy', null, c.hobby), 0, 0);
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
  renderInstallBanner();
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
         <div class="doing">${esc(activityAt(c, now()).text)}</div>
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
    <div class="sub" style="color:var(--muted);font-size:14px">${hobbyOf(c).emoji} ${esc(hobbyLabel(c))} ${featured(c) ? '· ' + esc(featured(c).species) : 'friend'}</div>
    <div id="stageMount"></div>
    <div class="doing center">Right now: ${esc(activityAt(c, now()).text)}</div>
    <div class="stats">
      <div class="row"><span>Mood</span><span><span class="hearts" style="color:#e8789a">${heartsStr(m.value)}</span> ${MOOD_LABEL[m.kind]}</span></div>
      <div class="row"><span>Likes ${esc(hobbyLabel(c).toLowerCase())}</span><span>${rhythmLabel(c.rhythm)}</span></div>
      <div class="row"><span>Last session</span><span>${fmtAgo(c.lastSessionAt)}</span></div>
      ${friendsOf(c).length ? `<div class="row"><span>Best friends</span><span>💞 ${friendsOf(c).map(f => esc(f.name)).join(', ')}</span></div>` : ''}
      <div><div class="row"><span>Growing</span><span>${prog.text}</span></div><div class="bar gold"><i style="width:${prog.pct}%"></i></div></div>
    </div>
    <div class="challenge">
      <div class="t">${esc(c.name.toUpperCase())}'S CHALLENGE · +${challengeXp(c)} XP ${featured(c) ? `<button class="tier" id="tier">${CHALLENGE_TIERS[challengeTier(c)].icon} ${CHALLENGE_TIERS[challengeTier(c)].label}</button>` : ''}</div>
      <div class="row"><span>${esc(c.challenge.text)}</span><button class="btn soft small" id="reroll" title="Different idea">🎲</button></div>
    </div>
    <button class="btn block" id="logBtn">✨ Log ${esc(hobbyLabel(c).toLowerCase())} time</button>
    ${featured(c) ? `<button class="btn soft block" id="journalBtn" style="margin-top:8px">📓 ${esc(c.name)}'s ${JOURNAL_TITLE[featured(c).tracker]}</button>` : ''}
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
  $('#reroll', body).onclick = () => { newChallenge(c, challengeTier(c)); save(); openCreature(c.id); };
  if ($('#tier', body)) $('#tier', body).onclick = () => {
    const nt = TIER_ORDER[(TIER_ORDER.indexOf(challengeTier(c)) + 1) % 3];
    c.tierPref = nt; newChallenge(c, nt); save(); openCreature(c.id);
  };
  if ($('#journalBtn', body)) $('#journalBtn', body).onclick = () => openJournal(c);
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
    <div class="section-title" style="margin-top:8px">✨ ${esc(OWNER_NAME)}'s hobbies</div>
    <div class="hobby-grid featured" id="hgF"></div>
    <p class="hint-line" id="blurb"></p>
    <details class="more-hobbies"><summary>More hobbies</summary><div class="hobby-grid" id="hg"></div></details>
    <div id="custom" class="hidden"><label class="field">What's the hobby?</label><input type="text" id="cl" maxlength="20" placeholder="e.g. Pottery"></div>
    <label class="field">Name</label>
    <div style="display:flex;gap:8px"><input type="text" id="nm" maxlength="16" value="${pick(NAME_IDEAS)}"><button class="btn soft small" id="rn">🎲</button></div>
    <label class="field">How often do they like it?</label>
    <select id="rh">${RHYTHMS.map(r => `<option value="${r.days}">${r.label}</option>`).join('')}</select>
    <div style="height:16px"></div>
    <button class="btn block" id="go" disabled>Get the egg</button>`);
  const taken = new Set(state.creatures.map(c => c.hobby));
  Object.entries(HOBBIES).forEach(([key, h]) => {
    const F = (typeof FEATURED !== 'undefined') && FEATURED[key];
    const b = document.createElement('button');
    if (F) { b.appendChild(miniCanvas({ hobby: key, xp: STAGES[2].xp, egg: null, hat: null, _preview: true }, 32)); b.insertAdjacentHTML('beforeend', `<b>${esc(F.species)}</b><small>${h.emoji} ${esc(h.label)}</small>${taken.has(key) ? '<i class="have">hatched</i>' : ''}`); }
    else b.innerHTML = `<span>${h.emoji}</span>${h.label}`;
    b.onclick = () => {
      chosen = key;
      body.querySelectorAll('.hobby-grid button').forEach(x => x.classList.remove('on')); b.classList.add('on');
      $('#custom', body).classList.toggle('hidden', key !== 'custom');
      $('#rh', body).value = String(h.rhythm);
      $('#blurb', body).textContent = F ? F.blurb : '';
      if (F && (NAME_IDEAS.includes($('#nm', body).value) || Object.values(FEATURED).some(x => x.species === $('#nm', body).value))) $('#nm', body).value = F.species;
      $('#go', body).disabled = false;
    };
    $(F ? '#hgF' : '#hg', body).appendChild(b);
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
  const f = { minutes: 30, quality: 2, milestone: false, milestoneText: '', challengeDone: false, note: '', kind: null };
  const F = featured(c);
  const body = openSheet(`<h2>Log ${esc(hobbyLabel(c).toLowerCase())} ✨</h2>
    <div class="sub" style="color:var(--muted);font-size:14px">${esc(c.name)} is so excited</div>
    ${F ? `<label class="field">What kind of session?</label><div class="chips" id="kinds">${F.sessionTypes.map(k => `<button class="chip" data-k="${esc(k)}">${esc(k)}</button>`).join('')}</div>` : ''}
    <div id="quick"></div>
    <label class="field">How long?</label>
    <div class="chips" id="mins">${[10, 20, 30, 45, 60, 90, 120].map(m => `<button class="chip ${m === 30 ? 'on' : ''}" data-m="${m}">${m < 60 ? m + 'm' : (m / 60) + 'h'}</button>`).join('')}</div>
    <label class="field">How did it feel?</label>
    <div class="quality" id="q">${QUALITIES.map(q => `<button data-q="${q.id}" class="${q.id === 2 ? 'on' : ''}"><span>${q.icon}</span>${q.label}</button>`).join('')}</div>
    <button class="toggle" id="ch"><span class="box">✓</span><span><b>Did ${esc(c.name)}'s challenge (+${challengeXp(c)} XP)</b><br><small>${esc(c.challenge.text)}</small></span></button>
    <button class="toggle" id="ms"><span class="box">✓</span><span><b>🏆 A milestone!</b><br><small>Something big: a new song, a finished project…</small></span></button>
    <div id="msWrap" class="hidden">${F ? `<div class="chips small" id="msChips">${F.milestones.map(m => `<button class="chip" data-m="${esc(m)}">${esc(m)}</button>`).join('')}</div>` : ''}<input type="text" id="msT" maxlength="60" placeholder="${esc(MILESTONE_HINTS[c.hobby] || (F && F.milestones[0]) || 'Learned something new!')}" style="margin-top:8px"></div>
    <label class="field">Little note (optional)</label>
    <textarea id="note" maxlength="280" placeholder="What did you play / make / learn?"></textarea>
    <label class="photo-pick" id="pp"><input type="file" accept="image/*" id="ph" hidden><span id="phL">📸 Add a photo memory (optional)</span><img id="phImg" class="hidden" alt=""></label>
    <div style="height:14px"></div>
    <button class="btn block" id="save">Give ${esc(c.name)} the energy ✨</button>`);
  body.querySelectorAll('#kinds .chip').forEach(b => b.onclick = () => {
    f.kind = f.kind === b.dataset.k ? null : b.dataset.k; body.querySelectorAll('#kinds .chip').forEach(x => x.classList.toggle('on', x.dataset.k === f.kind));
  });
  const setMilestone = text => { f.milestone = true; $('#ms', body).classList.add('on'); $('#msWrap', body).classList.remove('hidden'); if (text) $('#msT', body).value = text; };
  body.querySelectorAll('#msChips .chip').forEach(b => b.onclick = () => { $('#msT', body).value = b.dataset.m; body.querySelectorAll('#msChips .chip').forEach(x => x.classList.toggle('on', x === b)); });
  const quick = F ? journalQuick(c, $('#quick', body), setMilestone) : null;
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
    f.challengeXp = challengeXp(c);
    if (quick) f.extra = quick.commit(f) || null;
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
    ${featured(c) && featured(c).accessoryNames[stage] ? `<p style="margin:0 0 10px">…and got ${esc(featured(c).accessoryNames[stage])}! 🎁</p>` : !featured(c) && stage === 3 ? `<p style="margin:0 0 10px">…and got ${ACCESSORY_NAMES[c.hobby] || ACCESSORY_NAMES.custom}! 🎁</p>` : ''}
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
// Background life: what each creature is up to, even with the app closed.
// Deterministic per 30-minute block, so it "keeps happening" without a server.
// ======================================================================
const BLOCK = 30 * 60e3;
function hstr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967295; }
const _actCache = new Map();
function activityAt(c, t) {
  if (c.egg) return { kind: 'egg', text: '🥚 wiggling in its shell' };
  const key = `${c.id}|${Math.floor(t / BLOCK)}|${state.sessions.length}|${state.busy.on}|${c.lastSessionAt || 0}`;
  if (_actCache.has(key)) return _actCache.get(key);
  if (_actCache.size > 800) _actCache.clear();
  const a = computeActivity(c, t);
  _actCache.set(key, a);
  return a;
}
function computeActivity(c, t) {
  if (state.busy.on) return { kind: 'sleep', text: '🌙 napping through your busy week' };
  const hr = new Date(t).getHours();
  if (hr >= 23 || hr < 7) return { kind: 'sleep', text: '😴 fast asleep' };
  const m = mood(c, t).kind;
  if (m === 'sleepy') return { kind: 'sleep', text: '💤 napping until you\'re back' };
  if (m === 'sad') return { kind: 'mope', text: '🪟 gazing out the window for you' };
  const b = Math.floor(t / BLOCK), r = hstr(c.id + ':' + b), r2 = hstr(b + ':' + c.id);
  const F = featured(c);
  if (r < (m === 'missing' ? 0.3 : 0.5)) return { kind: 'practice', text: F ? F.activities[Math.floor(r2 * F.activities.length)] : `✨ daydreaming about ${hobbyLabel(c).toLowerCase()}` };
  if (r < 0.62) { const fr = friendsOf(c); if (fr.length) return { kind: 'visit', text: `💞 hanging out with ${fr[Math.floor(r2 * fr.length)].name}` }; }
  if (r < 0.75) return { kind: 'nap', text: '😌 napping on the cushion' };
  return { kind: 'idle', text: IDLE_ACTIVITIES[Math.floor(r2 * IDLE_ACTIVITIES.length)] };
}

function awayReport() {
  const from = state.lastSeenAt, to = now();
  if (!from || to - from < 2 * HOUR) return null;
  const cs = state.creatures.filter(c => !c.egg);
  if (!cs.length) return null;
  const start = Math.max(from, to - 7 * DAY);
  const items = [];
  let sparkles = 0;
  for (const c of cs) {
    const seen = new Set(), acts = [];
    for (let b = Math.ceil(start / BLOCK); b * BLOCK <= to; b++) {
      const a = activityAt(c, b * BLOCK);
      if ((a.kind === 'practice' || a.kind === 'visit') && !seen.has(a.text)) { seen.add(a.text); acts.push({ at: b * BLOCK, c, text: a.text }); }
    }
    if (acts.length) { items.push(acts[0]); if (acts.length > 2) items.push(acts[Math.floor(acts.length * 0.66)]); }
    if (!state.busy.on) {
      const last = c.lastSessionAt || c.hatchedAt;
      for (const [k, txt] of [[1, 'started to miss you'], [2, 'got a little lonely'], [3.5, 'curled up for a long nap']]) {
        const tc = last + k * c.rhythm * DAY;
        if (tc > from && tc <= to) items.push({ at: tc, c, text: txt, mood: true });
      }
      const mk = mood(c, to).kind;
      if (mk === 'happy' || mk === 'thrilled' || mk === 'missing') sparkles += Math.min(3, Math.floor((to - start) / (3 * HOUR)));
    }
  }
  items.sort((a, b) => a.at - b.at);
  return { from, to, items: items.slice(-12), sparkles: Math.min(12, sparkles) };
}
function showAway(rep, next) {
  state.coins += rep.sparkles;
  state.lastSeenAt = now(); save();
  const hrs = (rep.to - rep.from) / HOUR, days = Math.round(hrs / 24);
  const span = hrs < 24 ? Math.round(hrs) + ' hours' : days + (days === 1 ? ' day' : ' days');
  const fmt = t => new Date(t).toLocaleString(undefined, { weekday: 'short', hour: 'numeric' });
  const body = openSheet(`<h2>While you were away… 🌙</h2>
    <p class="hint-line">You were gone ${span}. Here's what the room got up to.</p>
    <div class="away">${rep.items.map(i => `<div class="away-row ${i.mood ? 'mood' : ''}"><span class="mini" data-id="${i.c.id}"></span><div><b>${esc(i.c.name)}</b> ${esc(i.text)}<small>${fmt(i.at)}</small></div></div>`).join('') || '<div class="empty-note">Everyone napped the whole time. ♥</div>'}</div>
    ${rep.sparkles ? `<p class="pixel" style="text-align:center;color:#b07a12;font-size:18px;margin:10px 0">They found ✦${rep.sparkles} sparkles for you!</p>` : ''}
    <button class="btn block" id="ok">Hi everyone! ♥</button>`, { onClose: next });
  body.querySelectorAll('.mini[data-id]').forEach(sp => { const c = state.creatures.find(x => x.id === sp.dataset.id); if (c) sp.appendChild(miniCanvas(c, 32)); });
  if (rep.sparkles) Sfx.coin(); else Sfx.letter();
  $('#ok', body).onclick = () => closeSheet();
}
function checkAway() {
  if (!sheet.classList.contains('hidden')) return;
  const r = awayReport();
  if (r) showAway(r, () => renderAll());
  else { state.lastSeenAt = now(); save(); }
}

// ======================================================================
// Journals (one per featured hobby)
// ======================================================================
const JOURNAL_TITLE = { guitar: 'songbook', reading: 'bookshelf', ceramics: 'pottery shelf', watercolor: 'sketchbook', offhand: 'workbooks', spanish: 'cuaderno' };
function toggleIn(arr, v) { const i = arr.indexOf(v); if (i >= 0) arr.splice(i, 1); else arr.push(v); }
function journal(c) {
  const t = featured(c).tracker;
  const J = c.journal || (c.journal = {});
  const d = { guitar: { chords: [], songs: [] }, reading: { current: null, finished: [] }, ceramics: { pieces: [] },
    watercolor: { techniques: [] }, offhand: { books: [] }, spanish: { vocab: [], grammar: [] } }[t];
  Object.keys(d).forEach(k => { if (J[k] === undefined) J[k] = d[k]; });
  return J;
}
function palabraHoy() {
  const d = new Date(now());
  const n = Math.floor((d - new Date(d.getFullYear(), 0, 0)) / DAY) + d.getFullYear();
  return PALABRAS[n % PALABRAS.length];
}
function loadThumbs(root, onOpen) {
  root.querySelectorAll('img[data-photo]').forEach(img => {
    Photos.get(img.dataset.photo).then(src => { if (src) img.src = src; else img.remove(); }).catch(() => img.remove());
    img.onclick = () => { if (img.src) openSheet(`<img class="photo-view" src="${img.src}" alt="">`, { center: true, onClose: onOpen }); };
  });
}

const JOURNAL_VIEWS = {
  guitar(c, J, box, redraw) {
    box.innerHTML = `<div class="section-title">Chords I know (${J.chords.length}/${GUITAR_CHORDS.length})</div>
      <div class="chips small" id="chords">${GUITAR_CHORDS.map(ch => `<button class="chip ${J.chords.includes(ch) ? 'on' : ''}" data-v="${esc(ch)}">${esc(ch)}</button>`).join('')}</div>
      <div class="section-title">Songbook</div>
      <div class="card list">${J.songs.length ? J.songs.map((s, i) => `<div class="li"><span>${s.status === 'learned' ? '🎶' : '🎸'} ${esc(s.name)}</span><button class="btn soft small" data-i="${i}">${s.status === 'learned' ? 'Learned ✓' : 'Learning…'}</button></div>`).join('') : '<div class="empty-note">Add a song you\'re learning!</div>'}</div>
      <div class="add-row"><input type="text" id="newSong" maxlength="60" placeholder="Song name"><button class="btn small" id="addSong">Add</button></div>`;
    box.querySelectorAll('#chords .chip').forEach(b => b.onclick = () => { toggleIn(J.chords, b.dataset.v); if (J.chords.includes(b.dataset.v)) toast(`${b.dataset.v} unlocked 🎸`); save(); redraw(); });
    box.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { const s = J.songs[+b.dataset.i]; s.status = s.status === 'learned' ? 'learning' : 'learned'; save(); redraw(); });
    $('#addSong', box).onclick = () => { const v = $('#newSong', box).value.trim(); if (v) { J.songs.unshift({ name: v, status: 'learning', at: now() }); save(); redraw(); } };
  },
  reading(c, J, box, redraw) {
    const cur = J.current;
    box.innerHTML = `<div class="section-title">Currently reading</div>
      ${cur ? `<div class="card"><b>${esc(cur.title)}</b>${cur.author ? ` <small>by ${esc(cur.author)}</small>` : ''}
        <div class="bar gold" style="margin:8px 0"><i style="width:${cur.total ? Math.min(100, Math.round(cur.page / cur.total * 100)) : 0}%"></i></div>
        <div class="add-row"><span>Page</span><input type="number" id="pg" min="0" value="${cur.page || 0}"><span>of</span><input type="number" id="tot" min="0" value="${cur.total || ''}" placeholder="?"><button class="btn small soft" id="upd">Save</button></div>
        <div class="rate-row">Finished? Rate it: <span class="rate">${[1, 2, 3, 4, 5].map(n => `<button data-r="${n}">★</button>`).join('')}</span></div></div>`
      : `<div class="card"><input type="text" id="bt" maxlength="80" placeholder="Book title"><input type="text" id="ba" maxlength="60" placeholder="Author (optional)" style="margin-top:6px">
        <div class="add-row"><input type="number" id="bp" min="0" placeholder="Total pages"><button class="btn small" id="start">Start reading</button></div></div>`}
      <div class="section-title">Finished (${J.finished.length})</div>
      <div class="card list">${J.finished.length ? J.finished.map((b, i) => `<div class="li"><span>📕 ${esc(b.title)}${b.author ? ` <small>· ${esc(b.author)}</small>` : ''}</span><span class="stars" data-rate="${i}">${b.rating ? '★'.repeat(b.rating) : '<small>rate</small>'}</span></div>`).join('') : '<div class="empty-note">Your finished books will line up here.</div>'}</div>`;
    if (cur) {
      $('#upd', box).onclick = () => { cur.page = +$('#pg', box).value || 0; cur.total = +$('#tot', box).value || 0; save(); redraw(); };
      box.querySelectorAll('.rate button').forEach(b => b.onclick = () => { J.finished.unshift({ title: cur.title, author: cur.author, rating: +b.dataset.r, at: now() }); J.current = null; save(); toast('Added to the hoard 📚'); redraw(); });
    } else {
      $('#start', box).onclick = () => { const t = $('#bt', box).value.trim(); if (!t) return; J.current = { title: t, author: $('#ba', box).value.trim(), page: 0, total: +$('#bp', box).value || 0, at: now() }; save(); redraw(); };
    }
    box.querySelectorAll('[data-rate]').forEach(el => el.onclick = () => { const b = J.finished[+el.dataset.rate]; b.rating = (b.rating || 0) % 5 + 1; save(); redraw(); });
  },
  ceramics(c, J, box, redraw) {
    const active = J.pieces.filter(p => p.stage < 4), done = J.pieces.filter(p => p.stage >= 4);
    const row = p => `<div class="li piece"><span>🏺 ${esc(p.name)}<small class="pipe">${CERAMICS_STAGES.map((s, i) => `<i class="${i <= p.stage ? 'on' : ''}"></i>`).join('')} ${esc(CERAMICS_STAGES[p.stage])}</small></span>${p.stage < 4 ? `<button class="btn soft small" data-id="${p.id}">Next →</button>` : ''}</div>`;
    box.innerHTML = `<div class="section-title">In progress</div><div class="card list">${active.map(row).join('') || '<div class="empty-note">Nothing in progress. Make something!</div>'}</div>
      <div class="add-row"><input type="text" id="pn" maxlength="40" placeholder="New piece (e.g. Speckled mug)"><button class="btn small" id="addP">Add</button></div>
      <div class="section-title">Finished pieces (${done.length})</div><div class="card list">${done.map(row).join('') || '<div class="empty-note">Glaze-fired pieces end up here ✨</div>'}</div>
      <p class="hint-line">${CERAMICS_STAGES.join(' → ')}</p>`;
    box.querySelectorAll('[data-id]').forEach(b => b.onclick = () => { const p = J.pieces.find(x => x.id === b.dataset.id); p.stage++; if (p.stage >= 4) toast(`${p.name} is done! ✨`); save(); redraw(); });
    $('#addP', box).onclick = () => { const v = $('#pn', box).value.trim(); if (v) { J.pieces.unshift({ id: uid(), name: v, stage: 0, at: now() }); save(); redraw(); } };
  },
  watercolor(c, J, box, redraw) {
    const pics = state.sessions.filter(s => s.creatureId === c.id && s.photo).sort((a, b) => b.at - a.at);
    box.innerHTML = `<div class="section-title">Techniques tried (${J.techniques.length}/${WATERCOLOR_TECHNIQUES.length})</div>
      <div class="chips small" id="tech">${WATERCOLOR_TECHNIQUES.map(t => `<button class="chip ${J.techniques.includes(t) ? 'on' : ''}" data-v="${esc(t)}">${esc(t)}</button>`).join('')}</div>
      <div class="section-title">Gallery (${pics.length})</div>
      <div class="gallery">${pics.map(s => `<img class="thumb" data-photo="${s.id}" alt="">`).join('') || '<div class="empty-note">Add a photo when you log a session and it lands here 🖼️</div>'}</div>`;
    box.querySelectorAll('#tech .chip').forEach(b => b.onclick = () => { toggleIn(J.techniques, b.dataset.v); save(); redraw(); });
    loadThumbs(box, () => openJournal(c));
  },
  offhand(c, J, box, redraw) {
    box.innerHTML = `<div class="section-title">Workbooks</div>
      <div class="card list">${J.books.map(b => `<div class="li wb"><div style="flex:1"><b>${b.total && b.done >= b.total ? '⭐ ' : '📓 '}${esc(b.name)}</b> <small>${b.done}/${b.total || '?'} pages</small><div class="bar gold"><i style="width:${b.total ? Math.min(100, Math.round(b.done / b.total * 100)) : 0}%"></i></div></div><button class="btn soft small" data-id="${b.id}">+1</button></div>`).join('') || '<div class="empty-note">Add the workbooks you\'re using!</div>'}</div>
      <div class="add-row"><input type="text" id="wn" maxlength="40" placeholder="Workbook name"><input type="number" id="wt" min="1" placeholder="Pages" class="num"><button class="btn small" id="addW">Add</button></div>
      <p class="hint-line">Tip: photograph your first page and your newest one now and then. The difference is the best part.</p>`;
    box.querySelectorAll('[data-id]').forEach(b => b.onclick = () => { const w = J.books.find(x => x.id === b.dataset.id); w.done = w.total ? Math.min(w.total, w.done + 1) : w.done + 1; if (w.total && w.done === w.total) toast(`${w.name} finished! ⭐`); save(); redraw(); });
    $('#addW', box).onclick = () => { const v = $('#wn', box).value.trim(); if (v) { J.books.push({ id: uid(), name: v, done: 0, total: +$('#wt', box).value || 0, at: now() }); save(); redraw(); } };
  },
  spanish(c, J, box, redraw) {
    const [w, en, ex] = palabraHoy();
    box.innerHTML = `<div class="card palabra"><div class="t">PALABRA DEL DÍA</div><b>${esc(w)}</b> <small>${esc(en)}</small><div class="ex">“${esc(ex)}”</div>
        ${J.vocab.some(v => v.es === w) ? '<small>✓ in your words</small>' : '<button class="btn soft small" id="saveW">＋ Add to my words</button>'}</div>
      <div class="section-title">Mis palabras (${J.vocab.length})</div>
      <div class="add-row"><input type="text" id="ves" placeholder="español"><input type="text" id="ven" placeholder="english"><button class="btn small" id="addV">Add</button></div>
      ${J.vocab.length >= 4 ? '<button class="btn block" id="quiz" style="margin:8px 0">🃏 Quiz me (5 cards)</button>' : '<p class="hint-line">Add 4+ words to unlock flashcards.</p>'}
      <div class="card list vocab">${J.vocab.slice(0, 60).map(v => `<div class="li"><span><b>${esc(v.es)}</b> · ${esc(v.en)}</span></div>`).join('') || '<div class="empty-note">Words you learn go here.</div>'}</div>
      <div class="section-title">Gramática (${J.grammar.length}/${SPANISH_GRAMMAR.length})</div>
      <div class="chips small" id="gram">${SPANISH_GRAMMAR.map(g => `<button class="chip ${J.grammar.includes(g) ? 'on' : ''}" data-v="${esc(g)}">${esc(g)}</button>`).join('')}</div>`;
    if ($('#saveW', box)) $('#saveW', box).onclick = () => { J.vocab.unshift({ es: w, en, at: now() }); save(); redraw(); };
    $('#addV', box).onclick = () => { const es = $('#ves', box).value.trim(), e2 = $('#ven', box).value.trim(); if (es && e2) { J.vocab.unshift({ es, en: e2, at: now() }); save(); redraw(); } };
    box.querySelectorAll('#gram .chip').forEach(b => b.onclick = () => { toggleIn(J.grammar, b.dataset.v); save(); redraw(); });
    if ($('#quiz', box)) $('#quiz', box).onclick = () => openQuiz(c, J);
  },
};

function openJournal(c) {
  const F = featured(c), J = journal(c);
  const body = openSheet(`<h2>📓 ${esc(c.name)}'s ${JOURNAL_TITLE[F.tracker]}</h2><div id="jr"></div>
    <div style="height:12px"></div><button class="btn soft block" id="back">Back to ${esc(c.name)}</button>`);
  const box = $('#jr', body);
  const redraw = () => JOURNAL_VIEWS[F.tracker](c, J, box, redraw);
  redraw();
  $('#back', body).onclick = () => openCreature(c.id);
}

function openQuiz(c, J) {
  const deck = [...J.vocab].sort(() => Math.random() - 0.5).slice(0, 5);
  let i = 0, right = 0;
  const body = openSheet(`<h2>🃏 Flashcards</h2><div id="stageMount"></div><div class="flash" id="card"></div><div class="actions" id="btns"></div>`);
  const st = mountStage($('#stageMount', body), c, { line: '¿Listos? ¡Vamos!|Ready? Let\'s go!' });
  const show = () => {
    const card = $('#card', body), btns = $('#btns', body);
    if (i >= deck.length) {
      card.innerHTML = `<b>${right}/${deck.length}</b><small>${right === deck.length ? '¡Perfecto!' : '¡Muy bien!'}</small>`;
      st.say(right >= deck.length - 1 ? '¡Qué crack eres!|You\'re a star!' : '¡Buen trabajo! Seguimos mañana.|Good work! More tomorrow.');
      st.hopUntil = performance.now() + 500; spawnHearts(26, 8, right + 2, st.particles);
      btns.innerHTML = '<button class="btn" id="again">Again</button><button class="btn soft" id="bk">Back</button>';
      $('#again', btns).onclick = () => openQuiz(c, J); $('#bk', btns).onclick = () => openJournal(c);
      return;
    }
    const v = deck[i], es2en = Math.random() < 0.5;
    card.innerHTML = `<b>${esc(es2en ? v.es : v.en)}</b><small>${es2en ? 'What does it mean?' : '¿Cómo se dice en español?'}</small>`;
    btns.innerHTML = '<button class="btn block" id="flip">Show answer</button>';
    $('#flip', btns).onclick = () => {
      card.innerHTML = `<b>${esc(es2en ? v.es : v.en)}</b><small>${esc(es2en ? v.en : v.es)}</small>`;
      btns.innerHTML = '<button class="btn" id="yes">Got it ✓</button><button class="btn soft" id="no">Not yet</button>';
      $('#yes', btns).onclick = () => { right++; i++; Sfx.pet(); st.hopUntil = performance.now() + 400; show(); };
      $('#no', btns).onclick = () => { i++; st.say('¡No pasa nada!|No worries!'); show(); };
    };
  };
  show();
}

// Quick journal fields inside the log form. commit(f) updates the journal,
// may set a milestone, and returns a one-line summary for the logbook.
function journalQuick(c, box, setMilestone) {
  const F = featured(c), J = journal(c), t = F.tracker;
  if (t === 'guitar') {
    let learned = false;
    box.innerHTML = `<label class="field">Song you worked on (optional)</label>
      <input type="text" id="qSong" list="songList" maxlength="60" placeholder="e.g. Riptide"><datalist id="songList">${J.songs.map(s => `<option value="${esc(s.name)}">`).join('')}</datalist>
      <button class="toggle" id="qLearned"><span class="box">✓</span><span><b>I can play it now! 🎶</b></span></button>`;
    $('#qLearned', box).onclick = e => { learned = !learned; e.currentTarget.classList.toggle('on', learned); if (learned) setMilestone(`Learned ${$('#qSong', box).value.trim() || 'a new song'}!`); };
    return { commit(f) {
      const name = $('#qSong', box).value.trim();
      if (!name) return null;
      let s = J.songs.find(x => x.name.toLowerCase() === name.toLowerCase());
      if (!s) { s = { name, status: 'learning', at: now() }; J.songs.unshift(s); }
      if (learned) { s.status = 'learned'; f.milestone = true; f.milestoneText = `Learned ${s.name}!`; }
      return `🎸 ${s.name}${learned ? ' (learned it!)' : ''}`;
    } };
  }
  if (t === 'reading') {
    const cur = J.current;
    let done = false;
    box.innerHTML = cur
      ? `<label class="field">📖 ${esc(cur.title)}: now on page…</label><div class="add-row"><input type="number" id="qPage" min="0" value="${cur.page || ''}" placeholder="page">${cur.total ? `<span>of ${cur.total}</span>` : ''}</div>
         <button class="toggle" id="qDone"><span class="box">✓</span><span><b>Finished it! 📕</b></span></button>`
      : `<label class="field">What are you reading? (optional)</label><input type="text" id="qTitle" maxlength="80" placeholder="Book title">`;
    if (cur) $('#qDone', box).onclick = e => { done = !done; e.currentTarget.classList.toggle('on', done); if (done) setMilestone(`Finished ${cur.title}!`); };
    return { commit(f) {
      if (!cur) {
        const title = $('#qTitle', box).value.trim();
        if (!title) return null;
        J.current = { title, author: '', page: 0, total: 0, at: now() };
        return `📖 Started ${title}`;
      }
      const prev = cur.page || 0, page = +$('#qPage', box).value || prev;
      cur.page = page;
      if (done || (cur.total && page >= cur.total)) {
        J.finished.unshift({ title: cur.title, author: cur.author, rating: 0, at: now() }); J.current = null;
        f.milestone = true; f.milestoneText = `Finished ${cur.title}!`;
        return `📕 Finished ${cur.title}`;
      }
      return `📖 ${cur.title}, p. ${page}${cur.total ? '/' + cur.total : ''}${page > prev ? ` (+${page - prev})` : ''}`;
    } };
  }
  if (t === 'ceramics') {
    const active = J.pieces.filter(p => p.stage < 4);
    let stage = null;
    box.innerHTML = `<label class="field">Which piece? (optional)</label>
      <select id="qPiece"><option value="">—</option>${active.map(p => `<option value="${p.id}">${esc(p.name)} (${esc(CERAMICS_STAGES[p.stage])})</option>`).join('')}<option value="new">＋ A new piece</option></select>
      <input type="text" id="qNew" class="hidden" maxlength="40" placeholder="Name it (e.g. Speckled mug)" style="margin-top:6px">
      <div id="qStageWrap" class="hidden"><label class="field">It's now…</label><div class="chips small" id="qStage">${CERAMICS_STAGES.map((s, i) => `<button class="chip" data-i="${i}">${esc(s)}</button>`).join('')}</div></div>`;
    const paint = () => box.querySelectorAll('#qStage .chip').forEach(x => x.classList.toggle('on', +x.dataset.i === stage));
    $('#qPiece', box).onchange = e => {
      const v = e.target.value, p = J.pieces.find(x => x.id === v);
      $('#qNew', box).classList.toggle('hidden', v !== 'new');
      $('#qStageWrap', box).classList.toggle('hidden', !v);
      stage = v === 'new' ? 0 : p ? Math.min(4, p.stage + 1) : null; paint();
    };
    box.querySelectorAll('#qStage .chip').forEach(b => b.onclick = () => { stage = +b.dataset.i; paint(); if (stage === 4) setMilestone(); });
    return { commit(f) {
      const v = $('#qPiece', box).value;
      if (!v) return null;
      let p = J.pieces.find(x => x.id === v);
      if (v === 'new') { p = { id: uid(), name: $('#qNew', box).value.trim() || 'New piece', stage: 0, at: now() }; J.pieces.unshift(p); }
      if (!p) return null;
      p.stage = stage == null ? p.stage : stage;
      if (p.stage >= 4) { f.milestone = true; f.milestoneText = `Finished ${p.name}!`; }
      return `🏺 ${p.name} → ${CERAMICS_STAGES[p.stage]}`;
    } };
  }
  if (t === 'watercolor') {
    const picked = [];
    box.innerHTML = `<label class="field">Techniques you used (optional) <small>✨ = new to you</small></label>
      <div class="chips small" id="qTech">${WATERCOLOR_TECHNIQUES.map(x => `<button class="chip" data-v="${esc(x)}">${esc(x)}${J.techniques.includes(x) ? '' : ' ✨'}</button>`).join('')}</div>`;
    box.querySelectorAll('#qTech .chip').forEach(b => b.onclick = () => { toggleIn(picked, b.dataset.v); b.classList.toggle('on', picked.includes(b.dataset.v)); });
    return { commit() {
      if (!picked.length) return null;
      const fresh = picked.filter(x => !J.techniques.includes(x));
      fresh.forEach(x => J.techniques.push(x));
      return `🎨 ${picked.join(', ')}${fresh.length ? ` (${fresh.length} new!)` : ''}`;
    } };
  }
  if (t === 'offhand') {
    let n = 1;
    box.innerHTML = J.books.length
      ? `<label class="field">Workbook</label><select id="qBook">${J.books.map(b => `<option value="${b.id}">${esc(b.name)} (${b.done}/${b.total || '?'})</option>`).join('')}<option value="">(none today)</option></select>
         <label class="field">Pages done</label><div class="chips" id="qPages">${[1, 2, 3, 4, 5].map(k => `<button class="chip ${k === 1 ? 'on' : ''}" data-n="${k}">${k}</button>`).join('')}</div>`
      : `<label class="field">Workbook you're using (optional)</label><div class="add-row"><input type="text" id="qBN" maxlength="40" placeholder="Workbook name"><input type="number" id="qBT" min="1" placeholder="Pages" class="num"></div>`;
    box.querySelectorAll('#qPages .chip').forEach(b => b.onclick = () => { n = +b.dataset.n; box.querySelectorAll('#qPages .chip').forEach(x => x.classList.toggle('on', x === b)); });
    return { commit(f) {
      if (!J.books.length) {
        const name = $('#qBN', box).value.trim();
        if (!name) return null;
        J.books.push({ id: uid(), name, done: 1, total: +$('#qBT', box).value || 0, at: now() });
        return `📓 Started ${name}`;
      }
      const b = J.books.find(x => x.id === $('#qBook', box).value);
      if (!b) return null;
      const before = b.done;
      b.done = b.total ? Math.min(b.total, b.done + n) : b.done + n;
      if (b.total && b.done >= b.total && before < b.total) { f.milestone = true; f.milestoneText = `Finished ${b.name}!`; }
      return `📓 ${b.name}: +${b.done - before} page${b.done - before === 1 ? '' : 's'} (${b.done}/${b.total || '?'})`;
    } };
  }
  if (t === 'spanish') {
    box.innerHTML = `<label class="field">New words (optional, one per line: español = english)</label>
      <textarea id="qWords" placeholder="madrugar = to get up early"></textarea>
      <label class="field">Grammar you worked on (optional)</label>
      <select id="qGram"><option value="">—</option>${SPANISH_GRAMMAR.map(g => `<option>${esc(g)}</option>`).join('')}</select>`;
    return { commit() {
      const words = $('#qWords', box).value.split('\n').map(l => l.split(/\s*[=:]\s*|\s+-\s+/)).filter(p => p[0] && p[0].trim() && p[1] && p[1].trim());
      words.forEach(([es, en]) => J.vocab.unshift({ es: es.trim(), en: en.trim(), at: now() }));
      const g = $('#qGram', box).value;
      if (g && !J.grammar.includes(g)) J.grammar.push(g);
      const parts = [];
      if (words.length) parts.push(`+${words.length} palabra${words.length === 1 ? '' : 's'}`);
      if (g) parts.push(g);
      return parts.length ? '🗣️ ' + parts.join(' · ') : null;
    } };
  }
  return null;
}

// ======================================================================
// Saving: status, restore, and the "install me" nudge
// ======================================================================
function replaceState(st, msg) {
  if (!confirm(msg)) return;
  state = st; actors.clear(); save(); Store.flush();
  if (!sheet.classList.contains('hidden')) closeSheet();
  toast('Restored ♥'); renderAll();
}
function paintSaveStatus(el) {
  if (!el) return;
  const st = Store.status, home = Store.standalone();
  const rows = [
    ['Saved on this phone', true],
    ['Second copy (backup database)', st.idb],
    ...(Store.native() ? [['Third copy (iPhone app storage)', st.native]] : []),
    ['Protected from cleanup', st.persisted || home],
    [Store.native() ? 'Running as the iPhone app' : 'Installed on the Home Screen', home],
  ];
  el.innerHTML = rows.map(([t, ok]) => `<div>${ok ? '✅' : '⚪️'} ${t}</div>`).join('')
    + `<small>Last saved ${state.savedAt ? new Date(state.savedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '—'}</small>`;
}
function renderInstallBanner() {
  const el = $('#installBanner');
  if (!el) return;
  let dismissed = false;
  try { dismissed = localStorage.getItem('hobbygachi-install-dismissed') === '1'; } catch (e) { /* ignore */ }
  const mobile = /iphone|ipad|ipod|android/i.test(navigator.userAgent) || Store.isIOS();
  const show = !Store.standalone() && mobile && !dismissed;
  el.classList.toggle('hidden', !show);
  if (!show) return;
  el.innerHTML = `<b>📲 Keep everyone safe: add me to your Home Screen</b>
    <p>${Store.isIOS() ? 'In Safari, tap <b>Share</b> → <b>Add to Home Screen</b>.' : 'Open the browser menu → <b>Install app</b> / <b>Add to Home screen</b>.'}
    Home Screen apps keep their saves for good.${state.creatures.length ? ' Already playing here? Tap <b>More → Copy save code</b> first, then <b>Paste save code</b> inside the new app.' : ''}</p>
    <button class="btn soft small" id="ibX">Got it</button>`;
  $('#ibX', el).onclick = () => { try { localStorage.setItem('hobbygachi-install-dismissed', '1'); } catch (e) { /* ignore */ } renderInstallBanner(); };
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
        <div class="meta">${new Date(s.at).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}${s.kind ? ' · ' + esc(s.kind) : ''}${s.challenge ? ' · ✅ ' + esc(s.challenge) : ''}</div>
        ${s.extra ? `<div class="note extra">${esc(s.extra)}</div>` : ''}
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
    <div class="section-title">🎁 Gift link</div>
    <div class="card"><p style="margin-top:0">Got a gift link? Paste it here to open it.</p>
      <div class="add-row"><input type="text" id="giftIn" placeholder="https://…?gift=…"><button class="btn small" id="giftGo">Open</button></div></div>
    <div class="section-title">🔊 Sound</div>
    <div class="card"><button class="btn soft block" id="snd">${Sfx.muted ? '🔇 Sound is off (tap to turn on)' : '🔊 Sound is on (tap to mute)'}</button></div>
    <div class="section-title">💾 Your data</div>
    <div class="card" id="dataCard">
      <div class="save-status" id="saveStatus">Checking…</div>
      <p style="margin:8px 0">Saved automatically on this phone, in two places, with a daily snapshot. Save a backup file now and then, or use it to move to a new phone. (Photos stay on this phone.)</p>
      <div class="actions"><button class="btn soft" id="exp">Save backup</button><label class="btn soft" for="impF">Restore</label></div>
      <input type="file" id="impF" accept=".json,application/json" hidden>
      <div class="actions" style="margin-top:8px"><button class="btn soft" id="copyCode">Copy save code</button><button class="btn soft" id="pasteCode">Paste save code</button></div>
      <details class="snaps"><summary>Daily snapshots</summary><div id="snapList"><div class="empty-note">Loading…</div></div></details>
    </div>
    ${DEBUG ? `<div class="section-title">🛠 Debug</div><div class="card"><p style="margin-top:0">Time offset: ${(state.debugOffset / DAY).toFixed(1)} days</p>
      <div class="actions"><button class="btn soft" id="tw1">+1 day</button><button class="btn soft" id="tw0">Reset time</button>
      <button class="btn soft" id="c500">+500 ✦</button><button class="btn soft" id="wipe">Wipe all</button></div></div>` : ''}
    <p style="text-align:center;margin-top:24px">Made with ♥ for ${esc(OWNER_NAME)}</p>
  </div>`;
  $('#busy', el).onclick = () => { setBusy(!state.busy.on); toast(state.busy.on ? 'Shh… everyone\'s napping 🌙' : 'Good morning, friends! ☀️'); renderAll(); };
  $('#letters', el).onclick = openLetters;
  $('#giftGo', el).onclick = () => {
    const v = $('#giftIn', el).value.trim();
    const m = v.match(/[?&]gift=([^&#\s]+)/) || v.match(/^([A-Za-z0-9_-]{8,})$/);
    const g = m && redeemGift(m[1]);
    if (g) runQueue([next => showLetter(g, next), () => renderAll()]);
    else toast(m ? 'That gift was already opened ♥' : 'That doesn\'t look like a gift link.');
  };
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
    try { replaceState(hydrate(await file.text()), 'Replace everything on this phone with this backup?'); }
    catch (err) { toast('That backup didn\'t look right.'); }
  };
  $('#copyCode', el).onclick = async () => {
    const code = 'HG1:' + btoa(unescape(encodeURIComponent(JSON.stringify(state))));
    try { await navigator.clipboard.writeText(code); toast('Save code copied ♥ Paste it into Notes to keep it.'); }
    catch (e) { openSheet(`<h2>Your save code</h2><p class="hint-line">Select all and copy:</p><textarea class="code" readonly>${esc(code)}</textarea>`); }
  };
  $('#pasteCode', el).onclick = () => {
    const body = openSheet(`<h2>Paste a save code</h2><p class="hint-line">This replaces everything on this phone.</p>
      <textarea class="code" id="codeIn" placeholder="HG1:…"></textarea><div style="height:10px"></div><button class="btn block" id="useCode">Restore</button>`);
    $('#useCode', body).onclick = () => {
      try {
        const raw = $('#codeIn', body).value.trim().replace(/^HG1:/, '');
        replaceState(hydrate(decodeURIComponent(escape(atob(raw)))), 'Replace everything on this phone with this save?');
      } catch (e) { toast('That code didn\'t look right.'); }
    };
  };
  paintSaveStatus($('#saveStatus', el));
  Store.snapshots().then(list => {
    const box = $('#snapList', el);
    if (!box) return;
    box.innerHTML = list.length ? '' : '<div class="empty-note">Snapshots appear after your first day of play.</div>';
    list.forEach(sn => {
      const row = document.createElement('div'); row.className = 'snap';
      row.innerHTML = `<span>${esc(sn.day)} · ${sn.creatures || 0} friends · ${sn.sessions || 0} sessions</span><button class="btn soft small">Restore</button>`;
      $('button', row).onclick = () => { try { replaceState(hydrate(sn.json), `Go back to your save from ${sn.day}?`); } catch (e) { toast('That snapshot is damaged.'); } };
      box.appendChild(row);
    });
  });
  if (DEBUG) {
    $('#tw1', el).onclick = () => { state.debugOffset += DAY; save(); renderAll(); checkAway(); };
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
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { state.lastSeenAt = now(); save(); Store.flush(); return; }
  if (sheet.classList.contains('hidden')) { renderAll(); checkAway(); }
});
window.addEventListener('pagehide', () => { state.lastSeenAt = now(); save(); Store.flush(); });
// iPhone app: save the moment it goes to the background, check in when it comes back.
try {
  const AppPlugin = Store.native() && window.Capacitor.Plugins.App;
  if (AppPlugin) AppPlugin.addListener('appStateChange', ({ isActive }) => {
    if (!isActive) { state.lastSeenAt = now(); save(); Store.flush(); }
    else if (sheet.classList.contains('hidden')) { renderAll(); checkAway(); }
  });
} catch (e) { /* not in the app */ }
setInterval(() => { if (!document.hidden) { state.lastSeenAt = now(); save(); } }, 60e3);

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
  return redeemGift(code);
}
function redeemGift(code) {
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

// The iPhone app bundles its files, so it needs no service worker.
if (!Store.native() && 'serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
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
  const away = awayReport();
  if (away) steps.push(next => showAway(away, next));
  state.lastSeenAt = now(); save();
  if (steps.length) { steps.push(() => renderAll()); runQueue(steps); }
})();

// If the browser cleared localStorage but IndexedDB still has a newer save, bring it back.
Store.loadIdb().then(json => {
  if (!json) { save(); return; }
  let st; try { st = hydrate(json); } catch (e) { return; }
  if ((st.savedAt || 0) > (state.savedAt || 0) + 1000 && (st.creatures.length || st.sessions.length)) {
    state = st; actors.clear(); save(); renderAll(); toast('Recovered your save ♥');
  } else save();
});
Store.persist().then(() => { if (activeTab === 'more') renderAll(); });
window.__hobbygachi = { get state() { return state; }, stageOf, mood };
})();
