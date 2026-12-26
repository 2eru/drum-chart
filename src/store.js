// 곡 목록 저장소 (브라우저 localStorage). 곡마다 따로 저장해서 한 곡이 깨져도 나머지는 남음

import { fix, sample, uid } from './data.js';
import { ensureFolders, forget } from './folders.js';

const LIB = 'drumchart-lib', SONG = id => 'drumchart-song-' + id, OLD = 'drumscore-v1';
const mem = {}; // localStorage를 못 쓰는 환경에서 임시로
const get = k => { try { return localStorage.getItem(k); } catch (e) { return mem[k] ?? null; } };
const set = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { mem[k] = v; } };
const del = k => { try { localStorage.removeItem(k); } catch (e) { delete mem[k]; } };

const meta = s => ({ id: s.id, title: s.title || '', n: s.m.length, ts: s.ts, t: Date.now() });

/** 목록을 읽음. 처음이면 예전 단일 저장본(있으면)이나 샘플로 시작 */
export function loadLib() {
  let lib = null;
  try { lib = JSON.parse(get(LIB)); } catch (e) { lib = null; }
  if (!lib || !Array.isArray(lib.list)) lib = { cur: null, list: [] };
  lib.list = lib.list.filter(x => x && typeof x.id === 'string');
  if (!lib.list.length) {
    let first = null;
    try { first = fix(JSON.parse(get(OLD))); } catch (e) { first = null; } // 예전 저장본은 지우지 않고 복사만
    first = first || sample();
    first.id = uid();
    writeSong(lib, first);
    lib.cur = first.id;
    set(LIB, JSON.stringify(lib));
  }
  return ensureFolders(lib);
}

/** 목록(폴더 포함) 저장 */
export function saveLib(lib) { set(LIB, JSON.stringify(lib)); }

export function readSong(id) {
  try { const s = fix(JSON.parse(get(SONG(id)))); s.id = id; return s; } catch (e) { return null; }
}

export function writeSong(lib, song) {
  set(SONG(song.id), JSON.stringify(song));
  const e = lib.list.find(x => x.id === song.id);
  if (e) Object.assign(e, meta(song)); else lib.list.unshift(meta(song));
  set(LIB, JSON.stringify(lib));
}

export function setCurrent(lib, id) { lib.cur = id; set(LIB, JSON.stringify(lib)); }

export function removeSong(lib, id) {
  del(SONG(id));
  lib.list = lib.list.filter(x => x.id !== id);
  forget(lib, id); // 폴더에서도 뺌
  set(LIB, JSON.stringify(lib));
}

/** 최근 수정 순 */
export const sorted = lib => [...lib.list].sort((a, b) => b.t - a.t);

/** 전체 백업용: 모든 곡 */
export const allSongs = lib => lib.list.map(x => readSong(x.id)).filter(Boolean);
