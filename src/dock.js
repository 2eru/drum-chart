// PC 도크 높이 조절: 악보와 도크 사이 손잡이를 끌거나(더블클릭은 기본값), 포커스 후 ↑/↓ 키
import { $ } from './dom.js';

const KEY = 'drumchart-dock';

export function initDock() {
  const h = $('#dockh'), root = document.documentElement;
  // 최소 250px: 그보다 낮으면 격자 한 줄이 손가락·마우스로 누르기 힘들 만큼 얇아짐
  const clamp = v => Math.round(Math.max(250, Math.min(window.innerHeight - 200, v)));
  const set = (v, keep = true) => {
    root.style.setProperty('--dock', clamp(v) + 'px');
    if (keep) try { localStorage.setItem(KEY, String(clamp(v))); } catch (e) { /* 저장 불가 */ }
  };
  const reset = () => { root.style.removeProperty('--dock'); try { localStorage.removeItem(KEY); } catch (e) { /* 저장 불가 */ } };
  try { const v = +localStorage.getItem(KEY); if (v) set(v, false); } catch (e) { /* 기본값 */ }

  h.addEventListener('pointerdown', e => {
    e.preventDefault();
    h.setPointerCapture(e.pointerId);
    h.classList.add('drag');
    const move = ev => set(window.innerHeight - ev.clientY - 5);
    const up = () => { h.classList.remove('drag'); h.removeEventListener('pointermove', move); h.removeEventListener('pointerup', up); h.removeEventListener('pointercancel', up); };
    h.addEventListener('pointermove', move);
    h.addEventListener('pointerup', up);
    h.addEventListener('pointercancel', up);
  });
  h.addEventListener('dblclick', reset);
  h.addEventListener('keydown', e => {
    const cur = $('.ed').getBoundingClientRect().height;
    if (e.key === 'ArrowUp') set(cur + 30); else if (e.key === 'ArrowDown') set(cur - 30); else return;
    e.preventDefault();
  });
  // 창 크기가 바뀌면 범위 안으로
  window.addEventListener('resize', () => { const v = parseFloat(root.style.getPropertyValue('--dock')); if (v) set(v, false); });
}
