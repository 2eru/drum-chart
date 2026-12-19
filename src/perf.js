// 공연 모드: 지금 파트만 크게, 다음 파트 미리보기, 화면 좌·우 탭(또는 ←/→, PageUp/PageDown, 페이지 넘김 페달)으로 넘기기,
// 클릭(메트로놈): 기본은 악보와 따로 도는 클릭(현장 변수 대응), 설정에서 '악보가 클릭 따라가기'를 켜면 카운트인 + 자동 넘김.
// 박마다 화면 깜빡임, 화면 꺼짐 방지
import { parts, partOf } from './notation.js';
import { score, SVGCSS } from './render.js';
import { $, $$, esc } from './dom.js';
import { videoClock } from './video.js';

export function initPerf(h) {
  // h: song(), sel(), go(mi) 편집 화면의 선택 마디도 같이 옮김, player, setBpm(v)
  const el = $('#perf');
  let bpm0 = 0; // 공연 모드에 들어올 때 BPM — 숫자를 누르면 여기로 되돌림
  let open = false, geo = [], shownPart = -1, lock = null, zoom = 'auto', used = 1;
  // zoom: 'auto'면 지금 파트가 화면 높이에 꽉 차는 가장 큰 크기를 찾음, 숫자면 그 배율 고정
  try { const z = localStorage.getItem('drumchart-pzoom'); if (z && z !== 'auto') zoom = +z || 'auto'; } catch (e) { /* 기본 */ }

  async function wake(on) {
    try {
      if (on && 'wakeLock' in navigator) { lock = await navigator.wakeLock.request('screen'); }
      else if (lock) { await lock.release(); lock = null; }
    } catch (e) { lock = null; /* 지원 안 하거나 막힘: 그냥 진행 */ }
  }
  // 클릭 설정 — 기본: 따로 감(따라가기 꺼짐), 카운트인 켜짐, 깜빡임 켜짐
  const P = { follow: false, count: true, flash: true, lat: 0 }; // lat: 이어폰 지연 ms
  try { Object.assign(P, JSON.parse(localStorage.getItem('drumchart-pclick') || '{}')); } catch (e) { /* 기본 */ }
  const saveP = () => { try { localStorage.setItem('drumchart-pclick', JSON.stringify(P)); } catch (e) { /* 저장 불가 */ } };
  const running = () => h.player.playing || h.player.clicking;
  function clickToggle() {
    if (running()) { h.player.stop(); h.player.clickStop(); }
    else if (P.follow) h.player.play({ clickOnly: true, countIn: P.count, from: h.sel(), once: true });
    else h.player.clickStart();
    setTimeout(render, 30);
  }
  function setUI() {
    $('#pfol').checked = P.follow; $('#pcin').checked = P.count; $('#pfla').checked = P.flash;
    $('#pcntl').classList.toggle('off', !P.follow); $('#pcin').disabled = !P.follow;
    $('#plv').textContent = P.lat + 'ms';
  }
  let cntT = 0;
  function count(n, of) {
    if (!open) return;
    const c = $('#pcnt'); c.hidden = false; c.textContent = n;
    clearTimeout(cntT); cntT = setTimeout(() => { c.hidden = true; }, n === of ? 60000 / h.song().bpm * 0.9 : 2000);
  }
  function beat(down) {
    if (!open || !P.flash) return;
    const f = $('#pflash'); f.className = 'pflash'; void f.offsetWidth; f.className = 'pflash on' + (down ? ' dn' : '');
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
    $('#pplay').textContent = running() ? '■ 클릭 정지' : '▶ 클릭';
    $('#pplay').classList.toggle('on', running());
    const bpm = h.song().bpm;
    $('#pbv').innerHTML = bpm + (bpm0 && bpm !== bpm0 ? `<small>↺${bpm0}</small>` : '');
    $('#pbv').title = bpm0 && bpm !== bpm0 ? `누르면 원래 BPM(${bpm0})으로` : 'BPM';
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
    document.body.classList.remove('pvid'); // 들어갈 땐 영상 숨김, 나가면 원래 자리로
    $('#pvidb').hidden = !on || $('#vid').hidden; $('#pvidb').classList.remove('on'); $('#pvidb').setAttribute('aria-pressed', 'false');
    wake(on);
    if (on) {
      bpm0 = h.song().bpm;
      try { if (document.documentElement.requestFullscreen && !document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {}); } catch (e) { /* 전체화면 불가 */ }
      render();
    } else {
      if (running()) { h.player.stop(); h.player.clickStop(); } // 나가면 클릭도 멈춤
      $('#pset').hidden = true; $('#pcnt').hidden = true;
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    }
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
  $('#pplay').addEventListener('click', clickToggle);
  $('#pvidb').addEventListener('click', () => { const on = document.body.classList.toggle('pvid'); $('#pvidb').classList.toggle('on', on); $('#pvidb').setAttribute('aria-pressed', String(on)); });
  $('#pbm').addEventListener('click', () => { h.setBpm(h.song().bpm - 1); render(); });
  $('#pbv').addEventListener('click', () => { if (bpm0) { h.setBpm(bpm0); render(); } });
  $('#pbp').addEventListener('click', () => { h.setBpm(h.song().bpm + 1); render(); });
  $('#popt').addEventListener('click', () => { const s = $('#pset'); s.hidden = !s.hidden; s.style.top = $('.ptop').offsetHeight + 6 + 'px'; $('#popt').setAttribute('aria-expanded', String(!s.hidden)); setUI(); });
  el.addEventListener('pointerdown', e => { if (!$('#pset').hidden && !e.target.closest('#pset,#popt')) $('#pset').hidden = true; });
  $('#pfol').addEventListener('change', e => { P.follow = e.target.checked; saveP(); setUI(); if (running()) { clickToggle(); clickToggle(); } });
  $('#pcin').addEventListener('change', e => { P.count = e.target.checked; saveP(); });
  $('#pfla').addEventListener('change', e => { P.flash = e.target.checked; saveP(); });
  const setLat = v => { P.lat = Math.max(0, Math.min(400, v)); saveP(); setUI(); };
  $('#plm').addEventListener('click', () => setLat(P.lat - 10));
  $('#plp').addEventListener('click', () => setLat(P.lat + 10));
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
    else if (k === ' ') { if (videoClock.ready()) videoClock.toggle(); else clickToggle(); } // 영상이 있으면 영상을, 아니면 클릭
    else return;
    e.preventDefault();
    e.stopImmediatePropagation();
  }, true);
  const pro = new ResizeObserver(() => render());
  pro.observe($('#pscore'));
  return { mark, render, count, beat, lat: () => (open ? P.lat / 1000 : 0), get open() { return open; } };
}
