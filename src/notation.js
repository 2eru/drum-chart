// 기보 규칙: 음표 길이 표현, 재생 순서(반복·D.S.·Coda) — DOM 없음, 테스트 대상

import { BASE } from './data.js';

/** n칸 길이를 한 음표로 쓸 수 있으면 {base, dots}, 아니면 null (2의 거듭제곱 또는 그 점음표) */
export function rep(n) {
  if (!(n & (n - 1))) return { base: n, dots: 0 };
  const q = n / 3;
  if (n % 3 === 0 && !(q & (q - 1))) return { base: q * 2, dots: 1 };
  return null;
}

/** n칸을 쓸 수 있는 음표 길이들로 앞에서부터 쪼갬 (예: 5 → [4, 1]) */
export function chunks(n) {
  const o = [];
  while (n > 0) {
    let k = n;
    while (!rep(k)) k--;
    o.push(k);
    n -= k;
  }
  return o;
}

export const isTuplet = (d, c) => !c && (d === 3 || d === 6);

/** d칸으로 나눈 박에서 len칸짜리 음표의 빔 수와 점 수 (셋잇단·6연음에서 한 박 전체는 4분음표) */
export function noteValue(len, d, c) {
  if (isTuplet(d, c) && len === d) return { beams: 0, dots: 0 };
  const r = rep(len);
  return { beams: BASE[c][d] - Math.log2(r.base), dots: r.dots };
}

/**
 * 재생할 마디 순서.
 * - 반복 |: :| 은 횟수만큼, D.S./D.C. 로 돌아간 뒤에는 반복을 건너뜀(관례)
 * - 두 번째 통과에서 To Coda → Coda 마디로, Fine 에서 끝
 */
export function playOrder(song, sel) {
  if (song.range === 'sel') return [sel];
  const M = song.m, n = M.length, o = [], pass = {};
  const seg = M.findIndex(m => m.nav === 'segno'), cd = M.findIndex(m => m.nav === 'coda');
  let i = 0, start = 0, guard = 0, second = false;
  while (i < n && guard++ < 5000) {
    const m = M[i];
    if (m.rs) start = i;
    o.push(i);
    if (second && m.nav === 'fine') break;
    if (second && m.nav === 'tocoda' && cd > i) { i = cd; continue; }
    if (m.re && !second) {
      const k = pass[i] || 0;
      if (k < m.rc - 1) { pass[i] = k + 1; i = start; continue; }
      pass[i] = 0;
      start = i + 1;
    }
    if (!second && /^d[sc]/.test(m.nav)) { second = true; i = m.nav[1] === 's' && seg >= 0 ? seg : 0; start = i; continue; }
    i++;
  }
  return o;
}

/** %·슬래시 마디가 실제로 연주할 마디 (바로 앞의 노트로 적힌 마디) */
export function sourceMeasure(song, mi) {
  let j = mi;
  while (j >= 0 && song.m[j] && song.m[j].mode) j--;
  return j >= 0 ? song.m[j] : null;
}

/** 격자 위 박 세기 표시 */
export function labels(bi, d, c) {
  const n = bi + 1;
  if (c) {
    const e = bi * 3;
    if (d === 3) return [e + 1, e + 2, e + 3];
    if (d === 6) return [e + 1, '·', e + 2, '·', e + 3, '·'];
    return Array.from({ length: 12 }, (_, p) => (p % 4 ? '·' : e + p / 4 + 1));
  }
  return { 2: [n, '&'], 3: [n, '&', 'a'], 4: [n, 'e', '&', 'a'], 6: [n, '·', '·', '&', '·', '·'], 8: [n, '·', 'e', '·', '&', '·', 'a', '·'] }[d];
}
