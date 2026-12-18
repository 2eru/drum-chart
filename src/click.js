// 메트로놈 클릭 설정 — DOM 없음, 테스트 대상
// 곡마다 저장: song.click = { ts: 메트로놈 박자('' = 곡 박자 따름), acc: [박마다 세기], sub: 박당 클릭 수, snd, vol }
// 세기: 3 강, 2 보통, 1 약, 0 무음. 박을 누를 때마다 강 → 보통 → 약 → 무음 → 강

export const SNDS = [{ id: 'beep', l: '삑' }, { id: 'wood', l: '우드블록' }, { id: 'tick', l: '틱' }];
// 메트로놈 박자: 악보 박자에 5/4를 더함. n = 클릭하는 박 수, c = 복합박자(6/8처럼 점4분이 한 박)
// (data.js가 이 파일을 불러오므로 data.js의 TS를 거꾸로 불러오지 않고 직접 적음 — 불러오는 순서 문제 방지)
export const METERS = { '2/4': { n: 2, c: 0 }, '3/4': { n: 3, c: 0 }, '4/4': { n: 4, c: 0 }, '5/4': { n: 5, c: 0 }, '6/8': { n: 2, c: 1 }, '12/8': { n: 4, c: 1 } };
export const METER_ORDER = ['2/4', '3/4', '4/4', '5/4', '6/8', '12/8'];
const beatsOf = ts => (METERS[ts] || METERS['4/4']).n;
const compound = ts => !!(METERS[ts] || METERS['4/4']).c;
/** 실제로 쓸 박자: 메트로놈 박자를 따로 정했으면 그것, 아니면 곡 박자 */
export const effTs = (c, songTs) => (c && METERS[c.ts] ? c.ts : songTs);
/** 분할 선택지: 단순박자 없음·8분·셋잇단·16분, 복합박자(6/8 등) 없음·8분(3)·16분(6) */
export const subsOf = ts => (compound(ts) ? [{ n: 1, l: '없음' }, { n: 3, l: '8분' }, { n: 6, l: '16분' }] : [{ n: 1, l: '없음' }, { n: 2, l: '8분' }, { n: 3, l: '셋잇단' }, { n: 4, l: '16분' }]);

export const defClick = ts => ({ ts: '', acc: Array.from({ length: beatsOf(ts) }, (_, i) => (i ? 2 : 3)), sub: 1, snd: 'beep', vol: 0.8 });

/**
 * 저장된 값 정리: 박 수가 바뀌었으면 강조 패턴을 늘리거나 자르고, 분할은 박자 종류에 맞게.
 * songTs = 곡 박자. forSong이면 메트로놈 박자를 무시하고 곡 박자로 맞춤(악보 재생·따라가기·카운트인용)
 */
export function normClick(c, songTs, forSong) {
  const o = c && typeof c === 'object' ? c : {}, own = !forSong && METERS[o.ts] ? o.ts : '';
  const ts = own || songTs, d = defClick(ts);
  const acc = Array.isArray(o.acc) ? o.acc.map(v => (Number.isInteger(+v) && v >= 0 && v <= 3 ? +v : 2)) : d.acc;
  const n = beatsOf(ts);
  return {
    ts: own,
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
