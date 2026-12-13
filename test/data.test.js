import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fix, convert, changeTs, blankBeat, sample, fromPre, preK, newSong } from '../src/data.js';

test('첫 버전(16칸) 저장본을 새 형식으로', () => {
  const old = { title: '옛곡', bpm: 90, beats: 4, measures: [{ sn: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0] }] };
  const s = fix(old);
  assert.equal(s.ts, '4/4');
  assert.equal(s.m[0].b.length, 4);
  assert.equal(s.m[0].b[1].n.sn[0], 1);
  assert.equal(s.m[0].b[3].n.sn[0], 1);
});

test('깨진 값은 정리하고, 못 읽으면 에러', () => {
  const s = fix({ v: 2, ts: '4/4', bpm: 9999, m: [{ dyn: 'zz', nav: 'nope', b: [{ d: 5, n: { sn: [99] } }] }] });
  assert.equal(s.bpm, 240);
  assert.equal(s.m[0].dyn, '');
  assert.equal(s.m[0].nav, '');
  assert.equal(s.m[0].b[0].d, 4);   // 허용 안 되는 분할 → 기본값
  assert.equal(s.m[0].b[0].n.sn[0], 0);
  assert.throws(() => fix({ v: 2, ts: '5/4', m: [{}] }));
  assert.throws(() => fix(null));
});

test('곡 id는 유지', () => {
  assert.equal(fix({ ...newSong(), id: 'abc' }).id, 'abc');
});

test('샘플과 프리셋은 검증을 통과', () => {
  assert.doesNotThrow(() => fix(sample()));
  const m = fromPre(preK('32분 스네어 필인'), '4/4');
  assert.deepEqual(m.b.map(b => b.d), [4, 4, 8, 8]);
});

test('분할 바꾸기: 16분 → 셋잇단', () => {
  const bt = blankBeat(4);
  bt.n.sn = [1, 0, 1, 1];
  const r = convert(bt, 3);
  assert.deepEqual(r.b.n.sn, [1, 0, 1]); // 0→0, 2→2(반올림), 3→3은 범위 밖
  assert.equal(r.moved, 2);
});

test('박자 바꾸기 4/4 → 3/4 는 넷째 박 노트를 셈', () => {
  const s = newSong();
  s.m[0].b[3].n.bd[0] = 1;
  const r = changeTs(s, '3/4');
  assert.equal(r.lost, 1);
  assert.equal(s.m[0].b.length, 3);
});

test('BPM은 소수 첫째 자리까지 (탭 싱크용)', () => {
  assert.equal(fix({ ...newSong(), bpm: 121.34 }).bpm, 121.3);
});
