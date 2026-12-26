// 소리: 합성 드럼 사운드와 재생 스케줄러 (Web Audio)

import { INST, VEL, TS } from './data.js';
import { playOrder, sourceMeasure } from './notation.js';
import { normClick, barClicks } from './click.js';

/**
 * h.song() 지금 곡, h.sel() 선택 마디, h.onMark({m,b,p,d}) 재생 위치, h.onState(playing)
 * h.onCount(n, of) 카운트인 n번째 박, h.onBeat(down) 박마다 (공연 모드 깜빡임용)
 * h.lat() 이어폰 지연(초): 화면 표시(재생 위치·깜빡임·카운트)를 이만큼 늦춰 들리는 소리에 맞춤
 */
export function createPlayer(h) {
  let ac, master, clickBus, noise, openG = null, timer, raf, nextT, pos = null, ord = [], queue = [], playing = false, opt = {};

  function init() {
    if (ac) return;
    ac = new (window.AudioContext || window.webkitAudioContext)();
    const comp = ac.createDynamicsCompressor();
    master = ac.createGain();
    master.gain.value = 0.8;
    master.connect(comp);
    comp.connect(ac.destination);
    // 메트로놈 전용 길: 드럼 소리용 압축기를 안 거치고 크게 키운 뒤, 소리가 깨지지 않게 리미터로만 꼭대기를 눌러 줌
    // (드럼을 치면서도 들리도록 — 압축기를 같이 쓰면 클릭이 드럼 소리에 눌려 작아짐)
    const lim = ac.createDynamicsCompressor();
    lim.threshold.value = -2; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.06;
    clickBus = ac.createGain(); clickBus.gain.value = 2.2;
    clickBus.connect(lim); lim.connect(ac.destination);
    noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const env = (g, t, p, dec) => { g.gain.setValueAtTime(Math.max(p, 0.0011), t); g.gain.exponentialRampToValueAtTime(0.001, t + dec); };
  function nz(t, v, type, f, dec, p, out = master) {
    const s = ac.createBufferSource(); s.buffer = noise;
    const fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.value = f;
    const g = ac.createGain(); env(g, t, p * v, dec);
    s.connect(fl); fl.connect(g); g.connect(out);
    s.start(t, Math.random()); s.stop(t + dec + 0.05);
    return g;
  }
  function tone(t, v, type, f0, f1, sw, dec, p, out = master) {
    const o = ac.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + sw);
    const g = ac.createGain(); env(g, t, p * v, dec);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + dec + 0.05);
  }
  function choke(t) { if (openG) { openG.gain.cancelScheduledValues(t); openG.gain.setTargetAtTime(0.0001, t, 0.012); openG = null; } }
  const SND = {
    bd: (t, v) => { tone(t, v, 'sine', 165, 45, 0.12, 0.42, 1.3); nz(t, v, 'lowpass', 900, 0.02, 0.3); },
    rs: (t, v) => { nz(t, v, 'highpass', 2600, 0.07, 1.1); tone(t, v, 'square', 520, 380, 0.012, 0.05, 0.35); tone(t, v, 'triangle', 260, 180, 0.03, 0.08, 0.5); }, // 림샷: 짧고 쨍한 '깡'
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
  const click = (t, down) => tone(t, 1, 'sine', down ? 1800 : 1200, down ? 1790 : 1190, 0.02, 0.05, 0.35); // 녹음용 싱크 클릭
  // 메트로놈 클릭: lvl 3 강, 2 보통, 1 약, 0.5 분할. 소리 3종 × 곡 음량
  const LV = { 3: [1, 0], 2: [0.75, 1], 1: [0.42, 1], 0.5: [0.3, 2] }; // [크기, 음높이 단계]
  // 드럼 소리 사이로 뚫고 나오게: 배음 많은 파형(사각·삼각) + 조금 긴 꼬리, 클릭 전용 길(clickBus)로
  const CB = () => clickBus;
  const CLK = {
    beep: (t, g, k) => { const f = [1900, 1300, 1000][k]; tone(t, g, 'sine', f, f * 0.995, 0.02, 0.08, 0.9, CB()); tone(t, g, 'square', f, f, 0.01, 0.045, 0.28, CB()); },
    wood: (t, g, k) => { const f = [1250, 900, 720][k]; tone(t, g, 'triangle', f, f * 0.9, 0.012, 0.06, 1.3, CB()); tone(t, g, 'square', f * 2, f * 1.8, 0.01, 0.025, 0.25, CB()); nz(t, g, 'bandpass', f * 2.2, 0.018, 0.9, CB()); },
    tick: (t, g, k) => { const f = [3200, 2400, 2000][k]; tone(t, g, 'square', f, f, 0.005, 0.03, 0.6, CB()); nz(t, g, 'highpass', 5000, 0.012, 0.6, CB()); },
  };
  function clk(t, lvl, c) { const [g, k] = LV[lvl] || LV[2]; (CLK[c.snd] || CLK.beep)(t, g * c.vol, k); }

  function sched() {
    const S = h.song();
    while (pos && nextT < ac.currentTime + 0.12) {
      const mi = ord[pos.k], m = S.m[mi], own = m && m.b[pos.b];
      const sm = m ? (m.mode ? sourceMeasure(S, mi) : m) : null, src = sm && sm.b[pos.b], bt = src || own;
      const d = bt ? bt.d : 4, sd = 60 / S.bpm / d;
      if (bt && pos.p < d) {
        if (src && !opt.clickOnly) INST.forEach(i => { const v = src.n[i.id][pos.p]; if (v) hit(i.id, v, nextT, sd); });
        if ((S.metro || opt.clickOnly) && pos.p === 0) { // 이 박(BPM 박 하나) 안에 드는 클릭들
          const c = normClick(S.click, S.ts, true), spb = 60 / S.bpm;
          barClicks(c, S.ts).list.forEach(x => { if (x.at >= pos.b - 1e-9 && x.at < pos.b + 1 - 1e-9) clk(nextT + (x.at - pos.b) * spb, x.lvl, c); });
        }
        queue.push({ t: nextT, m: mi, b: pos.b, p: pos.p, d });
      }
      nextT += sd;
      pos.p++;
      if (!bt || pos.p >= d) {
        pos.p = 0; pos.b++;
        if (!m || pos.b >= m.b.length) { pos.b = 0; pos.k++; if (pos.k >= ord.length) { if (S.loop && !opt.once) pos.k = 0; else pos = null; } }
      }
    }
  }
  function tick() {
    let c = null;
    const now = ac.currentTime - (h.lat ? h.lat() : 0);
    while (queue.length && queue[0].t <= now) {
      c = queue.shift();
      if (c.cnt) { h.onCount && h.onCount(c.cnt, c.of); c = null; } // 카운트인 박
      else if (c.p === 0 && h.onBeat) { const S = h.song(), k = normClick(S.click, S.ts, true), i = Math.round(c.b / barClicks(k, S.ts).u); h.onBeat(k.acc[i] === 3, i); }
    }
    if (c) h.onMark(c);
    if (!pos && !queue.length && now >= nextT) { stop(); return; }
    raf = requestAnimationFrame(tick);
  }
  /**
   * o.clickOnly 드럼 소리 없이 클릭만, o.countIn 시작 전 한 마디 클릭(카운트), o.from 이 마디부터(곡 재생 범위 무시), o.once 반복 안 함
   */
  function play(o = {}) {
    init(); ac.resume(); clickStop();
    opt = o; const S = h.song();
    ord = o.from != null ? playOrder({ ...S, range: 'from' }, o.from) : playOrder(S, h.sel(), h.to ? h.to() : h.sel());
    pos = { k: 0, b: 0, p: 0 }; nextT = ac.currentTime + 0.08; queue = []; playing = true;
    if (o.countIn) {
      const n = (TS[S.ts] || TS['4/4']).n;
      const c = normClick(S.click, S.ts, true), p = barClicks(c, S.ts); // 카운트는 박마다(6/8이면 8분 6개), 무음 박 없이 다 울림
      for (let i = 0; i < p.n; i++) { clk(nextT, i ? 2 : 3, c); queue.push({ t: nextT, cnt: i + 1, of: p.n }); nextT += p.u * 60 / S.bpm; }
    }
    sched(); timer = setInterval(sched, 25); raf = requestAnimationFrame(tick);
    h.onState(true);
  }
  function stop() {
    clearInterval(timer); cancelAnimationFrame(raf);
    playing = false; pos = null; queue = []; opt = {};
    h.onState(false);
  }

  /* 따로 도는 클릭: 악보와 상관없이 곡 BPM·박자대로 계속 (공연 모드 기본). BPM을 바꾸면 다음 박부터 바로 반영 */
  let ck = null, ctimer, craf, cq = [];
  function clickSched() {
    // ck.pos = 마디 안 위치(BPM 박 단위), ck.t = 그 위치의 시각. 매번 계획을 다시 읽어서
    // 박자·강조·쪼개기·BPM을 도중에 바꿔도 다음 클릭부터 바로 맞춰짐
    const S = h.song(), c = normClick(S.click, S.ts), p = barClicks(c, S.ts), spb = 60 / S.bpm, end = ac.currentTime + 0.12;
    if (ck.pos >= p.len - 1e-9) { ck.pos = 0; ck.after = false; }
    for (let guard = 0; ck && guard < 64; guard++) {
      const e = p.list.find(x => (ck.after ? x.at > ck.pos + 1e-9 : x.at >= ck.pos - 1e-9));
      if (!e) { ck.t += (p.len - ck.pos) * spb; ck.pos = 0; ck.after = false; if (ck.t >= end) break; continue; } // 마디 끝 → 다음 마디
      const t = ck.t + (e.at - ck.pos) * spb;
      if (t >= end) break;
      clk(t, e.lvl, c);
      if (e.k != null) cq.push({ t, down: c.acc[e.k] === 3, b: e.k });
      ck.t = t; ck.pos = e.at; ck.after = true;
    }
  }
  function clickTick() {
    const now = ac.currentTime - (h.lat ? h.lat() : 0);
    while (cq.length && cq[0].t <= now) { const c = cq.shift(); h.onBeat && h.onBeat(c.down, c.b); }
    craf = requestAnimationFrame(clickTick);
  }
  function clickStart() {
    if (playing) stop();
    init(); ac.resume();
    ck = { pos: 0, t: ac.currentTime + 0.08, after: false }; cq = [];
    clickSched(); ctimer = setInterval(clickSched, 25); craf = requestAnimationFrame(clickTick);
    h.onState(false);
  }
  function clickStop() { if (!ck) return; clearInterval(ctimer); cancelAnimationFrame(craf); ck = null; cq = []; h.onState(false); }
  function preview(id, v) {
    try { init(); ac.resume(); hit(id, v, ac.currentTime + 0.08, 0.12); } catch (e) { /* 소리 없는 환경 */ }
  }
  /** 녹음용: 오디오 시계와 메트로놈 소리 */
  function clock() { init(); ac.resume(); return ac; }
  return { play, stop, preview, clock, clickStart, clickStop, clickPreview: lvl => { try { init(); ac.resume(); clk(ac.currentTime + 0.03, lvl, normClick(h.song().click, h.song().ts)); } catch (e) { /* 소리 없는 환경 */ } }, get clicking() { return !!ck; }, click: (t, down) => { init(); click(t, down); }, toggle: () => (playing ? stop() : play()), get playing() { return playing; } };
}
