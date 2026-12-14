// 참고 영상 패널: 유튜브(직접 호스팅한 페이지에서만) 또는 내 영상 파일, 5초 이동, 속도, A-B 구간 반복

import { $, toast } from './dom.js';

const V = { kind: null, yt: null, el: null };
const SKIP = 5; // 되감기·앞으로 이동 초
let vdrag = false, ytApi = null, keysOn = true, sample = { pt: 0, vt: 0 }, wrapCb = null;
const ab = { a: null, b: null, on: false };

const vp = {
  play() { if (V.kind === 'yt') V.yt.playVideo?.(); else if (V.kind) V.el.play().catch(() => {}); },
  pause() { if (V.kind === 'yt') V.yt.pauseVideo?.(); else if (V.kind) V.el.pause(); },
  on() { return V.kind === 'yt' ? V.yt.getPlayerState?.() === 1 : V.kind ? !V.el.paused : false; },
  t() { return V.kind === 'yt' ? (V.yt.getCurrentTime?.() || 0) : V.el.currentTime || 0; },
  d() { return V.kind === 'yt' ? (V.yt.getDuration?.() || 0) : (isFinite(V.el.duration) ? V.el.duration : 0); },
  seek(x) {
    if (!V.kind) return;
    const d = vp.d();
    x = Math.max(0, d ? Math.min(d - 0.2, x) : x);
    if (V.kind === 'yt') V.yt.seekTo?.(x, true); else V.el.currentTime = x;
  },
  rate(r) { if (V.kind === 'yt') V.yt.setPlaybackRate?.(r); else V.el.playbackRate = r; },
};

export const fmt = x => {
  x = Math.floor(x || 0);
  const h = Math.floor(x / 3600), m = Math.floor((x % 3600) / 60), s = String(x % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
};
const fmt1 = x => fmt(x) + '.' + Math.floor(((x || 0) % 1) * 10);

/** 유튜브 링크에서 영상 id와 시작 시각(t=) 추출 */
export function ytId(u) {
  u = u.trim();
  if (/^[\w-]{11}$/.test(u)) return { id: u, t: 0 };
  try {
    const x = new URL(u);
    let id = null;
    if (/youtu\.be$/.test(x.hostname)) id = x.pathname.slice(1, 12);
    else if (x.searchParams.get('v')) id = x.searchParams.get('v');
    else { const m = x.pathname.match(/\/(shorts|embed|live|v)\/([\w-]{11})/); if (m) id = m[2]; }
    const tt = x.searchParams.get('t') || x.searchParams.get('start') || '';
    const num = re => +((tt.match(re) || [])[1] || 0);
    const t = /^\d+$/.test(tt) ? +tt : num(/(\d+)h/) * 3600 + num(/(\d+)m/) * 60 + num(/(\d+)s/);
    return id && /^[\w-]{11}$/.test(id) ? { id, t } : null;
  } catch (e) { return null; }
}

function vmsg(t) { const e = $('#vmsg'); e.textContent = t; e.hidden = !t; }

function api() {
  if (window.YT && window.YT.Player) return Promise.resolve();
  if (ytApi) return ytApi;
  ytApi = new Promise((res, rej) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { if (prev) prev(); res(); };
    const sc = document.createElement('script');
    sc.src = 'https://www.youtube.com/iframe_api';
    sc.onerror = () => rej(new Error('blocked'));
    document.head.appendChild(sc);
    setTimeout(() => rej(new Error('timeout')), 8000);
  });
  ytApi.catch(() => { ytApi = null; });
  return ytApi;
}

function reset() {
  if (V.yt) { try { V.yt.destroy(); } catch (e) { /* 이미 없음 */ } V.yt = null; }
  const o = $('#ytp'); if (o) o.remove();
  V.el.pause();
  if (V.el.src) { URL.revokeObjectURL(V.el.src); V.el.removeAttribute('src'); V.el.load(); }
  V.el.hidden = true; V.kind = null;
  ab.a = ab.b = null; ab.on = false;
  vui();
}

async function openYT(u, key) {
  const r = ytId(u);
  if (!r) { vmsg('유튜브 링크를 알아볼 수 없어요'); return; }
  vmsg('불러오는 중…');
  try { await api(); } catch (e) { reset(); vmsg('이 화면에서는 유튜브를 불러올 수 없어요. 직접 호스팅한 페이지(GitHub Pages 등)에서 열거나 “파일”로 영상을 여세요.'); return; }
  reset();
  const d = document.createElement('div'); d.id = 'ytp'; $('#stage').appendChild(d);
  V.kind = 'yt';
  const pv = { playsinline: 1, rel: 0, start: r.t };
  if (/^https?:/.test(location.protocol)) pv.origin = location.origin;
  V.yt = new window.YT.Player('ytp', { videoId: r.id, playerVars: pv, events: {
    onReady: () => { vmsg(''); vp.rate(+$('#vrate').value); vui(); },
    onStateChange: vui,
    onError: e => vmsg(`이 영상은 여기서 재생할 수 없어요 (오류 ${e.data}). 퍼가기가 막힌 영상일 수 있어요.`),
  } });
  try { localStorage.setItem(key, u); } catch (e) { /* 저장 불가 */ }
}

function abui() {
  $('#va').textContent = ab.a == null ? 'A 지정' : 'A ' + fmt1(ab.a);
  $('#vbb').textContent = ab.b == null ? 'B 지정' : 'B ' + fmt1(ab.b);
  const ready = ab.a != null && ab.b != null;
  $('#vab').disabled = !ready;
  $('#vab').setAttribute('aria-pressed', ab.on);
  $('#vabc').hidden = !ab.on;
  ['#va', '#vbb', '#vabx'].forEach(q => { $(q).disabled = !V.kind; });
  const s = $('#vs'), d = vp.d();
  if (ready && d) {
    const pa = (ab.a / d) * 100, pb = (ab.b / d) * 100;
    s.style.setProperty('--ab', `linear-gradient(90deg,transparent ${pa}%,rgba(226,54,30,.55) ${pa}%,rgba(226,54,30,.55) ${pb}%,transparent ${pb}%)`);
  } else s.style.removeProperty('--ab');
}

function vui() {
  const has = !!V.kind;
  ['#vb', '#vp', '#vn', '#vs'].forEach(q => { $(q).disabled = !has; });
  const on = vp.on();
  $('#vp').setAttribute('aria-label', on ? '일시정지' : '재생');
  $('#vp svg').innerHTML = on ? '<path d="M6 4h4v16H6zM14 4h4v16h-4z"/>' : '<path d="M7 4l13 8-13 8z"/>';
  if (!vdrag) {
    const d = vp.d(), t = vp.t();
    $('#vt').textContent = fmt(t); $('#vd').textContent = fmt(d);
    $('#vs').value = d ? Math.round((t / d) * 1000) : 0;
  }
  abui();
}

export function initVideo(key) {
  V.el = $('#vf');
  setInterval(() => { if (V.kind && !$('#vid').hidden) vui(); }, 250);
  // A-B 반복: B를 지나면 A로
  setInterval(() => {
    if (!V.kind) return;
    const vt = vp.t();
    if (vt < sample.vt - 0.3 && wrapCb) wrapCb();          // 뒤로 점프(반복·되감기) → 바퀴 끝
    if (vt !== sample.vt) sample = { pt: performance.now(), vt };
    if (ab.on && ab.a != null && ab.b != null && vt >= ab.b) vp.seek(ab.a);
  }, 16);

  $('#vform').addEventListener('submit', e => { e.preventDefault(); const u = $('#vurl').value; if (u.trim()) openYT(u, key); });
  $('#vfile').addEventListener('change', e => {
    const f = e.target.files[0];
    if (!f) return;
    reset(); V.kind = 'file'; V.el.src = URL.createObjectURL(f); V.el.hidden = false;
    V.el.playbackRate = +$('#vrate').value; vmsg(''); vui(); e.target.value = '';
  });
  ['play', 'pause', 'loadedmetadata', 'ratechange'].forEach(ev => V.el.addEventListener(ev, vui));
  $('#vrate').addEventListener('change', e => vp.rate(+e.target.value));
  $('#vp').addEventListener('click', () => { vp.on() ? vp.pause() : vp.play(); setTimeout(vui, 150); });
  $('#vb').addEventListener('click', () => { vp.seek(vp.t() - SKIP); setTimeout(vui, 100); });
  $('#vn').addEventListener('click', () => { vp.seek(vp.t() + SKIP); setTimeout(vui, 100); });
  $('#vs').addEventListener('input', e => { vdrag = true; $('#vt').textContent = fmt((vp.d() * e.target.value) / 1000); });
  $('#vs').addEventListener('change', e => { vp.seek((vp.d() * e.target.value) / 1000); vdrag = false; setTimeout(vui, 100); });

  $('#va').addEventListener('click', () => {
    ab.a = vp.t();
    if (ab.b != null && ab.b <= ab.a) { ab.b = null; ab.on = false; }
    abui();
  });
  $('#vbb').addEventListener('click', () => {
    const t = vp.t();
    if (ab.a == null || t <= ab.a + 0.3) { toast('A를 먼저 찍고, B는 A보다 뒤에서 찍어 주세요'); return; }
    ab.b = t; ab.on = true; vp.seek(ab.a); vp.play(); abui();
  });
  $('#vab').addEventListener('click', () => { ab.on = !ab.on; if (ab.on) vp.seek(ab.a); abui(); });
  $('#vabc').addEventListener('click', () => { ab.on = false; abui(); });
  $('#vabx').addEventListener('click', () => { ab.a = ab.b = null; ab.on = false; abui(); });

  $('#vfold').addEventListener('click', () => { const m = $('#vid').classList.toggle('min'); $('#vfold').textContent = m ? '펼치기' : '접기'; });
  $('#vbtn').addEventListener('click', () => {
    const p = $('#vid'), show = p.hidden;
    p.hidden = !show;
    $('#vbtn').setAttribute('aria-pressed', show);
    if (show) { p.classList.remove('min'); $('#vfold').textContent = '접기'; const pm = $('#pmin'); if (pm) pm.textContent = '접기'; if (!V.kind) $('#vurl').focus(); } else vp.pause();
  });
  try { $('#vurl').value = localStorage.getItem(key) || ''; } catch (e) { /* 저장 불가 */ }
  const hdr = $('.top');
  const hro = new ResizeObserver(() => document.documentElement.style.setProperty('--hh', (getComputedStyle(hdr).position === 'sticky' ? hdr.offsetHeight : 0) + 'px'));
  hro.observe(hdr);
  // PC: Space·K 재생/멈춤, ←/→ 5초, J/K/L (유튜브와 같은 키), A·B 지정은 [ ]  (Shift+←/→는 마디 범위 선택에 양보)
  document.addEventListener('keydown', e => {
    if (!keysOn || !V.kind || e.ctrlKey || e.metaKey || e.target.closest('input:not([type=checkbox]),textarea,select')) return;
    const k = e.key.toLowerCase();
    if (k === 'j' || (k === 'arrowleft' && !e.shiftKey)) vp.seek(vp.t() - SKIP);
    else if (k === 'l' || (k === 'arrowright' && !e.shiftKey)) vp.seek(vp.t() + SKIP);
    else if (k === 'k' || k === ' ') { vp.on() ? vp.pause() : vp.play(); }
    else if (k === '[') $('#va').click();
    else if (k === ']') $('#vbb').click();
    else return;
    e.preventDefault();
    setTimeout(vui, 120);
  });
  vui();
}

/**
 * 녹음용 영상 시계. 유튜브 getCurrentTime은 띄엄띄엄 갱신돼서, 마지막으로 바뀐 순간부터 흐른 시간을 더해 보정함.
 * 영상 초 단위라서 0.5×로 느리게 틀어도 박 계산은 원래 템포 기준 그대로 맞음.
 */
export const videoClock = {
  ready: () => !!V.kind,
  playing: () => vp.on(),
  a: () => ab.a,
  looping: () => ab.on && ab.a != null && ab.b != null,
  time() {
    if (!V.kind) return null;
    if (V.kind === 'file' || !vp.on()) return vp.t();
    const r = V.yt.getPlaybackRate?.() || 1;
    return sample.vt + ((performance.now() - sample.pt) / 1000) * r;
  },
  rate: () => (V.kind === 'yt' ? V.yt.getPlaybackRate?.() || 1 : V.el.playbackRate || 1),
  setA(t) { ab.a = Math.max(0, t); if (ab.b != null && ab.b <= ab.a) { ab.b = null; ab.on = false; } abui(); },
  onWrap(cb) { wrapCb = cb; },
  keys(on) { keysOn = on; },
  toggle() { if (!V.kind) return; vp.on() ? vp.pause() : vp.play(); setTimeout(vui, 120); },
};
