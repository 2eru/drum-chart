// 메트로놈 쪼개기 버튼에 쓰는 작은 음표 그림 (SVG 문자열)
const W = 56, H = 36, Y = 29, TOP = 7;
const head = x => `<ellipse cx="${x}" cy="${Y}" rx="4.6" ry="3.3" transform="rotate(-22 ${x} ${Y})"/>`;
const stem = x => `<rect x="${x + 3.3}" y="${TOP}" width="1.4" height="${Y - TOP}"/>`;
const beam = (a, b, lv) => `<rect x="${a + 3.3}" y="${TOP + lv * 5}" width="${b - a + 1.4}" height="3"/>`;
const flag = (x, lv) => `<path d="M${x + 4.7} ${TOP + lv * 5}c1 4 7 5 5 12c1-5-3-7-5-8z"/>`;
const three = (a, b) => `<path d="M${a} 5v-3h${b - a}v3" fill="none" stroke="currentColor" stroke-width="1"/><text x="${(a + b) / 2}" y="5" font-size="8" font-style="italic" font-weight="700" text-anchor="middle" fill="currentColor" stroke="var(--pan,#fff)" stroke-width="2.5" paint-order="stroke">3</text>`;
const notes = xs => xs.map(x => head(x) + stem(x)).join('');

/** id: q 박만, e 둘로, t 셋잇단, sh 셔플, s 16분, ds 점8분+16분. eighth = 한 박이 8분음표인 박자(6/8 등) */
export function noteIcon(id, eighth) {
  let g = '';
  if (id === 'q') g = notes([24]) + (eighth ? flag(24, 0) : '');
  else if (id === 'e') g = notes([14, 36]) + beam(14, 36, 0) + (eighth ? beam(14, 36, 1) : '');
  else if (id === 't') g = notes([8, 24, 40]) + beam(8, 40, 0) + three(9, 46).replace(/y="5"/, 'y="5"');
  else if (id === 'sh') g = notes([12, 36]) + flag(36, 0) + three(10, 46);
  else if (id === 's') g = notes([6, 18, 30, 42]) + beam(6, 42, 0) + beam(6, 42, 1);
  else if (id === 'ds') g = notes([12, 38]) + `<circle cx="20" cy="${Y - 1}" r="1.6"/>` + beam(12, 38, 0) + beam(31, 38, 1);
  const tr = id === 't' || id === 'sh' ? 4 : 0; // 셋잇단 숫자 자리만큼 아래로
  return `<svg viewBox="0 ${-tr} ${W} ${H + tr}" width="${W}" height="${H + tr}" fill="currentColor" aria-hidden="true">${g}</svg>`;
}
