import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildRange, locate, place } from '../src/record.js';
import { newSong, blankBeat } from '../src/data.js';

test('녹음 구간: 모자라면 마디를 붙임', () => {
  const s = newSong(); // 4마디
  const beats = buildRange(s, 3, 2);
  assert.equal(s.m.length, 5);
  assert.equal(beats.length, 8);
  assert.deepEqual(beats[4], { m: 4, b: 0, d: 4 });
});

const B = ds => ds.map((d, i) => ({ m: 0, b: i, d }));

test('16분 박에서 가장 가까운 칸', () => {
  const beats = B([4, 4]);
  assert.deepEqual(locate(0.26, beats), { i: 0, p: 1 });
  assert.deepEqual(locate(0.9, beats), { i: 1, p: 0 });  // 다음 박 첫 칸으로 반올림
  assert.deepEqual(locate(1.5, beats), { i: 1, p: 2 });
});

test('셋잇단 박은 3칸 기준', () => {
  assert.deepEqual(locate(0.62, B([3])), { i: 0, p: 2 });
  assert.deepEqual(locate(0.62, B([4])), { i: 0, p: 2 }); // 같은 시각이라도 16분이면 &
  assert.deepEqual(locate(0.4, B([3])), { i: 0, p: 1 });
});

test('구간 경계', () => {
  const beats = B([4, 4]);
  assert.deepEqual(locate(-0.1, beats), { i: 0, p: 0 }); // 살짝 이르면 첫 칸
  assert.equal(locate(-0.5, beats), null);
  assert.equal(locate(1.95, beats), null);              // 끝 넘김 → 버림
  assert.deepEqual(locate(1.95, beats, true), { i: 0, p: 0 }); // 반복 중이면 다음 바퀴 첫 박
  assert.equal(locate(2.6, beats, true), null);
});

test('합치기: 빈 칸엔 넣고, 있으면 악센트로만 올림', () => {
  const s = { m: [{ mode: 'sim', b: [blankBeat(4)] }] }, bt = { m: 0, b: 0 };
  place(s, bt, 0, 'sn', 1);
  assert.equal(s.m[0].b[0].n.sn[0], 1);
  assert.equal(s.m[0].mode, '');
  place(s, bt, 0, 'sn', 3);              // 고스트로 덮지 않음
  assert.equal(s.m[0].b[0].n.sn[0], 1);
  place(s, bt, 0, 'sn', 2);
  assert.equal(s.m[0].b[0].n.sn[0], 2);
  s.m[0].b[0].n.sn[1] = 1 | (1 << 2);    // 플램은 유지하고 악센트만
  place(s, bt, 1, 'sn', 2);
  assert.equal(s.m[0].b[0].n.sn[1], 2 | (1 << 2));
  place(s, bt, 2, 'hh', 1); place(s, bt, 2, 'ho', 1);
  assert.equal(s.m[0].b[0].n.hh[2], 0);
});

import { fitBeats } from '../src/record.js';

test('탭 싱크: 정확한 탭', () => {
  const r = fitBeats([10, 10.5, 11, 11.5, 12]);
  assert.ok(Math.abs(r.bpm - 120) < 1e-9);
  assert.ok(Math.abs(r.a - 10) < 1e-9);
});

test('탭 싱크: 손 흔들림은 평균으로 줄어듦', () => {
  const jit = [0.012, -0.015, 0.008, -0.01, 0.014, -0.006, 0.011, -0.013];
  const r = fitBeats(jit.map((j, i) => 3 + i * 0.5 + j));
  assert.ok(Math.abs(r.bpm - 120) < 1);
  assert.ok(Math.abs(r.a - 3) < 0.012);        // 첫 탭 오차(12ms)보다 작거나 같음
  assert.ok(r.err < 0.02);
});

test('탭 싱크: 한 박 빼먹어도 맞음', () => {
  const r = fitBeats([0, 0.5, 1.5, 2, 2.5, 3]); // 1.0 빠짐
  assert.ok(Math.abs(r.bpm - 120) < 1e-9);
  assert.ok(Math.abs(r.a) < 1e-9);
});

test('탭 싱크: 너무 적거나 이상하면 null', () => {
  assert.equal(fitBeats([0, 0.5, 1]), null);
  assert.equal(fitBeats([0, 5, 10, 15]), null);
});
