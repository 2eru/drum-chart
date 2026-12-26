import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addPart, findPart } from '../src/part.js';
import { newSong, fromPre, preK } from '../src/data.js';
import { parts } from '../src/notation.js';

const song = () => {
  const s = newSong(); s.m = [];
  ['Intro', 'Verse'].forEach(name => {
    const a = fromPre(preK('8비트'), '4/4'); a.sec = name;
    const b = fromPre(preK('8비트'), '4/4'); b.mode = 'sim';
    s.m.push(a, b);
  });
  return s;
};

test('새 이름: 첫 마디 + 나머지 %, 지금 파트 뒤에', () => {
  const s = song();
  const r = addPart(s, 1, { name: 'Chorus', n: 4 });
  assert.deepEqual(r, { start: 2, n: 4, copied: false, replaced: 0 });
  assert.deepEqual(parts(s).map(p => p.name), ['Intro', 'Chorus', 'Verse']);
  assert.equal(s.m[2].sec, 'Chorus');
  assert.equal(s.m[2].mode, '');
  assert.deepEqual(s.m.slice(3, 6).map(m => m.mode), ['sim', 'sim', 'sim']);
});

test('있는 이름 + 복사: 원본 길이대로, 깊은 복사, 진행 기호는 뺌', () => {
  const s = song(); s.m[2].nav = 'segno'; s.m[2].cue = '필인';
  const r = addPart(s, 3, { name: ' Verse ', n: 8, copy: true });
  assert.equal(r.n, 2); assert.equal(r.copied, true);
  assert.equal(s.m[4].nav, ''); assert.equal(s.m[4].cue, '필인'); assert.equal(s.m[5].mode, 'sim');
  s.m[4].b[1].n.sn[0] = 0;
  assert.equal(s.m[2].b[1].n.sn[0], 1);
  assert.deepEqual(parts(s).map(p => p.name + p.n), ['Intro1', 'Verse1', 'Verse2']);
});

test('복사는 같은 이름 중 마지막 파트', () => {
  const s = song(); addPart(s, 3, { name: 'Verse', n: 3 });
  assert.equal(findPart(s, 'Verse').start, 4);
  assert.equal(findPart(s, 'Bridge'), null);
});

test('새 곡의 이름 없는 빈 마디는 대체, 마디 수는 1~64', () => {
  const s = newSong();
  const r = addPart(s, 3, { name: 'Intro', n: 0 });
  assert.equal(r.replaced, 4); assert.equal(r.start, 0); assert.equal(s.m.length, 1);
  addPart(s, 0, { name: 'A', n: 999 });
  assert.equal(s.m.length, 65);
});

test('맨 앞에 넣기: 이름 없던 첫 파트는 처음으로 남음', () => {
  const s = song(); s.m[0].sec = '';
  addPart(s, -1, { name: 'Intro', n: 2 });
  assert.deepEqual(parts(s).map(p => p.name), ['Intro', '처음', 'Verse']);
});

test('파트 이름 바꾸기: 하나만 / 같은 이름 전부, 삭제', async () => {
  const { renamePart, deletePart, sameName } = await import('../src/part.js');
  const s = song(); addPart(s, 3, { name: 'Intro', n: 2 }); // Intro Verse Intro
  assert.equal(sameName(s, 'Intro'), 2);
  assert.equal(renamePart(s, 4, 'Outro', false), 1);
  assert.deepEqual(parts(s).map(p => p.name), ['Intro', 'Verse', 'Outro']);
  renamePart(s, 4, 'Intro'); assert.equal(renamePart(s, 0, ' A ', true), 2);
  assert.deepEqual(parts(s).map(p => p.name), ['A', 'Verse', 'A']);
  assert.equal(deletePart(s, 2), 2);
  assert.deepEqual(parts(s).map(p => p.name), ['A', 'A']);
  deletePart(s, 0); deletePart(s, 0);
  assert.equal(s.m.length, 1);
});

test('파트 마디 수 바꾸기: 늘리면 끝에 %, 줄이면 끝에서 지움', async () => {
  const { resizePart } = await import('../src/part.js');
  const s = song(); // Intro 2, Verse 2
  assert.equal(resizePart(s, 0, 4), 2);
  assert.deepEqual(parts(s).map(p => p.name + (p.end - p.start + 1)), ['Intro4', 'Verse2']);
  assert.deepEqual(s.m.slice(2, 4).map(m => m.mode), ['sim', 'sim']);
  assert.equal(s.m[4].sec, 'Verse');
  assert.equal(resizePart(s, 4, 1), -1);
  assert.equal(resizePart(s, 0, 0), -3); // 최소 1마디
  assert.deepEqual(parts(s).map(p => p.name + (p.end - p.start + 1)), ['Intro1', 'Verse1']);
});

test('송폼 글 읽기: - 로 나누고, 숫자 괄호는 마디 수·나머지는 큐', async () => {
  const { parseForm } = await import('../src/part.js');
  assert.deepEqual(parseForm('전주 (4) (1,4도)-V-간주(4)-V-C-Inter(2 마디)-tag'), [
    { name: '전주', n: 4, cue: '1,4도' }, { name: 'V', n: null, cue: '' }, { name: '간주', n: 4, cue: '' },
    { name: 'V', n: null, cue: '' }, { name: 'C', n: null, cue: '' }, { name: 'Inter', n: 2, cue: '' }, { name: 'tag', n: null, cue: '' }]);
  assert.deepEqual(parseForm(' A — B → C（4） - - ').map(x => x.name + (x.n ?? '')), ['A', 'B', 'C4']);
});

test('송폼 적용: 처음 나온 이름은 8마디, 다시 나오면 앞 파트 복사, 새 곡 빈 마디는 대체', async () => {
  const { parseForm, applyForm } = await import('../src/part.js');
  const { newSong } = await import('../src/data.js');
  const s = newSong();
  applyForm(s, parseForm('전주(4)(1,4도)-V-간주(4)-V-C'), 'append');
  assert.deepEqual(parts(s).map(p => p.name + (p.end - p.start + 1)), ['전주4', 'V8', '간주4', 'V8', 'C8']);
  assert.equal(s.m[0].cue, '1,4도');
  const v2 = parts(s)[3].start; s.m[v2].b[0].n.sn[0] = 1; // 가장 최근 V를 고친 뒤 붙이면 그걸 복사
  applyForm(s, parseForm('V-tag(2)'), 'append');
  const ps = parts(s); assert.equal(s.m[ps[5].start].b[0].n.sn[0], 1); assert.equal(ps[5].n, 3);
  applyForm(s, parseForm('A(2)-A'), 'replace');
  assert.deepEqual(parts(s).map(p => p.name + p.n + ':' + (p.end - p.start + 1)), ['A1:2', 'A2:2']);
});
