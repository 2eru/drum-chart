// 마디 복사·붙여넣기의 순수 로직 — DOM 없음, 테스트 대상
//
// 복사하는 것: 노트(박별 분할 포함)와 %·슬래시 표시만.
// 섹션·메모·셈여림·진행 기호·반복·줄바꿈 같은 표기는 복사하지 않음
// (그루브를 옮길 때 "Verse" 박스나 D.S. 같은 표기까지 따라오면 오히려 지워야 할 게 생겨서).

import { META, blankMeasure, changeTs, fix, tsOf } from './data.js';

const deep = o => JSON.parse(JSON.stringify(o));

/** a~b 마디(포함)를 클립으로 */
export function copyMeasures(song, a, b) {
  // 마디마다 자기 박자도 같이 (이 마디만 다른 박자면 그 박자, 아니면 '')
  return { v: 1, ts: song.ts, m: song.m.slice(a, b + 1).map(m => { const t = tsOf(song, m); return { mode: m.mode, b: deep(m.b), ts: t === song.ts ? '' : t }; }) };
}

/** 저장해 둔 클립을 검증·정리 (깨졌으면 null) */
export function readClip(o) {
  try {
    if (!o || !Array.isArray(o.m) || !o.m.length) return null;
    const s = fix({ v: 2, ts: o.ts, m: o.m.map(x => ({ mode: x && x.mode, b: x && x.b, ts: x && x.ts })) });
    return { v: 1, ts: s.ts, m: s.m.map(x => ({ mode: x.mode, b: x.b, ts: x.ts })) };
  } catch (e) { return null; }
}

/** 박자가 다르면 박자 변경 규칙(changeTs)으로 맞춤 */
function fitTs(clip, ts) {
  if (clip.ts === ts) return { m: deep(clip.m).map(x => ({ ...x, ts: x.ts || '' })), moved: 0, lost: 0 };
  const tmp = { ts: clip.ts, m: clip.m.map(x => ({ ...META, mode: x.mode, b: deep(x.b), ts: x.ts || '' })) };
  const r = changeTs(tmp, ts);
  return { m: tmp.m.map(x => ({ mode: x.mode, b: x.b, ts: x.ts })), moved: r.moved, lost: r.lost };
}

/** at 마디부터 덮어쓰기. 곡 끝을 넘으면 마디를 붙임. 대상 마디의 표기는 그대로 둠 */
export function pasteOver(song, at, clip) {
  const r = fitTs(clip, song.ts);
  let added = 0;
  r.m.forEach((x, i) => {
    while (song.m.length <= at + i) { song.m.push(blankMeasure(song.ts)); added++; }
    const t = song.m[at + i];
    t.b = x.b;
    t.mode = x.mode;
    t.ts = x.ts; // 박 수가 따라가니 박자도 같이
  });
  return { n: r.m.length, moved: r.moved, lost: r.lost, added };
}

/** after 마디 뒤에 새 마디로 끼워넣기 */
export function pasteInsert(song, after, clip) {
  const r = fitTs(clip, song.ts);
  song.m.splice(after + 1, 0, ...r.m.map(x => ({ ...META, mode: x.mode, b: x.b, ts: x.ts })));
  return { n: r.m.length, moved: r.moved, lost: r.lost, added: r.m.length };
}
