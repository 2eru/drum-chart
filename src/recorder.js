// 실시간 입력(PC 키보드): 영상이나 메트로놈을 들으며 치면 격자에 바로 들어감
//
// 박자 기준(시계)은 두 가지:
// - 영상 모드: 영상의 A 지점 = 선택한 마디의 1박. 영상 시간으로 계산하므로 A-B 반복 때마다 저절로 다시 맞고,
//   0.5×로 느리게 틀어도 그대로 맞음. 아무 박에서나 쳐도 됨(스네어만 따로 쌓기 가능).
// - 메트로놈 모드(영상 A가 없을 때): 1마디 예비 박 뒤 지정한 마디 수만큼 클릭과 함께 녹음.
// 한 바퀴 = 되돌리기 1칸. "이번 바퀴 취소"는 되돌리기와 같음.
//
// 싱크 맞추기:
// - 탭 싱크: 영상을 틀고 1박부터 4분음표로 Enter를 두드리면 BPM과 1박(A)을 계산 (record.js fitBeats)
// - 싱크 클릭: 영상 시간에 맞춰 메트로놈이 울림 → 귀로 확인, , . 키로 A를 10ms씩 조정

import { TS } from './data.js';
import { KEYMAP, buildRange, locate, place, fitBeats } from './record.js';
import { videoClock } from './video.js';
import { $, toast } from './dom.js';

const fmtMs = t => {
  const m = Math.floor(t / 60), s = t - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
};

export function initRecorder(h) {
  // h: song(), sel(), show(mi), snap(), undo(), refresh(), setBpm(v), mark(c), unmark(), player
  let on = false, mode = null, beats = [], passOpen = false, passes = 0, t0 = 0, endT = 0;
  let timer = null, clickTimer = null, raf = null, last = null;
  let syncing = false, taps = [], syncTimer = null;
  const lat = () => (+$('#rlat').value || 0) / 1000;
  const bars = () => +$('#rbars').value;
  const beatSec = () => 60 / h.song().bpm;
  const usable = () => videoClock.ready() && videoClock.a() != null;

  function status(t) { $('#rstat').textContent = t; }
  function ui() {
    $('#rec').setAttribute('aria-pressed', on);
    $('#rec').textContent = on ? '■ 녹음 끝' : '● 녹음';
    $('#rundo').disabled = !passes;
    $('#tsync').setAttribute('aria-pressed', syncing);
    $('#tsync').textContent = syncing ? `탭 싱크 끝내기 (${taps.length})` : '탭 싱크';
    const a = videoClock.a();
    $('#aval').textContent = a != null ? `1박(A) ${fmtMs(a)} · , . 키로 10ms 조정` : '영상 1박(A) 없음';
    document.body.classList.toggle('recording', on);
  }

  /* ---------- 녹음 ---------- */
  function endPass() { passOpen = false; }

  function start() {
    const S = h.song(), base = h.sel();
    if (h.player.playing) h.player.stop();
    if (syncing) finishSync();
    beats = buildRange(S, base, bars());
    passes = 0; passOpen = false; last = null;
    videoClock.keys(false);
    if (usable()) {
      mode = 'video';
      status(`영상 1박(A) = ${base + 1}마디 1박. 영상을 틀고 치세요${videoClock.looping() ? ' (A-B 반복 중: 바퀴마다 쌓여요)' : ''}`);
    } else {
      mode = 'metro';
      const ac = h.player.clock(), sp = beatSec(), nb = TS[S.ts].n;
      t0 = ac.currentTime + 0.15 + nb * sp;
      endT = t0 + beats.length * sp;
      // 클릭은 조금씩 앞서 예약해서, 녹음을 멈추면 바로 멈추게
      let k = -nb;
      clickTimer = setInterval(() => {
        while (k < beats.length && t0 + k * sp < ac.currentTime + 0.12) { h.player.click(t0 + k * sp, k < 0 ? (k + nb) % nb === 0 : beats[k].b === 0); k++; /* 2/4 마디가 섞여도 마디 첫 박에 강세 */ }
        if (k >= beats.length) clearInterval(clickTimer);
      }, 25);
      status(`예비 박 ${nb}번 뒤 ${base + 1}마디부터 ${bars()}마디 녹음`);
      timer = setTimeout(() => { if (on) stop(); }, (endT - ac.currentTime + 0.3) * 1000);
    }
    on = true;
    h.refresh();
    ui();
    follow();
  }

  function stop() {
    on = false; mode = null; endPass();
    clearTimeout(timer); clearInterval(clickTimer); cancelAnimationFrame(raf);
    videoClock.keys(true);
    h.unmark();
    status(passes ? `${passes}바퀴 녹음했어요` : '녹음한 노트가 없어요');
    ui();
  }

  /** 구간 시작부터 몇 박째인지. withLat=false는 화면 표시용(보정 없이 지금 들리는 위치) */
  function position(withLat = true) {
    const L = withLat ? lat() : 0;
    if (mode === 'video') {
      const t = videoClock.time();
      return t == null ? null : (t - videoClock.a() - L) / beatSec();
    }
    const ac = h.player.clock();
    return (ac.currentTime - (withLat ? ac.outputLatency || 0 : 0) - L - t0) / beatSec();
  }

  // 녹음 중 진행 위치를 악보·격자에 표시
  function follow() {
    if (!on) return;
    const x = position(false);
    if (x != null && x >= 0) {
      const n = beats.length, wrap = mode === 'video' && videoClock.looping(), fi = Math.floor(x), i = wrap ? fi % n : fi;
      if (i < n) {
        const bt = beats[i], p = Math.min(bt.d - 1, Math.floor((x - fi) * bt.d));
        if (!last || last.i !== i || last.p !== p) { last = { i, p }; h.mark({ m: bt.m, b: bt.b, p, d: bt.d }); }
      }
    }
    raf = requestAnimationFrame(follow);
  }

  function hitKey(id, v) {
    if ($('#rsnd').checked) h.player.preview(id, v);
    if (mode === 'video' && !videoClock.playing()) { status('영상이 멈춰 있어요 — 영상을 재생하면서 치세요'); return; }
    const loc = locate(position(), beats, mode === 'video' && videoClock.looping());
    if (!loc) return;
    if (!passOpen) { h.snap(); passOpen = true; passes++; ui(); }
    const bt = beats[loc.i];
    place(h.song(), bt, loc.p, id, v);
    h.show(bt.m);
  }

  /* ---------- 탭 싱크 ---------- */
  function startSync() {
    if (!videoClock.ready()) { toast('영상을 먼저 여세요'); return; }
    syncing = true; taps = [];
    videoClock.keys(false);
    status(`영상을 틀고, ${h.sel() + 1}마디 1박부터 4분음표마다 Enter를 두드리세요 (8번 이상 추천, 2초 쉬면 끝)`);
    ui();
  }
  function finishSync() {
    clearTimeout(syncTimer);
    syncing = false;
    if (!on) videoClock.keys(true);
    const r = fitBeats(taps);
    if (!r) { status('탭이 부족하거나 간격이 이상해요 — 다시 해 보세요 (4번 이상)'); ui(); return; }
    h.setBpm(Math.round(r.bpm * 10) / 10);
    videoClock.setA(r.a);
    const ms = Math.round(r.err * 1000);
    status(`BPM ${h.song().bpm} · 1박 ${fmtMs(r.a)} · 흔들림 ±${ms}ms${ms > 35 ? ' — 좀 흔들렸어요, 다시 하면 더 정확해요' : ''}. 싱크 클릭을 켜서 확인해 보세요`);
    ui();
  }
  function tapSync() {
    if (!videoClock.playing()) { status('영상이 멈춰 있어요 — 영상을 재생하면서 두드리세요'); return; }
    taps.push(videoClock.time() - lat());
    clearTimeout(syncTimer);
    syncTimer = setTimeout(finishSync, 2200);
    const r = fitBeats(taps);
    status(r ? `탭 ${taps.length}번 · ${r.bpm.toFixed(1)} BPM · 흔들림 ±${Math.round(r.err * 1000)}ms` : `탭 ${taps.length}번…`);
    ui();
  }

  /* ---------- 싱크 클릭: 영상 시간에 맞춘 메트로놈 ---------- */
  let nextK = null, lastV = null;
  setInterval(() => {
    if (!$('#sclick').checked || !usable() || !videoClock.playing()) { nextK = null; return; }
    const ac = h.player.clock(), v = videoClock.time(), r = videoClock.rate(), sp = beatSec(), A = videoClock.a(), nb = TS[h.song().ts].n;
    if (nextK == null || lastV == null || v < lastV - 0.05 || v > lastV + 0.5) nextK = Math.ceil((v - A) / sp); // 시작·되감기·건너뛰기
    lastV = v;
    while (A + nextK * sp < v + 0.12 * r) {
      const at = ac.currentTime + (A + nextK * sp - v) / r;
      if (at > ac.currentTime) h.player.click(at, ((nextK % nb) + nb) % nb === 0);
      nextK++;
    }
  }, 25);
  $('#sclick').addEventListener('change', () => { if ($('#sclick').checked) h.player.clock(); });

  /* ---------- 키 ---------- */
  function onKey(e) {
    if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest('input:not([type=checkbox]),textarea,select')) return;
    // 1박(A) 미세 조정: 싱크 클릭·녹음·탭 싱크 중
    if ((e.key === ',' || e.key === '.') && ($('#sclick').checked || on || syncing) && videoClock.a() != null) {
      videoClock.setA(videoClock.a() + (e.key === ',' ? -0.01 : 0.01));
      nextK = null; ui(); e.preventDefault(); e.stopImmediatePropagation(); return;
    }
    if (syncing && e.key === 'Enter') { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) tapSync(); return; }
    if (!on) { if (syncing && e.key === 'Escape') finishSync(); return; }
    const key = e.key === ' ' ? ' ' : e.key.toLowerCase(), id = KEYMAP[key];
    if (!id) { if (e.key === 'Escape') { stop(); e.preventDefault(); } return; }
    e.preventDefault();
    e.stopImmediatePropagation();
    if (!e.repeat) hitKey(id, e.shiftKey ? 2 : 1);
  }

  videoClock.onWrap(() => { if (on) endPass(); nextK = null; });
  document.addEventListener('keydown', onKey, true); // 다른 단축키보다 먼저
  $('#rec').addEventListener('click', () => (on ? stop() : start()));
  $('#tsync').addEventListener('click', () => (syncing ? finishSync() : startSync()));
  $('#rundo').addEventListener('click', () => {
    if (!passes) return;
    h.undo(); passes--; endPass();
    status(`마지막 바퀴를 취소했어요${passes ? ` (남은 ${passes}바퀴)` : ''}`);
    ui();
  });

  const RK = 'drumchart-rec';
  try {
    const o = JSON.parse(localStorage.getItem(RK)) || {};
    if (o.bars) $('#rbars').value = o.bars;
    if (o.lat != null) $('#rlat').value = o.lat;
    if (o.snd === false) $('#rsnd').checked = false;
  } catch (e) { /* 기본값 */ }
  ['#rbars', '#rlat', '#rsnd'].forEach(q => $(q).addEventListener('change', () => {
    try { localStorage.setItem(RK, JSON.stringify({ bars: $('#rbars').value, lat: +$('#rlat').value || 0, snd: $('#rsnd').checked })); } catch (e) { /* 저장 불가 */ }
  }));
  setInterval(() => { if (!on && !syncing) ui(); }, 1000); // 영상 A가 바뀌면 표시 갱신
  status('① 영상을 열고 탭 싱크로 BPM·1박을 맞추고 ② 싱크 클릭으로 확인한 뒤 ③ 녹음하세요. 영상이 없으면 메트로놈 기준으로 녹음해요');
  ui();
  return { get on() { return on; } };
}
