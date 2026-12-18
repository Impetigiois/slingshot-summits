/* Calm procedural sound: soft pad, distant wind, sparse bells, gentle effects. Everything is synthesized. */
const Sound = (() => {
  let ac = null, master, sfx, mus, revIn, nbuf, windG, windF, aimO, aimG, lfoG;
  let muted = false, scale = SCALES.maj, root = 57, bowl = false;
  let voices = [], nextBell = 0, chordT = 0, chordIdx = 0, ready = false;
  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
  const deg = k => scale[((k % scale.length) + scale.length) % scale.length] + 12 * Math.floor(k / scale.length);
  try { muted = localStorage.getItem('ss_mute') === '1'; } catch (e) {}

  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    try { ac = new A(); } catch (e) { return; }
    master = ac.createGain(); master.gain.value = muted ? 0 : .85;
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -20; comp.ratio.value = 3; comp.attack.value = .01; comp.release.value = .3;
    master.connect(comp); comp.connect(ac.destination);
    // reverb from decaying noise
    const len = Math.floor(ac.sampleRate * 2.8), buf = ac.createBuffer(2, len, ac.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = buf.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.7); }
    const conv = ac.createConvolver(); conv.buffer = buf; const wet = ac.createGain(); wet.gain.value = .55;
    revIn = ac.createGain(); revIn.connect(conv); conv.connect(wet); wet.connect(master);
    sfx = ac.createGain(); sfx.gain.value = .9; sfx.connect(master); const sr = ac.createGain(); sr.gain.value = .4; sfx.connect(sr); sr.connect(revIn);
    mus = ac.createGain(); mus.gain.value = .6; mus.connect(master); const mr = ac.createGain(); mr.gain.value = .8; mus.connect(mr); mr.connect(revIn);
    // shared noise
    nbuf = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate); const nd = nbuf.getChannelData(0); let b0 = 0; for (let i = 0; i < nd.length; i++) { b0 = .96 * b0 + .04 * (Math.random() * 2 - 1); nd[i] = b0 * 5; }
    // wind
    const ws = ac.createBufferSource(); ws.buffer = nbuf; ws.loop = true; windF = ac.createBiquadFilter(); windF.type = 'bandpass'; windF.frequency.value = 420; windF.Q.value = .7; windG = ac.createGain(); windG.gain.value = 0;
    const wl = ac.createOscillator(); wl.frequency.value = .09; const wlg = ac.createGain(); wlg.gain.value = 170; wl.connect(wlg); wlg.connect(windF.frequency); wl.start();
    ws.connect(windF); windF.connect(windG); windG.connect(master); ws.start();
    // pad: three voices of two detuned triangles
    lfoG = ac.createGain(); lfoG.gain.value = .012; const lfo = ac.createOscillator(); lfo.frequency.value = .06; lfo.connect(lfoG); lfo.start();
    for (let v = 0; v < 3; v++) {
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 650 + v * 120; const g = ac.createGain(); g.gain.value = .03;
      const o1 = ac.createOscillator(), o2 = ac.createOscillator(); o1.type = 'triangle'; o2.type = 'sine'; o1.detune.value = -6; o2.detune.value = 7;
      o1.connect(lp); o2.connect(lp); lp.connect(g); g.connect(mus); lfoG.connect(g.gain); o1.start(); o2.start(); voices.push({ o1, o2 });
    }
    // aim tone
    aimO = ac.createOscillator(); aimO.type = 'sine'; aimG = ac.createGain(); aimG.gain.value = 0; aimO.connect(aimG); aimG.connect(sfx); aimO.start();
    ready = true; setChord(true);
  }
  function setChord(now) {
    if (!ready) return;
    const seq = [0, 3, 4, 2], k0 = seq[chordIdx % 4], t = ac.currentTime, tc = now ? .05 : 2.5;
    const ms = [root - 12 + deg(k0), root + deg(k0 + 2), root + 12 + deg(k0 + 4)];
    voices.forEach((v, i) => { v.o1.frequency.setTargetAtTime(mtof(ms[i]), t, tc); v.o2.frequency.setTargetAtTime(mtof(ms[i]), t, tc); });
  }
  function setLevel(pk) {
    scale = SCALES[pk.sc] || SCALES.maj; root = pk.root; bowl = !!pk.bowl; chordIdx = 0; chordT = 0; setChord(true);
  }
  function tone(f, d, type = 'sine', v = .1, f2 = null, when = 0) {
    if (!ac) return; const t = ac.currentTime + when, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + d);
    o.connect(g); g.connect(sfx); o.start(t); o.stop(t + d + .05);
  }
  function noise(d, f0, f1, q, v, type = 'bandpass', when = 0) {
    if (!ac) return; const t = ac.currentTime + when, s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = nbuf; fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f0, t); fl.frequency.exponentialRampToValueAtTime(f1, t + d);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + d * .25); g.gain.exponentialRampToValueAtTime(.0001, t + d);
    s.connect(fl); fl.connect(g); g.connect(sfx); s.start(t, Math.random() * 1.5, d + .1);
  }
  function bell(m, vol = .05, dest) {
    if (!ac) return; const t = ac.currentTime, f = mtof(m);
    const parts = bowl ? [[1, 1, 7], [2.7, .35, 5], [5.4, .15, 3]] : [[1, 1, 3.2], [2, .3, 2], [3.01, .12, 1.2]];
    for (const [r, a, d] of parts) { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.value = f * r; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * a, t + .015); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g); g.connect(dest || mus); o.start(t); o.stop(t + d + .1); }
  }
  function update(dt, s) {
    if (!ac) return; const t = ac.currentTime;
    windG.gain.setTargetAtTime(s.play ? .006 + s.prog * .02 + s.gust * .045 : .006, t, .6);
    aimG.gain.setTargetAtTime(s.aim * .03, t, .05); aimO.frequency.setTargetAtTime(180 + s.aim * 240, t, .05);
    chordT += dt; if (chordT > 14) { chordT = 0; chordIdx++; setChord(false); }
    if (t > nextBell) { nextBell = t + 3 + Math.random() * 4.5 + (s.play ? s.prog * 3 : 0); const k = Math.floor(Math.random() * 7); bell(root + (bowl ? 0 : 12) + deg(k), .045); }
  }
  function play(name, x = 0) {
    if (!ac || muted) return;
    switch (name) {
      case 'launch': noise(.3, 500, 2600, .8, .06); tone(190, .26, 'sine', .07, 380); break;
      case 'cling': tone(150, .2, 'sine', .15, 68); noise(.09, 1000, 280, .9, .05, 'lowpass'); break;
      case 'ice': tone(1320, .5, 'sine', .04); tone(1980, .35, 'sine', .025, null, .02); noise(.07, 3200, 1400, 2, .03); tone(150, .18, 'sine', .06, 80); break;
      case 'smash': { noise(.4, 3800, 420, 1.1, .09); const m = root + 12 + deg(Math.max(0, x - 1) * 1); tone(mtof(m), 1.3, 'sine', .11); tone(mtof(m) * 2, .9, 'sine', .035); tone(mtof(m + 7), .9, 'sine', .04, null, .06); break; }
      case 'tank': noise(.6, 600, 1700, .6, .06); [0, 4, 7, 12].forEach((s, i) => tone(mtof(root + 12 + s), 1.1, 'sine', .06, null, i * .09)); break;
      case 'rope': tone(110, .7, 'sine', .16, 66); noise(.35, 420, 140, .5, .06); break;
      case 'stun': tone(230, .45, 'triangle', .08, 115); break;
      case 'warn': tone(880, .3, 'sine', .022); tone(1174, .3, 'sine', .016, null, .12); break;
      case 'crumble': noise(.4, 1600, 300, .8, .07); break;
      case 'ui': tone(620, .14, 'sine', .045, 840); break;
      case 'summit': { for (let i = 0; i < 8; i++) bell(root + 12 + deg(i), .08, sfx); [0, 4, 7].forEach(s => tone(mtof(root + 12 + s), 3, 'sine', .05, null, 1.7)); break; }
      case 'fail': [7, 4, 0].forEach((s, i) => tone(mtof(root + s), 1.6, 'sine', .06, null, i * .35)); break;
    }
  }
  function setMuted(m) { muted = m; try { localStorage.setItem('ss_mute', m ? '1' : '0'); } catch (e) {} if (master) master.gain.setTargetAtTime(m ? 0 : .85, ac.currentTime, .05); }
  return { init, setLevel, update, play, setMuted, isMuted: () => muted };
})();
