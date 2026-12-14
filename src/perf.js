// 공연 모드: 지금 파트만 크게, 다음 파트 미리보기, 화면 좌·우 탭(또는 ←/→, PageUp/PageDown, 페이지 넘김 페달)으로 넘기기,
// 앱 재생 중에는 자동으로 넘어감, 화면 꺼짐 방지
import { parts, partOf } from './notation.js';
import { score, SVGCSS } from './render.js';
import { $, $$, esc } from './dom.js';
import { videoClock } from './video.js';

export function initPerf(h) {
  // h: song(), sel(), go(mi) 편집 화면의 선택 마디도 같이 옮김, player
  const el = $('#perf');
  let open = false, geo = [], shownPart = -1, lock = null, zoom = 'auto', used = 1;
  // zoom: 'auto'면 지금 파트가 화면 높이에 꽉 차는 가장 큰 크기를 찾음, 숫자면 그 배율 고정
  try { const z = localStorage.getItem('drumchart-pzoom'); if (z && z !== 'auto') zoom = +z || 'auto'; } catch (e) { /* 기본 */ }

  async function wake(on) {
    try {
      if (on && 'wakeLock' in navigator) { lock = await navigator.wakeLock.request('screen'); }
      else if (lock) { await lock.release(); lock = null; }
    } catch (e) { lock = null; /* 지원 안 하거나 막힘: 그냥 진행 */ }
  }
  document.addEventListener('visibilitychange', () => { if (open && document.visibilityState === 'visible') wake(true); });

  function render() {
    if (!open) return;
    const S = h.song(), ps = parts(S), pi = partOf(ps, h.sel()), p = ps[pi], nx = ps[pi + 1];
    shownPart = pi;
    $('#pform').innerHTML = ps.map((q, i) => `<button class="pf${i === pi ? ' on' : i < pi ? ' done' : ''}" data-i="${i}">${esc(q.name)}${q.n > 1 ? `<sub>${q.n}</sub>` : ''}</button>`).join('');
    const on = $('#pform .on');
    if (on) on.scrollIntoView({ block: 'nearest', inline: 'center' });
    $('#pnext').innerHTML = nx ? `다음 → <b>${esc(nx.name)}${nx.n > 1 ? `<sub>${nx.n}</sub>` : ''}</b> <span>${nx.end - nx.start + 1}마디</span>` : '<b>끝</b>';
    const box = $('#pscore'), W = Math.max(280, box.clientWidth - 8), avail = box.clientHeight - 24;
    const opt = { only: [p.start, p.end], plain: 1, desk: 1, phId: 'pph', sel: -1 };
    if (nx) opt.ghost = [nx.start, Math.min(nx.end, nx.start + 1)];
    let z = zoom, r;
    if (zoom === 'auto') {
      // 크게(2.5배)부터 줄여 가며 화면 높이에 들어가는 첫 크기
      for (z = 2.5; ; z = Math.round((z - 0.1) * 10) / 10) { r = score(S, W / z, opt); if (r.H * z <= avail || z <= 0.6) break; }
    } else r = score(S, W / z, opt);
    used = z;
    const VW = W / z;
    geo = r.G;
    box.innerHTML = `<svg class="sc" width="${W}" height="${Math.ceil(r.H * z)}" viewBox="0 0 ${VW} ${r.H}" fill="#111" role="img" aria-label="${esc(p.name)} 파트 악보"><style>${SVGCSS}</style>${r.inner}</svg>`;
    box.scrollTop = 0;
    $('#pz').textContent = (zoom === 'auto' ? '자동 ' : '') + Math.round(z * 100) + '%';
    $('#pplay').textContent = h.player.playing ? '■ 정지' : '▶ 재생';
  }

  function go(d) {
    const S = h.song(), ps = parts(S), i = Math.max(0, Math.min(ps.length - 1, partOf(ps, h.sel()) + d));
    h.go(ps[i].start);
    render();
  }

  function show(on) {
    open = on;
    el.hidden = !on;
    document.body.classList.toggle('perfing', on);
    wake(on);
    if (on) {
      try { if (document.documentElement.requestFullscreen && !document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {}); } catch (e) { /* 전체화면 불가 */ }
      render();
    } else if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  }

  // 재생 위치 표시 + 다른 파트로 넘어가면 자동으로 다시 그림
  function mark(c) {
    if (!open) return;
    const ps = parts(h.song()), pi = partOf(ps, c.m);
    if (pi !== shownPart) render();
    const ph = $('#pph'), g = geo[c.m];
    if (!ph) return;
    if (!g || !g.beats[c.b]) { ph.setAttribute('visibility', 'hidden'); return; }
    const bb = g.beats[c.b], w = bb.w / (c.d || bb.d);
    ph.setAttribute('x', bb.x + c.p * w); ph.setAttribute('width', w);
    ph.setAttribute('y', g.st - 46); ph.setAttribute('height', 112); ph.setAttribute('visibility', 'visible');
  }

  $('#perfb').addEventListener('click', () => show(true));
  $('#pexit').addEventListener('click', () => show(false));
  $('#ptl').addEventListener('click', () => go(-1));
  $('#ptr').addEventListener('click', () => go(1));
  $('#pform').addEventListener('click', e => { const b = e.target.closest('.pf'); if (b) { h.go(parts(h.song())[+b.dataset.i].start); render(); } });
  $('#pplay').addEventListener('click', () => { h.player.toggle(); setTimeout(render, 50); });
  const setZoom = z => {
    zoom = z === 'auto' ? 'auto' : Math.round(Math.max(0.6, Math.min(2.5, z)) * 10) / 10;
    try { localStorage.setItem('drumchart-pzoom', zoom); } catch (e) { /* 저장 불가 */ }
    render();
  };
  $('#pzm').addEventListener('click', () => setZoom(used - 0.1));
  $('#pzp').addEventListener('click', () => setZoom(used + 0.1));
  $('#pz').addEventListener('click', () => setZoom('auto')); // 숫자를 누르면 자동 맞춤
  document.addEventListener('keydown', e => {
    if (!open || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key;
    if (k === 'ArrowRight' || k === 'PageDown') go(1);
    else if (k === 'ArrowLeft' || k === 'PageUp') go(-1);
    else if (k === 'Escape') show(false);
    else if (k === ' ') { if (videoClock.ready()) videoClock.toggle(); else { h.player.toggle(); setTimeout(render, 50); } } // 영상이 있으면 영상을
    else return;
    e.preventDefault();
    e.stopImmediatePropagation();
  }, true);
  const pro = new ResizeObserver(() => render());
  pro.observe($('#pscore'));
  return { mark, render, get open() { return open; } };
}
