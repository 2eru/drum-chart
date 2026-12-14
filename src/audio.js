// 소리: 합성 드럼 사운드와 재생 스케줄러 (Web Audio)

import { INST, VEL } from './data.js';
import { playOrder, sourceMeasure } from './notation.js';

/**
 * h.song() 지금 곡, h.sel() 선택 마디, h.onMark({m,b,p,d}) 재생 위치, h.onState(playing)
 */
export function createPlayer(h) {
  let ac, master, noise, openG = null, timer, raf, nextT, pos = null, ord = [], queue = [], playing = false;

  function init() {
    if (ac) return;
    ac = new (window.AudioContext || window.webkitAudioContext)();
    const comp = ac.createDynamicsCompressor();
    master = ac.createGain();
    master.gain.value = 0.8;
    master.connect(comp);
    comp.connect(ac.destination);
    noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const env = (g, t, p, dec) => { g.gain.setValueAtTime(Math.max(p, 0.0011), t); g.gain.exponentialRampToValueAtTime(0.001, t + dec); };
  function nz(t, v, type, f, dec, p) {
    const s = ac.createBufferSource(); s.buffer = noise;
    const fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.value = f;
    const g = ac.createGain(); env(g, t, p * v, dec);
    s.connect(fl); fl.connect(g); g.connect(master);
    s.start(t, Math.random()); s.stop(t + dec + 0.05);
    return g;
  }
  function tone(t, v, type, f0, f1, sw, dec, p) {
    const o = ac.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + sw);
    const g = ac.createGain(); env(g, t, p * v, dec);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dec + 0.05);
  }
  function choke(t) { if (openG) { openG.gain.cancelScheduledValues(t); openG.gain.setTargetAtTime(0.0001, t, 0.012); openG = null; } }
  const SND = {
    bd: (t, v) => { tone(t, v, 'sine', 165, 45, 0.12, 0.42, 1.3); nz(t, v, 'lowpass', 900, 0.02, 0.3); },
    sn: (t, v) => { nz(t, v, 'highpass', 1400, 0.19, 0.75); tone(t, v, 'triangle', 230, 165, 0.05, 0.12, 0.55); },
    hh: (t, v) => { choke(t); nz(t, v, 'highpass', 7500, 0.055, 0.5); },
    ho: (t, v) => { choke(t); openG = nz(t, v, 'highpass', 7000, 0.5, 0.42); },
    hf: (t, v) => { choke(t); nz(t, v, 'highpass', 6000, 0.045, 0.35); },
    rd: (t, v) => { nz(t, v, 'highpass', 5500, 0.9, 0.2); tone(t, v, 'sine', 2950, 2800, 0.3, 0.6, 0.07); },
    cr: (t, v) => nz(t, v, 'highpass', 3000, 1.7, 0.55),
    t1: (t, v) => tone(t, v, 'sine', 330, 200, 0.1, 0.36, 1),
    t2: (t, v) => tone(t, v, 'sine', 250, 150, 0.1, 0.42, 1),
    ft: (t, v) => tone(t, v, 'sine', 170, 92, 0.12, 0.55, 1.1),
  };
  // 장식음: 플램은 30ms 앞 꾸밈음, 드래그는 두 개, 버즈는 칸 길이 동안 22ms 간격으로
  function hit(id, v, t, sd) {
    const f = SND[id], vel = VEL[v & 3], o = v >> 2, now = ac.currentTime;
    if (o === 1) f(Math.max(now, t - 0.03), vel * 0.4);
    if (o === 2) { f(Math.max(now, t - 0.06), vel * 0.35); f(Math.max(now, t - 0.03), vel * 0.4); }
    if (o === 3) { const k = Math.max(3, Math.floor(sd / 0.022)); for (let i = 0; i < k; i++) f(t + i * 0.022, vel * (i ? 0.4 : 1)); return; }
    f(t, vel);
  }
  const click = (t, down) => tone(t, 1, 'sine', down ? 1800 : 1200, down ? 1790 : 1190, 0.02, 0.05, 0.35);

  function sched() {
    const S = h.song();
    while (pos && nextT < ac.currentTime + 0.12) {
      const mi = ord[pos.k], m = S.m[mi], own = m && m.b[pos.b];
      const sm = m ? (m.mode ? sourceMeasure(S, mi) : m) : null, src = sm && sm.b[pos.b], bt = src || own;
      const d = bt ? bt.d : 4, sd = 60 / S.bpm / d;
      if (bt && pos.p < d) {
        if (src) INST.forEach(i => { const v = src.n[i.id][pos.p]; if (v) hit(i.id, v, nextT, sd); });
        if (S.metro && pos.p === 0) click(nextT, pos.b === 0);
        queue.push({ t: nextT, m: mi, b: pos.b, p: pos.p, d });
      }
      nextT += sd;
      pos.p++;
      if (!bt || pos.p >= d) {
        pos.p = 0; pos.b++;
        if (!m || pos.b >= m.b.length) { pos.b = 0; pos.k++; if (pos.k >= ord.length) { if (S.loop) pos.k = 0; else pos = null; } }
      }
    }
  }
  function tick() {
    let c = null;
    while (queue.length && queue[0].t <= ac.currentTime) c = queue.shift();
    if (c) h.onMark(c);
    if (!pos && !queue.length && ac.currentTime >= nextT) { stop(); return; }
    raf = requestAnimationFrame(tick);
  }
  function play() {
    init(); ac.resume();
    ord = playOrder(h.song(), h.sel(), h.to ? h.to() : h.sel());
    pos = { k: 0, b: 0, p: 0 }; nextT = ac.currentTime + 0.08; queue = []; playing = true;
    sched(); timer = setInterval(sched, 25); raf = requestAnimationFrame(tick);
    h.onState(true);
  }
  function stop() {
    clearInterval(timer); cancelAnimationFrame(raf);
    playing = false; pos = null; queue = [];
    h.onState(false);
  }
  function preview(id, v) {
    try { init(); ac.resume(); hit(id, v, ac.currentTime + 0.08, 0.12); } catch (e) { /* 소리 없는 환경 */ }
  }
  /** 녹음용: 오디오 시계와 메트로놈 소리 */
  function clock() { init(); ac.resume(); return ac; }
  return { play, stop, preview, clock, click: (t, down) => { init(); click(t, down); }, toggle: () => (playing ? stop() : play()), get playing() { return playing; } };
}
