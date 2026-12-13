// PC 미니 플레이어: 영상 패널을 화면 위에 띄워 두고 끌어서 옮기거나 크기를 바꿈.
// DOM은 옮기지 않고 CSS 위치만 바꿈 → 유튜브 iframe이 다시 로드되지 않음(재생·A-B·싱크 유지).
import { $, $$ } from './dom.js';

const KEY = 'drumchart-pip';
const PC = window.matchMedia('(min-width:1000px) and (min-height:600px)');

export function initPip() {
  const v = $('#vid'), root = document.documentElement;
  let st = { w: 420, x: null, y: 72 };
  try { Object.assign(st, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) { /* 기본값 */ }

  function apply(keep) {
    const W = window.innerWidth, H = window.innerHeight;
    st.w = Math.round(Math.max(280, Math.min(Math.min(960, W - 40), st.w)));
    if (st.x == null) st.x = W - st.w - 24;
    st.x = Math.round(Math.max(0, Math.min(W - st.w, st.x)));
    st.y = Math.round(Math.max(0, Math.min(H - 40, st.y))); // 제목줄은 항상 화면 안에
    root.style.setProperty('--pw', st.w + 'px');
    root.style.setProperty('--px', st.x + 'px');
    root.style.setProperty('--py', st.y + 'px');
    $$('.vbar [data-w]').forEach(b => b.setAttribute('aria-pressed', Math.abs(+b.dataset.w - st.w) < 2));
    if (keep) try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* 저장 불가 */ }
  }

  // 끌기: 시작할 때의 포인터·값을 기억하고 움직인 만큼 더함
  function drag(el, onMove) {
    el.addEventListener('pointerdown', e => {
      if (!PC.matches || e.target.closest('button')) return;
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      v.classList.add('drag');
      const s0 = { ...st, px: e.clientX, py: e.clientY };
      const move = ev => { onMove(s0, ev.clientX - s0.px, ev.clientY - s0.py); apply(false); };
      const up = () => { v.classList.remove('drag'); apply(true); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); };
      el.addEventListener('pointermove', move);
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
    });
  }
  drag($('#vbar'), (s0, dx, dy) => { st.x = s0.x + dx; st.y = s0.y + dy; });
  drag($('#vres'), (s0, dx) => { st.w = s0.w + dx; });

  $$('.vbar [data-w]').forEach(b => b.addEventListener('click', () => {
    const right = st.x + st.w;           // 오른쪽 끝을 기준으로 커지고 작아지게
    st.w = +b.dataset.w; st.x = right - st.w; apply(true);
  }));
  $('#pmin').addEventListener('click', () => {
    const m = v.classList.toggle('min');
    $('#pmin').textContent = m ? '펼치기' : '접기';
    $('#vfold').textContent = m ? '펼치기' : '접기';
  });
  $('#pclose').addEventListener('click', () => $('#vbtn').click());
  $('#vbar').addEventListener('dblclick', e => { if (!e.target.closest('button')) $('#pmin').click(); });
  window.addEventListener('resize', () => apply(false));
  apply(false);
}
