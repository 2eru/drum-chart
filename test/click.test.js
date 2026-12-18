import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defClick, normClick, cycle, barClicks, subsOf, effTs } from '../src/click.js';

const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ≠ ${b}`);

test('기본 강조: 4/4는 1박 강, 6/8은 6박에 1 강·4 보통, 12/8은 12박', () => {
  assert.deepEqual(defClick('4/4').acc, [3, 2, 2, 2]);
  assert.deepEqual(defClick('6/8').acc, [3, 1, 1, 2, 1, 1]);
  assert.equal(defClick('12/8').acc.length, 12);
  assert.deepEqual(defClick('12/8').acc.slice(6, 10), [2, 1, 1, 2]);
});

test('저장값 정리: 박 수가 다르면 그 박자 기본, 예전 숫자 분할도 읽음', () => {
  assert.deepEqual(normClick({ acc: [3, 0, 3, 0], sub: 4, snd: 'wood', vol: 0.5 }, '3/4'), { ts: '', acc: [3, 2, 2], sub: 's', snd: 'wood', vol: 0.5 });
  assert.deepEqual(normClick({ acc: [3, 0, 3, 0], sub: 2 }, '4/4').acc, [3, 0, 3, 0]);
  assert.equal(normClick({ sub: 't' }, '6/8').sub, 'q'); // 6/8은 한 박이 8분이라 셋잇단 없음
  assert.deepEqual(subsOf('12/8').map(s => s.id), ['q', 'e']);
  assert.deepEqual(normClick(null, '2/4'), defClick('2/4'));
});

test('메트로놈 박자를 따로 정하면 그 박 수로, 악보 재생용은 곡 박자로', () => {
  const c = normClick({ ts: '5/4', acc: [3, 2, 2, 3, 2] }, '4/4');
  assert.equal(c.acc.length, 5); assert.equal(effTs(c, '4/4'), '5/4');
  assert.deepEqual(normClick(c, '4/4', true).acc, [3, 2, 2, 2]);
  assert.equal(normClick({ ts: '9/9' }, '3/4').acc.length, 3);
});

test('누를 때마다 강 → 보통 → 약 → 무음 → 강', () => {
  assert.deepEqual([3, 2, 1, 0].map(cycle), [2, 1, 0, 3]);
});

test('마디 클릭 계획: 6/8은 8분마다(점4분 BPM의 1/3), 셔플·무음 박', () => {
  const p = barClicks(normClick(null, '6/8'), '6/8');
  assert.equal(p.list.length, 6); close(p.len, 2); close(p.list[3].at, 1);
  const q = barClicks({ ts: '', acc: [3, 0, 2, 1], sub: 'sh' }, '4/4');
  assert.deepEqual(q.list.map(x => x.lvl), [3, 0.5, 0.5, 2, 0.5, 1, 0.5]); // 2박은 무음이라 첫 클릭 빠짐
  close(q.list[1].at, 2 / 3);
  const d = barClicks({ ts: '', acc: [3, 2], sub: 'ds' }, '2/4');
  close(d.list[1].at, 0.75); close(d.list[3].at, 1.75);
});
