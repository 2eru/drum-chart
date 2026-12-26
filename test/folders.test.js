import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ensureFolders, newFolder, addToFolder, toggleIn, moveIn, removeAt, foldersOf, forget, removeFolder, renameFolder, folderFile, backupFile, parseImport, songFile } from '../src/folders.js';

const lib = () => ensureFolders({ cur: 'a', list: ['a', 'b', 'c', 'd'].map(id => ({ id, title: id })) });

test('폴더: 새로 만들기(맨 위), 넣기(중복·없는 곡 건너뜀), 순서 바꾸기, 빼기', () => {
  const L = lib();
  const f1 = newFolder(L, '이번주 고등부'), f2 = newFolder(L, ' ');
  assert.deepEqual(L.folders.map(f => f.name), ['새 폴더', '이번주 고등부']);
  assert.equal(addToFolder(L, f1.id, ['a', 'b', 'a', 'zz']), 2);
  assert.equal(addToFolder(L, f1.id, ['c']), 1);
  moveIn(L, f1.id, 2, 0); assert.deepEqual(f1.ids, ['c', 'a', 'b']);
  moveIn(L, f1.id, 0, 9); assert.deepEqual(f1.ids, ['a', 'b', 'c']);
  removeAt(L, f1.id, 1); assert.deepEqual(f1.ids, ['a', 'c']);
  assert.equal(toggleIn(L, f2.id, 'a'), true); assert.equal(toggleIn(L, f2.id, 'a'), false);
  toggleIn(L, f2.id, 'a');
  assert.deepEqual(foldersOf(L, 'a').map(f => f.id).sort(), [f1.id, f2.id].sort()); // 한 곡이 여러 폴더에
  renameFolder(L, f2.id, '다음주'); assert.equal(f2.name, '다음주');
});

test('곡을 지우면 폴더에서도 빠지고, 폴더를 지워도 곡 목록은 그대로', () => {
  const L = lib(), f = newFolder(L, 'x'); addToFolder(L, f.id, ['a', 'b']);
  forget(L, 'a'); assert.deepEqual(f.ids, ['b']);
  removeFolder(L, f.id); assert.equal(L.folders.length, 0); assert.equal(L.list.length, 4);
  L.folders = [{ id: 'q', name: 'y', ids: ['b', 'gone', 'b'] }]; ensureFolders(L);
  assert.deepEqual(L.folders[0].ids, ['b']);
});

test('파일: 곡·폴더·백업 내보내기를 다시 읽으면 순서와 폴더가 그대로', () => {
  const songs = [{ id: 'a', title: '1번곡', m: [] }, { id: 'b', title: '2번곡', m: [] }];
  const one = parseImport(songFile(songs[0]));
  assert.equal(one.songs[0].title, '1번곡'); assert.equal(one.songs[0].id, undefined);
  const fo = parseImport(folderFile('이번주', songs));
  assert.deepEqual(fo.folders, [{ name: '이번주', idx: [0, 1] }]);
  const L = lib(); const f = newFolder(L, '고등부'); addToFolder(L, f.id, ['b', 'a']);
  const bk = parseImport(JSON.parse(JSON.stringify(backupFile(L, songs))));
  assert.deepEqual(bk.folders, [{ name: '고등부', idx: [1, 0] }]);
  assert.deepEqual(parseImport({ songs: [{ m: [] }] }).folders, []); // 옛 백업
  assert.equal(parseImport({ m: [] }).songs.length, 1);
  assert.equal(parseImport({ hello: 1 }).songs.length, 0);
});
