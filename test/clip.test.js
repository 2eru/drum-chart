import { test } from 'node:test';
import assert from 'node:assert/strict';
import { copyMeasures, pasteOver, pasteInsert, readClip } from '../src/clip.js';
import { newSong, fromPre, preK } from '../src/data.js';

const groove = () => { const m = fromPre(preK('8비트'), '4/4'); m.sec = 'Verse'; m.dyn = 'mf'; return m; };

test('복사: 노트와 %표시만, 표기는 빠짐', () => {
  const s = newSong(); s.m[1] = groove(); s.m[2].mode = 'sim';
  const c = copyMeasures(s, 1, 2);
  assert.equal(c.m.length, 2);
  assert.equal(c.m[0].b[1].n.sn[0], 1);
  assert.equal(c.m[1].mode, 'sim');
  assert.equal(c.m[0].sec, undefined);
  c.m[0].b[1].n.sn[0] = 0;               // 복사본을 고쳐도 원본은 그대로
  assert.equal(s.m[1].b[1].n.sn[0], 1);
});

test('덮어쓰기: 대상 표기는 유지, 곡 끝을 넘으면 마디 추가', () => {
  const s = newSong(); s.m[0] = groove();
  const c = copyMeasures(s, 0, 0);
  s.m[3].sec = 'Chorus';
  const r = pasteOver(s, 3, { ...c, m: [...c.m, ...c.m] }); // 2마디를 4번 마디(마지막)부터
  assert.deepEqual(r, { n: 2, moved: 0, lost: 0, added: 1 });
  assert.equal(s.m.length, 5);
  assert.equal(s.m[3].sec, 'Chorus');
  assert.equal(s.m[4].b[1].n.sn[0], 1);
});

test('끼워넣기: 뒤에 새 마디로', () => {
  const s = newSong(); s.m[0] = groove();
  pasteInsert(s, 0, copyMeasures(s, 0, 0));
  assert.equal(s.m.length, 5);
  assert.equal(s.m[1].b[1].n.sn[0], 1);
  assert.equal(s.m[1].sec, '');            // 새 마디는 표기 없음
});

test('박자가 다르면 변환: 4/4 → 3/4는 넷째 박이 빠짐', () => {
  const src = newSong(); src.m[0] = groove();
  const dst = newSong(); dst.ts = '3/4'; dst.m = dst.m.map(m => ({ ...m, b: m.b.slice(0, 3) }));
  const r = pasteOver(dst, 0, copyMeasures(src, 0, 0));
  assert.equal(dst.m[0].b.length, 3);
  assert.ok(r.lost > 0);
});

test('저장된 클립 검증', () => {
  const s = newSong(); s.m[0] = groove();
  assert.ok(readClip(JSON.parse(JSON.stringify(copyMeasures(s, 0, 1)))));
  assert.equal(readClip({ ts: '5/4', m: [{}] }), null);
  assert.equal(readClip(null), null);
});
