// 작은 DOM 도우미

export const $ = q => document.querySelector(q);
export const $$ = q => document.querySelectorAll(q);

/** 사용자가 쓴 글을 HTML·SVG에 넣기 전에 이스케이프 */
export const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let toastTimer;
export function toast(t) {
  const e = $('#toast');
  e.textContent = t;
  e.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { e.hidden = true; }, 2600);
}
