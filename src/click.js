// 메트로놈 클릭 설정 — DOM 없음, 테스트 대상
// 곡마다 저장: song.click = { ts: 메트로놈 박자('' = 곡 박자 따름), acc: [박마다 세기], sub: 박 안 쪼개기 모양, snd, vol }
// 세기: 3 강, 2 보통, 1 약, 0 무음. 박을 누를 때마다 강 → 보통 → 약 → 무음 → 강
//
// 박자 규칙(일반 메트로놈 앱과 같게): 위 숫자 = 한 마디에 클릭하는 박 수, 아래 숫자 = 한 박의 음표.
//   x/4 는 4분음표마다, 6/8·12/8 은 8분음표마다 클릭(6개·12개)하고 3개씩 묶어 1·4(·7·10)박에 힘을 줌.
//   BPM은 악보와 같은 뜻: x/4 는 4분음표 기준, 6/8·12/8 은 점4분음표(8분 3개) 기준.
//   그래서 u = 클릭 한 번의 길이를 BPM 박 단위로 적은 것 (x/4: 1, x/8: 1/3)

export const SNDS = [{ id: 'beep', l: '삑' }, { id: 'wood', l: '우드블록' }, { id: 'tick', l: '틱' }];
// (data.js가 이 파일을 불러오므로 data.js의 TS를 거꾸로 불러오지 않고 직접 적음 — 불러오는 순서 문제 방지)
export const METERS = {
  '2/4': { n: 2, u: 1 }, '3/4': { n: 3, u: 1 }, '4/4': { n: 4, u: 1 }, '5/4': { n: 5, u: 1 },
  '6/8': { n: 6, u: 1 / 3, g: 3 }, '12/8': { n: 12, u: 1 / 3, g: 3 },
};
export const METER_ORDER = ['2/4', '3/4', '4/4', '5/4', '6/8', '12/8'];
const meterOf = ts => METERS[ts] || METERS['4/4'];
/** 실제로 쓸 박자: 메트로놈 박자를 따로 정했으면 그것, 아니면 곡 박자 */
export const effTs = (c, songTs) => (c && METERS[c.ts] ? c.ts : songTs);

// 한 박 안을 어떻게 쪼개 칠지 (at = 박 안 위치 0~1). 앱 오른쪽 아래 음표 버튼
export const SUBS = [
  { id: 'q', l: '박만', at: [0] },
  { id: 'e', l: '8분', at: [0, 1 / 2] },
  { id: 't', l: '셋잇단', at: [0, 1 / 3, 2 / 3] },
  { id: 'sh', l: '셔플', at: [0, 2 / 3] },
  { id: 's', l: '16분', at: [0, 1 / 4, 2 / 4, 3 / 4] },
  { id: 'ds', l: '점8분+16분', at: [0, 3 / 4] },
];
/** 고를 수 있는 쪼개기: x/4는 전부, 6/8·12/8은 한 박이 8분음표라 박만·둘로(16분) */
export const subsOf = ts => (meterOf(ts).u === 1 ? SUBS : SUBS.filter(s => s.id === 'q' || s.id === 'e'));
const OLD_SUB = { 1: 'q', 2: 'e', 3: 't', 4: 's', 6: 'e' }; // 예전 저장값(박당 클릭 수)

/** 기본 강조: x/4는 1박만 강, 6/8·12/8은 1박 강 + 묶음 첫 박(4·7·10) 보통 + 나머지 약 */
export function defAcc(ts) {
  const m = meterOf(ts);
  return Array.from({ length: m.n }, (_, i) => (i === 0 ? 3 : m.g ? (i % m.g ? 1 : 2) : 2));
}
export const defClick = ts => ({ ts: '', acc: defAcc(ts), sub: 'q', snd: 'beep', vol: 1 });

/**
 * 저장된 값 정리: 박 수가 다르면 그 박자의 기본 강조로, 쪼개기는 박자에 맞는 것만.
 * songTs = 곡 박자. forSong이면 메트로놈 박자를 무시하고 곡 박자로 맞춤(악보 재생·따라가기·카운트인용)
 */
export function normClick(c, songTs, forSong) {
  const o = c && typeof c === 'object' ? c : {}, own = !forSong && METERS[o.ts] ? o.ts : '';
  const ts = own || songTs, n = meterOf(ts).n;
  const acc = Array.isArray(o.acc) && o.acc.length === n ? o.acc.map(v => (Number.isInteger(+v) && v >= 0 && v <= 3 ? +v : 2)) : defAcc(ts);
  const sub = OLD_SUB[o.sub] || o.sub;
  return {
    ts: own, acc,
    sub: subsOf(ts).some(s => s.id === sub) ? sub : 'q',
    snd: SNDS.some(s => s.id === o.snd) ? o.snd : 'beep',
    vol: Number.isFinite(+o.vol) && o.vol !== null ? Math.max(0, Math.min(1.5, +o.vol)) : 1, // 0~150%
  };
}

export const cycle = v => (v + 3) % 4; // 3→2→1→0→3

/**
 * 한 마디의 클릭 계획: [{ at: 마디 안 위치(BPM 박 단위), lvl, k: 몇 번째 박(쪼갠 클릭은 null) }], len = 마디 길이.
 * 박의 첫 클릭은 그 박 세기(무음이면 빠짐), 쪼갠 클릭은 작게(0.5)
 */
export function barClicks(c, ts) {
  const m = meterOf(effTs(c, ts)), sub = (SUBS.find(s => s.id === c.sub) || SUBS[0]).at, out = [];
  for (let k = 0; k < m.n; k++) {
    sub.forEach((a, i) => {
      const lvl = i ? 0.5 : c.acc[k];
      if (lvl) out.push({ at: (k + a) * m.u, lvl, k: i ? null : k });
    });
  }
  return { list: out, len: m.n * m.u, n: m.n, u: m.u };
}
