import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defClick, normClick, cycle, beatClicks, subsOf } from '../src/click.js';

test('기본: 1박만 강', () => {
  assert.deepEqual(defClick('4/4').acc, [3, 2, 2, 2]);
  assert.deepEqual(defClick('6/8').acc, [3, 2]);
});

test('박자가 바뀌면 강조 패턴을 맞추고 분할도 박자 종류에 맞춤', () => {
  const c = normClick({ acc: [3, 0, 3, 0], sub: 4, snd: 'wood', vol: 0.5 }, '3/4');
  assert.deepEqual(c, { ts: '', acc: [3, 0, 3], sub: 4, snd: 'wood', vol: 0.5 });
  assert.equal(normClick({ sub: 4 }, '6/8').sub, 1); // 6/8엔 4분할이 없음
  assert.deepEqual(normClick({ acc: [3] }, '4/4').acc, [3, 2, 2, 2]);
  assert.deepEqual(normClick(null, '2/4'), defClick('2/4'));
  assert.deepEqual(subsOf('12/8').map(s => s.n), [1, 3, 6]);
});

test('누를 때마다 강 → 보통 → 약 → 무음 → 강', () => {
  assert.deepEqual([3, 2, 1, 0].map(cycle), [2, 1, 0, 3]);
});

test('한 박의 클릭: 분할과 무음 박', () => {
  const c = { acc: [3, 0, 2, 1], sub: 2 };
  assert.deepEqual(beatClicks(c, 0), [{ j: 0, lvl: 3 }, { j: 1, lvl: 0.5 }]);
  assert.deepEqual(beatClicks(c, 1), [{ j: 1, lvl: 0.5 }]);
  assert.deepEqual(beatClicks({ acc: [3, 0], sub: 1 }, 1), []);
});

test('메트로놈 박자를 따로 정하면 그 박 수로, 악보 재생용은 곡 박자로', async () => {
  const { effTs } = await import('../src/click.js');
  const c = normClick({ ts: '5/4', acc: [3, 2, 2, 3, 2] }, '4/4');
  assert.equal(c.acc.length, 5); assert.equal(effTs(c, '4/4'), '5/4');
  assert.deepEqual(normClick(c, '4/4', true).acc, [3, 2, 2, 3]);
  assert.equal(normClick({ ts: '9/9' }, '3/4').acc.length, 3);
  assert.equal(normClick({ ts: '6/8', sub: 3 }, '4/4').sub, 3);
});
