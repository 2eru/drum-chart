// 실시간 입력의 순수 로직: 키 배치, 친 시각 → 격자 칸 찾기(양자화), 악보에 합치기 — DOM 없음, 테스트 대상

import { blankMeasure } from './data.js';

/** PC 키 → 악기 (Shift를 같이 누르면 악센트) */
export const KEYMAP = { ' ': 'bd', v: 'hf', f: 'sn', j: 'hh', k: 'ho', u: 'cr', i: 'rd', e: 't1', r: 't2', t: 'ft' };
export const KEYLABEL = [['Space', '킥'], ['V', '하이햇 페달'], ['F', '스네어'], ['J', '하이햇'], ['K', '오픈 하이햇'], ['U', '크래시'], ['I', '라이드'], ['E', '하이탐'], ['R', '미드탐'], ['T', '플로어탐']];

/**
 * 녹음 구간의 박 목록. base 마디부터 n마디, 곡이 짧으면 빈 마디를 붙임(곡을 직접 바꿈).
 * 반환: [{ m: 마디 번호, b: 박 번호, d: 그 박의 분할 }]
 */
export function buildRange(song, base, n) {
  while (song.m.length < base + n) song.m.push(blankMeasure(song.ts));
  const beats = [];
  for (let m = base; m < base + n; m++) song.m[m].b.forEach((bt, b) => beats.push({ m, b, d: bt.d }));
  return beats;
}

/**
 * x: 구간 시작부터 몇 박 지났는지(실수). 가장 가까운 칸 {i: 박 순번, p: 칸}을 찾음.
 * - 각 박은 자기 분할(16분, 셋잇단 …) 기준으로 반올림
 * - 구간 끝을 넘어 반올림되면: wrap(반복 중)이면 첫 칸으로, 아니면 버림
 * - 구간 시작보다 살짝 이르면(반 칸 이내) 첫 칸
 */
export function locate(x, beats, wrap) {
  const n = beats.length;
  if (!n || !Number.isFinite(x)) return null;
  if (x < 0) return x >= -0.5 / beats[0].d ? { i: 0, p: 0 } : null;
  let i = Math.floor(x);
  if (i >= n) return wrap && x - n < 0.5 / beats[0].d ? { i: 0, p: 0 } : null;
  let p = Math.round((x - i) * beats[i].d);
  if (p >= beats[i].d) { i++; p = 0; }
  if (i >= n) return wrap ? { i: 0, p: 0 } : null;
  return { i, p };
}

/**
 * 악보에 한 타 합치기. 비어 있으면 넣고, 이미 있으면 악센트로만 올림(약하게 덮어쓰지 않음).
 * 하이햇과 오픈 하이햇은 같은 칸에 같이 못 있음.
 */
export function place(song, beat, p, id, v) {
  const n = song.m[beat.m].b[beat.b].n, cur = n[id][p];
  if (!cur || (v & 3) === 2) n[id][p] = (cur & ~3) | (v & 3) || v;
  if (id === 'hh') n.ho[p] = 0;
  if (id === 'ho') n.hh[p] = 0;
  if (song.m[beat.m].mode) song.m[beat.m].mode = ''; // %·슬래시 마디에 치면 노트 마디로
  return n[id][p];
}
