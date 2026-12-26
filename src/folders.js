// 곡 목록의 폴더(세트리스트) — DOM 없음, 테스트 대상
// lib.folders = [{ id, name, ids: [곡 id 순서대로], open }]
// 한 곡이 여러 폴더에 들어갈 수 있고(곡을 복사하지 않고 가리키기만), 폴더에서 빼거나 폴더를 지워도 곡은 남음
import { uid } from './data.js';

export function ensureFolders(lib) {
  if (!Array.isArray(lib.folders)) lib.folders = [];
  const have = new Set(lib.list.map(x => x.id));
  lib.folders = lib.folders.filter(f => f && typeof f.id === 'string').map(f => ({
    id: f.id, name: String(f.name || '폴더').slice(0, 40), open: f.open !== false,
    ids: [...new Set((Array.isArray(f.ids) ? f.ids : []).filter(i => have.has(i)))], // 지워진 곡·중복 정리
  }));
  return lib;
}

/** 새 폴더 (맨 위에). 반환: 폴더 */
export function newFolder(lib, name) {
  const f = { id: uid(), name: (name || '').trim().slice(0, 40) || '새 폴더', ids: [], open: true };
  lib.folders.unshift(f);
  return f;
}
export const folder = (lib, fid) => lib.folders.find(f => f.id === fid);
export function renameFolder(lib, fid, name) { const f = folder(lib, fid); if (f && name.trim()) f.name = name.trim().slice(0, 40); }
export function removeFolder(lib, fid) { lib.folders = lib.folders.filter(f => f.id !== fid); }

/** 폴더 끝에 곡들 넣기 (이미 있는 곡은 건너뜀). 반환: 넣은 개수 */
export function addToFolder(lib, fid, ids) {
  const f = folder(lib, fid); if (!f) return 0;
  let n = 0;
  ids.forEach(i => { if (!f.ids.includes(i) && lib.list.some(x => x.id === i)) { f.ids.push(i); n++; } });
  return n;
}
/** 폴더의 k번째 곡 빼기 */
export function removeAt(lib, fid, k) { const f = folder(lib, fid); if (f) f.ids.splice(k, 1); }
/** 곡이 폴더에 있으면 빼고 없으면 넣음. 반환: 이제 들어 있는지 */
export function toggleIn(lib, fid, id) {
  const f = folder(lib, fid); if (!f) return false;
  const k = f.ids.indexOf(id);
  if (k >= 0) { f.ids.splice(k, 1); return false; }
  f.ids.push(id); return true;
}
/** 폴더 안 순서 바꾸기: from 번째를 to 번째 자리로 */
export function moveIn(lib, fid, from, to) {
  const f = folder(lib, fid); if (!f || from === to || from < 0 || from >= f.ids.length) return;
  const [x] = f.ids.splice(from, 1);
  f.ids.splice(Math.max(0, Math.min(f.ids.length, to)), 0, x);
}
/** 곡이 들어 있는 폴더들 */
export const foldersOf = (lib, id) => lib.folders.filter(f => f.ids.includes(id));
/** 곡을 지웠을 때 폴더에서도 뺌 */
export function forget(lib, id) { lib.folders.forEach(f => { f.ids = f.ids.filter(i => i !== id); }); }

/* ---------- 파일 ---------- */
const strip = s => { const { id, ...rest } = s; return rest; };
/** 곡 하나 내보내기 */
export const songFile = s => ({ app: 'drum-chart', kind: 'song', v: 1, song: strip(s) });
/** 폴더 통째로 (곡 순서대로) */
export const folderFile = (name, songs) => ({ app: 'drum-chart', kind: 'folder', v: 1, name, songs: songs.map(strip) });
/** 전체 백업: 곡 + 폴더 (폴더는 곡 순번으로 가리킴) */
export function backupFile(lib, songs) {
  const at = new Map(songs.map((s, i) => [s.id, i]));
  return { app: 'drum-chart', v: 1, songs: songs.map(strip), folders: lib.folders.map(f => ({ name: f.name, idx: f.ids.map(i => at.get(i)).filter(i => i != null) })) };
}

/**
 * 불러온 파일 읽기 → { songs: [곡 데이터], folders: [{ name, idx: [songs 순번] }] }
 * 곡 파일·폴더 파일·전체 백업·옛 백업({songs})·곡 데이터 그대로 모두 받음. 모르는 모양이면 곡 0개
 */
export function parseImport(o) {
  if (!o || typeof o !== 'object') return { songs: [], folders: [] };
  if (o.kind === 'song' && o.song) return { songs: [o.song], folders: [] };
  if (o.kind === 'folder' && Array.isArray(o.songs)) return { songs: o.songs, folders: [{ name: String(o.name || '가져온 폴더'), idx: o.songs.map((_, i) => i) }] };
  if (Array.isArray(o.songs)) {
    const n = o.songs.length;
    const folders = (Array.isArray(o.folders) ? o.folders : []).map(f => ({ name: String(f.name || '폴더'), idx: (Array.isArray(f.idx) ? f.idx : []).filter(i => Number.isInteger(i) && i >= 0 && i < n) }));
    return { songs: o.songs, folders };
  }
  if (Array.isArray(o.m)) return { songs: [o], folders: [] }; // 곡 데이터 그대로
  return { songs: [], folders: [] };
}
