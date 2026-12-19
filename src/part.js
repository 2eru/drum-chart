// 파트 추가의 순수 로직 — DOM 없음, 테스트 대상
//
// + 버튼으로 파트를 추가할 때:
// - 기존 파트 이름이면 그 파트(가장 최근에 나온 것)를 통째로 복사할 수 있음
// - 아니면 첫 마디(파트 이름 붙음) + 나머지는 % 로 채움 — 프로 차트처럼 첫 마디에 그루브만 찍으면 됨
// - 곡이 아직 이름 없는 빈 마디뿐이면(새 곡) 그 빈 마디들을 지우고 그 자리에 넣음

import { blankMeasure } from './data.js';
import { parts } from './notation.js';

export const MAXN = 64;

const empty = m => !m.mode && !m.sec && !m.cue && m.b.every(b => Object.values(b.n).every(a => a.every(v => !v)));

/** 이름이 name인 파트 중 마지막 것 (없으면 null) */
export function findPart(song, name) {
  const ps = parts(song).filter(p => song.m[p.start].sec && p.name === name.trim());
  return ps.length ? ps[ps.length - 1] : null;
}

/**
 * after 마디 뒤에 파트를 끼워 넣음. opt = { name, n, copy }
 * copy가 true이고 같은 이름 파트가 있으면 그걸 복사(n 무시), 아니면 n마디를 첫 마디 + % 로.
 * 반환: { start, n, copied, replaced } — start는 새 파트 첫 마디
 */
export function addPart(song, after, opt) {
  const name = (opt.name || '').trim();
  let replaced = 0;
  if (song.m.every(empty)) { replaced = song.m.length; song.m = []; after = -1; }
  const src = opt.copy ? findPart(song, name) : null;
  let ms;
  if (src) {
    ms = JSON.parse(JSON.stringify(song.m.slice(src.start, src.end + 1)));
    ms.forEach(m => { m.nav = ''; }); // Segno·D.S. 같은 진행 기호가 두 개 생기면 재생 순서가 꼬임
  } else {
    const n = Math.max(1, Math.min(MAXN, Math.round(+opt.n) || 1));
    ms = Array.from({ length: n }, (_, i) => { const m = blankMeasure(song.ts); if (i) m.mode = 'sim'; return m; });
  }
  ms[0].sec = name;
  const start = Math.max(0, Math.min(song.m.length, after + 1));
  // 맨 앞에 넣을 때 원래 첫 파트가 이름이 없으면 새 파트에 합쳐져 버리니 '처음'이라고 이름을 붙여 둠
  if (start === 0 && song.m.length && !song.m[0].sec) song.m[0].sec = '처음';
  song.m.splice(start, 0, ...ms);
  return { start, n: ms.length, copied: !!src, replaced };
}

/** 이름이 같은 파트(이름 붙은 것만) 개수 */
export const sameName = (song, name) => parts(song).filter(p => song.m[p.start].sec && p.name === name).length;

/**
 * 파트 이름 바꾸기. start = 파트 첫 마디. all이면 원래 이름과 같은 파트를 전부 바꿈.
 * 빈 이름이면 앞 파트에 합쳐짐(파트 표시 지우기). 반환: 바뀐 파트 수
 */
export function renamePart(song, start, name, all) {
  const old = song.m[start].sec, nn = (name || '').trim();
  const targets = all && old ? parts(song).filter(p => song.m[p.start].sec === old).map(p => p.start) : [start];
  targets.forEach(i => { song.m[i].sec = nn; });
  return targets.length;
}

/** 파트 통째로 삭제 (곡에 마디가 하나도 안 남으면 빈 마디 하나). 반환: 지운 마디 수 */
export function deletePart(song, start) {
  const p = parts(song).find(q => q.start === start);
  const n = p.end - p.start + 1;
  song.m.splice(p.start, n);
  if (!song.m.length) song.m.push(blankMeasure(song.ts));
  return n;
}

/**
 * 파트 마디 수 바꾸기 (1~64). 늘리면 파트 끝에 % 마디를 붙이고, 줄이면 파트 끝에서부터 지움.
 * 반환: 바뀐 마디 수(+ 늘림, − 줄임)
 */
export function resizePart(song, start, n) {
  const p = parts(song).find(q => q.start === start), cur = p.end - p.start + 1;
  const want = Math.max(1, Math.min(MAXN, Math.round(+n) || 1)), d = want - cur;
  if (d > 0) song.m.splice(p.end + 1, 0, ...Array.from({ length: d }, () => { const m = blankMeasure(song.ts); m.mode = 'sim'; return m; }));
  else if (d < 0) song.m.splice(p.start + want, -d);
  return d;
}
