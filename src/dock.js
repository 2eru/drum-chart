// PC 도크 크기 조절
// - 악보와 도크 사이 가로 손잡이: 도크 높이
// - 영상 | 편집, 도구 | 격자 사이 세로 손잡이: 너비
// 끌기, 더블클릭은 기본값, 포커스 후 화살표 키. 조절한 값은 브라우저에 기억.
import { $ } from './dom.js';

function handle(el, { cssVar, key, measure, toValue, min, max, step, keys }) {
  const root = document.documentElement;
  const clamp = v => Math.round(Math.max(min(), Math.min(max(), v)));
  const set = (v, keep = true) => {
    root.style.setProperty(cssVar, clamp(v) + 'px');
    if (keep) try { localStorage.setItem(key, String(clamp(v))); } catch (e) { /* 저장 불가 */ }
  };
  try { const v = +localStorage.getItem(key); if (v) set(v, false); } catch (e) { /* 기본값 */ }
  el.addEventListener('pointerdown', e => {
    e.preventDefault();
    el.setPointerCapture(e.pointerId);
    el.classList.add('drag');
    const move = ev => set(toValue(ev));
    const up = () => { el.classList.remove('drag'); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  });
  el.addEventListener('dblclick', () => { root.style.removeProperty(cssVar); try { localStorage.removeItem(key); } catch (e) { /* 저장 불가 */ } });
  el.addEventListener('keydown', e => {
    const d = e.key === keys[0] ? step : e.key === keys[1] ? -step : 0;
    if (!d) return;
    set(measure() + d);
    e.preventDefault();
  });
  // 창 크기가 바뀌면 범위 안으로
  window.addEventListener('resize', () => { const v = parseFloat(root.style.getPropertyValue(cssVar)); if (v) set(v, false); });
}

export function initDock() {
  // 도크 높이. 최소 250px: 그보다 낮으면 격자 한 줄이 누르기 힘들 만큼 얇아짐
  handle($('#dockh'), {
    cssVar: '--dock', key: 'drumchart-dock', step: 30, keys: ['ArrowUp', 'ArrowDown'],
    measure: () => $('.ed').getBoundingClientRect().height,
    toValue: e => window.innerHeight - e.clientY - 5,
    min: () => 250, max: () => window.innerHeight - 200,
  });
  // 영상 열 너비
  handle($('#vsplit'), {
    cssVar: '--vw', key: 'drumchart-vw', step: 30, keys: ['ArrowRight', 'ArrowLeft'],
    measure: () => $('#vid').getBoundingClientRect().width,
    toValue: e => e.clientX - 4,
    min: () => 240, max: () => window.innerWidth - 520,
  });
  // 도구 열 너비
  handle($('#tsplit'), {
    cssVar: '--tw', key: 'drumchart-tw', step: 20, keys: ['ArrowRight', 'ArrowLeft'],
    measure: () => $('.ed .pn:not([hidden])').getBoundingClientRect().width,
    toValue: e => e.clientX - $('.ed').getBoundingClientRect().left - 16 - 4,
    min: () => 170, max: () => Math.max(200, $('.ed').getBoundingClientRect().width - 360),
  });
}
