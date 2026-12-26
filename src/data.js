// 악보 데이터 모델: 악기·박자·프리셋 정의와 악보 생성·검증·변환 (DOM 없음, 테스트 가능)
import { normClick } from './click.js';

export const INST = [
  { id: 'cr', name: '크래시', pos: -2, x: 1, v: 1 },
  { id: 'rd', name: '라이드', pos: 0, x: 1, v: 1 },
  { id: 'hh', name: '하이햇', pos: -1, x: 1, v: 1 },
  { id: 'ho', name: '오픈 하이햇', pos: -1, x: 1, v: 1, open: 1 },
  { id: 't1', name: '하이탐', pos: 1, v: 1 },
  { id: 't2', name: '미드탐', pos: 2, v: 1 },
  { id: 'sn', name: '스네어', pos: 3, v: 1 },
  { id: 'rs', name: '림샷', pos: 3, x: 1, v: 1 }, // 스네어 자리에 x 머리
  { id: 'ft', name: '플로어탐', pos: 5, v: 1 },
  { id: 'bd', name: '베이스드럼', pos: 7, v: 2 },
  { id: 'hf', name: '하이햇 페달', pos: 9, x: 1, v: 2 },
];

// n: 박 수, c: 1이면 복합박자(점4분 = 1박)
export const TS = {
  '2/4': { n: 2, c: 0 }, '3/4': { n: 3, c: 0 }, '4/4': { n: 4, c: 0 },
  '6/8': { n: 2, c: 1 }, '12/8': { n: 4, c: 1 },
};

// 박 하나를 몇 칸으로 나눌지 (c=0 단순박자, c=1 복합박자)
export const DIVS = [
  [{ d: 2, l: '8분' }, { d: 4, l: '16분' }, { d: 3, l: '셋잇단' }, { d: 6, l: '6연음' }, { d: 8, l: '32분' }],
  [{ d: 3, l: '8분' }, { d: 6, l: '16분' }, { d: 12, l: '32분' }],
];

// 한 칸이 빔 몇 개짜리 음표인지
export const BASE = { 0: { 2: 1, 3: 1, 4: 2, 6: 2, 8: 3 }, 1: { 3: 1, 6: 2, 12: 3 } };

// 노트 값 = 세기(1 일반, 2 악센트, 3 고스트) | 장식음 << 2 (1 플램, 2 드래그, 3 버즈)
export const VEL = [0, 0.68, 1, 0.22];
export const CH = { '.': 0, x: 1, A: 2, g: 3, f: 5, F: 6, d: 9, D: 10, z: 13, Z: 14 };

export const DYN = ['', 'pp', 'p', 'mp', 'mf', 'f', 'ff', 'sfz', 'fp'];
export const NAV = [['', '없음'], ['segno', '𝄋 Segno'], ['coda', '⊕ Coda'], ['tocoda', 'To Coda ⊕'],
  ['dsc', 'D.S. al Coda'], ['dsf', 'D.S. al Fine'], ['dcc', 'D.C. al Coda'], ['dcf', 'D.C. al Fine'], ['fine', 'Fine']];
export const NAVT = { tocoda: 'To Coda', dsc: 'D.S. al Coda', dsf: 'D.S. al Fine', dcc: 'D.C. al Coda', dcf: 'D.C. al Fine', fine: 'Fine' };

// 마디에 붙는 표기(반복, 섹션, 메모, 셈여림, 진행 기호, %·슬래시)
export const META = { rs: 0, re: 0, rc: 2, sec: '', cue: '', cb: 0, dyn: '', hp: '', nav: '', mode: '', br: 0, ts: '' }; // ts: 이 마디만 다른 박자('' = 곡 박자)

/** 마디의 실제 박자: 이 마디만 정한 박자(곡과 같은 종류 — x/4끼리, x/8끼리)가 있으면 그것, 아니면 곡 박자 */
export const tsOf = (song, m) => (m && m.ts && TS[m.ts] && TS[m.ts].c === TS[song.ts].c ? m.ts : song.ts);
// 한 줄 마디 수 (악보 줄 나누기, PC 기준. 폰은 최대 4마디로 자동). 'auto'는 화면 폭에 맞춤
export const MPL = [2, 4, 8, 'auto'];

export const PRE = [
  { k: '8비트', c: 0, d: 4, p: { hh: 'x.x.x.x.x.x.x.x.', sn: '....x.......x...', bd: 'x.......x.x.....' } },
  { k: '16비트 하이햇', c: 0, d: 4, p: { hh: 'AxxxAxxxAxxxAxxx', sn: '....x.......x...', bd: 'x.....x...x.....' } },
  { k: '고스트 그루브', c: 0, d: 4, p: { hh: 'x.x.x.x.x.x.x.x.', sn: '.g..A..g.g..A..g', bd: 'x..x..x...x..x..' } },
  { k: '오픈 하이햇', c: 0, d: 4, p: { hh: 'x.x.x.x.x.x.x...', ho: '..............x.', sn: '....x.......x...', bd: 'x.......x.x.....' } },
  { k: '플램·드래그 그루브', c: 0, d: 4, p: { hh: 'x.x.x.x.x.x.x.x.', sn: '....F.....d.F...', bd: 'x.......x.x.....' } },
  { k: '하프타임', c: 0, d: 4, p: { hh: 'x.x.x.x.x.x.x.x.', sn: '........A.......', bd: 'x.....x...x....x' } },
  { k: '라이드 + 페달', c: 0, d: 4, p: { rd: 'x.xxx.xxx.xxx.xx', sn: '....x.......x...', bd: 'x.......x.......', hf: '....x.......x...' } },
  { k: '셔플', c: 0, d: 3, p: { hh: 'x.xx.xx.xx.x', sn: '...x.....x..', bd: 'x.....x.....' } },
  { k: '하프타임 셔플', c: 0, d: 3, p: { hh: 'x.xx.xx.xx.x', sn: '..g..gA.g..g', bd: 'x.......x...' } },
  { k: '16분 필인', c: 0, d: 4, p: { sn: 'AxxxAxxx........', t1: '........xx......', t2: '..........xx....', ft: '............Axxx', bd: 'x...x...x...x...' } },
  { k: '셋잇단 필인', c: 0, d: 3, p: { sn: 'AxxAxx......', t1: '......xxx...', ft: '.........Axx', bd: 'x..x..x..x..' } },
  { k: '32분 스네어 필인', c: 0, d: [4, 4, 8, 8], p: { sn: 'AxxxAxxxAxxxxxxxAxxxxxxx', bd: 'x...x...x.......x.......' } },
  { k: '버즈 롤', c: 0, d: 4, p: { sn: 'Z...z...z...Z...', bd: 'x.......x.......' } },
  { k: '6/8 기본', c: 1, d: 3, p: { hh: 'xxxxxx', sn: '...x..', bd: 'x.....' } },
  { k: '6/8 16분 하이햇', c: 1, d: 6, p: { hh: 'AxxxxxAxxxxx', sn: '......A.....', bd: 'x...x.......' } },
  { k: '6/8 탐 필인', c: 1, d: 3, p: { sn: 'Axx...', t1: '...x..', t2: '....x.', ft: '.....A', bd: 'x..x..' } },
  { k: '6/8 32분 필인', c: 1, d: [6, 12], p: { sn: 'AxxxxxAxxxxxxxxxxxx', bd: 'x.....x...........' } },
];

export const defD = c => (c ? 3 : 4);
export const blankBeat = d => ({ d, n: Object.fromEntries(INST.map(i => [i.id, Array(d).fill(0)])) });
export const blankMeasure = ts => ({ ...META, b: Array.from({ length: TS[ts].n }, () => blankBeat(defD(TS[ts].c))) });
export const metaOf = m => Object.fromEntries(Object.keys(META).map(k => [k, m ? m[k] : META[k]]));
export const preK = k => PRE.find(p => p.k === k);
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

/** 프리셋 → 마디. keep이 있으면 그 마디의 표기(섹션·반복 등)는 유지 */
export function fromPre(P, ts, keep) {
  const t = TS[ts];
  const ds = Array.from({ length: t.n }, (_, bi) => (Array.isArray(P.d) ? P.d[bi % P.d.length] : P.d));
  const m = { ...metaOf(keep), mode: '', b: ds.map(blankBeat) };
  for (const id in P.p) {
    const s = P.p[id];
    let q = 0;
    ds.forEach((d, bi) => { for (let p = 0; p < d; p++, q++) m.b[bi].n[id][p] = CH[s[q % s.length]] || 0; });
  }
  return m;
}

export function newSong(bpm = 100) {
  return { v: 2, title: '', feel: '', artist: '', memo: '', bpm, ts: '4/4', loop: true, metro: false, range: 'from', mpl: 8,
    m: [0, 1, 2, 3].map(() => blankMeasure('4/4')) };
}

export function sample() {
  const ts = '4/4', P = k => fromPre(preK(k), ts);
  const a = P('8비트'), b = P('플램·드래그 그루브'), c = P('8비트'), d = P('32분 스네어 필인'), e = P('셔플'), f = P('셋잇단 필인');
  a.b[0].n.cr[0] = 2; a.b[0].n.hh[0] = 0;
  Object.assign(a, { rs: 1, sec: 'Verse', cue: 'Groove', dyn: 'mf' });
  Object.assign(b, { cue: '플램 살짝', cb: 1 });
  c.mode = 'sim';
  Object.assign(d, { re: 1, cue: 'Fill', cb: 2, hp: '<' });
  Object.assign(e, { sec: 'Chorus', cue: 'Shuffle feel', dyn: 'f', nav: 'segno' });
  Object.assign(f, { cue: 'Build', nav: 'fine' });
  return { v: 2, title: '샘플 그루브', feel: 'Medium Rock', artist: '', memo: '2절 끝나고 4마디 브레이크 → 코러스는 셔플 필로 전환',
    bpm: 96, ts, loop: true, metro: false, range: 'from', mpl: 8, m: [a, b, c, d, e, f] };
}

/** 첫 버전(16칸 고정) 저장 형식 → v2 */
export function migrate(o) {
  if (!o || typeof o !== 'object') return null;
  if (o.v === 2) return o;
  if (Array.isArray(o.measures)) {
    const n = o.beats === 3 ? 3 : 4;
    return { v: 2, title: o.title, bpm: o.bpm, ts: n + '/4', loop: o.loop, metro: o.metro, range: o.range,
      m: o.measures.map(mm => ({ ...META, b: Array.from({ length: n }, (_, bi) => ({ d: 4,
        n: Object.fromEntries(INST.map(i => [i.id, Array.from({ length: 4 }, (_, p) => +((mm[i.id] || [])[bi * 4 + p]) || 0)])) })) })) };
  }
  return null;
}

const str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');

/** 저장·공유 코드에서 읽은 값을 검증하고 정리. 못 읽으면 throw */
export function fix(o) {
  const id = o && typeof o.id === 'string' ? o.id.slice(0, 40) : undefined;
  o = migrate(o);
  if (!o || !TS[o.ts] || !Array.isArray(o.m) || !o.m.length) throw new Error('bad score');
  const T0 = TS[o.ts], ok = DIVS[T0.c].map(x => x.d);
  const m = o.m.slice(0, 999).map(x => { const mt = x && TS[x.ts] && TS[x.ts].c === T0.c && x.ts !== o.ts ? x.ts : '', t = TS[mt || o.ts]; return {
    ts: mt,
    rs: x && x.rs ? 1 : 0, re: x && x.re ? 1 : 0, br: x && x.br ? 1 : 0, rc: Math.min(8, Math.max(2, +(x && x.rc) || 2)),
    sec: str(x && x.sec, 24), cue: str(x && x.cue, 40), cb: Math.min(t.n - 1, Math.max(0, Math.floor(+(x && x.cb)) || 0)),
    dyn: x && DYN.includes(x.dyn) ? x.dyn : '', hp: x && (x.hp === '<' || x.hp === '>') ? x.hp : '',
    nav: x && NAV.some(z => z[0] === x.nav) ? x.nav : '', mode: x && (x.mode === 'sim' || x.mode === 'sl') ? x.mode : '',
    b: Array.from({ length: t.n }, (_, bi) => {
      const ob = x && Array.isArray(x.b) ? x.b[bi] : null, d = ob && ok.includes(+ob.d) ? +ob.d : defD(t.c);
      return { d, n: Object.fromEntries(INST.map(i => [i.id, Array.from({ length: d }, (_, p) => {
        const v = ob && ob.n && ob.n[i.id] ? +ob.n[i.id][p] : 0;
        return Number.isInteger(v) && v >= 0 && v < 16 ? v : 0;
      })])) };
    }),
  }; });
  const out = { v: 2, title: str(o.title, 60), bpm: Math.min(240, Math.max(30, Math.round(+o.bpm * 10) / 10 || 96)), ts: o.ts,
    loop: o.loop !== false, metro: !!o.metro, range: o.range === 'sel' || o.range === 'start' ? o.range : 'from', // 옛 'all'은 기본(선택 마디부터)으로
    feel: str(o.feel, 40), artist: str(o.artist, 60), memo: str(o.memo, 1000), mpl: MPL.includes(o.mpl) ? o.mpl : 8, m,
    click: normClick(o.click, o.ts) }; // 곡마다 클릭(메트로놈) 설정
  if (id) out.id = id;
  return out;
}

/** 박의 분할을 바꾸면서 노트를 가장 가까운 칸으로 옮김 */
export function convert(bt, nd) {
  const nb = blankBeat(nd);
  let moved = 0;
  INST.forEach(i => bt.n[i.id].forEach((v, p) => {
    if (!v) return;
    const t = p / bt.d, np = Math.round(t * nd);
    if (np >= nd || Math.abs(np / nd - t) > 1e-9) moved++;
    if (np < nd) nb.n[i.id][np] = Math.max(nb.n[i.id][np], v);
  }));
  return { b: nb, moved };
}

/** 박자 변경. 곡을 직접 바꾸고 옮겨지거나 빠진 노트 수를 돌려줌 */
export function changeTs(song, ts) {
  const nt = TS[ts], oc = TS[song.ts].c;
  let moved = 0, lost = 0;
  const map = d => (nt.c === oc ? d : nt.c ? (d <= 3 ? 3 : d <= 6 ? 6 : 12) : d === 12 ? 8 : d);
  song.m = song.m.map(m => {
    // 이 마디만 다른 박자: 새 곡 박자와 같은 종류면 그대로 두고(같아지면 지움), 종류가 바뀌면 곡 박자로
    const own = m.ts && TS[m.ts] && TS[m.ts].c === nt.c && m.ts !== ts ? m.ts : '', n = TS[own || ts].n;
    m.b.slice(n).forEach(bt => INST.forEach(i => { lost += bt.n[i.id].filter(Boolean).length; }));
    return { ...metaOf(m), ts: own, cb: Math.min(m.cb, n - 1), b: Array.from({ length: n }, (_, bi) => {
      const ob = m.b[bi];
      if (!ob) return blankBeat(defD(nt.c));
      const nd = map(ob.d);
      if (nd === ob.d) return ob;
      const r = convert(ob, nd);
      moved += r.moved;
      return r.b;
    }) };
  });
  song.ts = ts;
  return { moved, lost };
}

/**
 * 마디 하나의 박자만 바꾸기(같은 종류끼리: 4/4 곡의 2/4·3/4 마디 등). 박이 줄면 뒤 박을 지우고, 늘면 빈 박을 붙임.
 * 반환: 빠진 노트 수 (종류가 다른 박자면 아무것도 안 하고 -1)
 */
export function setMeasureTs(song, i, ts) {
  const m = song.m[i], st = TS[song.ts], nt = TS[ts];
  if (!m || !nt || nt.c !== st.c) return -1;
  let lost = 0;
  m.b.slice(nt.n).forEach(bt => INST.forEach(x => { lost += bt.n[x.id].filter(Boolean).length; }));
  m.b = Array.from({ length: nt.n }, (_, bi) => m.b[bi] || blankBeat(defD(nt.c)));
  m.ts = ts === song.ts ? '' : ts;
  m.cb = Math.min(m.cb, nt.n - 1);
  return lost;
}
