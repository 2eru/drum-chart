// 메트로놈 클릭 설정 — DOM 없음, 테스트 대상
// 곡마다 저장: song.click = { acc: [박마다 세기], sub: 박당 클릭 수, snd, vol }
// 세기: 3 강, 2 보통, 1 약, 0 무음. 박을 누를 때마다 강 → 보통 → 약 → 무음 → 강
import { TS } from './data.js';

export const SNDS = [{ id: 'beep', l: '삑' }, { id: 'wood', l: '우드블록' }, { id: 'tick', l: '틱' }];
const beatsOf = ts => (TS[ts] || TS['4/4']).n;
const compound = ts => !!(TS[ts] || TS['4/4']).c;
/** 분할 선택지: 단순박자 없음·8분·셋잇단·16분, 복합박자(6/8 등) 없음·8분(3)·16분(6) */
export const subsOf = ts => (compound(ts) ? [{ n: 1, l: '없음' }, { n: 3, l: '8분' }, { n: 6, l: '16분' }] : [{ n: 1, l: '없음' }, { n: 2, l: '8분' }, { n: 3, l: '셋잇단' }, { n: 4, l: '16분' }]);

export const defClick = ts => ({ acc: Array.from({ length: beatsOf(ts) }, (_, i) => (i ? 2 : 3)), sub: 1, snd: 'beep', vol: 0.8 });

/** 저장된 값 정리: 박 수가 바뀌었으면 강조 패턴을 늘리거나 자르고, 분할은 박자 종류에 맞게 */
export function normClick(c, ts) {
  const d = defClick(ts), o = c && typeof c === 'object' ? c : {};
  const acc = Array.isArray(o.acc) ? o.acc.map(v => (Number.isInteger(+v) && v >= 0 && v <= 3 ? +v : 2)) : d.acc;
  const n = beatsOf(ts);
  return {
    acc: Array.from({ length: n }, (_, i) => (i < acc.length ? acc[i] : d.acc[i])),
    sub: subsOf(ts).some(s => s.n === o.sub) ? o.sub : 1,
    snd: SNDS.some(s => s.id === o.snd) ? o.snd : 'beep',
    vol: Number.isFinite(+o.vol) && o.vol !== null ? Math.max(0, Math.min(1, +o.vol)) : d.vol,
  };
}

export const cycle = v => (v + 3) % 4; // 3→2→1→0→3

/** 한 박 안의 클릭들: [{ j: 분할 위치, lvl }] — 박 첫 클릭은 그 박 세기, 나머지는 작은 분할 클릭(0.5). 무음 박은 첫 클릭만 빠짐 */
export function beatClicks(c, b) {
  const out = [], lvl = c.acc[b % c.acc.length];
  for (let j = 0; j < c.sub; j++) { const l = j ? 0.5 : lvl; if (l) out.push({ j, lvl: l }); }
  return out;
}
