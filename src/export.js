// PNG로 저장: 악보 SVG를 캔버스에 그리고, 글자는 웹폰트(손글씨 등)로 캔버스에 직접 찍음

import { TS } from './data.js';
import { score, tw, SVGCSS, AF } from './render.js';
import { toast } from './dom.js';

// claude.ai 안에서는 다운로드를 플랫폼에 맡기고, 그 밖(GitHub Pages 등)에서는 일반 다운로드
let DL = null;
try { if (window.claude && window.claude.use) window.claude.use('downloads').then(d => { DL = d; }).catch(() => {}); } catch (e) { /* 없음 */ }

async function pngBlob(S) {
  try { await Promise.all(['24px "Nanum Pen Script"', '700 32px "Noto Sans KR"', '500 15px "Noto Sans KR"'].map(f => document.fonts.load(f, '가A'))); } catch (e) { /* 대체 글꼴 */ }
  const W = 1100, r = score(S, W - 40, { exp: 1 }), hd = 112, c = TS[S.ts].c, MF = '24px ' + AF, lh = 30;
  const lines = [];
  (S.memo || '').split('\n').forEach(p => {
    let cur = '';
    for (const ch of p) { if (tw(cur + ch, MF) > W - 60) { lines.push(cur); cur = ch; } else cur += ch; }
    lines.push(cur);
  });
  const ft = S.memo ? lines.length * lh + 34 : 10, H = hd + r.H + ft;
  const TT = '700 32px "Noto Sans KR",sans-serif', FF = '700 15px Archivo,"Noto Sans KR",sans-serif';
  const fx = 20 + (S.feel ? tw(S.feel, FF) + 10 : 0);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" class="sc" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" fill="#111"><style>${SVGCSS}</style><rect width="${W}" height="${H}" fill="#fff"/>
 <g transform="translate(${fx},${hd - 30})"><ellipse cx="4" cy="13" rx="3.8" ry="2.7" transform="rotate(-20 4 13)"/><rect x="6.6" y="0" width="1.3" height="13"/>${c ? '<circle cx="11.5" cy="13" r="1.5"/>' : ''}<text x="${c ? 20 : 15}" y="14" style="font:14px Arial,sans-serif">= ${S.bpm}</text></g>
 <g transform="translate(20,${hd})">${r.inner}</g>${S.memo ? `<line x1="20" x2="${W - 20}" y1="${hd + r.H + 6}" y2="${hd + r.H + 6}" stroke="#ccc" stroke-dasharray="4 4"/>` : ''}</svg>`;
  const img = await new Promise((res, rej) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => rej(new Error('img'));
    im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  });
  const cv = document.createElement('canvas');
  cv.width = W * 2; cv.height = H * 2;
  const x = cv.getContext('2d');
  x.scale(2, 2); x.drawImage(img, 0, 0); x.fillStyle = '#111';
  const put = (t, px, py, f, an) => { x.font = f; x.textAlign = an === 'end' ? 'right' : an === 'middle' ? 'center' : 'left'; x.fillText(t, px, py); };
  if (S.title) put(S.title, W / 2, 52, TT, 'middle');
  if (S.artist) put(S.artist, W - 20, hd - 18, '500 15px "Noto Sans KR",sans-serif', 'end');
  if (S.feel) put(S.feel, 20, hd - 18, FF);
  r.T.forEach(t => put(t.t, t.x + 20, t.y + hd, t.font, t.an));
  lines.forEach((l, k) => put(l, 22, hd + r.H + 34 + k * lh, MF));
  return new Promise((res, rej) => cv.toBlob(b => (b ? res(b) : rej(new Error('blob'))), 'image/png'));
}

/** 파일 저장 (claude.ai: 확인 창, 그 밖: 바로 다운로드) */
export async function saveFile(name, data) {
  if (window.claude && window.claude.use) {
    const dl = DL || await window.claude.use('downloads').catch(() => null);
    if (!dl) { toast('이 화면에서는 파일을 저장할 수 없어요'); return false; }
    try { await dl.save({ filename: name, data }); toast('저장했어요'); return true; }
    catch (e) { if (e && e.code !== 'declined') toast('저장하지 못했어요'); return false; }
  }
  const blob = data instanceof Blob ? data : new Blob([data], { type: /\.json$/.test(name) ? 'application/json' : 'application/octet-stream' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  return true;
}

export const safeName = t => (t || '').replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'drum-score';

export async function savePng(S) {
  let blob;
  try { blob = await pngBlob(S); } catch (e) { toast('이미지를 만들지 못했어요'); return; }
  await saveFile(safeName(S.title) + '.png', blob);
}
