import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rep, chunks, noteValue, playOrder, sourceMeasure } from '../src/notation.js';
import { META } from '../src/data.js';

test('음표로 쓸 수 있는 길이', () => {
  assert.deepEqual(rep(4), { base: 4, dots: 0 });
  assert.deepEqual(rep(3), { base: 2, dots: 1 });   // 점음표
  assert.deepEqual(rep(12), { base: 8, dots: 1 });
  assert.equal(rep(5), null);
  assert.equal(rep(7), null);
});

test('못 쓰는 길이는 쪼갬', () => {
  assert.deepEqual(chunks(5), [4, 1]);
  assert.deepEqual(chunks(7), [6, 1]);
  assert.deepEqual(chunks(11), [8, 3]);
});

test('음표 종류 (빔 수·점)', () => {
  assert.deepEqual(noteValue(1, 4, 0), { beams: 2, dots: 0 }); // 16분
  assert.deepEqual(noteValue(3, 4, 0), { beams: 1, dots: 1 }); // 점8분
  assert.deepEqual(noteValue(4, 4, 0), { beams: 0, dots: 0 }); // 4분
  assert.deepEqual(noteValue(1, 8, 0), { beams: 3, dots: 0 }); // 32분
  assert.deepEqual(noteValue(3, 3, 0), { beams: 0, dots: 0 }); // 셋잇단 한 박 = 4분 (점 아님)
  assert.deepEqual(noteValue(2, 3, 0), { beams: 0, dots: 0 }); // 셋잇단 안의 4분
  assert.deepEqual(noteValue(3, 3, 1), { beams: 0, dots: 1 }); // 6/8 한 박 = 점4분
  assert.deepEqual(noteValue(12, 12, 1), { beams: 0, dots: 1 });
});

const M = o => ({ ...META, b: [], ...o });
const song = (m, range = 'all') => ({ range, m });

test('반복 기호', () => {
  assert.deepEqual(playOrder(song([M({ rs: 1 }), M({ re: 1 }), M()]), 0), [0, 1, 0, 1, 2]);
  assert.deepEqual(playOrder(song([M(), M({ re: 1, rc: 3 }), M()]), 0), [0, 1, 0, 1, 0, 1, 2]);
  // :| 다음 반복은 앞 반복 끝 다음부터
  assert.deepEqual(playOrder(song([M({ re: 1 }), M(), M({ re: 1 })]), 0), [0, 0, 1, 2, 1, 2]);
});

test('D.S. al Fine: 돌아간 뒤엔 반복 건너뜀', () => {
  const s = song([M(), M({ nav: 'segno', rs: 1 }), M({ re: 1, nav: 'fine' }), M({ nav: 'dsf' })]);
  assert.deepEqual(playOrder(s, 0), [0, 1, 2, 1, 2, 3, 1, 2]);
});

test('D.C. al Coda', () => {
  const s = song([M(), M({ nav: 'tocoda' }), M({ nav: 'dcc' }), M({ nav: 'coda' })]);
  assert.deepEqual(playOrder(s, 0), [0, 1, 2, 0, 1, 3]);
});

test('선택 마디만 재생', () => {
  assert.deepEqual(playOrder(song([M(), M(), M()], 'sel'), 1), [1]);
});

test('% 마디는 앞의 노트 마디를 연주', () => {
  const a = M(), s = song([a, M({ mode: 'sim' }), M({ mode: 'sl' })]);
  assert.equal(sourceMeasure(s, 2), a);
  assert.equal(sourceMeasure(song([M({ mode: 'sim' })]), 0), null);
});

import { parts, partOf } from '../src/notation.js';

test('파트 나누기: 이름 붙은 마디부터 다음 이름 전까지', () => {
  const s = { m: [M({ sec: 'Intro' }), M(), M({ sec: 'A' }), M(), M(), M({ sec: 'A' }), M()] };
  assert.deepEqual(parts(s), [
    { name: 'Intro', start: 0, end: 1, n: 1 },
    { name: 'A', start: 2, end: 4, n: 1 },
    { name: 'A', start: 5, end: 6, n: 2 },
  ]);
  assert.equal(partOf(parts(s), 4), 1);
});

test('파트: 첫 마디에 이름이 없으면 "처음", 이름이 하나도 없으면 전체가 한 파트', () => {
  assert.deepEqual(parts({ m: [M(), M({ sec: 'B' })] }).map(p => p.name), ['처음', 'B']);
  assert.deepEqual(parts({ m: [M(), M(), M()] }), [{ name: '처음', start: 0, end: 2, n: 1 }]);
});

test('재생 범위: 선택 마디부터 / 처음부터 / 선택 범위만', () => {
  const m = () => ({ rs: 0, re: 0, rc: 2, nav: '' });
  const s = { range: 'from', m: [m(), m(), m(), m()] };
  s.m[1].rs = 1; s.m[2].re = 1; // 1 |: 2 3 :| 4
  assert.deepEqual(playOrder(s, 0), [0, 1, 2, 1, 2, 3]);
  assert.deepEqual(playOrder(s, 2), [2, 1, 2, 3]);
  s.range = 'start'; assert.deepEqual(playOrder(s, 2), [0, 1, 2, 1, 2, 3]);
  s.range = 'sel'; assert.deepEqual(playOrder(s, 1, 3), [1, 2, 3]);
  assert.deepEqual(playOrder(s, 2), [2]);
});
