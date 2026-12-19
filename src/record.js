// 실시간 입력의 순수 로직: 키 배치, 친 시각 → 격자 칸 찾기(양자화), 악보에 합치기 — DOM 없음, 테스트 대상

import { blankMeasure } from './data.js';

/** PC 키 → 악기 (Shift를 같이 누르면 악센트) */
export const KEYMAP = { ' ': 'bd', v: 'hf', f: 'sn', d: 'rs', j: 'hh', k: 'ho', u: 'cr', i: 'rd', e: 't1', r: 't2', t: 'ft' };
export const KEYLABEL = [['Space', '킥'], ['V', '하이햇 페달'], ['F', '스네어'], ['D', '림샷'], ['J', '하이햇'], ['K', '오픈 하이햇'], ['U', '크래시'], ['I', '라이드'], ['E', '하이탐'], ['R', '미드탐'], ['T', '플로어탐']];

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

/**
 * 탭 싱크: 1박부터 4분음표(복합박자는 점4분)로 두드린 시각들 → 박 길이 T와 1박 시각 a.
 * 한 번 찍는 것보다 여러 번의 평균(최소제곱 직선)이라 손 오차가 줄어듦. 중간에 한 박 빼먹어도 번호를 맞춰 줌.
 * 반환: { T 초, a 1박 시각, bpm, err 흔들림(초, RMS) } 또는 null
 */
export function fitBeats(ts) {
  if (ts.length < 4) return null;
  const gaps = [];
  for (let i = 1; i < ts.length; i++) gaps.push(ts[i] - ts[i - 1]);
  const T0 = [...gaps].sort((x, y) => x - y)[Math.floor(gaps.length / 2)]; // 중앙값: 튀는 값에 강함
  if (!(T0 > 0.15 && T0 < 2.5)) return null;
  const idx = ts.map(t => Math.round((t - ts[0]) / T0));
  const n = ts.length, mi = idx.reduce((s, x) => s + x, 0) / n, mt = ts.reduce((s, x) => s + x, 0) / n;
  let sxy = 0, sxx = 0;
  for (let i = 0; i < n; i++) { sxy += (idx[i] - mi) * (ts[i] - mt); sxx += (idx[i] - mi) ** 2; }
  if (!sxx) return null;
  const T = sxy / sxx, a = mt - T * mi;
  const err = Math.sqrt(ts.reduce((s, t, i) => s + (t - (a + T * idx[i])) ** 2, 0) / n);
  return { T, a, bpm: 60 / T, err };
}
