// 악보 그리기: 곡 데이터 → SVG 문자열 (드럼 기보법: 손은 기둥 위, 발은 기둥 아래)

import { INST, TS, NAVT, tsOf } from './data.js';
import { chunks, noteValue, isTuplet } from './notation.js';
import { esc } from './dom.js';

export const AF = '"Nanum Pen Script",cursive';
export const SECF = '700 15px Archivo,"Noto Sans KR",sans-serif';
export const DYF = 'italic 700 18px Georgia,"Times New Roman",serif';

let mctx;
/** 글자 폭(px) — 섹션 박스 크기 등에 사용 */
export const tw = (t, f) => {
  mctx = mctx || document.createElement('canvas').getContext('2d');
  mctx.font = f;
  return mctx.measureText(t).width;
};

export const SVGCSS = `.sc .sl{stroke:#111;stroke-width:1}.sc .bl{stroke:#111;stroke-width:1.3}.sc .stem{stroke:#111;stroke-width:1.3}
.sc .xh{stroke:#111;stroke-width:1.8;stroke-linecap:round}.sc .rim{stroke:#111;stroke-width:1.6;stroke-linecap:round}.sc .ln{fill:none;stroke:#111}.sc .rq{fill:none;stroke:#111;stroke-width:2.6;stroke-linejoin:round;stroke-linecap:round}
.sc .rs{fill:none;stroke:#111;stroke-width:1.6}.sc .acc{fill:none;stroke:#111;stroke-width:1.5}.sc .ring{fill:none;stroke:#111;stroke-width:1.3}
.sc .gs{stroke:#111;stroke-width:1;fill:none}.sc .bz{fill:none;stroke:#111;stroke-width:1.4}.sc .tp{fill:none;stroke:#111;stroke-width:1}
.sc .gp{font:15px Georgia,serif;text-anchor:middle}.sc .ts{font:700 22px Archivo,Arial,sans-serif;text-anchor:middle}
.sc .tn{font:italic 700 11px Georgia,serif;text-anchor:middle}.sc .mn{font:11px Archivo,Arial,sans-serif;fill:#999}.sc .rc{font:700 12px Archivo,Arial,sans-serif}
.sc .selr{fill:rgba(226,54,30,.07);stroke:rgba(226,54,30,.35)}.sc .ph{fill:rgba(226,54,30,.2)}.sc .hit{fill:transparent;cursor:pointer}`;

export const noteIcon = c => `<svg width="${c ? 14 : 9}" height="16" viewBox="0 0 ${c ? 14 : 9} 16" style="vertical-align:-2px;fill:currentColor"><ellipse cx="4" cy="13" rx="3.8" ry="2.7" transform="rotate(-20 4 13)"/><rect x="6.6" y="0" width="1.3" height="13"/>${c ? '<circle cx="11.5" cy="13" r="1.5"/>' : ''}</svg>`;

/* ---------- 기호 조각 ---------- */
function head(n, x) {
  const y = n.y;
  let o = '';
  if (n.i.pos <= -2) o += `<line x1="${x - 9}" x2="${x + 9}" y1="${y}" y2="${y}" class="sl"/>`;
  o += n.i.x
    ? `<path d="M${x - 4.5} ${y - 4.5}L${x + 4.5} ${y + 4.5}M${x + 4.5} ${y - 4.5}L${x - 4.5} ${y + 4.5}" class="xh"/>`
    : `<ellipse cx="${x}" cy="${y}" rx="5.6" ry="4" transform="rotate(-20 ${x} ${y})"/>`;
  if (n.dyn === 3) o += `<text x="${x - 11}" y="${y + 5}" class="gp">(</text><text x="${x + 11}" y="${y + 5}" class="gp">)</text>`;
  if (n.orn === 1 || n.orn === 2) o += grace(x - (n.dyn === 3 ? 6 : 0), y, n.orn);
  return o;
}
const gh = (x, y) => `<ellipse cx="${x}" cy="${y}" rx="3.3" ry="2.4" transform="rotate(-20 ${x} ${y})"/><line x1="${x + 3}" x2="${x + 3}" y1="${y}" y2="${y - 16}" class="gs"/>`;
function grace(x, y, o) {
  if (o === 1) {
    const g = x - 13;
    return gh(g, y) + `<path d="M${g + 3} ${y - 16}c.6 4 5 5 3.6 10" class="gs"/><line x1="${g - 2}" y1="${y - 4}" x2="${g + 8}" y2="${y - 13}" class="gs"/>`;
  }
  const a = x - 20, b = x - 12;
  return gh(a, y) + gh(b, y) + `<path d="M${a + 3} ${y - 16}H${b + 3}V${y - 14.3}H${a + 3}ZM${a + 3} ${y - 12.3}H${b + 3}V${y - 10.6}H${a + 3}Z"/>`;
}
function rest(bm, dots, x, c) {
  let o = '';
  if (bm === 0) {
    o = `<path d="M${x - 2} ${c - 15}L${x + 4} ${c - 7}L${x - 1} ${c - 1}L${x + 4} ${c + 5}C${x - 2} ${c + 2} ${x - 4} ${c + 8} ${x + 1} ${c + 12}" class="rq"/>`;
    if (dots) o += `<circle cx="${x + 9}" cy="${c - 2}" r="1.7"/>`;
    return o;
  }
  const sl = 0.35;
  for (let k = 0; k < bm; k++) {
    const yk = c - 7 + k * 7, sx = x + 4 - k * 7 * sl;
    o += `<circle cx="${sx - 7}" cy="${yk + 2}" r="2.5"/><path d="M${sx - 7} ${yk + 4}Q${sx - 4} ${yk + 5} ${sx} ${yk}" class="rs"/>`;
  }
  const ye = c - 7 + bm * 7 + 7;
  o += `<path d="M${x + 4} ${c - 7}L${x + 4 - (ye - c + 7) * sl} ${ye}" class="rs"/>`;
  if (dots) o += `<circle cx="${x + 10}" cy="${c - 5}" r="1.7"/>`;
  return o;
}
function flag(x, y, up) {
  const s = up ? 1 : -1;
  return `<path d="M${x} ${y}C${x + 1} ${y + 7 * s} ${x + 10} ${y + 9 * s} ${x + 7} ${y + 19 * s}C${x + 8} ${y + 12 * s} ${x + 3} ${y + 9 * s} ${x} ${y + 8 * s}Z"/>`;
}
function beam(x1, x2, y, up) {
  const a = up ? y : y - 4.5;
  return `<path d="M${x1} ${a}H${x2}V${a + 4.5}H${x1}Z"/>`;
}
export const coda = (x, y) => `<circle cx="${x}" cy="${y}" r="6.5" class="ln" stroke-width="1.6"/><line x1="${x - 10}" x2="${x + 10}" y1="${y}" y2="${y}" class="ln" stroke-width="1.4"/><line x1="${x}" x2="${x}" y1="${y - 10}" y2="${y + 10}" class="ln" stroke-width="1.4"/>`;

/**
 * 한 박 그리기. v: 0 = 손발 한 성부(기본 — 킥도 손과 같은 기둥에 묶고 쉼표·음표 길이를 함께 따짐), 1 손만, 2 발만(기둥 아래)
 */
function beat(m, bi, v, g, st, c, v1has) {
  const bt = m.b[bi], d = bt.d, tup = isTuplet(d, c), up = v !== 2, X = p => g.xOf(bi, p), it = [];
  const pr = (p, len) => { const q = noteValue(len, d, c); it.push({ r: 1, p, len, beams: q.beams, dots: q.dots }); };
  const rc = (p, len) => { for (const L of chunks(len)) { pr(p, L); p += L; } };
  const ev = [];
  for (let p = 0; p < d; p++) {
    const ns = INST.filter(i => (!v || i.v === v) && bt.n[i.id][p]).map(i => { const x = bt.n[i.id][p]; return { i, dyn: x & 3, orn: x >> 2, y: st + i.pos * 5 }; });
    if (ns.length) ev.push({ p, ns });
  }
  if (!ev.length) { if (up) { if (tup) pr(0, d); else rc(0, d); } }
  else {
    if (up && ev[0].p) rc(0, ev[0].p);
    ev.forEach((e, k) => {
      const gp = (k + 1 < ev.length ? ev[k + 1].p : d) - e.p, ch = tup && gp === d ? [d] : chunks(gp), q = noteValue(ch[0], d, c);
      it.push({ n: 1, p: e.p, ns: e.ns, beams: q.beams, dots: q.dots });
      let p = e.p + ch[0];
      for (const L of ch.slice(1)) { if (up) pr(p, L); p += L; }
    });
  }
  let o = '';
  it.filter(x => x.r).forEach(r => { o += rest(r.beams, r.dots, X(r.p + (r.len - 1) / 2), st + 20); });
  const nt = it.filter(x => x.n);
  if (!nt.length) return o;
  const off = up ? 5 : -5;
  // 기둥 끝(e.t): 빔으로 묶인 묶음은 묶음 안 가장 높은 음표 기준으로 같이, 혼자인 음표(4분·깃발)는 제 길이만큼만.
  // 그래서 킥만 있는 음표는 오선 위까지 길게 안 올라감
  const tip = (es, mb) => { const ys = es.flatMap(e => e.ns.map(n => n.y)), ext = Math.max(0, mb - 2) * 7.5; return up ? Math.min(...ys) - 32 - ext : Math.max(...ys) + 32 + ext; };
  { let g = []; const done = () => { if (g.length > 1) { const t = tip(g, Math.max(...g.map(e => e.beams))); g.forEach(e => { e.t = t; }); } else g.forEach(e => { e.t = tip([e], e.beams); }); g = []; };
    it.forEach(x => { if (x.n && x.beams >= 1) g.push(x); else { done(); if (x.n) x.t = tip([x], x.beams); } }); done(); }
  const by = up ? Math.min(...nt.map(e => e.t)) : Math.max(...nt.map(e => e.t)); // 셋잇단 괄호 높이용
  let stack = 0;
  nt.forEach(e => {
    const x = X(e.p), sx = x + off;
    e.ns.forEach(n => { o += head(n, x); });
    const yh = up ? Math.max(...e.ns.map(n => n.y)) : Math.min(...e.ns.map(n => n.y));
    o += `<line x1="${sx}" x2="${sx}" y1="${yh}" y2="${e.t}" class="stem"/>`;
    if (e.dots) e.ns.forEach(n => { o += `<circle cx="${x + 10}" cy="${n.y - (n.i.pos % 2 === 0 ? 2.5 : 0)}" r="1.7"/>`; });
    if (e.ns.some(n => n.orn === 3)) { const my = (yh + e.t) / 2 + (up ? 4 : -4); o += `<path d="M${sx - 3.5} ${my - 3}H${sx + 3.5}L${sx - 3.5} ${my + 3}H${sx + 3.5}" class="bz"/>`; }
    let my = up ? Math.min(e.t, st) - 9 : Math.max(e.t, st + 40) + 9, s = 0; // 악센트는 오선 밖으로
    if (e.ns.some(n => n.i.open)) { o += `<circle cx="${x}" cy="${my}" r="3.2" class="ring"/>`; my += up ? -10 : 10; s++; }
    if (e.ns.some(n => n.dyn === 2)) { o += `<path d="M${x - 5} ${my - 3}L${x + 5} ${my}L${x - 5} ${my + 3}" class="acc"/>`; s++; }
    stack = Math.max(stack, s);
  });
  let seg = [];
  const flush = () => {
    if (seg.length === 1) { const e = seg[0], sx = X(e.p) + off; for (let k = 0; k < e.beams; k++) o += flag(sx, e.t + (up ? 7 : -7) * k, up); }
    else if (seg.length > 1) {
      const sxs = seg.map(e => X(e.p) + off);
      for (let L = 1, mb = Math.max(...seg.map(e => e.beams)); L <= mb; L++) {
        const y = seg[0].t + (up ? 1 : -1) * (L - 1) * 7.5;
        seg.forEach((e, k) => {
          if (e.beams < L) return;
          const nx = seg[k + 1], pv = seg[k - 1];
          if (nx && nx.beams >= L) o += beam(sxs[k], sxs[k + 1], y, up);
          else if (!(pv && pv.beams >= L)) { const w = Math.min(8, (g.beats[bi].w / d) * 0.7); o += nx ? beam(sxs[k], sxs[k] + w, y, up) : beam(sxs[k] - w, sxs[k], y, up); }
        });
      }
    }
    seg = [];
  };
  it.forEach(x => { if (x.n && x.beams >= 1) seg.push(x); else flush(); });
  flush();
  if (tup && (up || !v1has) && !(nt.length === 1 && nt[0].beams === 0 && nt[0].p === 0)) {
    const x1 = X(0) - 4, x2 = X(d - 1) + 4 + off, xm = (x1 + x2) / 2, ty = up ? by - 8 - stack * 10 : by + 16 + stack * 10, yl = ty - 4, h = up ? 4 : -4;
    o += `<path d="M${x1} ${yl + h}V${yl}H${xm - 6}M${xm + 6} ${yl}H${x2}V${yl + h}" class="tp"/><text x="${xm}" y="${ty}" class="tn">${d}</text>`;
  }
  return o;
}

const bW = (d, c) => { const w = d <= 4 ? 1 : Math.pow(d / 4, 0.8); return c ? Math.max(1.25, w) : w; };
const gcd = (a, b) => (b ? gcd(b, a % b) : a);
/**
 * 박의 폭 가중치: 칸 수가 아니라 실제로 쓴 가장 잘게 나뉜 단위 기준.
 * 예) 16분으로 나눠도 8분 자리만 썼으면 8분 폭, 빈 박은 좁게 → 차트처럼 단순한 마디는 좁아져서 한 줄에 많이 들어감
 */
export function beatWeight(bt, c) {
  let g = 0;
  for (const id in bt.n) bt.n[id].forEach((v, p) => { if (v) g = gcd(p, g || bt.d); });
  if (!g) return c ? 0.75 : 0.6;                 // 빈 박
  return Math.max(c ? 1 : 0.75, bW(bt.d / g, c)); // 실제 쓰인 분할
}
/** 마디 폭 가중치. % 마디와 슬래시 마디는 내용이 단순해서 좁게 */
export function measureWeight(m, c) {
  const extra = 0.4 + (m.rs ? 0.25 : 0) + (m.re ? 0.25 : 0);
  if (m.mode === 'sim') return 1.6 + extra;
  if (m.mode === 'sl') return m.b.length * 0.6 + extra;
  return m.b.reduce((a, b) => a + beatWeight(b, c), 0) + extra;
}
const mW = measureWeight;
/** k번째 마디에서 박자가 바뀌는지(앞 마디와 다름) — 바뀌면 마디 앞에 박자표를 그리고 그만큼 넓힘. first: 화면에 처음 그리는 마디면 줄 앞 박자표가 대신함 */
const tsc = (song, k, first) => !first && k > 0 && tsOf(song, song.m[k]) !== tsOf(song, song.m[k - 1]);
const TSW = 0.8;

/**
 * 곡 전체를 줄 단위로 배치해 그림.
 * opt.sel: 강조할 마디, opt.exp: 이미지 저장용(글자는 T로 따로 돌려줘 캔버스에서 웹폰트로 찍음)
 * 반환: { H 높이, G 마디별 좌표, T 글자 목록, inner SVG 내용 }
 */
/**
 * 폰에서 PC처럼 한 줄 N마디를 넣으려면 필요한 그리기 폭(px).
 * 폰은 이 폭으로 그린 뒤 화면 폭에 맞게 축소해서 보여 줌 → 한 줄 마디 수는 PC와 같고, 크기만 작아짐.
 * 단순한 마디(%·슬래시·8분)가 많을수록 필요한 폭이 작아서 덜 축소됨.
 */
export function neededWidth(song, opt = {}) {
  const c = TS[song.ts].c, mpl = song.mpl === 'auto' ? 0 : song.mpl || 8, MINU = 30;
  const idx = [];
  if (opt.only) {
    for (let k = opt.only[0]; k <= opt.only[1]; k++) idx.push(k);
    if (opt.ghost) for (let k = opt.ghost[0]; k <= opt.ghost[1]; k++) idx.push(k);
  } else for (let k = 0; k < song.m.length; k++) idx.push(k);
  let best = 0, sum = 0, cnt = 0;
  idx.forEach((k, j) => {
    const m = song.m[k];
    if (cnt && (m.br || (mpl && cnt >= mpl))) { best = Math.max(best, sum); sum = 0; cnt = 0; }
    sum += mW(m, c) + (tsc(song, k, !j) ? TSW : 0); cnt++;
  });
  best = Math.max(best, sum);
  return Math.ceil(58 + 4 + best * MINU);
}

export function score(song, W, opt = {}) {
  const n = song.m.length, c = TS[song.ts].c, Uw = W < 560 ? 72 : 64, rows = [], T = [];
  const tx = (x, y, t, font, an) => {
    if (opt.exp) { T.push({ x, y, t, font, an }); return ''; }
    return `<text x="${x}" y="${y}" text-anchor="${an || 'start'}" style="font:${font.replace(/"/g, "'")}">${esc(t)}</text>`;
  };
  // 그릴 마디 목록: 보통은 전체, 분리 보기면 opt.only=[a,b] 범위 + opt.ghost=[c,d] 다음 파트 미리보기(흐리게)
  const L = [];
  if (opt.only) {
    for (let k = opt.only[0]; k <= opt.only[1]; k++) L.push({ mi: k });
    if (opt.ghost) for (let k = opt.ghost[0]; k <= opt.ghost[1]; k++) L.push({ mi: k, ghost: 1 });
  } else for (let k = 0; k < n; k++) L.push({ mi: k });
  let i = 0;
  // 줄 나누기: 한 줄 마디 수(mpl), 마디의 "여기서 줄바꿈"(br), 화면이 좁으면 자동으로 일찍 넘김
  const phone = W < 560 && !opt.desk, set = song.mpl === 'auto' ? 0 : song.mpl || 8;
  // 폰은 한 줄 최대 4마디(그 이상은 읽을 수 없음), 나머지는 폭에 맞춰 자동으로 넘김. MINU: 가중치 1(=박 하나)에 필요한 최소 폭(px)
  const mpl = phone ? Math.min(set || 4, 4) : set, MINU = phone ? 46 : 30, COMFY = 64; // COMFY: 모자란 줄이라도 이 정도 폭은 줌
  let lastSc = null;
  while (i < L.length) {
    const lead = rows.length ? 30 : 58, av = W - lead - 4, ms = [];
    let sum = 0, tight = false;
    while (i < L.length) {
      const m = song.m[L[i].mi], w = mW(m, c) + (tsc(song, L[i].mi, !i) ? TSW : 0);
      if (ms.length && m.br) break;
      if (ms.length && mpl && ms.length >= mpl) break;
      if (ms.length && (sum + w) * (mpl ? MINU : Uw) > av) { tight = true; break; }
      ms.push({ mi: L[i].mi, ghost: L[i].ghost, w }); sum += w; i++;
    }
    // 폭: 꽉 찬 줄·좁아서 넘긴 줄은 화면 폭에 맞춤. 마디가 모자란 줄(마지막·줄바꿈)은 꽉 찬 줄과 같은 마디 폭으로(오른쪽이 비게)
    // 모자란 줄은 앞 줄과 같은 비율(앞 줄이 없으면 꽉 찬 줄을 가정한 비율)로 — 마디 폭이 줄마다 들쭉날쭉하지 않게
    const sc = mpl
      ? (tight || ms.length >= mpl ? av / sum : Math.min(av / sum, lastSc ?? Math.max(COMFY, (av * ms.length) / (sum * mpl))))
      : (i >= L.length && sum * Uw < av * 0.6 ? Uw * 1.2 : av / sum);
    if (tight || ms.length >= mpl) lastSc = sc;
    let x = lead;
    ms.forEach(q => { q.x = x; q.w *= sc; x += q.w; });
    rows.push({ lead, ms, end: x });
  }
  const FIRST = L.length ? L[0].mi : 0; // 화면에 처음 그리는 마디(줄 앞 박자표가 이 마디 박자를 보여 줌)
  let y0 = 0;
  rows.forEach(r => {
    const ms = r.ms.map(q => song.m[q.mi]);
    r.up = ms.some(m => m.sec || m.cue || m.nav);
    r.dn = ms.some(m => m.dyn || m.hp);
    r.top = y0; r.st = y0 + 62 + (r.up ? 30 : 0); r.h = r.st - y0 + (r.dn ? 100 : 76);
    y0 += r.h;
  });
  let bg = '', fg = '';
  const G = [];
  rows.forEach((r, ri) => {
    const top = r.top, st = r.st, rh = r.h, ay = top + 26;
    for (let k = 0; k < 5; k++) fg += `<line x1="4" x2="${r.end}" y1="${st + k * 10}" y2="${st + k * 10}" class="sl"/>`;
    fg += `<rect x="10" y="${st + 10}" width="4" height="20"/><rect x="18" y="${st + 10}" width="4" height="20"/>`;
    if (!ri) { const [a, b] = tsOf(song, song.m[L[0].mi]).split('/'); fg += `<text x="42" y="${st + 19}" class="ts">${a}</text><text x="42" y="${st + 39}" class="ts">${b}</text>`; } // 처음 그리는 마디의 박자
    r.ms.forEach(q => {
      const f0 = fg.length;
      const chg = tsc(song, q.mi, q.mi === FIRST), m = song.m[q.mi], mx = q.x, mw = q.w, L = mx + 9 + (m.rs ? 14 : 0) + (chg ? 22 : 0), Rr = mx + mw - 6 - (m.re ? 14 : 0), bwOf = b => (m.mode ? 1 : beatWeight(b, c)), tot = m.b.reduce((a, b) => a + bwOf(b), 0);
      let bx = L;
      const beats = m.b.map(b => { const w = (Rr - L) * bwOf(b) / tot, o = { x: bx, w, d: b.d }; bx += w; return o; });
      const g = { top, st, rh, mx, mw, beats, xOf: (b, p) => beats[b].x + (p + 0.5) * beats[b].w / beats[b].d };
      G[q.mi] = g;
      const inR = opt.range && q.mi >= opt.range[0] && q.mi <= opt.range[1];
      if (!opt.exp && !opt.plain && (q.mi === opt.sel || inR)) bg += `<rect x="${mx + 1}" y="${top + 4}" width="${mw - 2}" height="${rh - 8}" rx="8" class="selr"/>`;
      fg += `<text x="${mx + 3 + (m.rs ? 14 : 0)}" y="${st - 6}" class="mn">${q.mi + 1}</text>`;
      if (m.rs) fg += `<rect x="${mx + 1}" y="${st}" width="3.5" height="40"/><line x1="${mx + 7}" x2="${mx + 7}" y1="${st}" y2="${st + 40}" class="bl"/><circle cx="${mx + 12}" cy="${st + 15}" r="2"/><circle cx="${mx + 12}" cy="${st + 25}" r="2"/>`;
      if (chg) { const [a, b] = tsOf(song, m).split('/'), tx = mx + 19 + (m.rs ? 14 : 0); fg += `<text x="${tx}" y="${st + 19}" class="ts">${a}</text><text x="${tx}" y="${st + 39}" class="ts">${b}</text>`; } // 여기서 박자 바뀜
      const e = mx + mw;
      if (m.re) {
        fg += `<circle cx="${e - 12}" cy="${st + 15}" r="2"/><circle cx="${e - 12}" cy="${st + 25}" r="2"/><line x1="${e - 7}" x2="${e - 7}" y1="${st}" y2="${st + 40}" class="bl"/><rect x="${e - 4}" y="${st}" width="3.5" height="40"/>`;
        if (m.rc > 2) fg += `<text x="${e - 4}" y="${st - 8}" class="rc" text-anchor="end">×${m.rc}</text>`;
      } else fg += q.mi === n - 1
        ? `<line x1="${e - 7}" x2="${e - 7}" y1="${st}" y2="${st + 40}" class="bl"/><rect x="${e - 4}" y="${st}" width="3.5" height="40"/>`
        : `<line x1="${e}" x2="${e}" y1="${st}" y2="${st + 40}" class="bl"/>`;
      // 위쪽 표기: 세뇨·코다, 섹션 박스, 손글씨 메모, 진행 기호
      let ax = mx + 4;
      if (m.nav === 'segno') { fg += `<text x="${ax + 8}" y="${ay + 2}" text-anchor="middle" style="font:italic 700 24px Georgia,serif">S</text><line x1="${ax + 1}" y1="${ay - 1}" x2="${ax + 15}" y2="${ay - 17}" class="ln" stroke-width="1.6"/><circle cx="${ax + 2}" cy="${ay - 10}" r="1.8"/><circle cx="${ax + 14}" cy="${ay - 6}" r="1.8"/>`; ax += 24; }
      if (m.nav === 'coda') { fg += coda(ax + 9, ay - 7); ax += 24; }
      if (m.sec) { const w = tw(m.sec, SECF) + 14; fg += `<rect x="${ax}" y="${ay - 17}" width="${w}" height="23" rx="2" class="ln" stroke-width="1.6"/>` + tx(ax + 7, ay, m.sec, SECF); ax += w + 8; }
      if (m.cue) {
        // 큐가 마디보다 길면 글자를 줄여서 옆 마디 큐와 겹치지 않게 (최소 14px)
        const x2 = m.cb && beats[m.cb] ? Math.max(ax, beats[m.cb].x) : ax, room = e - x2 - 6, w0 = tw(m.cue, '24px ' + AF);
        const fs = w0 > room ? Math.max(14, Math.floor((24 * room) / w0)) : 24;
        fg += tx(x2, ay + 2, m.cue, fs + 'px ' + AF);
      }
      if (NAVT[m.nav]) {
        if (m.nav === 'tocoda') fg += coda(e - 12, ay - 7) + tx(e - 25, ay + 2, NAVT[m.nav], '24px ' + AF, 'end');
        else fg += tx(e - 6, ay + 2, NAVT[m.nav], '24px ' + AF, 'end');
      }
      // 아래쪽 표기: 셈여림, 헤어핀
      const dy = st + 74;
      let hx = mx + 10;
      if (m.dyn) { fg += tx(mx + 10, dy, m.dyn, DYF); hx += tw(m.dyn, DYF) + 8; }
      if (m.hp) {
        const x2 = e - 10, y = dy - 5;
        fg += m.hp === '<' ? `<path d="M${x2} ${y - 6}L${hx} ${y}L${x2} ${y + 6}" class="ln" stroke-width="1.3"/>` : `<path d="M${hx} ${y - 6}L${x2} ${y}L${hx} ${y + 6}" class="ln" stroke-width="1.3"/>`;
      }
      // 내용
      if (m.mode === 'sim') { const cx = (L + Rr) / 2, cy = st + 20; fg += `<path d="M${cx - 10} ${cy + 10}L${cx + 6} ${cy - 10}L${cx + 11} ${cy - 10}L${cx - 5} ${cy + 10}Z"/><circle cx="${cx - 6}" cy="${cy - 6}" r="3"/><circle cx="${cx + 7}" cy="${cy + 6}" r="3"/>`; }
      else if (m.mode === 'sl') beats.forEach(bt => { const x = bt.x + bt.w / 2, y = st + 20; fg += `<path d="M${x - 7} ${y + 7}L${x + 3} ${y - 7}L${x + 7} ${y - 7}L${x - 3} ${y + 7}Z"/>`; });
      else for (let b = 0; b < m.b.length; b++) {
        fg += beat(m, b, 0, g, st, c);
      }
      // 다음 파트 미리보기는 흐리게 + "다음 →" 표시
      if (q.ghost) {
        fg = fg.slice(0, f0) + `<g opacity=".32">${fg.slice(f0)}</g>`;
        if (q.mi === opt.ghost[0]) fg += `<text x="${mx + 4}" y="${top + 8}" style="font:700 12px Archivo,'Noto Sans KR',sans-serif;fill:#e2361e">다음 →</text>`;
      }
      if (!opt.exp && !opt.plain) fg += `<rect class="hit" data-m="${q.mi}" x="${mx}" y="${top}" width="${mw}" height="${rh}"/>`;
    });
  });
  return { H: y0 + 6, G, T, inner: bg + (opt.exp ? '' : `<rect id="${opt.phId || 'ph'}" class="ph" visibility="hidden" rx="3"/>`) + fg };
}
