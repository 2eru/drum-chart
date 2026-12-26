// 메트로놈 화면: 일반 메트로놈 앱처럼 — BPM, 박마다 강조(누를 때마다 강→보통→약→무음), 분할, 소리, 음량.
// 설정은 곡마다 저장(song.click). 공연 모드·편집 재생의 클릭이 이 설정을 그대로 씀
import { $, esc } from './dom.js';
import { normClick, cycle, subsOf, SNDS, effTs, METER_ORDER, METERS } from './click.js';
import { noteIcon } from './noteicon.js';

export function initMetro(h) {
  // h: song(), player, setBpm(v), tap(), save(), ui()
  const el = $('#mtr');
  let lit = -1;
  const C = () => { const S = h.song(); S.click = normClick(S.click, S.ts); return S.click; };
  const LBL = ['무음', '약', '보통', '강'];

  function render() {
    if (el.hidden) return;
    const S = h.song(), c = C();
    const ts = effTs(c, S.ts);
    const eighth = METERS[ts] && METERS[ts].u < 1, sub = subsOf(ts).find(s => s.id === c.sub) || subsOf(ts)[0];
    $('#msong').textContent = S.title ? `‘${S.title}’` : '';
    $('#mbu').textContent = eighth ? '♩. = BPM' : '♩ = BPM';
    $('#mts').innerHTML = `<button data-t="" class="${c.ts ? '' : 'on'}">곡 박자</button>` + METER_ORDER.map(t => `<button data-t="${t}" class="${c.ts === t ? 'on' : ''}">${t}</button>`).join('');
    $('#mbv').textContent = S.bpm;
    $('#mbs').value = Math.round(S.bpm);
    $('#mbeats').classList.toggle('many', c.acc.length > 5);
    $('#mbeats').innerHTML = c.acc.map((v, i) => `<button class="mb l${v}${i === lit ? ' lit' : ''}" data-i="${i}" aria-label="${i + 1}박 ${LBL[v]}"><span>${i + 1}</span><small>${LBL[v]}</small></button>`).join('');
    $('#msubb').innerHTML = noteIcon(sub.id, eighth); $('#msubb').title = `박 쪼개기: ${sub.l}`;
    $('#msubp').innerHTML = subsOf(ts).map(s => `<button role="menuitemradio" aria-checked="${s.id === c.sub}" data-s="${s.id}" class="${s.id === c.sub ? 'on' : ''}" title="${s.l}">${noteIcon(s.id, eighth)}</button>`).join('');
    $('#msnd').innerHTML = SNDS.map(s => `<button data-s="${s.id}" class="${s.id === c.snd ? 'on' : ''}">${esc(s.l)}</button>`).join('');
    $('#mvol').value = Math.round(c.vol * 100); $('#mvolv').textContent = Math.round(c.vol * 100) + '%';
    $('#mmet').checked = !!S.metro;
    $('#mgo').textContent = h.player.clicking ? '■ 정지' : '▶ 시작';
    $('#mgo').classList.toggle('on', h.player.clicking);
  }
  const change = () => { h.save(); h.ui(); render(); };

  function open() { el.hidden = false; lit = -1; render(); }
  function close() { el.hidden = true; $('#msubp').hidden = true; if (h.player.clicking) h.player.clickStop(); lit = -1; }

  $('#mbeats').addEventListener('click', e => {
    const b = e.target.closest('.mb'); if (!b) return;
    const c = C(), i = +b.dataset.i; c.acc[i] = cycle(c.acc[i]);
    if (c.acc[i] && !h.player.clicking) h.player.clickPreview(c.acc[i]);
    change();
  });
  $('#mts').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const S = h.song(); S.click = normClick({ ...C(), ts: b.dataset.t }, S.ts); change(); });
  const subOpen = on => { $('#msubp').hidden = !on; $('#msubb').setAttribute('aria-expanded', String(on)); };
  $('#msubb').addEventListener('click', () => subOpen($('#msubp').hidden));
  $('#msubp').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { C().sub = b.dataset.s; subOpen(false); change(); } });
  el.addEventListener('pointerdown', e => { if (!$('#msubp').hidden && !e.target.closest('#msubp,#msubb')) subOpen(false); });
  $('#msnd').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { C().snd = b.dataset.s; change(); if (!h.player.clicking) h.player.clickPreview(3); } });
  $('#mvol').addEventListener('input', e => { C().vol = +e.target.value / 100; $('#mvolv').textContent = e.target.value + '%'; h.save(); });
  $('#mvol').addEventListener('change', () => { if (!h.player.clicking) h.player.clickPreview(3); });
  $('#mbm').addEventListener('click', () => { h.setBpm(h.song().bpm - 1); render(); });
  $('#mbp').addEventListener('click', () => { h.setBpm(h.song().bpm + 1); render(); });
  $('#mbs').addEventListener('input', e => { h.setBpm(+e.target.value); render(); });
  $('#mtap').addEventListener('click', () => { h.tap(); render(); });
  $('#mmet').addEventListener('change', e => { h.song().metro = e.target.checked; change(); });
  $('#mgo').addEventListener('click', () => { if (h.player.clicking) h.player.clickStop(); else h.player.clickStart(); lit = -1; render(); });
  $('#mx').addEventListener('click', close);
  el.addEventListener('click', e => { if (e.target === el) close(); });
  document.addEventListener('keydown', e => {
    if (el.hidden) return;
    if (e.key === 'Escape') { close(); e.stopImmediatePropagation(); }
    else if (e.key === ' ' && !e.target.closest('input[type=text],textarea')) { e.preventDefault(); e.stopImmediatePropagation(); $('#mgo').click(); }
  }, true);

  /** 박마다 불림: 지금 박 동그라미에 불 */
  function beat(down, b) {
    if (el.hidden || b == null) return;
    lit = b;
    const bs = el.querySelectorAll('.mb');
    bs.forEach((x, i) => x.classList.toggle('lit', i === b));
  }
  return { open, close, render, beat, get open_() { return !el.hidden; } };
}
