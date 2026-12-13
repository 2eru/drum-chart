import { test } from 'node:test';
import assert from 'node:assert/strict';
import { score } from '../src/render.js';
import { newSong, blankMeasure, fix, fromPre, preK } from '../src/data.js';

// 마디별 줄 번호 (같은 top이면 같은 줄)
const lines = (song, W) => {
  const G = score(song, W).G, tops = [...new Set(G.map(g => g.top))];
  return G.map(g => tops.indexOf(g.top));
};
const song = (n, o = {}) => { const s = newSong(); s.m = Array.from({ length: n }, () => blankMeasure('4/4')); return Object.assign(s, o); };

test('기본: 한 줄 8마디', () => {
  assert.deepEqual(lines(song(10), 1240), [0, 0, 0, 0, 0, 0, 0, 0, 1, 1]);
});

test('한 줄 4마디로 바꾸면 4마디씩', () => {
  assert.deepEqual(lines(song(9, { mpl: 4 }), 1240), [0, 0, 0, 0, 1, 1, 1, 1, 2]);
});

test('여기서 줄바꿈: 그 마디부터 새 줄, 세기도 새로', () => {
  const s = song(8, { mpl: 4 });
  s.m[2].br = 1;
  assert.deepEqual(lines(s, 1240), [0, 0, 1, 1, 1, 1, 2, 2]);
});

const dense = n => { const s = song(n); s.m = s.m.map(() => fromPre(preK('16비트 하이햇'), '4/4')); return s; };

test('폰: 16분이 빽빽한 마디는 한 줄에 하나, 단순한 마디는 둘', () => {
  assert.deepEqual(lines(dense(3), 360), [0, 1, 2]);
  assert.deepEqual(lines(song(4), 360), [0, 0, 1, 1]);
});

test('폰: 한 줄 8마디 설정이어도 최대 4마디', () => {
  const s = song(6); s.m.forEach(m => { m.mode = 'sim'; });
  assert.ok(Math.max(...lines(s, 520).reduce((a, l) => { a[l] = (a[l] || 0) + 1; return a; }, [])) <= 4);
});

test('% 마디는 좁고, 빽빽한 마디는 넓게', () => {
  const s = dense(2); s.m[1].mode = 'sim';
  const G = score(s, 1240).G;
  assert.ok(G[0].mw > G[1].mw * 2);
});

test('모자란 줄은 꽉 찬 줄과 같은 마디 폭', () => {
  const G = score(song(9), 1240).G;
  assert.ok(Math.abs(G[8].mw - G[5].mw) < 0.5); // 9번째 마디(혼자 있는 줄)도 둘째 줄 마디와 같은 폭
});

test('설정이 없거나 잘못된 값이면 한 줄 8마디', () => {
  const s = newSong(); delete s.mpl;
  assert.equal(fix(s).mpl, 8);
  assert.equal(fix({ ...newSong(), mpl: 5 }).mpl, 8);
  assert.equal(fix({ ...newSong(), mpl: 'auto' }).mpl, 'auto');
});

test('분리 보기: 범위만 그리고, 다음 파트 미리보기는 따로 표시', () => {
  const s = song(8);
  const r = score(s, 1240, { only: [2, 4], ghost: [5, 5] });
  assert.deepEqual(Object.keys(r.G).map(Number), [2, 3, 4, 5]);
  assert.ok(r.inner.includes('다음 →'));
  assert.ok(r.inner.includes('opacity=".32"'));
});
