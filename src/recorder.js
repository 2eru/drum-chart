// 실시간 입력(PC 키보드): 영상이나 메트로놈을 들으며 치면 격자에 바로 들어감
//
// 박자 기준(시계)은 두 가지:
// - 영상 모드: 영상의 A 지점 = 선택한 마디의 1박. 영상 시간으로 계산하므로 A-B 반복 때마다 저절로 다시 맞고,
//   0.5×로 느리게 틀어도 그대로 맞음. 아무 박에서나 쳐도 됨(스네어만 따로 쌓기 가능).
// - 메트로놈 모드(영상 A가 없을 때): 1마디 예비 박 뒤 지정한 마디 수만큼 클릭과 함께 녹음.
// 한 바퀴 = 되돌리기 1칸. "이번 바퀴 취소"는 되돌리기와 같음.

import { TS } from './data.js';
import { KEYMAP, buildRange, locate, place } from './record.js';
import { videoClock } from './video.js';
import { $, toast } from './dom.js';

export function initRecorder(h) {
  // h: song(), sel(), show(mi), snap(), undo(), refresh(), player
  let on = false, mode = null, beats = [], passOpen = false, passes = 0, t0 = 0, endT = 0, timer = null, clickTimer = null;
  const lat = () => (+$('#rlat').value || 0) / 1000;
  const bars = () => +$('#rbars').value;
  const beatSec = () => 60 / h.song().bpm;

  function status(t) { $('#rstat').textContent = t; }
  function ui() {
    $('#rec').setAttribute('aria-pressed', on);
    $('#rec').textContent = on ? '■ 녹음 끝' : '● 녹음';
    $('#rundo').disabled = !passes;
    document.body.classList.toggle('recording', on);
  }

  function endPass() { passOpen = false; }

  function start() {
    const S = h.song(), base = h.sel();
    if (h.player.playing) h.player.stop();
    beats = buildRange(S, base, bars());
    passes = 0; passOpen = false;
    videoClock.keys(false);
    if (videoClock.ready() && videoClock.a() != null) {
      mode = 'video';
      status(`영상 A 지점 = ${base + 1}마디 1박. 영상을 틀고 치세요${videoClock.looping() ? ' (A-B 반복 중: 바퀴마다 쌓여요)' : ''}`);
    } else {
      // 메트로놈: 1마디 예비 박 + n마디
      mode = 'metro';
      const ac = h.player.clock(), sp = beatSec(), nb = TS[S.ts].n;
      t0 = ac.currentTime + 0.15 + nb * sp;
      endT = t0 + beats.length * sp;
      // 클릭은 조금씩 앞서 예약해서, 녹음을 멈추면 바로 멈추게
      let k = -nb;
      clickTimer = setInterval(() => {
        while (k < beats.length && t0 + k * sp < ac.currentTime + 0.12) { h.player.click(t0 + k * sp, (k + nb) % nb === 0); k++; }
        if (k >= beats.length) clearInterval(clickTimer);
      }, 25);
      status(`예비 박 ${nb}번 뒤 ${base + 1}마디부터 ${bars()}마디 녹음`);
      timer = setTimeout(() => { if (on) stop(); }, (endT - ac.currentTime + 0.3) * 1000);
    }
    on = true;
    h.refresh();
    ui();
  }

  function stop() {
    on = false; mode = null; endPass();
    clearTimeout(timer); clearInterval(clickTimer);
    videoClock.keys(true);
    status(passes ? `${passes}바퀴 녹음했어요` : '녹음한 노트가 없어요');
    ui();
  }

  /** 지금이 구간 시작부터 몇 박째인지 */
  function position() {
    if (mode === 'video') {
      const t = videoClock.time();
      return t == null ? null : (t - videoClock.a() - lat()) / beatSec();
    }
    const ac = h.player.clock();
    return (ac.currentTime - (ac.outputLatency || 0) - lat() - t0) / beatSec();
  }

  function onKey(e) {
    if (!on || e.ctrlKey || e.metaKey || e.altKey || e.target.closest('input,textarea,select')) return;
    const key = e.key === ' ' ? ' ' : e.key.toLowerCase(), id = KEYMAP[key];
    if (!id) { if (e.key === 'Escape') { stop(); e.preventDefault(); } return; }
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.repeat) return;
    const v = e.shiftKey ? 2 : 1;
    if ($('#rsnd').checked) h.player.preview(id, v);
    if (mode === 'video' && !videoClock.playing()) { status('영상이 멈춰 있어요 — 영상을 재생하면서 치세요'); return; }
    const loc = locate(position(), beats, mode === 'video' && videoClock.looping());
    if (!loc) return;
    if (!passOpen) { h.snap(); passOpen = true; passes++; }
    const bt = beats[loc.i];
    place(h.song(), bt, loc.p, id, v);
    h.show(bt.m);
  }

  videoClock.onWrap(() => { if (on) endPass(); });
  document.addEventListener('keydown', onKey, true); // 다른 단축키보다 먼저
  $('#rec').addEventListener('click', () => (on ? stop() : start()));
  $('#rundo').addEventListener('click', () => {
    if (!passes) return;
    h.undo(); passes--; endPass();
    status(`마지막 바퀴를 취소했어요${passes ? ` (남은 ${passes}바퀴)` : ''}`);
    ui();
  });
  const RK = 'drumchart-rec';
  try { const o = JSON.parse(localStorage.getItem(RK)) || {}; if (o.bars) $('#rbars').value = o.bars; if (o.lat != null) $('#rlat').value = o.lat; if (o.snd === false) $('#rsnd').checked = false; } catch (e) { /* 기본값 */ }
  ['#rbars', '#rlat', '#rsnd'].forEach(q => $(q).addEventListener('change', () => {
    try { localStorage.setItem(RK, JSON.stringify({ bars: $('#rbars').value, lat: +$('#rlat').value || 0, snd: $('#rsnd').checked })); } catch (e) { /* 저장 불가 */ }
  }));
  status('영상에 A 지점을 1박에 찍어 두면 영상 기준, 아니면 메트로놈 기준으로 녹음해요');
  ui();
  return { get on() { return on; } };
}
