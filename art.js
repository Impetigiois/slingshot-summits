/* Procedural cel-shaded watercolor backdrops, one per peak. Drawn once per level into a tall offscreen canvas. */
const Art = (() => {
  const mul = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const rgba = (c, a) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const lerp = (a, b, t) => a + (b - a) * t;
  const WHITE = [255, 255, 255], INK = [28, 24, 52];

  function smoothPath(c, p) {
    const n = p.length; c.beginPath();
    c.moveTo((p[0][0] + p[n - 1][0]) / 2, (p[0][1] + p[n - 1][1]) / 2);
    for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % n]; c.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); }
    c.closePath();
  }
  // Watercolor blob: soft fill with a slightly darker pooled edge
  function blob(c, cx, cy, rx, ry, col, a, r, j = .22, n = 12) {
    const pts = [];
    for (let i = 0; i < n; i++) { const t = i / n * 6.2832, k = 1 + (r() - .5) * 2 * j; pts.push([cx + Math.cos(t) * rx * k, cy + Math.sin(t) * ry * k]); }
    smoothPath(c, pts);
    c.fillStyle = rgba(col, a); c.fill();
    c.strokeStyle = rgba(mix(col, INK, .18), a * .7); c.lineWidth = 1; c.stroke();
  }
  const tri = (c, x, y, w, h, col, a = 1) => { c.fillStyle = rgba(col, a); c.beginPath(); c.moveTo(x - w / 2, y); c.lineTo(x, y - h); c.lineTo(x + w / 2, y); c.closePath(); c.fill(); };
  const rect = (c, x, y, w, h, col, a = 1) => { c.fillStyle = rgba(col, a); c.fillRect(x, y, w, h); };
  const circ = (c, x, y, r, col, a = 1) => { c.fillStyle = rgba(col, a); c.beginPath(); c.arc(x, y, r, 0, 6.2832); c.fill(); };
  const ell = (c, x, y, rx, ry, col, a = 1, rot = 0) => { c.fillStyle = rgba(col, a); c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, 6.2832); c.fill(); };

  function ridge(c, W, baseY, amp, col, a, seed, rough = 1) {
    const r = mul(seed), ph = [r() * 9, r() * 9, r() * 9];
    const yAt = x => baseY - amp * (.5 + .3 * Math.sin(x * .011 + ph[0]) + .25 * rough * Math.sin(x * .027 + ph[1]) + .12 * rough * Math.sin(x * .07 + ph[2]));
    for (let pass = 0; pass < 2; pass++) {
      c.beginPath(); c.moveTo(-20, baseY + 600);
      for (let x = -20; x <= W + 20; x += 5) c.lineTo(x, yAt(x) + pass * 3);
      c.lineTo(W + 20, baseY + 600); c.closePath();
      c.fillStyle = rgba(col, a * (pass ? .6 : 1)); c.fill();
    }
    c.beginPath(); for (let x = -20; x <= W + 20; x += 5) { x < -19 ? c.moveTo(x, yAt(x)) : c.lineTo(x, yAt(x)); }
    c.strokeStyle = rgba(mix(col, INK, .35), a * .35); c.lineWidth = 1.4; c.stroke();
  }

  // ---- regional foreground motifs ---------------------------------------------------------
  const FLAGC = [[70, 130, 220], [250, 250, 250], [225, 70, 60], [70, 170, 100], [245, 200, 60]];
  function conifer(c, x, y, h, col) { rect(c, x - 1.5, y - 4, 3, 6, mix(col, INK, .4)); for (let k = 0; k < 4; k++) tri(c, x, y - 3 - k * h * .2, h * .52 * (1 - k * .17), h * .36, col); }
  function flagString(c, x0, y0, x1, y1, sag, r) {
    const n = 9; c.strokeStyle = 'rgba(50,40,60,.5)'; c.lineWidth = .8; c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + sag, x1, y1); c.stroke();
    for (let i = 1; i < n; i++) { const t = i / n, x = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * ((x0 + x1) / 2) + t * t * x1, y = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * ((y0 + y1) / 2 + sag) + t * t * y1; rect(c, x - 3, y, 6, 7, FLAGC[i % 5], .92); }
  }
  const M = {
    aspen(c, r, gy, P) {
      ell(c, 200, gy + 14, 260, 22, mix(P.accent, P.ground, .4), .55);
      for (let i = 0; i < 17; i++) { const x = 10 + r() * 380, h = 52 + r() * 50, y = gy + 6 + r() * 26; rect(c, x - 1.6, y - h, 3.2, h, [238, 232, 214], .95); for (let k = 0; k < 4; k++) rect(c, x - 1.6, y - h * (.2 + k * .2), 3.2, 1.4, [70, 60, 60], .7); for (let k = 0; k < 4; k++) blob(c, x + (r() - .5) * 20, y - h - 6 + (r() - .5) * 18, 12 + r() * 8, 11 + r() * 7, mix(P.accent, [255, 190, 70], r() * .5), .85, r, .3, 8); }
    },
    pine(c, r, gy, P) { const col = mix(P.near, INK, .35); for (let i = 0; i < 24; i++) conifer(c, r() * 400, gy + 6 + r() * 34, 46 + r() * 70, mix(col, P.accent, r() * .25)); },
    fir(c, r, gy, P) { const col = mix(P.near, [20, 60, 50], .5); for (let i = 0; i < 30; i++) conifer(c, r() * 400, gy + 4 + r() * 40, 54 + r() * 84, mix(col, P.accent, r() * .2)); blob(c, 200, gy - 10, 230, 18, WHITE, .38, r, .3, 10); },
    chalet(c, r, gy, P) {
      ell(c, 200, gy + 20, 260, 26, P.ground, .75);
      for (let i = 0; i < 2; i++) { const x = 90 + i * 190 + r() * 30, y = gy + 12 + i * 8; rect(c, x - 22, y - 26, 44, 26, [235, 214, 180]); rect(c, x - 22, y - 8, 44, 8, [150, 105, 70], .8); c.fillStyle = rgba(P.accent, 1); c.beginPath(); c.moveTo(x - 28, y - 26); c.lineTo(x, y - 48); c.lineTo(x + 28, y - 26); c.closePath(); c.fill(); rect(c, x - 14, y - 20, 7, 8, [70, 60, 80]); rect(c, x + 6, y - 20, 7, 8, [70, 60, 80]); }
      for (let i = 0; i < 12; i++) conifer(c, r() * 400, gy + 8 + r() * 30, 40 + r() * 36, mix(P.near, [30, 80, 60], .5));
    },
    lavender(c, r, gy, P) {
      for (let i = 0; i < 26; i++) { const t = i / 25, x1 = -150 + t * 700; c.strokeStyle = rgba(mix(P.accent, [110, 70, 170], r() * .4), .75); c.lineWidth = 2 + t * 0; c.lineWidth = 5; c.beginPath(); c.moveTo(200 + (x1 - 200) * .08, gy - 6); c.lineTo(x1, gy + 140); c.stroke(); }
      rect(c, 296, gy - 76, 9, 78, mix(P.near, INK, .4)); tri(c, 300.5, gy - 76, 14, 40, mix(P.near, INK, .4)); rect(c, 280, gy - 26, 40, 28, mix(P.near, INK, .3));
    },
    acacia(c, r, gy, P) {
      const col = mix(P.near, INK, .5);
      ell(c, 200, gy + 20, 280, 22, mix(P.ground, INK, .15), .8);
      for (let i = 0; i < 7; i++) { const x = 20 + i * 56 + r() * 30, h = 38 + r() * 40, y = gy + 8 + r() * 24; c.strokeStyle = rgba(col, 1); c.lineWidth = 3; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 6, y - h * .5, x - 2, y - h); c.stroke(); ell(c, x, y - h, 26 + r() * 14, 5, col, 1); ell(c, x - 8, y - h - 5, 18, 4.5, col, 1); }
    },
    agave(c, r, gy, P) {
      const col = mix(P.near, [30, 90, 90], .5);
      for (let i = 0; i < 12; i++) { const x = r() * 400, y = gy + 10 + r() * 32, s = .7 + r() * .7; for (let k = -4; k <= 4; k++) { const a = -1.57 + k * .26; c.fillStyle = rgba(mix(col, P.accent, k === 0 ? .2 : 0), 1); c.beginPath(); c.moveTo(x - 2 * s, y); c.lineTo(x + Math.cos(a) * 24 * s, y + Math.sin(a) * 24 * s); c.lineTo(x + 2 * s, y); c.fill(); } }
      for (let i = 0; i < 6; i++) { const x = r() * 400, y = gy + 20 + r() * 20, h = 44 + r() * 30; const g = mix(P.near, INK, .45); rect(c, x - 3.5, y - h, 7, h, g); rect(c, x - 14, y - h * .6, 3.5, h * .3, g); rect(c, x - 14, y - h * .6, 14, 3.5, g); rect(c, x + 10.5, y - h * .7, 3.5, h * .3, g); rect(c, x, y - h * .7, 14, 3.5, g); circ(c, x, y - h, 3.5, g); }
      for (let i = 0; i < 12; i++) circ(c, r() * 400, gy + 4 + r() * 10, 4 + r() * 4, P.accent, .8);
    },
    dome(c, r, gy, P) {
      const col = mix(P.near, INK, .4);
      for (let i = 0; i < 3; i++) { const x = 70 + i * 120 + r() * 30, y = gy + 16, w = 48 + r() * 24; rect(c, x - w / 2, y - 22, w, 22, col); c.fillStyle = rgba(i === 1 ? P.accent : col, 1); c.beginPath(); c.arc(x, y - 22, w / 2, Math.PI, 0); c.fill(); rect(c, x - .8, y - 22 - w / 2 - 9, 1.6, 9, col); }
      for (const mx of [50, 330]) { rect(c, mx - 3, gy - 70, 6, 88, col); rect(c, mx - 6, gy - 46, 12, 3, col); tri(c, mx, gy - 70, 9, 20, col); }
      ell(c, 200, gy + 22, 280, 14, P.ground, .85);
    },
    lobelia(c, r, gy, P) {
      ell(c, 200, gy + 20, 280, 22, P.ground, .75);
      for (let i = 0; i < 11; i++) { const x = r() * 400, y = gy + 12 + r() * 30, h = 36 + r() * 36; rect(c, x - 2, y - h, 4, h, [110, 130, 90]); ell(c, x, y - h - 8, 6, 18, [160, 190, 150], .95); ell(c, x + 2, y - h - 10, 3, 14, [205, 220, 190], .8); }
      for (let i = 0; i < 3; i++) { const x = 60 + i * 140 + r() * 40, y = gy + 18, h = 40; c.strokeStyle = rgba(mix(P.near, INK, .5), 1); c.lineWidth = 3; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 5, y - h * .5, x, y - h); c.stroke(); ell(c, x, y - h, 28, 5, mix(P.near, INK, .5), 1); }
    },
    onion(c, r, gy, P) {
      const col = mix(P.near, INK, .4);
      for (let i = 0; i < 3; i++) { const x = 90 + i * 110 + r() * 20, y = gy + 18, w = 34 + r() * 14, h = 38 + r() * 20; rect(c, x - w / 2, y - h, w, h, col); const by = y - h; c.fillStyle = rgba(i === 1 ? P.accent : mix(col, P.accent, .3), 1); c.beginPath(); c.moveTo(x - w * .38, by); c.bezierCurveTo(x - w * .85, by - w * .5, x - w * .15, by - w * .75, x, by - w * 1.15); c.bezierCurveTo(x + w * .15, by - w * .75, x + w * .85, by - w * .5, x + w * .38, by); c.closePath(); c.fill(); rect(c, x - .7, by - w * 1.15 - 9, 1.4, 10, P.accent); rect(c, x - 3, by - w * 1.15 - 6, 6, 1.2, P.accent); }
      for (let i = 0; i < 14; i++) { const x = r() * 400, y = gy + 12 + r() * 34, h = 46 + r() * 30; rect(c, x - 1.5, y - h, 3, h, [235, 232, 225], .95); rect(c, x - 1.5, y - h * .6, 3, 1.2, [60, 50, 60], .8); blob(c, x, y - h - 4, 10, 9, mix([140, 180, 120], P.accent, .25), .8, r, .3, 7); }
    },
    penguin(c, r, gy, P) {
      ell(c, 200, gy + 18, 300, 26, [238, 246, 252], .95);
      for (let i = 0; i < 5; i++) { const x = r() * 400, y = gy + r() * 20; c.fillStyle = rgba([205, 230, 244], .9); c.beginPath(); c.moveTo(x - 20, y + 10); c.lineTo(x - 8, y - 14); c.lineTo(x + 12, y - 8); c.lineTo(x + 24, y + 10); c.closePath(); c.fill(); }
      for (let i = 0; i < 15; i++) { const x = r() * 400, y = gy + 12 + r() * 32, s = .8 + r() * .5; ell(c, x, y - 11 * s, 5.5 * s, 11 * s, [36, 38, 64], 1); ell(c, x + 1, y - 9 * s, 3.4 * s, 8 * s, [250, 250, 250], 1); tri(c, x - 5.5 * s, y - 17 * s, 3 * s, 2 * s, [255, 160, 60]); }
    },
    spruce(c, r, gy, P) {
      const col = mix(P.near, INK, .5);
      ell(c, 200, gy + 20, 280, 22, P.ground, .85);
      for (let i = 0; i < 24; i++) { const x = r() * 400, y = gy + 6 + r() * 34, h = 44 + r() * 52; rect(c, x - 1, y - 4, 2, 5, col); for (let k = 0; k < 6; k++) tri(c, x, y - 3 - k * h * .14, h * .3 * (1 - k * .13), h * .24, col); }
    },
    flags(c, r, gy, P) {
      ell(c, 200, gy + 22, 290, 22, mix(P.ground, INK, .1), .85);
      const poles = [[30, 34], [130, 22], [270, 26], [370, 36]];
      for (const [x, h] of poles) rect(c, x - 1.2, gy - 80 + 24 - h * 0, 2.4, 100, [70, 55, 60], .9);
      for (let i = 0; i < poles.length - 1; i++) flagString(c, poles[i][0], gy - 54, poles[i + 1][0], gy - 54, 20, r);
      flagString(c, 130, gy - 40, 270, gy - 66, 26, r); flagString(c, 30, gy - 72, 370, gy - 70, 30, r);
      circ(c, 200, gy + 8, 20, [245, 240, 232], 1); rect(c, 198.5, gy - 30, 3, 20, P.accent); tri(c, 200, gy - 20, 12, 16, P.accent);
    },
    terrace(c, r, gy, P) {
      for (let i = 0; i < 7; i++) { const y = gy + i * 8; c.strokeStyle = rgba(mix(P.ground, i % 2 ? P.accent : [90, 130, 70], .35 + .1 * i), .9); c.lineWidth = 5; c.beginPath(); c.moveTo(-10, y + 8); c.quadraticCurveTo(200, y - 24 + i * 3, 410, y + 8); c.stroke(); }
      for (const lx of [90, 270]) { const col = mix(P.near, INK, .4), y = gy + 14; ell(c, lx, y - 12, 12, 7, col, 1); rect(c, lx + 8, y - 28, 4, 18, col); ell(c, lx + 12, y - 30, 5, 3.4, col, 1); rect(c, lx + 12, y - 36, 1.8, 6, col); rect(c, lx - 9, y - 8, 2, 12, col); rect(c, lx + 5, y - 8, 2, 12, col); }
    },
    vines(c, r, gy, P) {
      for (let i = 0; i < 18; i++) { const t = i / 17, x1 = -200 + t * 800; c.strokeStyle = rgba(mix(P.accent, [80, 110, 60], .55 + .3 * r()), .8); c.lineWidth = 4; c.beginPath(); c.moveTo(200 + (x1 - 200) * .1, gy - 8); c.lineTo(x1, gy + 150); c.stroke(); }
      for (let i = 0; i < 9; i++) ell(c, 10 + i * 48 + r() * 16, gy - 4 + r() * 8, 5, 26 + r() * 12, mix(P.near, INK, .4), 1);
      const cx = 280, cy = gy - 260; c.strokeStyle = rgba(INK, .75); c.lineWidth = 2.5; c.beginPath(); c.moveTo(cx - 26, cy + 4); c.quadraticCurveTo(cx - 10, cy - 10, cx, cy); c.quadraticCurveTo(cx + 10, cy - 10, cx + 26, cy + 4); c.stroke();
    },
    gompa(c, r, gy, P) {
      ell(c, 200, gy + 24, 290, 22, P.ground, .85);
      const x = 200, y = gy + 12; const wc = [244, 238, 224]; rect(c, x - 70, y - 28, 140, 28, wc); rect(c, x - 50, y - 54, 100, 26, wc); rect(c, x - 70, y - 28, 140, 6, P.accent); rect(c, x - 50, y - 54, 100, 6, P.accent);
      c.fillStyle = rgba([232, 190, 80], 1); c.beginPath(); c.moveTo(x - 36, y - 54); c.lineTo(x - 28, y - 70); c.lineTo(x + 28, y - 70); c.lineTo(x + 36, y - 54); c.closePath(); c.fill(); circ(c, x, y - 74, 3, [232, 190, 80], 1);
      for (let i = -2; i <= 2; i++) { rect(c, x + i * 24 - 4, y - 18, 8, 12, INK, .6); }
      flagString(c, 40, gy - 20, 200, gy - 70, 22, r); flagString(c, 360, gy - 20, 200, gy - 70, 22, r);
    },
    stupa(c, r, gy, P) {
      ell(c, 200, gy + 24, 290, 22, P.ground, .85);
      const x = 200, y = gy + 14; rect(c, x - 52, y - 8, 104, 8, [236, 228, 214]); rect(c, x - 42, y - 16, 84, 8, [244, 238, 226]);
      c.fillStyle = rgba([250, 246, 238], 1); c.beginPath(); c.arc(x, y - 16, 38, Math.PI, 0); c.fill();
      rect(c, x - 13, y - 66, 26, 22, [232, 190, 80]); ell(c, x - 5, y - 56, 2.8, 1.6, INK, .9); ell(c, x + 5, y - 56, 2.8, 1.6, INK, .9);
      for (let k = 0; k < 8; k++) rect(c, x - 9 + k * .8, y - 70 - k * 4.4, 18 - k * 1.6, 3.4, [232, 190, 80]); circ(c, x, y - 108, 3, [232, 190, 80], 1);
      for (const px of [20, 100, 300, 380]) { rect(c, px - 1, gy - 50, 2, 70, [70, 55, 60], .85); flagString(c, x, y - 104, px, gy - 48, 14, r); }
    },
    rhodo(c, r, gy, P) {
      ell(c, 200, gy + 22, 290, 24, mix(P.near, INK, .3), .95);
      for (let i = 0; i < 12; i++) { const x = r() * 400, y = gy + 4 + r() * 30; blob(c, x, y - 12, 24 + r() * 10, 16 + r() * 6, mix(P.near, INK, .25), .95, r, .3, 8); for (let k = 0; k < 8; k++) circ(c, x + (r() - .5) * 40, y - 14 + (r() - .5) * 22, 2.5 + r() * 2, mix(P.accent, WHITE, r() * .4), .95); }
      for (let i = 0; i < 5; i++) { const x = 50 + i * 75 + r() * 20, y = gy - 30 - r() * 30; rect(c, x - .5, y - 12, 1, 12, [60, 40, 50], .7); ell(c, x, y + 2, 4.5, 6, [255, 120, 100], .95); }
    },
    pagoda(c, r, gy, P) {
      ell(c, 200, gy + 24, 290, 22, P.ground, .85);
      const x = 215, y = gy + 14, col = mix(P.near, INK, .45);
      for (let k = 0; k < 4; k++) { const w = 54 - k * 9, yy = y - k * 24; rect(c, x - w * .4, yy - 16, w * .8, 16, k % 2 ? P.accent : col); c.fillStyle = rgba(col, 1); c.beginPath(); c.moveTo(x - w * .75, yy - 14); c.quadraticCurveTo(x - w * .4, yy - 18, x, yy - 30); c.quadraticCurveTo(x + w * .4, yy - 18, x + w * .75, yy - 14); c.quadraticCurveTo(x, yy - 20, x - w * .75, yy - 14); c.fill(); }
      rect(c, x - 1, y - 128, 2, 20, col);
      for (let i = 0; i < 10; i++) conifer(c, r() * 130 + (i % 2 ? 0 : 260), gy + 10 + r() * 30, 40 + r() * 40, mix(P.near, [30, 70, 60], .5));
    },
    karakoram(c, r, gy, P) {
      const col = mix(P.near, INK, .55);
      for (let layer = 0; layer < 2; layer++) { c.fillStyle = rgba(mix(col, P.far, layer ? .0 : .25), 1); c.beginPath(); c.moveTo(-10, gy + 70); let x = -10; while (x < 410) { const h = 30 + r() * 70 * (layer ? .8 : 1); c.lineTo(x, gy + 22 - h * (layer ? .6 : 1)); x += 10 + r() * 16; c.lineTo(x, gy + 24 + r() * 8 - 8); x += 6 + r() * 10; } c.lineTo(410, gy + 70); c.closePath(); c.fill(); }
      rect(c, 296, gy - 64, 2, 70, [70, 55, 60]); c.fillStyle = rgba(P.accent, .95); c.beginPath(); c.moveTo(298, gy - 62); c.quadraticCurveTo(318, gy - 58, 338, gy - 66); c.lineTo(328, gy - 56); c.lineTo(340, gy - 48); c.quadraticCurveTo(318, gy - 50, 298, gy - 44); c.closePath(); c.fill();
    }
  };

  function sunDisc(c, x, y, rad, col, r) {
    for (let i = 3; i >= 0; i--) blob(c, x, y, rad * (1.5 + i * .55), rad * (1.5 + i * .55), col, .07 + (3 - i) * .03, r, .08, 16);
    circ(c, x, y, rad, mix(col, WHITE, .35), .96); circ(c, x, y, rad * .82, col, .55);
  }
  function aurora(c, W, y0, col, r) {
    for (let k = 0; k < 4; k++) {
      const hue = mix(col, [150, 110, 230], k * .22), by = y0 + k * 22, ph = r() * 6;
      const g = c.createLinearGradient(0, by - 140, 0, by + 70); g.addColorStop(0, rgba(hue, 0)); g.addColorStop(.55, rgba(hue, .26)); g.addColorStop(1, rgba(hue, 0));
      c.fillStyle = g; c.beginPath(); c.moveTo(-10, by + 70);
      for (let x = -10; x <= W + 10; x += 8) c.lineTo(x, by - 40 - 38 * Math.sin(x * .014 + ph) - 18 * Math.sin(x * .037 + ph * 1.7));
      c.lineTo(W + 10, by + 70); c.closePath(); c.fill();
    }
  }
  function cloud(c, x, y, s, r, tint) {
    for (let i = 0; i < 6; i++) { const ox = (i - 2.5) * 22 * s + (r() - .5) * 10, oy = (r() - .5) * 6 * s; blob(c, x + ox, y + oy + 5 * s, 30 * s, 9 * s, mix(tint, [140, 150, 190], .35), .22, r, .15, 8); }
    for (let i = 0; i < 6; i++) { const ox = (i - 2.5) * 22 * s + (r() - .5) * 10, oy = (r() - .5) * 6 * s; blob(c, x + ox, y + oy, 28 * s, 11 * s, WHITE, .5, r, .2, 8); }
  }

  // Giant peak behind the shaft: the mountain you are climbing
  function giantPeak(c, baseY, apexY, P, r) {
    const ax = 205 + (r() - .5) * 40, n = 30, Lp = [], Rp = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n, e = 1 - Math.pow(1 - t, 1.5), j = (1 - t * .6);
      Lp.push([-430 + (ax + 430) * e + (r() - .5) * 16 * j, baseY + (apexY - baseY) * t + (r() - .5) * 8 * j]);
      Rp.push([830 - (830 - ax) * e + (r() - .5) * 16 * j, baseY + (apexY - baseY) * t + (r() - .5) * 8 * j]);
    }
    const spine = []; for (let i = 0; i <= n; i++) { const t = i / n; spine.push([ax + 190 * Math.pow(1 - t, 1.25) + (r() - .5) * 10 * (1 - t), Lp[i][1]]); }
    const lit = mix(mix(P.mid, P.far, .35), WHITE, .1), shade = mix(P.mid, INK, .36);
    c.beginPath(); Lp.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); for (let i = n; i >= 0; i--) c.lineTo(spine[i][0], spine[i][1]); c.closePath(); c.fillStyle = rgba(lit, 1); c.fill();
    c.beginPath(); Rp.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); for (let i = n; i >= 0; i--) c.lineTo(spine[i][0], spine[i][1]); c.closePath(); c.fillStyle = rgba(shade, 1); c.fill();
    // snow cap
    const sn = Math.floor(n * .66);
    for (const [E, col] of [[Lp, [250, 250, 255]], [Rp, mix([225, 235, 250], P.sky1, .25)]]) {
      c.beginPath(); for (let i = sn; i <= n; i++) E[i][0] === undefined ? 0 : (i === sn ? c.moveTo(E[i][0], E[i][1]) : c.lineTo(E[i][0], E[i][1]));
      for (let i = n; i >= sn; i--) c.lineTo(spine[i][0] + (i % 2 ? 4 : -4), spine[i][1] + (i % 3) * 3);
      c.closePath(); c.fillStyle = rgba(col, .94); c.fill();
      // jagged lower snow edge
      c.beginPath(); const e0 = E[sn], e1 = spine[sn]; c.moveTo(e0[0], e0[1]);
      for (let k = 1; k <= 8; k++) { const u = k / 8; c.lineTo(e0[0] + (e1[0] - e0[0]) * u, e0[1] + (e1[1] - e0[1]) * u + (k % 2 ? 14 : -4) + (r() - .5) * 8); }
      c.lineTo(e1[0], e1[1] - 20); c.lineTo(e0[0], e0[1] - 20); c.closePath(); c.fillStyle = rgba(col, .96); c.fill();
    }
    // ribs for form
    for (let k = 0; k < 14; k++) { const i = 2 + Math.floor(r() * (n - 6)), side = r() < .5 ? Lp : Rp; c.strokeStyle = rgba(mix(P.mid, INK, .5), .22); c.lineWidth = 2 + r() * 3; c.beginPath(); c.moveTo(side[i][0] + (spine[i][0] - side[i][0]) * .15, side[i][1]); c.lineTo(side[i][0] + (spine[i][0] - side[i][0]) * (.5 + r() * .3), side[i][1] + 28 + r() * 30); c.stroke(); }
    for (let k = 0; k < 18; k++) blob(c, 80 + r() * 260, apexY + r() * (baseY - apexY), 40 + r() * 50, 30 + r() * 60, mix(P.mid, P.accent, r() * .3), .06, r, .3, 8);
  }

  function paintBackdrop(pk, idx, Wu, Hu, K) {
    const BH = Math.ceil(Hu * 2.6), cv = document.createElement('canvas');
    cv.width = Math.ceil(Wu * K); cv.height = Math.ceil(BH * K);
    const c = cv.getContext('2d'); c.scale(K, K);
    const r = mul(5000 + idx * 131);
    const P = {}; ['sky1', 'sky2', 'hor', 'sun', 'far', 'mid', 'near', 'ground', 'accent'].forEach((k, i) => P[k] = hex(pk.pal[i]));
    const gy = BH - Hu * .14;
    // sky: three-stop gradient, deeper toward the top (thinner air)
    const g = c.createLinearGradient(0, 0, 0, gy); g.addColorStop(0, rgba(mix(P.sky1, INK, .22), 1)); g.addColorStop(.38, rgba(P.sky1, 1)); g.addColorStop(.72, rgba(P.sky2, 1)); g.addColorStop(1, rgba(P.hor, 1));
    c.fillStyle = g; c.fillRect(0, 0, Wu, BH);
    // wash mottling
    for (let i = 0; i < 70; i++) { const y = r() * gy, col = y < gy * .5 ? mix(P.sky1, P.sky2, r() * .5) : mix(P.sky2, P.hor, r()); blob(c, r() * Wu, y, 90 + r() * 160, 26 + r() * 60, r() < .5 ? col : mix(col, WHITE, .4), .07, r, .35, 9); }
    // stars (fading toward horizon)
    for (let i = 0; i < 130; i++) { const y = r() * gy * .62; circ(c, r() * Wu, y, .5 + r() * 1.1, [255, 250, 240], .55 * (1 - y / (gy * .62))); }
    // celestial
    if (pk.sky === 'aurora') { aurora(c, Wu, BH - Hu * 1.5, P.accent, r); circ(c, 310, BH - Hu * 1.9, 22, [240, 244, 255], .9); }
    else if (pk.sky === 'moon') { const mx = 90 + r() * 220, my = BH - Hu * 1.15; sunDisc(c, mx, my, 26, [235, 238, 255], r); sunDisc(c, 160 + r() * 140, BH - Hu * .62, 20, P.sun, r); c.globalAlpha = .6; c.globalAlpha = 1; }
    else sunDisc(c, 90 + r() * 220, BH - Hu * .62, 44, P.sun, r);
    // clouds high in the air
    for (let i = 0; i < 9; i++) cloud(c, r() * Wu, BH - Hu * (1.1 + r() * 1.25), .9 + r() * .8, r, mix(P.hor, WHITE, .5));
    // the peak itself
    giantPeak(c, gy - Hu * .1, Hu * .28, P, r);
    // haze at the foot of the peak
    const hz = c.createLinearGradient(0, gy - Hu * .75, 0, gy); hz.addColorStop(0, rgba(P.hor, 0)); hz.addColorStop(1, rgba(P.hor, .78)); c.fillStyle = hz; c.fillRect(0, gy - Hu * .75, Wu, Hu * .75);
    for (let i = 0; i < 5; i++) cloud(c, r() * Wu, gy - Hu * (.2 + r() * .55), 1 + r() * .6, r, mix(P.hor, WHITE, .6));
    // ridges, far to near
    ridge(c, Wu, gy - Hu * .24, Hu * .2, mix(P.far, P.hor, .15), .85, 11 + idx, .9);
    ridge(c, Wu, gy - Hu * .13, Hu * .15, P.mid, .9, 22 + idx, 1);
    ridge(c, Wu, gy - Hu * .05, Hu * .1, P.near, .95, 33 + idx, 1.1);
    // ground
    const gg = c.createLinearGradient(0, gy - 10, 0, BH); gg.addColorStop(0, rgba(mix(P.ground, P.hor, .1), 1)); gg.addColorStop(1, rgba(mix(P.ground, INK, .35), 1)); c.fillStyle = gg; c.fillRect(0, gy + 6, Wu, BH - gy);
    for (let i = 0; i < 18; i++) blob(c, r() * Wu, gy + 10 + r() * Hu * .12, 60 + r() * 80, 10 + r() * 14, mix(P.ground, r() < .5 ? P.accent : INK, .22), .22, r, .3, 8);
    (M[pk.motif] || M.pine)(c, mul(900 + idx), gy, P);
    // pooled pigment overlay
    for (let i = 0; i < 28; i++) blob(c, r() * Wu, r() * BH, 80 + r() * 140, 60 + r() * 150, mix(P.sky2, P.accent, r()), .035, r, .4, 9);
    return cv;
  }

  // paper grain tile, multiplied over everything for a hand-painted feel
  function paperTile() {
    const s = 192, cv = document.createElement('canvas'); cv.width = cv.height = s; const c = cv.getContext('2d'); const r = mul(77);
    c.fillStyle = '#f4f0ea'; c.fillRect(0, 0, s, s);
    for (let i = 0; i < 2600; i++) { const v = 205 + r() * 50; c.fillStyle = `rgba(${v},${v - 4},${v - 10},${.1 + r() * .22})`; c.fillRect(r() * s, r() * s, 1 + r() * 2, 1 + r() * 2); }
    return cv;
  }
  return { paintBackdrop, paperTile, mul, hex, rgba, mix, lerp };
})();
