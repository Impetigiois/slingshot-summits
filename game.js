(() => {
'use strict';
const $ = s => document.querySelector(s);
const { mul, hex, rgba, mix, lerp } = Art;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const fmt = n => Math.round(n).toLocaleString('en-US');
const INK = [28, 24, 52], WHITE = [255, 255, 255];

const canvas = $('#c'), ctx = canvas.getContext('2d'), stage = $('#stage');
const W = 400, GR = 1150, RAD = 11, DRAGMAX = 130, DRAGMIN = 16, VMIN = 300, VMAX = 840, SMASH = 440, THIN = 18000, CH = 380;
let Hu = 800, K = 1, PW = 0, PH = 0, DPR = 1;
let bg = null, bgFor = -1, needBG = true, paperPat = null, idleIdx = 0;

// ---------- save ----------
let SAVE = { u: 0, st: [], best: [], exp: false };
try { const s = JSON.parse(localStorage.getItem('ss_save_v1')); if (s) SAVE = Object.assign(SAVE, s); } catch (e) {}
const save = () => { try { localStorage.setItem('ss_save_v1', JSON.stringify(SAVE)); } catch (e) {} };
const unlocked = i => SAVE.exp || i <= SAVE.u;

// ---------- state ----------
let LV = null, P = null, scene = 'title', T = 0, idleT = 0, camTop = 0, bestY = 0, shake = 0, hitstop = 0, timeScale = 1;
let o2 = 100, ropes = 3, combo = 0, comboT = 0, score = 0, smashes = 0, rockT = 3, bgp = 0;
let rocks = [], parts = [], warns = [], clouds = [];
const gust = { st: 'idle', t: 0, next: 8, dir: 1, str: 0, k: 0, acc: 0 };
const input = { down: false, id: -1, sx: 0, sy: 0, cx: 0, cy: 0 };
const shown = new Set();
let lastAim = 0, launchedOnce = false, resultTimer = 0, lastFrame = 0;

// ---------- level generation ----------
function ctr(y) { return 200 + 20 * Math.sin(y * .0031 + LV.s1) + 12 * Math.sin(y * .0077 + LV.s2); }
function hwAt(y) { const e = smooth(-LV.Lh + 650, -LV.Lh + 80, y); const hw = LV.hw + 10 * Math.sin(y * .0049 + LV.s3); return hw + e * (172 - hw); }
function zoneHash(k) { const s = Math.sin(k * 12.9898 + LV.i * 78.233) * 43758.5453; return s - Math.floor(s); }
function moveEnv(y) { const u = -y / 1000, k = Math.floor(u); if (k < 1 || zoneHash(k) >= LV.moveProb) return 0; const f = u - k; return Math.pow(Math.sin(Math.PI * f), 2); }
function swayAt(y, t) { return LV.sway * moveEnv(y) * Math.sin(t * 1.1 + y * .004); }
const bumpL = y => 3.6 * Math.sin(y * .047 + 1.3) + 2.6 * Math.sin(y * .113 + .4) + 1.8 * Math.sin(y * .21 + 2);
const bumpR = y => 3.6 * Math.sin(y * .051 + 4.1) + 2.6 * Math.sin(y * .109 + 2.2) + 1.8 * Math.sin(y * .19 + .7);
const leftS = y => ctr(y) - hwAt(y) + bumpL(y);
const rightS = y => ctr(y) + hwAt(y) + bumpR(y);
const leftX = (y, t) => leftS(y) + swayAt(y, t);
const rightX = (y, t) => rightS(y) + (LV.squeeze ? -1 : 1) * swayAt(y, t);
const iceAt = y => smooth(LV.pk.ice - .05, LV.pk.ice + .03, -y / LV.Lh);
const altOf = y => LV.pk.base + clamp(-y / LV.Lh, 0, 1) * (LV.pk.ft - LV.pk.base);
const yOfAlt = a => -((a - LV.pk.base) / (LV.pk.ft - LV.pk.base)) * LV.Lh;

function genLevel(i) {
  const pk = PEAKS[i], d = i / 19, r = mul(1000 + i * 77), Lh = 4600 + i * 320;
  const L = { i, pk, d, Lh, hw: lerp(128, 98, d), s1: r() * 9, s2: r() * 9, s3: r() * 9, sway: lerp(6, 22, d), moveProb: i < 2 ? 0 : .28 + .4 * d, squeeze: d > .45, windOn: i >= 8, bar: [], tanks: [], ici: [] };
  L.pal = pk.pal.map(hex); L.hasThin = pk.ft > THIN; LV = L;
  L.thinY = L.hasThin ? yOfAlt(THIN) : -1e9; L.iceY = -pk.ice * Lh;
  const cw = 2 * L.hw;
  const mk = (y, side, w, gate) => ({ y0: y, y1: y + 12, x0: gate ? 0 : side < 0 ? 0 : rightS(y) - w, x1: gate ? W : side < 0 ? leftS(y) + w : W, side, gate, ice: iceAt(y) > .5, t: -1, alive: true, sd: r() });
  for (let k = 1; (k + 1) * CH < Lh - 520; k++) {
    const y0 = -k * CH; if (r() > .44 + .3 * d) continue; const kind = r();
    if (kind < .36 && k >= 2) { const n = 1 + (d > .3 ? (r() < .6 ? 2 : 1) : (r() < .4 ? 1 : 0)), yy = y0 - 60 - r() * 160; for (let g = 0; g < n; g++) L.bar.push(mk(yy - g * 104, 0, 0, true)); }
    else if (kind < .7) L.bar.push(mk(y0 - r() * CH, r() < .5 ? -1 : 1, lerp(.33, .5, r()) * cw, false));
    else { let s = r() < .5 ? -1 : 1; const yy = y0 - r() * 120; for (let g = 0; g < 3; g++) { L.bar.push(mk(yy - g * 92, s, .4 * cw, false)); s = -s; } }
  }
  if (L.hasThin && -L.thinY < Lh - 1500) {
    for (let y = L.thinY - 600 - r() * 200; y > -Lh + 420; y -= 1700 + r() * 500) L.tanks.push({ x: ctr(y) + (r() - .5) * 2 * (hwAt(y) - 50), y, alive: true, ph: r() * 6 });
  }
  if (i >= 4) for (let y = L.iceY - 160; y > -Lh + 500; y -= 520 + r() * 620 / (1 + d)) if (r() < .4 + .5 * d) L.ici.push({ y, side: r() < .5 ? -1 : 1, len: 16 + r() * 8 });
  clouds = []; for (let k = 0; k < 9; k++) clouds.push({ wy: -r() * Lh, x0: r() * 700, s: .8 + r() * 1.1, v: 3 + r() * 6 });
  return L;
}

// ---------- audio / ui helpers ----------
const toastEl = $('#toast'), hintEl = $('#hint'); let toastT = 0;
function toast(t, ms = 2800) { toastEl.textContent = t; toastEl.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('on'), ms); }
function hintOnce(k, t) { if (shown.has(k)) return; shown.add(k); toast(t, 3400); }
function showScene(id) { for (const el of document.querySelectorAll('.ov')) el.classList.toggle('on', el.id === id); }
function setHint(t) { hintEl.textContent = t || ''; hintEl.classList.toggle('on', !!t); }

// ---------- backdrop ----------
function ensureBG(i) { if (!bg || bgFor !== i || needBG) { bg = Art.paintBackdrop(PEAKS[i], i, W, Hu, K); bgFor = i; needBG = false; } }
function resize() {
  const r = stage.getBoundingClientRect(); DPR = Math.min(window.devicePixelRatio || 1, 2);
  PW = Math.max(2, Math.round(r.width * DPR)); PH = Math.max(2, Math.round(r.height * DPR)); canvas.width = PW; canvas.height = PH;
  K = PW / W; Hu = PH / K; needBG = true; paperPat = ctx.createPattern(Art.paperTile(), 'repeat');
}
let rzT = 0; window.addEventListener('resize', () => { clearTimeout(rzT); rzT = setTimeout(resize, 200); });

// ---------- player helpers ----------
const pot = () => o2 >= 35 ? 1 : .55 + .45 * (o2 / 35);
const power = () => .62 + .38 * pot();
const biteMax = () => 1.7 * pot() * (1 - .35 * LV.d);
const previewTime = () => lerp(1.25, .55, LV.d);
function dragVec() {
  let dx = (input.cx - input.sx) * DPR / K, dy = (input.cy - input.sy) * DPR / K; const l = Math.hypot(dx, dy);
  if (l > DRAGMAX) { dx *= DRAGMAX / l; dy *= DRAGMAX / l; } return { x: dx, y: dy, l: Math.min(l, DRAGMAX) };
}
function canAim() { return scene === 'play' && P && P.stun <= 0 && (P.state === 'cling' || P.state === 'ice' || P.state === 'perch'); }
function launchVel() {
  const dv = dragVec(); if (dv.l < DRAGMIN) return null;
  const pull = clamp((dv.l - DRAGMIN) / (DRAGMAX - DRAGMIN), 0, 1);
  let ang = Math.atan2(-dv.y, -dv.x); if (o2 < 25) ang += (Math.sin(T * 23) * .5 + Math.sin(T * 37) * .5) * .1 * (1 - o2 / 25);
  const sp = lerp(VMIN, VMAX, pull) * power(); return { vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, pull };
}
function launch() {
  const v = launchVel(); if (!v) return;
  const side = P.side || 0; P.vx = v.vx; P.vy = v.vy; P.x += -side * 2; P.state = 'air'; P.perch = null;
  Sound.play('launch'); puff(P.x, P.y, 'dust', 200, 5); launchedOnce = true; setHint('');
}
function land(side) {
  const p = P, y = p.y, ice = iceAt(y);
  p.side = side; p.x = side < 0 ? leftX(y, T) + RAD : rightX(y, T) - RAD; const sp = Math.hypot(p.vx, p.vy);
  if (ice > .5) { p.state = 'ice'; p.vx = 0; p.vy *= .65; p.bite = biteMax(); Sound.play('ice'); hintOnce('ice', 'Ice. Hold your finger down to dig in. The pick will not hold forever.'); }
  else { p.state = 'cling'; p.vx = p.vy = 0; Sound.play('cling'); }
  puff(p.x + side * RAD, y, ice > .5 ? 'snow' : 'dust', sp, 6);
  if (sp > 350) shake = Math.max(shake, 1.5 + sp / 400);
}
function hurt() {
  if (P.inv > 0 || P.stun > 0) return;
  const side = P.side || 1; P.stun = .7; P.inv = 1.8; combo = 0; comboT = 0; P.perch = null;
  P.vx = -side * 110; P.vy = Math.max(P.vy, 0) + 90; P.state = 'air'; shake = 6; Sound.play('stun'); puff(P.x, P.y, 'snow', 160, 10);
}
function smash(b, sp) {
  b.alive = false; combo = Math.min(9, combo + 1); comboT = 2.4; smashes++; score += 100 * combo;
  P.vx *= .9; P.vy *= .9; hitstop = .05; shake = Math.max(shake, 5);
  const col = b.ice ? [215, 242, 250] : mix(LV.pal[7], [255, 226, 190], .3);
  for (let i = 0; i < 26; i++) addP({ x: lerp(Math.max(b.x0, P.x - 40), Math.min(b.x1, P.x + 40), Math.random()), y: b.y0 + 6, vx: (Math.random() - .5) * 260 + P.vx * .2, vy: (Math.random() - .8) * 220 + P.vy * .2, g: 900, life: .9 + Math.random() * .7, sz: 2 + Math.random() * 4, col, type: 'shard' });
  Sound.play('smash', combo); hintOnce('smash', 'Smashed! Chain gates quickly for bigger combos.');
}
function crumble(b) { b.alive = false; Sound.play('crumble'); for (let i = 0; i < 16; i++) addP({ x: lerp(Math.max(b.x0, P.x - 50), Math.min(b.x1, P.x + 50), Math.random()), y: b.y0 + 6, vx: (Math.random() - .5) * 80, vy: Math.random() * 40, g: 900, life: .9, sz: 2 + Math.random() * 3, col: b.ice ? [215, 242, 250] : [200, 170, 140], type: 'shard' }); }

// ---------- particles ----------
function addP(p) { if (parts.length > 340) parts.shift(); p.max = p.life; parts.push(p); }
function puff(x, y, kind, sp, n) { const col = kind === 'snow' ? [240, 250, 255] : mix(LV.pal[7], [255, 240, 220], .5); for (let i = 0; i < n; i++) addP({ x, y, vx: (Math.random() - .5) * 70, vy: -Math.random() * 40, g: 20, life: .5 + Math.random() * .4, sz: 1.5 + Math.random() * 3, col, type: 'dust' }); }

// ---------- level flow ----------
function startLevel(i) {
  genLevel(i); ensureBG(i); Sound.setLevel(LV.pk); idleIdx = i;
  P = { x: 0, y: 0, vx: 0, vy: 0, state: 'cling', side: -1, bite: 0, stun: 0, inv: 0, perch: null, sc: [], landT: 0 };
  P.x = leftX(0, 0) + RAD; camTop = -Hu * .6; bestY = 0; T = 0; timeScale = 1; o2 = 100; ropes = 3; combo = 0; comboT = 0; score = 0; smashes = 0;
  rocks = []; parts = []; warns = []; rockT = 4; gust.st = 'idle'; gust.next = 7; gust.k = 0; gust.acc = 0; hitstop = 0; shake = 0; input.down = false; launchedOnce = false;
  hudCache = {}; buildRopes(); $('#pkname').textContent = LV.pk.n; $('#hud').hidden = false; showScene('none'); scene = 'play';
  setHint('Pull back anywhere, then let go to launch'); toast(LV.pk.n + ' \u00b7 ' + LV.pk.c, 2400);
  if (i < 2 || true) setTimeout(() => { if (scene === 'play' && !launchedOnce) setHint('Pull back anywhere, then let go to launch'); }, 100);
  lastFrame = performance.now();
}
function win() {
  scene = 'win'; Sound.play('summit'); input.down = false;
  for (let i = 0; i < 70; i++) addP({ x: 200 + (Math.random() - .5) * 280, y: -LV.Lh - 60 - Math.random() * 120, vx: (Math.random() - .5) * 40, vy: 50 + Math.random() * 80, g: 30, life: 4 + Math.random() * 2, sz: 3 + Math.random() * 3, col: mix(LV.pal[8], WHITE, Math.random() * .5), type: 'petal' });
  clearTimeout(resultTimer); resultTimer = setTimeout(showResult, 2100);
}
function showResult(fail) {
  const i = LV.i; $('#hud').hidden = true; setHint('');
  if (!fail) {
    const stars = clamp(ropes, 1, 3); SAVE.st[i] = Math.max(SAVE.st[i] || 0, stars); SAVE.best[i] = Math.max(SAVE.best[i] || 0, Math.round(score)); if (i < 19) SAVE.u = Math.max(SAVE.u, i + 1); save();
    $('#rT').textContent = 'Summit'; $('#rN').textContent = LV.pk.n + ' \u00b7 ' + fmt(LV.pk.ft) + ' ft';
    $('#stars').textContent = '\u2605'.repeat(stars) + '\u2606'.repeat(3 - stars); $('#rS').textContent = 'Score ' + fmt(score) + '   \u00b7   Best ' + fmt(SAVE.best[i]) + '   \u00b7   Smashes ' + smashes;
    $('#bNext').style.display = ''; $('#bNext').textContent = i < 19 ? 'Next peak' : 'All peaks'; scene = 'result';
  } else {
    $('#rT').textContent = 'Rest a while'; $('#rN').textContent = 'The mountain will wait \u00b7 ' + LV.pk.n; $('#stars').textContent = '\u2606\u2606\u2606'; $('#rS').textContent = 'Reached ' + fmt(altOf(bestY)) + ' ft   \u00b7   Score ' + fmt(score);
    $('#bNext').style.display = 'none'; scene = 'result'; Sound.play('fail');
  }
  showScene('result');
}
function ropeCatch() {
  ropes--; combo = 0; comboT = 0;
  if (ropes < 0) { scene = 'win-fail'; clearTimeout(resultTimer); resultTimer = setTimeout(() => showResult(true), 900); Sound.play('rope'); return; }
  Sound.play('rope'); toast('The rope held. ' + ropes + (ropes === 1 ? ' rope left' : ' ropes left'), 2400);
  const y = bestY + 30, side = P.x < 200 ? -1 : 1; P.y = y; P.vx = P.vy = 0; P.side = side; P.state = 'cling'; P.x = side < 0 ? leftX(y, T) + RAD : rightX(y, T) - RAD; P.inv = 1.8; P.perch = null; shake = 3;
  buildRopes();
}

// ---------- simulation ----------
function stepClimber(h) {
  const p = P; if (p.stun > 0) p.stun -= h; if (p.inv > 0) p.inv -= h;
  if (p.state === 'air') {
    p.vy += GR * h; p.vx += gust.acc * h; if (p.vy > 140 && p.stun <= 0) { const lw = leftX(p.y, T), rw = rightX(p.y, T); p.vx += ((p.x - lw) < (rw - p.x) ? -1 : 1) * 150 * h; } p.vx *= 1 - .05 * h; p.vy *= 1 - .03 * h; p.x += p.vx * h; p.y += p.vy * h;
    if (p.x - RAD < leftX(p.y, T)) land(-1); else if (p.x + RAD > rightX(p.y, T)) land(1);
    if (p.state === 'air') barrierHits();
  } else if (p.state === 'cling') {
    p.x = p.side < 0 ? leftX(p.y, T) + RAD : rightX(p.y, T) - RAD;
  } else if (p.state === 'ice') {
    p.x = p.side < 0 ? leftX(p.y, T) + RAD : rightX(p.y, T) - RAD;
    if (input.down && p.bite > 0 && p.stun <= 0) { p.bite -= h; p.vy *= Math.max(0, 1 - 14 * h); } else { p.vy += GR * .34 * h; if (p.vy > 300) p.vy = 300; }
    p.y += p.vy * h; if (iceAt(p.y) < .4) { p.state = 'cling'; p.vy = 0; }
  } else if (p.state === 'perch') {
    const b = p.perch; if (b) { b.t -= h; if (b.t <= 0) { crumble(b); p.state = 'air'; p.perch = null; p.vx = p.vy = 0; } }
  }
}
function barrierHits() {
  const p = P;
  for (const b of LV.bar) {
    if (!b.alive || b.y0 > p.y + 40 || b.y1 < p.y - 40) continue;
    const cx = clamp(p.x, b.x0, b.x1), cy = clamp(p.y, b.y0, b.y1), dx = p.x - cx, dy = p.y - cy, d2 = dx * dx + dy * dy;
    if (d2 >= RAD * RAD) continue;
    const sp = Math.hypot(p.vx, p.vy);
    if (sp >= SMASH) { smash(b, sp); continue; }
    if (dy < 0 && p.vy >= 0) { p.state = 'perch'; p.perch = b; p.y = b.y0 - RAD; p.vx = p.vy = 0; p.side = 0; if (b.t < 0) b.t = .8; Sound.play('cling'); }
    else { const l = Math.sqrt(d2) || 1, nx = dx / l, ny = dy / l, vn = p.vx * nx + p.vy * ny; if (vn < 0) { p.vx -= 1.35 * vn * nx; p.vy -= 1.35 * vn * ny; } p.x = cx + nx * (RAD + .5); p.y = cy + ny * (RAD + .5); }
  }
}
function updateWind(dt) {
  if (!LV.windOn || -P.y / LV.Lh < .15) { gust.acc = 0; gust.k += (0 - gust.k) * Math.min(1, dt * 3); return; }
  gust.next -= dt;
  if (gust.st === 'idle' && gust.next <= 0) { gust.st = 'warn'; gust.t = 1.3; gust.dir = Math.random() < .5 ? -1 : 1; gust.str = lerp(150, 360, LV.d) * (.6 + .6 * Math.random()); }
  else if (gust.st === 'warn') { gust.t -= dt; if (gust.t <= 0) { gust.st = 'blow'; gust.t = 2.6 + Math.random() * 1.6; } }
  else if (gust.st === 'blow') { gust.t -= dt; if (gust.t <= 0) { gust.st = 'idle'; gust.next = lerp(10, 5, LV.d) + Math.random() * 4; } }
  const tk = gust.st === 'blow' ? 1 : gust.st === 'warn' ? .3 : 0; gust.k += (tk - gust.k) * Math.min(1, dt * 2.5); gust.acc = gust.dir * gust.str * (gust.st === 'blow' ? gust.k : 0);
  if (gust.k > .15 && Math.random() < dt * 22) addP({ x: gust.dir > 0 ? -10 : 410, y: camTop + Math.random() * Hu, vx: gust.dir * (260 + Math.random() * 160), vy: (Math.random() - .5) * 20, g: 0, life: 1.8, sz: 1.2, col: [255, 255, 255], type: 'streak' });
}
function updateO2(dt) {
  const alt = altOf(P.y);
  if (alt > THIN) { const rate = .9 + (alt - THIN) / (29000 - THIN) * 1.6; o2 = Math.max(0, o2 - rate * dt); if (!shown.has('thin')) { shown.add('thin'); toast('Thin air. Grab oxygen tanks to keep your pick strong.', 3800); } }
  else o2 = Math.min(100, o2 + 8 * dt);
}
function updateHazards(dt) {
  const prog = -P.y / LV.Lh, d = LV.d;
  if (prog > .1 && prog < .96) {
    rockT -= dt; if (rockT <= 0) { rockT = lerp(6.5, 2.6, d) * (.7 + .6 * Math.random()); const lx = leftX(camTop, T), rx = rightX(camTop, T); warns.push({ x: clamp(P.x + (Math.random() - .5) * 220, lx + 24, rx - 24), t: 1.1, ice: iceAt(P.y) > .5 }); Sound.play('warn'); }
  }
  for (let i = warns.length - 1; i >= 0; i--) { const w = warns[i]; w.t -= dt; if (w.t <= 0) { rocks.push({ x: w.x, y: camTop - 30, vx: (Math.random() - .5) * 30, vy: 80, r: 8 + Math.random() * 4, ice: w.ice, sd: Math.random() * 9 }); warns.splice(i, 1); } }
  for (let i = rocks.length - 1; i >= 0; i--) {
    const k = rocks[i]; k.vy = Math.min(520, k.vy + GR * .45 * dt); k.y += k.vy * dt; k.x += k.vx * dt;
    if (k.y > camTop + Hu + 80) { rocks.splice(i, 1); continue; }
    if (Math.hypot(P.x - k.x, P.y - k.y) < RAD + k.r - 2) { hurt(); k.y = camTop + Hu + 200; }
  }
  for (const ic of LV.ici) {
    if (Math.abs(ic.y - P.y) > 40) continue; const wx = ic.side < 0 ? leftX(ic.y, T) : rightX(ic.y, T), hx = wx - ic.side * 7, hy = ic.y + ic.len * .45;
    if (Math.hypot(P.x - hx, P.y - hy) < RAD + 6) hurt();
  }
  for (const tk of LV.tanks) { if (!tk.alive) continue; if (Math.hypot(P.x - tk.x, P.y - (tk.y + Math.sin(T * 2 + tk.ph) * 3)) < RAD + 17) { tk.alive = false; o2 = Math.min(100, o2 + 40); Sound.play('tank'); score += 50; for (let q = 0; q < 18; q++) addP({ x: tk.x, y: tk.y, vx: (Math.random() - .5) * 120, vy: (Math.random() - .8) * 100, g: -20, life: 1.1, sz: 2 + Math.random() * 2.5, col: [190, 255, 240], type: 'dust' }); toast('Oxygen +40%', 1500); } }
  if (combo > 0) { comboT -= dt; if (comboT <= 0) combo = 0; }
}
function update(dt) {
  if (hitstop > 0) { hitstop -= dt; return; }
  const aiming = input.down && canAim();
  timeScale += ((aiming ? .55 : 1) - timeScale) * Math.min(1, dt * 9);
  const sdt = dt * timeScale; T += sdt;
  updateWind(sdt); updateO2(sdt); updateHazards(sdt);
  const n = Math.max(1, Math.ceil(sdt / .005)), h = sdt / n; for (let s = 0; s < n; s++) stepClimber(h);
  if (P.y < bestY) { score += (bestY - P.y) * .1 * Math.max(1, combo); bestY = P.y; }
  const tgt = Math.max(bestY - Hu * .6, -LV.Lh - Hu * .35); if (tgt < camTop) camTop += (tgt - camTop) * (1 - Math.exp(-5 * dt));
  // scarf trail
  const sc = P.sc; if (!sc.length) for (let i = 0; i < 4; i++) sc.push({ x: P.x, y: P.y }); let px = P.x, py = P.y - 4;
  for (const s of sc) { const dx = s.x - px, dy = s.y - py, l = Math.hypot(dx, dy) || 1, tx = px + dx / l * 5, ty = py + dy / l * 5; s.x += (tx - s.x) * Math.min(1, dt * 14); s.y += (ty - s.y) * Math.min(1, dt * 14) + 14 * dt; const ex = s.x - px, ey = s.y - py, el = Math.hypot(ex, ey); if (el > 6.5) { s.x = px + ex / el * 6.5; s.y = py + ey / el * 6.5; } px = s.x; py = s.y; }
  if (P.y > camTop + Hu + 60) ropeCatch();
  else if (P.y <= -LV.Lh + 10) win();
  // ambient snow
  const ia = iceAt(camTop + Hu * .3); if (Math.random() < dt * (3 + ia * 16 + (o2 < 100 ? 4 : 0))) addP({ x: Math.random() * W, y: camTop - 6, vx: -12 + Math.random() * 24, vy: 30 + Math.random() * 40, g: 0, life: Math.max(3, Hu / 50), sz: .8 + Math.random() * 1.6, col: [255, 255, 255], type: 'flake' });
  if (combo === 0 && comboT < 0) comboT = 0;
}
function updateParts(dt) {
  for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.life -= dt; if (p.life <= 0) { parts.splice(i, 1); continue; } p.vy += (p.g || 0) * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.type === 'petal') p.vx += Math.sin(p.life * 3 + p.x) * 20 * dt; }
}

// ---------- drawing ----------
const rr = (c, x, y, w, h, r) => { r = Math.min(r, h / 2, w / 2); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
function drawBackdrop(p) {
  ctx.setTransform(1, 0, 0, 1, 0, 0); const sy = (bg.height - PH) * (1 - p); ctx.drawImage(bg, 0, Math.max(0, sy), bg.width, PH, 0, 0, PW, PH);
}
function drawClouds(p) {
  ctx.save(); ctx.setTransform(K, 0, 0, K, 0, 0);
  for (const c of clouds) { const x = ((c.x0 + idleT * c.v + T * c.v) % (W + 300)) - 150, y = Hu * .5 + (c.wy - camTop) * .45; if (y < -60 || y > Hu + 60) continue; ctx.fillStyle = 'rgba(255,255,255,.34)'; for (let k = -2; k <= 2; k++) { ctx.beginPath(); ctx.ellipse(x + k * 26 * c.s, y + Math.abs(k) * 2, 34 * c.s, 9 * c.s, 0, 0, 6.2832); ctx.fill(); } }
  ctx.restore();
}
function wallPath(side, top, bot) {
  ctx.beginPath(); const e = side < 0 ? -40 : 440; ctx.moveTo(e, top);
  for (let y = top; y <= bot; y += 12) ctx.lineTo(side < 0 ? leftX(y, T) : rightX(y, T), y);
  ctx.lineTo(e, bot); ctx.closePath();
}
function drawWalls() {
  const top = camTop - 24, bot = camTop + Hu + 24, L = LV, base = mix(mix(L.pal[6], L.pal[7], .3), INK, .32), hi = mix(L.pal[5], WHITE, .35), dk = mix(base, INK, .4), iceC = mix([128, 190, 220], L.pal[1], .15);
  for (const side of [-1, 1]) {
    ctx.strokeStyle = 'rgba(20,16,50,.17)'; ctx.lineWidth = 20; ctx.lineJoin = 'round'; ctx.beginPath(); for (let y = top; y <= bot; y += 12) { const x = side < 0 ? leftX(y, T) : rightX(y, T); y === top ? ctx.moveTo(x, y) : ctx.lineTo(x, y); } ctx.stroke();
    wallPath(side, top, bot); ctx.fillStyle = rgba(base, 1); ctx.fill(); ctx.save(); ctx.clip();
    // strata
    ctx.strokeStyle = rgba(dk, .3); ctx.lineWidth = 2.4; const s0 = Math.floor(top / 46);
    for (let k = s0; k * 46 < bot; k++) { const hsh = Math.abs(Math.sin(k * 91.7 + side * 3.1)), y = k * 46 + hsh * 22; ctx.beginPath(); ctx.moveTo(side < 0 ? -20 : 420, y); ctx.lineTo(side < 0 ? 140 : 260, y + (hsh - .5) * 18); ctx.stroke(); }
    // cel band near surface
    ctx.lineWidth = 26; ctx.strokeStyle = rgba(mix(base, hi, .22), .55); ctx.beginPath(); for (let y = top; y <= bot; y += 12) { const x = side < 0 ? leftX(y, T) : rightX(y, T); y === top ? ctx.moveTo(x, y) : ctx.lineTo(x, y); } ctx.stroke();
    ctx.lineWidth = 8; ctx.strokeStyle = rgba(hi, .5); ctx.stroke();
    // ice tint
    const g = ctx.createLinearGradient(0, camTop, 0, camTop + Hu); for (let s = 0; s <= 8; s++) g.addColorStop(s / 8, rgba(iceC, iceAt(camTop + Hu * s / 8) * .72)); ctx.fillStyle = g; ctx.fillRect(-40, top, 480, bot - top);
    for (let k = Math.floor(top / 58); k * 58 < bot; k++) { const hs = Math.abs(Math.sin(k * 57.3 + side * 5.7)), y = k * 58 + hs * 30, a = iceAt(y); if (a < .25) continue; const wx = side < 0 ? leftX(y, T) : rightX(y, T), len = 30 + hs * 60; ctx.fillStyle = `rgba(235,250,255,${.2 * a + .08})`; ctx.beginPath(); ctx.moveTo(wx, y); ctx.lineTo(wx + side * len * .1 - side * 2, y + 26 + hs * 22); ctx.lineTo(wx - side * len, y + 50 + hs * 20); ctx.lineTo(wx - side * len * .9, y + 6); ctx.closePath(); ctx.fill(); ctx.fillStyle = `rgba(70,120,170,${.16 * a})`; ctx.beginPath(); ctx.moveTo(wx - side * len * .9, y + 6); ctx.lineTo(wx - side * len, y + 50 + hs * 20); ctx.lineTo(wx - side * (len + 40), y + 30); ctx.closePath(); ctx.fill(); }
    ctx.restore();
    // frost coat on the surface
    ctx.lineCap = 'round';
    for (let y = top; y < bot; y += 12) { const a = iceAt(y + 6); if (a < .03) continue; const x0 = side < 0 ? leftX(y, T) : rightX(y, T), x1 = side < 0 ? leftX(y + 12, T) : rightX(y + 12, T); ctx.strokeStyle = rgba(WHITE, .9 * a); ctx.lineWidth = 3 + 11 * a; ctx.beginPath(); ctx.moveTo(x0 - side * (1 + 4 * a), y); ctx.lineTo(x1 - side * (1 + 4 * a), y + 12); ctx.stroke(); }
    ctx.lineCap = 'butt';
    // outline
    ctx.strokeStyle = rgba(INK, .65); ctx.lineWidth = 2.8; ctx.beginPath(); for (let y = top; y <= bot; y += 12) { const x = side < 0 ? leftX(y, T) : rightX(y, T); y === top ? ctx.moveTo(x, y) : ctx.lineTo(x, y); } ctx.stroke();
  }
  // glints in the ice
  for (let k = Math.floor(top / 90); k * 90 < bot; k++) { const y = k * 90 + 40; const a = iceAt(y); if (a < .5) continue; const side = k % 2 ? 1 : -1, x = (side < 0 ? leftX(y, T) : rightX(y, T)) - side * 6, tw = (Math.sin(T * 2 + k) + 1) / 2; ctx.fillStyle = `rgba(255,255,255,${.35 + .6 * tw})`; ctx.beginPath(); ctx.moveTo(x, y - 5 - 3 * tw); ctx.lineTo(x + 1.5, y - 1.5); ctx.lineTo(x + 5 + 3 * tw, y); ctx.lineTo(x + 1.5, y + 1.5); ctx.lineTo(x, y + 5 + 3 * tw); ctx.lineTo(x - 1.5, y + 1.5); ctx.lineTo(x - 5 - 3 * tw, y); ctx.lineTo(x - 1.5, y - 1.5); ctx.closePath(); ctx.fill(); }
}
function drawMarkers() {
  const L = LV; ctx.textAlign = 'right'; ctx.font = '600 9px "Josefin Sans",sans-serif';
  const a0 = Math.ceil(L.pk.base / 1000) * 1000;
  for (let a = a0; a < L.pk.ft; a += 1000) { const y = yOfAlt(a); if (y < camTop - 10 || y > camTop + Hu + 10) continue; const x = rightX(y, T); ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.fillRect(x - 22, y, 16, 1.2); ctx.fillText(fmt(a), x - 25, y + 3); }
  ctx.textAlign = 'left';
  const line = (y, txt, col) => { if (y < camTop - 20 || y > camTop + Hu + 20) return; ctx.save(); ctx.setLineDash([6, 7]); ctx.strokeStyle = col; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(leftX(y, T) + 6, y); ctx.lineTo(rightX(y, T) - 6, y); ctx.stroke(); ctx.restore(); ctx.fillStyle = col; ctx.font = '700 10px "Josefin Sans",sans-serif'; ctx.fillText(txt, leftX(y, T) + 12, y - 6); };
  line(L.iceY, 'ICE LINE  ' + fmt(altOf(L.iceY)) + ' FT', 'rgba(220,245,255,.9)');
  if (L.hasThin && L.thinY > -L.Lh) line(L.thinY, 'THIN AIR  ' + fmt(THIN) + ' FT', 'rgba(255,214,170,.95)');
  // summit crest and flag
  const sy = -L.Lh;
  if (sy > camTop - 120 && sy < camTop + Hu + 40) {
    ctx.fillStyle = 'rgba(250,250,255,.97)'; ctx.beginPath(); ctx.moveTo(30, sy + 30); for (let x = 30; x <= 370; x += 20) ctx.lineTo(x, sy + 14 + 5 * Math.sin(x * .09)); ctx.lineTo(370, sy + 30); ctx.closePath(); ctx.fill(); ctx.strokeStyle = rgba(INK, .5); ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = rgba(INK, .8); ctx.fillRect(199, sy - 52, 2.5, 66); const wv = Math.sin(T * 4) * 3; ctx.fillStyle = rgba(L.pal[8], 1); ctx.beginPath(); ctx.moveTo(201.5, sy - 52); ctx.quadraticCurveTo(216, sy - 50 + wv, 232, sy - 47); ctx.lineTo(220, sy - 40); ctx.lineTo(232, sy - 33 + wv); ctx.quadraticCurveTo(216, sy - 36, 201.5, sy - 30); ctx.closePath(); ctx.fill();
  }
}
function drawBars() {
  const L = LV;
  for (const b of L.bar) {
    if (!b.alive || b.y1 < camTop - 20 || b.y0 > camTop + Hu + 20) continue;
    const shk = b.t >= 0 && b.t < .5 ? (Math.random() - .5) * 2.4 : 0, x0 = b.x0 + shk, w = b.x1 - b.x0, h = b.y1 - b.y0;
    const base = b.ice ? [196, 234, 246] : mix(L.pal[7], [255, 228, 196], .4), lit = mix(base, WHITE, .6), dk = mix(base, b.ice ? [90, 140, 190] : INK, .35);
    ctx.fillStyle = rgba(base, .93); rr(ctx, x0, b.y0, w, h, 3); ctx.fill();
    ctx.fillStyle = rgba(lit, .95); ctx.fillRect(x0 + 1, b.y0 + 1, w - 2, 3); ctx.fillStyle = rgba(dk, .55); ctx.fillRect(x0 + 1, b.y1 - 3.5, w - 2, 2.5);
    // cracks
    ctx.strokeStyle = rgba(dk, .6 + (b.t >= 0 ? .3 : 0)); ctx.lineWidth = 1; const seed = mul(Math.floor(b.sd * 1e6) + 3);
    for (let k = 0; k < 5 + w / 60; k++) { const x = x0 + 14 + seed() * Math.max(10, w - 28); ctx.beginPath(); ctx.moveTo(x, b.y0 + 2); ctx.lineTo(x + 3 * (seed() - .5) * 2, b.y0 + 5); ctx.lineTo(x - 3 * seed(), b.y0 + 9); ctx.lineTo(x + 2, b.y1 - 1); ctx.stroke(); }
    // teeth for ice
    if (b.ice) { ctx.fillStyle = rgba(mix(base, WHITE, .3), .95); const n = Math.max(2, Math.floor(w / 26)); for (let k = 0; k < Math.min(n, 18); k++) { const x = x0 + 10 + (k + .5) * (w / Math.min(n, 18)) * .9, ln = 4 + (Math.sin(k * 7 + b.sd * 9) + 1) * 4; ctx.beginPath(); ctx.moveTo(x - 3, b.y1 - 1); ctx.lineTo(x, b.y1 + ln); ctx.lineTo(x + 3, b.y1 - 1); ctx.fill(); } }
    // glint hints at a breakable surface
    const tw = (Math.sin(T * 3 + b.sd * 20) + 1) / 2, gx = x0 + clamp(w * (.2 + b.sd * .6), 10, w - 10); if (gx > 12 && gx < 388) { ctx.fillStyle = `rgba(255,255,255,${.3 + .6 * tw})`; ctx.beginPath(); ctx.moveTo(gx - 4 - 2 * tw, b.y0 + 5); ctx.lineTo(gx, b.y0 + 3 - 2 * tw); ctx.lineTo(gx + 4 + 2 * tw, b.y0 + 5); ctx.lineTo(gx, b.y0 + 7 + 2 * tw); ctx.fill(); }
  }
}
function drawTanks() {
  for (const t of LV.tanks) {
    if (!t.alive || t.y < camTop - 40 || t.y > camTop + Hu + 40) continue; const y = t.y + Math.sin(T * 2 + t.ph) * 3;
    const g = ctx.createRadialGradient(t.x, y, 4, t.x, y, 34); g.addColorStop(0, 'rgba(180,255,240,.55)'); g.addColorStop(1, 'rgba(180,255,240,0)'); ctx.fillStyle = g; ctx.fillRect(t.x - 36, y - 36, 72, 72);
    ctx.save(); ctx.translate(t.x, y); ctx.rotate(Math.sin(T * 1.5 + t.ph) * .12);
    ctx.fillStyle = '#5fc7bd'; rr(ctx, -8, -12, 16, 26, 8); ctx.fill(); ctx.fillStyle = '#a9efe3'; rr(ctx, -6, -10, 5, 22, 3); ctx.fill(); ctx.fillStyle = '#f7f0e3'; ctx.fillRect(-8, -2, 16, 5);
    ctx.fillStyle = '#e8695c'; ctx.fillRect(-3, -17, 6, 6); ctx.fillStyle = rgba(INK, .9); ctx.fillRect(-1, -20, 2, 4);
    ctx.strokeStyle = rgba(INK, .8); ctx.lineWidth = 1.6; rr(ctx, -8, -12, 16, 26, 8); ctx.stroke(); ctx.restore();
  }
}
function drawIcicles() {
  for (const ic of LV.ici) {
    if (ic.y < camTop - 40 || ic.y > camTop + Hu + 40) continue; const wx = ic.side < 0 ? leftX(ic.y, T) : rightX(ic.y, T), s = -ic.side;
    ctx.fillStyle = 'rgba(232,248,255,.97)'; ctx.beginPath(); ctx.moveTo(wx - s * 3, ic.y - 7); ctx.lineTo(wx + s * 10, ic.y - 7); ctx.lineTo(wx + s * 6, ic.y + ic.len); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = rgba(INK, .6); ctx.lineWidth = 1.3; ctx.stroke(); ctx.strokeStyle = 'rgba(150,200,235,.9)'; ctx.beginPath(); ctx.moveTo(wx + s * 2, ic.y - 4); ctx.lineTo(wx + s * 5.5, ic.y + ic.len - 3); ctx.stroke();
    const tw = (Math.sin(T * 4 + ic.y) + 1) / 2; ctx.fillStyle = `rgba(255,255,255,${.4 + .5 * tw})`; ctx.beginPath(); ctx.arc(wx + s * 6, ic.y + ic.len, 1.6 + tw * 1.2, 0, 6.28); ctx.fill();
  }
}
function drawRocks() {
  for (const k of rocks) {
    ctx.save(); ctx.translate(k.x, k.y); ctx.rotate(k.sd + T * 1.5); const n = 7, r = mul(Math.floor(k.sd * 1e5)); ctx.beginPath();
    for (let i = 0; i < n; i++) { const a = i / n * 6.2832, rd = k.r * (.78 + r() * .4); i ? ctx.lineTo(Math.cos(a) * rd, Math.sin(a) * rd) : ctx.moveTo(Math.cos(a) * rd, Math.sin(a) * rd); } ctx.closePath();
    ctx.fillStyle = k.ice ? '#d9f1fb' : rgba(mix(LV.pal[6], INK, .3), 1); ctx.fill(); ctx.strokeStyle = rgba(INK, .75); ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = k.ice ? 'rgba(255,255,255,.9)' : rgba(mix(LV.pal[5], WHITE, .3), .8); ctx.beginPath(); ctx.moveTo(-k.r * .5, -k.r * .2); ctx.lineTo(0, -k.r * .7); ctx.lineTo(k.r * .1, -k.r * .1); ctx.closePath(); ctx.fill(); ctx.restore();
  }
  for (const w of warns) { const a = .45 + .45 * Math.sin(T * 14 + w.x), y = camTop + 34; ctx.fillStyle = `rgba(255,170,140,${a})`; ctx.strokeStyle = `rgba(255,255,255,${a})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(w.x - 9, y - 9); ctx.lineTo(w.x + 9, y - 9); ctx.lineTo(w.x, y + 8); ctx.closePath(); ctx.fill(); ctx.stroke(); }
}
function drawClimber() {
  const p = P; ctx.save();
  // scarf
  ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#e8695c'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(p.x, p.y - 4); for (const s of p.sc) ctx.lineTo(s.x, s.y); ctx.stroke();
  ctx.strokeStyle = rgba(INK, .6); ctx.lineWidth = .9; ctx.stroke();
  const aimV = input.down && canAim() ? launchVel() : null;
  let f; if (p.state === 'air') f = p.vx >= 0 ? 1 : -1; else f = p.side < 0 ? -1 : p.side > 0 ? 1 : 1; if (aimV) f = aimV.vx >= 0 ? 1 : -1;
  const bob = p.state === 'cling' ? Math.sin(T * 3) * .6 : 0, rot = p.state === 'air' ? clamp(p.vx / 1000, -.3, .3) * f : 0, blink = p.inv > 0 && Math.floor(T * 14) % 2 === 0;
  ctx.globalAlpha = blink ? .5 : 1; ctx.translate(p.x, p.y + bob); ctx.rotate(rot); ctx.scale(f, 1);
  const ol = rgba(INK, .9);
  // pack
  ctx.fillStyle = '#3e8c93'; ctx.beginPath(); ctx.arc(-9, 1, 6.5, 0, 6.28); ctx.fill(); ctx.strokeStyle = ol; ctx.lineWidth = 1.6; ctx.stroke();
  // body
  ctx.fillStyle = '#e8695c'; ctx.beginPath(); ctx.arc(0, 1, RAD - 1, 0, 6.28); ctx.fill(); ctx.fillStyle = '#f48b73'; ctx.beginPath(); ctx.arc(0, 1, RAD - 1, 2.3, 4.7); ctx.arc(-3, 1, RAD - 3, 4.7, 2.3, true); ctx.fill();
  ctx.strokeStyle = ol; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(0, 1, RAD - 1, 0, 6.28); ctx.stroke();
  // head
  ctx.fillStyle = '#f3cfae'; ctx.beginPath(); ctx.arc(2, -7.5, 6.2, 0, 6.28); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#f7f0e3'; ctx.beginPath(); ctx.arc(2, -8.5, 6.4, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.arc(2, -15.2, 2.3, 0, 6.28); ctx.fillStyle = '#e8695c'; ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#2a2748'; rr(ctx, 3.2, -9, 5.6, 4, 2); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.fillRect(4.4, -8.4, 1.6, 1.4);
  // pick axe
  let ang = p.state === 'air' ? Math.atan2(p.vy, Math.abs(p.vx) + 40) - .4 : aimV ? Math.atan2(aimV.vy, Math.abs(aimV.vx) + 40) - .4 : -.9;
  if (p.state === 'ice' && input.down && p.bite > 0) ang = -1.2;
  ctx.save(); ctx.translate(7, 0); ctx.rotate(ang); ctx.strokeStyle = '#7a5a46'; ctx.lineWidth = 2.6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(15, 0); ctx.stroke();
  ctx.fillStyle = '#c9d4de'; ctx.beginPath(); ctx.moveTo(13, -5); ctx.quadraticCurveTo(18, 0, 13, 5); ctx.lineTo(15, 0); ctx.closePath(); ctx.fill(); ctx.strokeStyle = ol; ctx.lineWidth = 1.2; ctx.stroke(); ctx.restore();
  ctx.restore();
}
function drawSling() {
  if (!(input.down && canAim())) return; const v = launchVel(), dv = dragVec(); if (!v) return;
  const px = P.x + dv.x * .8, py = P.y + dv.y * .8;
  // elastic and pouch
  ctx.save(); ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(255,240,214,.8)'; ctx.lineWidth = 3.2 - v.pull * 1.2; ctx.beginPath(); ctx.moveTo(P.x - 7, P.y - 3); ctx.lineTo(px, py); ctx.moveTo(P.x + 7, P.y + 5); ctx.lineTo(px, py); ctx.stroke();
  ctx.fillStyle = 'rgba(255,214,160,.95)'; ctx.beginPath(); ctx.arc(px, py, 5.5, 0, 6.28); ctx.fill(); ctx.strokeStyle = rgba(INK, .8); ctx.lineWidth = 1.4; ctx.stroke();
  // power ring
  ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(P.x, P.y, 21, 0, 6.28); ctx.stroke(); ctx.strokeStyle = `rgba(255,${210 - v.pull * 50},${150 - v.pull * 50},.95)`; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(P.x, P.y, 21, -1.57, -1.57 + v.pull * 6.2832); ctx.stroke();
  // trajectory
  let x = P.x, y = P.y, vx = v.vx, vy = v.vy; const st = 1 / 45, n = Math.round(previewTime() / st); let c = 0;
  for (let i = 0; i < n; i++) {
    vy += GR * st; x += vx * st; y += vy * st; let end = false;
    if (x - RAD < leftX(y, T)) { x = leftX(y, T) + RAD; end = true; } else if (x + RAD > rightX(y, T)) { x = rightX(y, T) - RAD; end = true; }
    if (!end) for (const b of LV.bar) if (b.alive && x > b.x0 - RAD && x < b.x1 + RAD && y > b.y0 - RAD && y < b.y1 + RAD) { end = true; break; }
    const a = 1 - i / n; if (i % 2 === 0 || end) { ctx.fillStyle = `rgba(255,248,230,${.25 + .7 * a})`; ctx.beginPath(); ctx.arc(x, y, end ? 4.5 : 2.4 + 1.2 * a, 0, 6.28); ctx.fill(); }
    if (end) break;
  }
  ctx.restore();
}
function drawParts() {
  for (const p of parts) {
    const a = clamp(p.life / p.max * 1.5, 0, 1); ctx.fillStyle = rgba(p.col, a * (p.type === 'flake' ? .85 : 1));
    if (p.type === 'streak') { ctx.strokeStyle = `rgba(255,255,255,${a * .5})`; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * .09, p.y - p.vy * .09); ctx.stroke(); }
    else if (p.type === 'shard') { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.life * 7 + p.sz); ctx.beginPath(); ctx.moveTo(-p.sz, 0); ctx.lineTo(0, -p.sz * .8); ctx.lineTo(p.sz, p.sz * .3); ctx.closePath(); ctx.fill(); ctx.strokeStyle = rgba(INK, a * .5); ctx.lineWidth = .8; ctx.stroke(); ctx.restore(); }
    else if (p.type === 'petal') { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.life * 3); ctx.beginPath(); ctx.ellipse(0, 0, p.sz, p.sz * .5, 0, 0, 6.28); ctx.fill(); ctx.restore(); }
    else { ctx.beginPath(); ctx.arc(p.x, p.y, p.sz, 0, 6.28); ctx.fill(); }
  }
}
function drawOverlay() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (scene !== 'title' && scene !== 'select' && scene !== 'brief' && o2 < 30) { const a = (1 - o2 / 30) * .55, g = ctx.createRadialGradient(PW / 2, PH / 2, PH * .25, PW / 2, PH / 2, PH * .75); g.addColorStop(0, 'rgba(210,240,255,0)'); g.addColorStop(1, `rgba(210,240,255,${a})`); ctx.fillStyle = g; ctx.fillRect(0, 0, PW, PH); }
  ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = .42; ctx.fillStyle = paperPat; ctx.fillRect(0, 0, PW, PH); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  const v = ctx.createRadialGradient(PW / 2, PH / 2, PH * .35, PW / 2, PH / 2, PH * .78); v.addColorStop(0, 'rgba(20,16,50,0)'); v.addColorStop(1, 'rgba(20,16,50,.34)'); ctx.fillStyle = v; ctx.fillRect(0, 0, PW, PH);
}
function render() {
  if (needBG || !bg) ensureBG(scene === 'title' || scene === 'select' || scene === 'brief' || !LV ? idleIdx : LV.i);
  const playing = LV && (scene === 'play' || scene === 'win' || scene === 'win-fail' || scene === 'result' || scene === 'pause');
  if (!playing) {
    bgp = .015 + .02 * Math.sin(idleT * .08); drawBackdrop(bgp);
    ctx.save(); ctx.setTransform(K, 0, 0, K, 0, 0); for (const c of [[40, .18, 1.2], [260, .32, 1], [150, .5, .8]]) { const x = ((c[0] + idleT * 6 * c[2]) % (W + 300)) - 150, y = Hu * c[1]; ctx.fillStyle = 'rgba(255,255,255,.32)'; for (let k = -2; k <= 2; k++) { ctx.beginPath(); ctx.ellipse(x + k * 26 * c[2], y + Math.abs(k) * 2, 34 * c[2], 9 * c[2], 0, 0, 6.28); ctx.fill(); } } ctx.restore();
    drawOverlay(); return;
  }
  bgp = clamp((camTop + .6 * Hu) / -(LV.Lh - .25 * Hu), 0, 1); drawBackdrop(bgp); drawClouds(bgp);
  const sx = shake ? (Math.random() - .5) * shake : 0, sy = shake ? (Math.random() - .5) * shake : 0;
  ctx.setTransform(K, 0, 0, K, sx * K, (-camTop + sy) * K);
  drawBars(); drawWalls(); drawMarkers(); drawIcicles(); drawTanks(); drawRocks(); drawClimber(); drawSling(); drawParts();
  drawOverlay();
}

// ---------- HUD ----------
let hudCache = {};
function setTxt(id, v) { if (hudCache[id] !== v) { hudCache[id] = v; $('#' + id).textContent = v; } }
function buildRopes() { const el = $('#ropes'); el.innerHTML = ''; for (let i = 0; i < 3; i++) { const e = document.createElement('i'); if (i >= ropes) e.className = 'off'; el.appendChild(e); } }
function updateHUD() {
  if (!LV || !P) return; const alt = altOf(P.y), a = fmt(alt);
  if (hudCache.alt !== a) { hudCache.alt = a; $('#alt').firstChild.nodeValue = a; }
  const pr = clamp(-bestY / LV.Lh, 0, 1) * 100; if (hudCache.pr !== Math.round(pr * 2)) { hudCache.pr = Math.round(pr * 2); $('#progf').style.height = pr + '%'; $('#progi').style.bottom = pr + '%'; $('#progi').classList.toggle('ice', iceAt(bestY) > .5); }
  const kids = $('#ropes').children; for (let i = 0; i < 3; i++) { const off = i >= Math.max(0, ropes); if (kids[i] && kids[i].classList.contains('off') !== off) kids[i].classList.toggle('off', off); }
  const showO2 = LV.hasThin && alt > THIN - 1800; if (hudCache.o2on !== showO2) { hudCache.o2on = showO2; $('#o2w').classList.toggle('on', showO2); }
  const o = Math.round(o2); if (hudCache.o2 !== o) { hudCache.o2 = o; $('#o2f').style.width = o + '%'; $('#o2p').textContent = o + '%'; $('#o2f').classList.toggle('low', o < 35); }
  const cb = combo >= 2; if (hudCache.cb !== cb) { hudCache.cb = cb; $('#combo').classList.toggle('on', cb); } if (cb) { setTxt('combon', '\u00d7' + combo); $('#combof').style.width = clamp(comboT / 2.4, 0, 1) * 100 + '%'; }
  setTxt('score', fmt(score)); const gw = gust.st !== 'idle' && LV.windOn; const gt = gw ? (gust.st === 'warn' ? 'Gust incoming ' : 'Gust ') + (gust.dir > 0 ? '\u2192' : '\u2190') : ''; if (hudCache.gt !== gt) { hudCache.gt = gt; $('#windi').textContent = gt; $('#windi').classList.toggle('on', gw); }
}

// ---------- loop ----------
function frame(ts) {
  requestAnimationFrame(frame); const dt = Math.min(.033, (ts - lastFrame) / 1000 || .016); lastFrame = ts; idleT += dt;
  if (scene === 'play') { update(dt); updateParts(dt * timeScale); updateHUD(); }
  else if (scene === 'win' || scene === 'win-fail') { T += dt; updateParts(dt); if (P) { camTop += (Math.max(bestY - Hu * .6, -LV.Lh - Hu * .35) - camTop) * (1 - Math.exp(-4 * dt)); } }
  else if (scene === 'result' || scene === 'pause') { /* frozen */ }
  if (shake > 0) shake = Math.max(0, shake - dt * 30);
  const dv = input.down && canAim() ? launchVel() : null;
  Sound.update(dt, { play: scene === 'play', prog: LV ? clamp(-bestY / LV.Lh, 0, 1) : 0, aim: dv ? dv.pull : 0, gust: gust.k });
  render();
}

// ---------- input ----------
canvas.addEventListener('pointerdown', e => {
  if (scene !== 'play' || input.id !== -1) return; e.preventDefault(); Sound.init();
  try { canvas.setPointerCapture(e.pointerId); } catch (er) {}
  if (!canAim()) return; input.id = e.pointerId; input.down = true; input.sx = input.cx = e.clientX; input.sy = input.cy = e.clientY;
});
canvas.addEventListener('pointermove', e => { if (e.pointerId === input.id) { input.cx = e.clientX; input.cy = e.clientY; } });
function endPointer(e, cancel) {
  if (e.pointerId !== input.id) return; const was = input.down; input.id = -1; input.down = false;
  if (was && !cancel && scene === 'play' && canAim()) launch();
}
canvas.addEventListener('pointerup', e => endPointer(e, false));
canvas.addEventListener('pointercancel', e => endPointer(e, true));
canvas.addEventListener('contextmenu', e => e.preventDefault());

// ---------- menus ----------
function buildList() {
  const list = $('#list'); list.innerHTML = ''; let done = 0;
  PEAKS.forEach((pk, i) => {
    const open = unlocked(i), st = SAVE.st[i] || 0; if (st) done++;
    const b = document.createElement('button'); b.className = 'card' + (open ? '' : ' lock'); b.setAttribute('aria-label', pk.n + (open ? '' : ', locked'));
    const sw = pk.pal; const iceAlt = Math.round(pk.base + pk.ice * (pk.ft - pk.base));
    const tags = ['Ice ' + fmt(iceAlt) + ' ft']; if (pk.ft > THIN) tags.push('Thin air'); if (i >= 2) tags.push('Moving walls'); if (i >= 8) tags.push('Gusts');
    b.innerHTML = `<span class="sw" style="background:linear-gradient(${sw[0]},${sw[1]},${sw[2]})"></span><span class="no">${i + 1}</span><span class="tx"><div class="nm"></div><div class="sb"></div><div class="tg">${tags.map(t => `<i>${t}</i>`).join('')}</div></span><span class="st">${open ? (st ? '\u2605'.repeat(st) + '\u2606'.repeat(3 - st) : '') : '<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/></svg>'}</span>`;
    b.querySelector('.nm').textContent = pk.n; b.querySelector('.sb').textContent = pk.c + ' \u00b7 ' + fmt(pk.ft) + ' ft \u00b7 ' + fmt(pk.ft * .3048) + ' m';
    b.addEventListener('click', () => { Sound.init(); if (!open) { Sound.play('ui'); toast('Summit the previous peak to unlock this one', 2200); return; } Sound.play('ui'); openBrief(i); });
    list.appendChild(b);
  });
  $('#cnt').textContent = done + ' of 20 summited'; $('#bExp').setAttribute('aria-pressed', SAVE.exp); $('#bExp').textContent = SAVE.exp ? 'On' : 'Off';
}
let briefIdx = 0;
function openBrief(i) {
  briefIdx = i; const pk = PEAKS[i]; $('#bN').textContent = pk.n; $('#bC').textContent = pk.c; $('#bNote').textContent = pk.note;
  const iceAlt = Math.round(pk.base + pk.ice * (pk.ft - pk.base));
  $('#bF').innerHTML = [['Start', fmt(pk.base) + ' ft'], ['Summit', fmt(pk.ft) + ' ft'], ['Ice line', fmt(iceAlt) + ' ft'], ['Thin air', pk.ft > THIN ? 'From ' + fmt(THIN) + ' ft' : 'None']].map(a => `<div><small>${a[0]}</small><b>${a[1]}</b></div>`).join('');
  showScene('brief'); scene = 'brief';
}
function goSelect() { buildList(); showScene('select'); scene = 'select'; $('#hud').hidden = true; setHint(''); $('#list').scrollTop = Math.max(0, SAVE.u * 85 - 120); }
function pause() { if (scene !== 'play') return; scene = 'pause'; input.down = false; input.id = -1; showScene('pause'); }
function resume() { scene = 'play'; showScene('none'); lastFrame = performance.now(); }
$('#bPlay').addEventListener('click', () => { Sound.init(); Sound.play('ui'); goSelect(); });
$('#bSnd2').addEventListener('click', () => { Sound.init(); toggleSound(); });
$('#bBackT').addEventListener('click', () => { Sound.play('ui'); showScene('title'); scene = 'title'; });
$('#bExp').addEventListener('click', () => { SAVE.exp = !SAVE.exp; save(); buildList(); });
$('#bX').addEventListener('click', () => { Sound.play('ui'); goSelect(); });
$('#bGo').addEventListener('click', () => { Sound.init(); Sound.play('ui'); const b = $('#bGo'); b.textContent = 'Painting the mountain\u2026'; setTimeout(() => { startLevel(briefIdx); b.textContent = 'Start climbing'; }, 30); });
$('#bNext').addEventListener('click', () => { Sound.play('ui'); if (LV.i < 19) openBrief(LV.i + 1); else goSelect(); });
$('#bRetry').addEventListener('click', () => { Sound.play('ui'); startLevel(LV.i); });
$('#bPk').addEventListener('click', () => { Sound.play('ui'); goSelect(); });
$('#bPause').addEventListener('click', () => { Sound.play('ui'); pause(); });
$('#bResume').addEventListener('click', () => { Sound.play('ui'); resume(); });
$('#bRestart').addEventListener('click', () => { Sound.play('ui'); startLevel(LV.i); });
$('#bPk2').addEventListener('click', () => { Sound.play('ui'); scene = 'select'; goSelect(); });
function toggleSound() { Sound.setMuted(!Sound.isMuted()); syncSound(); }
function syncSound() { const m = Sound.isMuted(); $('#bSnd2').textContent = m ? 'Sound off' : 'Sound on'; const w = $('#sndw'); if (w) w.style.opacity = m ? 0 : 1; }
$('#bSnd').addEventListener('click', toggleSound);
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
window.addEventListener('keydown', e => { if (e.key === 'Escape') (scene === 'play' ? pause : scene === 'pause' ? resume : () => {})(); });

// ---------- boot ----------
resize(); idleIdx = clamp(SAVE.u, 0, 19); syncSound(); lastFrame = performance.now(); requestAnimationFrame(frame);
window.__ss = { step(dt){ idleT+=dt; if (scene==='play'){ update(dt); updateParts(dt*timeScale); updateHUD(); } else if (scene==='win'||scene==='win-fail'){ T+=dt; updateParts(dt); camTop += (Math.max(bestY - Hu*.6, -LV.Lh - Hu*.35) - camTop) * (1 - Math.exp(-4*dt)); } if (shake>0) shake=Math.max(0,shake-dt*30); }, render, get info(){ return {ropes,o2,score,combo,bestY,smashes}; }, startLevel, get P() { return P; }, get LV() { return LV; }, get scene() { return scene; } };
})();
