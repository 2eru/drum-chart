import { test } from 'node:test';
import assert from 'node:assert/strict';
import { score } from '../src/render.js';
import { newSong, blankMeasure, fix } from '../src/data.js';

// 마디별 줄 번호 (같은 top이면 같은 줄)
const lines = (song, W) => {
  const G = score(song, W).G, tops = [...new Set(G.map(g => g.top))];
  return G.map(g => tops.indexOf(g.top));
};
const song = (n, o = {}) => { const s = newSong(); s.m = Array.from({ length: n }, () => blankMeasure('4/4')); return Object.assign(s, o); };

test('기본: 한 줄 4마디', () => {
  assert.deepEqual(lines(song(9), 1240), [0, 0, 0, 0, 1, 1, 1, 1, 2]);
});

test('한 줄 8마디', () => {
  assert.deepEqual(lines(song(10, { mpl: 8 }), 1240), [0, 0, 0, 0, 0, 0, 0, 0, 1, 1]);
});

test('여기서 줄바꿈: 그 마디부터 새 줄, 세기도 새로', () => {
  const s = song(8);
  s.m[2].br = 1;
  assert.deepEqual(lines(s, 1240), [0, 0, 1, 1, 1, 1, 2, 2]);
});

test('화면이 좁으면 4마디가 안 들어가도 자동으로 넘김', () => {
  assert.deepEqual(lines(song(3), 360), [0, 1, 2]);
});

test('모자란 줄은 꽉 찬 줄과 같은 마디 폭', () => {
  const G = score(song(9), 1240).G;
  assert.ok(Math.abs(G[8].mw - G[5].mw) < 0.5); // 9번째 마디(혼자 있는 줄)도 둘째 줄 마디와 같은 폭
});

test('예전 곡은 한 줄 4마디, 잘못된 값도 4', () => {
  const s = newSong(); delete s.mpl;
  assert.equal(fix(s).mpl, 4);
  assert.equal(fix({ ...newSong(), mpl: 5 }).mpl, 4);
  assert.equal(fix({ ...newSong(), mpl: 'auto' }).mpl, 'auto');
});

test('분리 보기: 범위만 그리고, 다음 파트 미리보기는 따로 표시', () => {
  const s = song(8);
  const r = score(s, 1240, { only: [2, 4], ghost: [5, 5] });
  assert.deepEqual(Object.keys(r.G).map(Number), [2, 3, 4, 5]);
  assert.ok(r.inner.includes('다음 →'));
  assert.ok(r.inner.includes('opacity=".32"'));
});
