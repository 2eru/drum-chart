// 앱 상태와 화면 연결: 악보·격자·마디 탭·도구·곡 목록·대화상자

import { INST, TS, DIVS, PRE, DYN, NAV, preK, fromPre, blankMeasure, blankBeat, convert, changeTs, setMeasureTs, tsOf, fix, newSong, uid } from './data.js';
import { labels, parts, partOf } from './notation.js';
import { score, neededWidth, SVGCSS, noteIcon, tw } from './render.js';
import { createPlayer } from './audio.js';
import { loadLib, readSong, writeSong, setCurrent, removeSong, sorted, saveLib } from './store.js';
import { newFolder, folder, renameFolder, removeFolder, addToFolder, removeAt, toggleIn, moveIn, foldersOf, songFile, folderFile, backupFile, parseImport } from './folders.js';
import { savePng, saveFile, safeName } from './export.js';
import { initVideo, videoClock } from './video.js';
import { initRecorder } from './recorder.js';
import { initDock } from './dock.js';
import { initPip } from './pip.js';
import { copyMeasures, pasteOver, pasteInsert, readClip } from './clip.js';
import { initPerf } from './perf.js';
import { initMetro } from './metro-ui.js';
import { addPart, findPart, MAXN, renamePart, deletePart, sameName, resizePart, parseForm, applyForm } from './part.js';
import { $, $$, esc, toast } from './dom.js';

/* ---------- 상태 ---------- */
let perf = null, metro = null; // 공연 모드·메트로놈 화면 (아래에서 시작)
const lib = loadLib();
let S = readSong(lib.cur) || readSong(lib.list[0].id);
let sel = 0, dyn = 1, orn = 0, U = [], R = [], geo = [], cur = null;
// 범위 선택: anc(시작점)가 있으면 anc~sel이 선택 범위, 없으면 sel 한 마디. 격자는 항상 sel을 보여 줌
let anc = null;
const range = () => (anc == null ? [sel, sel] : [Math.min(anc, sel), Math.max(anc, sel)]);
// 보기: 'part' 파트 분리(지금 파트만 + 다음 파트 미리보기), 'all' 전체
let view = 'part', zoom = 1;
try { zoom = +localStorage.getItem('drumchart-zoom') || 1; } catch (e) { /* 기본 */ }
try { view = localStorage.getItem('drumchart-view') || 'part'; } catch (e) { /* 기본 */ }
const tsi = () => TS[S.ts];

const player = createPlayer({
  song: () => S,
  sel: () => range()[0], to: () => range()[1], // 재생 시작·(선택 마디만일 때) 끝
  onMark: c => mark(c),
  onCount: (n, of) => perf && perf.count(n, of),
  onBeat: (d, b) => { if (perf) perf.beat(d); if (metro) metro.beat(d, b); },
  lat: () => (perf ? perf.lat() : 0), // 공연 모드의 이어폰 지연 보정
  onState: on => { if (!on) unmark(); ui(); if (perf && perf.open) perf.render(); },
});

function save() { writeSong(lib, S); }
function snap() { U.push(JSON.stringify(S)); if (U.length > 100) U.shift(); R = []; }
function undo() { if (!U.length) return; R.push(JSON.stringify(S)); S = JSON.parse(U.pop()); refresh(); }
function redo() { if (!R.length) return; U.push(JSON.stringify(S)); S = JSON.parse(R.pop()); refresh(); }

/** 다른 곡으로 바꿈 (되돌리기 기록은 곡마다 새로) */
function openSong(song) {
  if (player.playing) player.stop();
  S = song; sel = 0; anc = null; U = []; R = []; cur = null;
  setCurrent(lib, S.id);
  save(); refresh();
}

/* ---------- 악보 ---------- */
function draw() {
  const box = $('#score'), W = Math.max(280, box.clientWidth), ps = parts(S), pi = partOf(ps, sel), p = ps[pi], nx = ps[pi + 1];
  const opt = { sel, range: anc == null ? null : range() };
  if (view === 'part' && ps.length > 1) { opt.only = [p.start, p.end]; if (nx) opt.ghost = [nx.start, Math.min(nx.end, nx.start + 1)]; }
  // 폰: PC와 같은 한 줄 마디 수로 그린 뒤 화면 폭에 맞춰 축소 (PC는 그대로)
  const base = PC.matches || S.mpl === 'auto' ? W : Math.max(W, neededWidth(S, opt));
  if (base !== W) opt.desk = 1;
  const VW = base / zoom; // 악보 크기: 크게 하면 덜 그리고(한 줄 마디가 줄 수 있음) 확대, 작게 하면 그 반대
  $('#zv').textContent = Math.round(zoom * 100) + '%';
  const r = score(S, VW, opt), k = W / VW;
  partBar(ps, pi);
  geo = r.G;
  box.innerHTML = `<svg class="sc" width="${W}" height="${Math.ceil(r.H * k)}" viewBox="0 0 ${VW} ${r.H}" role="img" aria-label="드럼 악보" fill="#111"><style>${SVGCSS}</style>${r.inner}</svg>`;
  if (cur) mark(cur);
}

/** 재생·녹음 위치 표시. "재생 따라가기"가 켜져 있으면(녹음은 항상) 격자와 선택 마디가 진행 마디를 따라감 */
/** 파트 버튼 줄 */
const SUB = '₀₁₂₃₄₅₆₇₈₉';
function partBar(ps, pi) {
  // 파트 추가 중(slot)이면 맨 앞·파트 사이·맨 끝에 끼워 넣을 틈(＋)을 펼침. data-after = 그 뒤에 넣을 마디
  const slot = (after, label) => slotting ? `<button class="pslot${after === addAfter && !$('#padd').hidden ? ' on' : ''}" data-after="${after}" aria-label="${label}에 추가">＋</button>` : '';
  $('#pbtns').innerHTML = slot(-1, '맨 앞') + ps.map((p, i) => `<button class="pb${i === pi ? ' on' : ''}" data-i="${i}" title="${p.start + 1}~${p.end + 1}마디">${esc(p.name)}${p.n > 1 ? String(p.n).split('').map(d => SUB[d]).join('') : ''}<small>${p.end - p.start + 1}</small></button>` + slot(p.end, `${p.name} 뒤`)).join('')
    + `<button class="padd-b${slotting ? ' on' : ''}" id="paddb" title="${slotting ? '취소' : '파트 추가 — 누른 뒤 넣을 자리를 고르세요'}" aria-label="파트 추가">${slotting ? '✕' : '+'}</button>`;
  $('#pbar').classList.toggle('slotting', slotting);
  const on = $('#pbtns .on'), pb = $('#pbtns');
  if (on && (on.offsetLeft < pb.scrollLeft || on.offsetLeft + on.offsetWidth > pb.scrollLeft + pb.clientWidth)) pb.scrollLeft = on.offsetLeft - 40;
  $$('#vmode button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === view));
  $('#pbar').classList.toggle('one', ps.length < 2 && !S.m[0].sec);
}
function goPart(d) {
  const ps = parts(S), i = Math.max(0, Math.min(ps.length - 1, partOf(ps, sel) + d));
  sel = ps[i].start; anc = null; revealed = -1; refresh();
  if (view === 'part') $('.sheet').scrollTop = 0;
}

function mark(c, force) {
  cur = c;
  if (perf) perf.mark(c);
  if ((force || $('#follow').checked) && c.m !== sel && S.m[c.m]) {
    sel = c.m; anc = null;
    draw(); grid(); tabs(); ui(); reveal();
    return; // 위에서 다시 그리며 mark(cur)가 불림
  }
  const ph = $('#ph'), g = geo[c.m];
  if (ph && g && g.beats[c.b]) {
    const bb = g.beats[c.b], w = bb.w / (c.d || bb.d);
    ph.setAttribute('x', bb.x + c.p * w); ph.setAttribute('width', w);
    ph.setAttribute('y', g.st - 46); ph.setAttribute('height', 112); ph.setAttribute('visibility', 'visible');
  }
  $$('#grid .now').forEach(e => e.classList.remove('now'));
  if (c.m === sel) $$(`#grid .c[data-b="${c.b}"][data-p="${c.p}"]`).forEach(e => e.classList.add('now'));
  $$('#tabs .tab').forEach((t, i) => t.classList.toggle('pl', i === c.m));
}
function unmark() {
  cur = null;
  const ph = $('#ph'); if (ph) ph.setAttribute('visibility', 'hidden');
  $$('#grid .now').forEach(e => e.classList.remove('now'));
  $$('#tabs .pl').forEach(e => e.classList.remove('pl'));
}

/* ---------- 격자 ---------- */
function grid() {
  const m = S.m[sel], c = tsi().c, opts = DIVS[c], cw = d => (d >= 8 ? '--cs' : '--cw');
  let h = '<div class="row hd"><span class="lab">분할</span>' + m.b.map((bt, bi) =>
    `<span class="bg" style="--n:${bt.d};width:calc(${bt.d}*var(${cw(bt.d)}) + ${(bt.d - 1) * 3}px)"><select class="dv" data-b="${bi}" aria-label="${bi + 1}박 분할">${opts.map(o => `<option value="${o.d}"${o.d === bt.d ? ' selected' : ''}>${o.l}</option>`).join('')}</select></span>`).join('') + '</div>';
  h += '<div class="row"><span class="lab"></span>' + m.b.map((bt, bi) =>
    `<span class="bg${bt.d >= 8 ? ' sm' : ''}" style="--n:${bt.d}">${labels(bi, bt.d, c).map((t, p) => `<span class="k${p ? '' : ' b0'}">${t}</span>`).join('')}</span>`).join('') + '</div>';
  INST.forEach((ins, r) => {
    h += `<div class="row${ins.id === 'bd' ? ' v2' : ''}"><span class="lab">${ins.name}</span>` + m.b.map((bt, bi) =>
      `<span class="bg${bt.d >= 8 ? ' sm' : ''}" style="--n:${bt.d}">${bt.n[ins.id].map((v, p) => `<button class="c" data-r="${r}" data-b="${bi}" data-p="${p}" data-v="${v & 3}" data-o="${v >> 2}" aria-label="${ins.name} ${bi + 1}박 ${p + 1}"></button>`).join('')}</span>`).join('') + '</div>';
  });
  $('#grid').innerHTML = h;
  $('#lock').hidden = !m.mode;
  $('#grid').classList.toggle('lk', !!m.mode);
  fitGrid();
  if (cur) mark(cur);
}

/**
 * PC 도크에서 격자 칸 크기 정하기: 도크 공간 안에 다 들어가되(스크롤 없음)
 * 칸이 너무 납작하거나 넓적해지지 않게 가로:세로 비율과 최대 크기를 제한.
 */
/* 새 버전 확인: GitHub Pages·아이폰이 옛 페이지를 캐시해 두는 문제 — 열 때·다시 볼 때 version.txt를 캐시 없이 읽고,
   다르면 주소 뒤에 ?v=새버전 을 붙여 다시 불러와 캐시를 건너뜀 (claude.ai 미리보기 등 파일이 없으면 조용히 무시) */
const BUILD = typeof __BUILD__ !== 'undefined' ? __BUILD__ : 'dev'; // 빌드 때 esbuild가 채움 (개발 중엔 dev)
async function checkVersion() {
  if (BUILD === 'dev' || !/^https?:$/.test(location.protocol)) return;
  try {
    const r = await fetch('version.txt?t=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) return;
    const v = (await r.text()).trim();
    // 이미 ?v=새버전 으로 다시 불렀는데도 옛 페이지면 또 부르지 않음 (무한 새로고침 방지)
    if (v && v !== BUILD && v.length < 40 && new URLSearchParams(location.search).get('v') !== v) location.replace(location.pathname + '?v=' + encodeURIComponent(v) + location.hash);
  } catch (e) { /* 오프라인 등 */ }
}
checkVersion();
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkVersion(); });

const PC = window.matchMedia("(min-width:1000px) and (min-height:600px)"); // PC 도크 레이아웃 기준 (이보다 좁으면 악보를 축소해서 보여 줌)

/* 폰: 패드 서랍 — 화면 아래 고정, 손잡이로 올리고 내림. 서랍 높이(--sh)만큼 페이지 아래를 비워서 악보가 가려지지 않게 */
let shut = false; try { shut = localStorage.getItem('drumchart-sheet') === '0'; } catch {}
function sheetUI() {
  const ed = $('#ed'), mob = !PC.matches;
  document.body.classList.toggle('mob', mob);
  ed.classList.toggle('shut', mob && shut);
  $('#sheetb').setAttribute('aria-expanded', String(!shut));
  $('#sheeta').textContent = shut ? '▲ 올리기' : '▼ 내리기';
  document.body.style.setProperty('--sh', mob ? ed.offsetHeight + 'px' : '0px');
}
$('#sheetb').addEventListener('click', () => { shut = !shut; try { localStorage.setItem('drumchart-sheet', shut ? '0' : '1'); } catch {} sheetUI(); if (!shut) fitGrid(); });
new ResizeObserver(() => { if (!PC.matches) document.body.style.setProperty('--sh', $('#ed').offsetHeight + 'px'); }).observe($('#ed'));
PC.addEventListener('change', sheetUI);
sheetUI();
function fitGrid() {
  const g = $('#grid'), gw = $('.gm');
  if (!PC.matches) { g.style.removeProperty('--gcw'); g.style.removeProperty('--gch'); return; }
  const m = S.m[sel], cols = m.b.reduce((a, b) => a + b.d, 0), nb = m.b.length, rows = INST.length;
  const lock = $('#lock').hidden ? 0 : $('#lock').offsetHeight;
  const W = gw.clientWidth - 6, H = gw.clientHeight - 12 - lock;
  const cwMax = (W - 84 - nb * 10 - (cols - nb) * 3) / cols;  // 폭이 허락하는 칸 너비
  const chMax = (H - 46 - 4 - (rows - 1) * 3) / rows;          // 높이가 허락하는 칸 높이 (위 분할·박 표시 줄 제외)
  let ch = Math.min(chMax, 40);
  const cw = Math.max(14, Math.min(cwMax, ch * 3, 84));        // 납작한 알약 모양까지 허용: 너비는 높이의 3배까지
  ch = Math.max(8, Math.min(ch, cw * 1.1));                    // 높이가 너비보다 너무 크지 않게
  g.style.setProperty('--gcw', cw.toFixed(1) + 'px');
  g.style.setProperty('--gch', ch.toFixed(1) + 'px');
  g.style.setProperty('--gr', Math.min(8, ch / 2.6).toFixed(1) + 'px');
}
const gro = new ResizeObserver(() => fitGrid());
gro.observe($('.ed>.gw'));

function tabs() {
  const tab = (m, i) => `<button class="tab${i === sel ? ' on' : ''}${anc != null && i >= range()[0] && i <= range()[1] ? ' in' : ''}" data-m="${i}" aria-label="${i + 1}마디">${m.br ? '↵' : ''}${m.rs ? '|:' : ''}${i + 1}${m.mode === 'sim' ? ' %' : m.mode === 'sl' ? ' /' : ''}${m.re ? ':|' : ''}</button>`;
  // 파트마다 상자로 묶음 (이름 없는 곡이면 상자 없이)
  const ps = parts(S), pi = partOf(ps, sel);
  $('#tabs').innerHTML = ps.length < 2 && !S.m[0].sec ? S.m.map(tab).join('')
    : ps.map((p, k) => `<div class="mgrp${k === pi ? ' on' : ''}"><span class="tgl">${esc(p.name)}${p.n > 1 ? String(p.n).split('').map(d => SUB[d]).join('') : ''}</span>${S.m.slice(p.start, p.end + 1).map((m, j) => tab(m, p.start + j)).join('')}</div>`).join('');
  const on = $('#tabs .on'), tb = $('#tabs');
  if (on) { const l = on.offsetLeft - tb.offsetLeft; if (l < tb.scrollLeft || l + on.offsetWidth > tb.scrollLeft + tb.clientWidth) tb.scrollLeft = l - 8; }
}

const FEELF = '700 16px Archivo,"Noto Sans KR",sans-serif';
function fw() { const e = $('#feel'); e.style.width = Math.ceil(tw(e.value || e.placeholder, FEELF) + 8) + 'px'; }
function grow() { const t = $('#memo'); t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px'; }

function ui() {
  $('#sheetl').textContent = `패드 · ${sel + 1}마디`;
  const on = player.playing, ic = on ? '<rect x="2" y="2" width="10" height="10"/>' : '<path d="M2 1l11 6-11 6z"/>';
  $('#play svg').innerHTML = ic; $('#fab svg').innerHTML = ic;
  $('#play span').textContent = on ? '정지' : '재생';
  $('#fab').setAttribute('aria-label', on ? '정지' : '재생');
  $('#bpm').value = S.bpm;
  $('#loop').setAttribute('aria-pressed', !!S.loop);
  $('#met').setAttribute('aria-pressed', !!S.metro);
  $('#rng').value = S.range; $('#ts').value = S.ts;
  { // 이 마디 박자: 곡과 같은 종류의 박자만 (4/4 곡이면 2/4·3/4·4/4)
    const fam = Object.keys(TS).filter(k => TS[k].c === TS[S.ts].c), own = S.m[sel] && S.m[sel].ts && fam.includes(S.m[sel].ts) && S.m[sel].ts !== S.ts ? S.m[sel].ts : '';
    $('#bts').innerHTML = `<option value="">곡 박자 (${S.ts})</option>` + fam.filter(k => k !== S.ts).map(k => `<option>${k}</option>`).join('');
    $('#bts').value = own;
  }
  $$('#tools button').forEach(b => b.classList.toggle('on', +b.dataset.t === dyn));
  $$('#orns button').forEach(b => b.classList.toggle('on', +b.dataset.o === orn));
  const m = S.m[sel];
  $('#rs').setAttribute('aria-pressed', !!m.rs); $('#re').setAttribute('aria-pressed', !!m.re); $('#br').setAttribute('aria-pressed', !!m.br);
  $('#mpl').value = String(S.mpl);
  $('#rc').value = m.rc; $('#rcl').hidden = !m.re;
  $('#alld').innerHTML = '<option value="">마디 전체…</option>' + DIVS[tsi().c].map(o => `<option value="${o.d}">${o.l}</option>`).join('');
  $('#pre').innerHTML = '<option value="">넣기…</option>' + PRE.filter(p => p.c === tsi().c).map(p => `<option>${p.k}</option>`).join('');
  const fa = document.activeElement;
  [['#ttl', 'title'], ['#art', 'artist'], ['#feel', 'feel'], ['#memo', 'memo']].forEach(([q, k]) => { if (fa !== $(q)) $(q).value = S[k] || ''; });
  grow(); fw();
  $('#a-cb').innerHTML = m.b.map((_, i) => `<option value="${i}">${i + 1}박</option>`).join('');
  if (fa !== $('#a-sec')) $('#a-sec').value = m.sec;
  if (fa !== $('#a-cue')) $('#a-cue').value = m.cue;
  $('#a-cb').value = m.cb; $('#a-dyn').value = m.dyn; $('#a-hp').value = m.hp; $('#a-nav').value = m.nav; $('#a-mode').value = m.mode;
  $("#annh").textContent = `${sel + 1}마디 · 파트 · 큐`;
  $('#tsl').dataset.r = anc == null ? '' : `${range()[0] + 1}~${range()[1] + 1}마디 선택 · `;
  $('#tempo').innerHTML = `${noteIcon(tsi().c)} = ${S.bpm}`;
  selbar();
  $('#tsl').textContent = `${$('#tsl').dataset.r || ''}${S.ts} · ${S.m.length}마디`;
}

/** PC 도크 화면에서 선택 마디가 악보 영역 밖이면 보이게 스크롤 (폰 화면은 페이지가 튀지 않게 건드리지 않음) */
let revealed = 0; // 처음 열 땐 제목부터 보이게
function reveal() {
  const sh = $('.sheet');
  if (getComputedStyle(sh).overflowY !== 'auto') return;
  const r = $('#score .selr');
  if (r) r.scrollIntoView({ block: 'nearest' });
  revealed = sel;
}

function refresh() {
  sel = Math.max(0, Math.min(sel, S.m.length - 1));
  if (anc != null && (anc >= S.m.length || anc === sel)) anc = null;
  draw(); grid(); tabs(); ui(); save();
  if (revealed !== sel) reveal();
}

/* ---------- 재생·템포 ---------- */
$('#play').addEventListener('click', player.toggle);
$('#fab').addEventListener('click', player.toggle);
const setBpm = v => { S.bpm = Math.min(240, Math.max(30, Math.round(v * 10) / 10 || S.bpm)); ui(); save(); };
$('#bm').addEventListener('click', () => setBpm(S.bpm - 2));
$('#bp').addEventListener('click', () => setBpm(S.bpm + 2));
$('#bpm').addEventListener('change', e => setBpm(+e.target.value));
// 탭 템포: 최근 탭 간격 평균, 2초 넘게 쉬면 새로 셈
let taps = [];
function tap() {
  const now = performance.now();
  if (taps.length && now - taps[taps.length - 1] > 2000) taps = [];
  taps.push(now); taps = taps.slice(-8);
  if (taps.length < 3) { toast(`탭 템포 — ${4 - taps.length}번 더 두드리세요`); return; }
  const gap = (taps[taps.length - 1] - taps[0]) / (taps.length - 1);
  setBpm(60000 / gap);
  toast(`탭 템포 ${S.bpm} BPM`);
}
$('#tap').addEventListener('click', tap);
$('#loop').addEventListener('click', () => { S.loop = !S.loop; ui(); save(); });
$('#met').addEventListener('click', () => metro.open()); // 메트로놈 화면 (악보 재생 클릭 켜기도 거기서)
$('#rng').addEventListener('change', e => { S.range = e.target.value; save(); });
$('#un').addEventListener('click', undo);
$('#re2').addEventListener('click', redo);

/* ---------- 글자 입력 (제목·메모 등): 입력 중엔 바로 반영, 다 쓰면 되돌리기 1칸 ---------- */
let pre = null;
function txt(q, set, redraw) {
  const e = $(q);
  e.addEventListener('focus', () => { pre = JSON.stringify(S); });
  e.addEventListener('input', () => { set(e.value); if (redraw) { draw(); tabs(); } if (q === '#memo') grow(); if (q === '#feel') fw(); save(); });
  e.addEventListener('change', () => { if (pre && pre !== JSON.stringify(S)) { U.push(pre); if (U.length > 100) U.shift(); R = []; } pre = JSON.stringify(S); });
}
txt('#ttl', v => { S.title = v; });
txt('#art', v => { S.artist = v; });
txt('#feel', v => { S.feel = v; });
txt('#memo', v => { S.memo = v; });
txt('#a-sec', v => { S.m[sel].sec = v.slice(0, 24); }, 1);
txt('#a-cue', v => { S.m[sel].cue = v.slice(0, 40); }, 1);
[['#a-cb', 'cb', 1], ['#a-dyn', 'dyn'], ['#a-hp', 'hp'], ['#a-nav', 'nav'], ['#a-mode', 'mode']].forEach(([q, k, num]) =>
  $(q).addEventListener('change', e => { snap(); S.m[sel][k] = num ? +e.target.value : e.target.value; refresh(); }));
$('#unlock').addEventListener('click', () => { snap(); S.m[sel].mode = ''; refresh(); });
$('#a-nav').innerHTML = NAV.map(([v, l]) => `<option value="${v}">${l}</option>`).join('');
$('#a-dyn').innerHTML = DYN.map(v => `<option value="${v}">${v || '없음'}</option>`).join('');

/* ---------- 편집 ---------- */
$('#tools').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { dyn = +b.dataset.t; ui(); } });
$('#orns').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { orn = +b.dataset.o; ui(); } });
/** 마디 고르기. Shift(또는 범위 모드)로 고르면 범위로 넓힘 */
let rmode = false; // 범위 모드: 폰에서 길게 누르거나 "범위" 버튼 → 다음 탭부터 범위 끝을 옮김
function pick(i, extend) {
  if (extend || rmode) { if (anc == null) anc = sel; } else anc = null;
  sel = i;
  refresh();
}
function clearSel() { anc = null; rmode = false; refresh(); }
function selbar() {
  const [a, b] = range(), n = b - a + 1;
  $('#sbl').innerHTML = (n > 1 ? `${a + 1}~${b + 1}마디<small>${n}</small>` : `${a + 1}마디`) + (rmode && n === 1 ? '<small>→ 끝 마디</small>' : '');
  $('#selbar').classList.toggle('rg', rmode || n > 1);
  $('#rmb').classList.toggle('on', rmode);
}

/**
 * 마디 누르기 동작을 붙임: 클릭 = 고르기, 길게 누르기(0.4초) = 범위 모드 시작,
 * 마우스 드래그 = 범위 선택. key(el) → 마디 번호, long(i) → 길게 눌렀을 때 동작
 */
function pressable(box, key, long) {
  let t = 0, st = null, eat = false, from = -1, dragged = false;
  const off = () => { clearTimeout(t); st = null; };
  box.addEventListener('pointerdown', e => {
    const el = e.target.closest('[data-m],[data-i]'); if (!el || e.button) return;
    st = { x: e.clientX, y: e.clientY }; from = key(el); dragged = eat = false;
    t = setTimeout(() => { if (st) { eat = true; st = null; long(from); if (navigator.vibrate) navigator.vibrate(15); } }, 400);
  });
  box.addEventListener('pointermove', e => {
    if (!st) return;
    if (Math.hypot(e.clientX - st.x, e.clientY - st.y) > 10) {
      if (e.pointerType !== 'mouse') { off(); return; } // 터치: 스크롤로 보고 취소
      clearTimeout(t);
      const el = document.elementFromPoint(e.clientX, e.clientY), h = el && box.contains(el) && el.closest('[data-m]');
      if (h && +h.dataset.m !== (dragged ? sel : from)) { dragged = eat = true; anc = from; sel = +h.dataset.m; refresh(); }
    }
  });
  // 누르는 동안 다시 그려져 click이 안 생길 수도 있으니, 먹을 click은 손 뗀 직후까지만 기다림
  addEventListener('pointerup', () => { off(); if (eat) setTimeout(() => { eat = false; }, 60); }); box.addEventListener('pointercancel', off);
  box.addEventListener('contextmenu', e => { if (eat || st) e.preventDefault(); });
  box.addEventListener('click', e => { if (eat) { eat = false; e.stopImmediatePropagation(); e.preventDefault(); } }, true);
}
const startRange = i => { sel = i; anc = null; rmode = true; refresh(); toast('범위 모드 — 끝 마디를 누르세요'); };
pressable($('#score'), el => +el.dataset.m, startRange);
pressable($('#tabs'), el => +el.dataset.m, startRange);
$('#tabs').addEventListener('click', e => { const b = e.target.closest('.tab'); if (b) pick(+b.dataset.m, e.shiftKey); });
$('#score').addEventListener('click', e => { const h = e.target.closest('.hit'); if (h) pick(+h.dataset.m, e.shiftKey); });
$('#rmb').addEventListener('click', () => { rmode = !rmode; if (!rmode) anc = null; refresh(); });
$('#sbx').addEventListener('click', clearSel);
$('#grid').addEventListener('click', e => {
  const c = e.target.closest('.c');
  if (!c) return;
  const ins = INST[+c.dataset.r], b = +c.dataset.b, p = +c.dataset.p, arr = S.m[sel].b[b].n;
  snap();
  const want = dyn | ((ins.v === 1 ? orn : 0) << 2), nv = arr[ins.id][p] === want ? 0 : want;
  arr[ins.id][p] = nv;
  if (nv && ins.id === 'hh') arr.ho[p] = 0;
  if (nv && ins.id === 'ho') arr.hh[p] = 0;
  if (nv && !player.playing) player.preview(ins.id, nv);
  refresh();
});
$('#grid').addEventListener('change', e => {
  const s = e.target.closest('.dv');
  if (!s) return;
  snap();
  const m = S.m[sel], b = +s.dataset.b, r = convert(m.b[b], +s.value);
  m.b[b] = r.b; refresh();
  if (r.moved) toast(`노트 ${r.moved}개가 가장 가까운 칸으로 옮겨졌어요`);
});
$('#alld').addEventListener('change', e => {
  const d = +e.target.value;
  if (!d) return;
  snap();
  let mv = 0;
  const m = S.m[sel];
  m.b = m.b.map(bt => { const r = convert(bt, d); mv += r.moved; return r.b; });
  refresh();
  if (mv) toast(`노트 ${mv}개가 가장 가까운 칸으로 옮겨졌어요`);
});
$('#add').addEventListener('click', () => { snap(); S.m.splice(range()[1] + 1, 0, blankMeasure(S.ts)); sel = range()[1] + 1; anc = null; refresh(); });
// 복제·비우기·삭제는 선택 범위 전체에
$('#dup').addEventListener('click', () => {
  const [a, b] = range(), n = b - a + 1;
  snap(); pasteInsert(S, b, copyMeasures(S, a, b));
  anc = b + 1; sel = b + n; refresh();
  toast(n > 1 ? `${a + 1}~${b + 1}마디를 복제했어요` : `${a + 1}마디를 복제했어요`);
});
function clearRange() {
  const [a, b] = range();
  snap();
  for (let i = a; i <= b; i++) { S.m[i].b = blankMeasure(tsOf(S, S.m[i])).b; S.m[i].mode = ''; }
  refresh();
}
$('#clr').addEventListener('click', clearRange);
function delRange() {
  const [a, b] = range(), n = b - a + 1;
  snap();
  if (n >= S.m.length) { S.m = [blankMeasure(S.ts)]; } else S.m.splice(a, n);
  sel = Math.min(a, S.m.length - 1); anc = null; rmode = false;
  refresh(); toast(`${n}마디를 삭제했어요 — 되돌리기로 복구할 수 있어요`);
}
$('#del').addEventListener('click', delRange);

/* ---------- 복사·붙여넣기 (앱 안 클립보드, 다른 곡에서도 붙여넣기 가능) ---------- */
const CK = 'drumchart-clip';
let clip = null;
try { clip = readClip(JSON.parse(localStorage.getItem(CK))); } catch (e) { clip = null; }
function clipUi() { ['#pst', '#ins'].forEach(q => { $(q).disabled = !clip; }); $('#pst').title = clip ? `${clip.m.length}마디 (${clip.ts})` : '복사한 마디가 없어요'; }
function doCopy(cut) {
  const [a, b] = range();
  clip = copyMeasures(S, a, b);
  try { localStorage.setItem(CK, JSON.stringify(clip)); } catch (e) { /* 저장 불가: 이번 창에서만 */ }
  clipUi();
  if (cut) clearRange();
  toast(`${b - a + 1}마디를 ${cut ? '잘라냈어요' : '복사했어요'}`);
}
function doPaste(insert) {
  if (!clip) { toast('복사한 마디가 없어요'); return; }
  const [a, b] = range();
  snap();
  const r = insert ? pasteInsert(S, b, clip) : pasteOver(S, a, clip);
  const at = insert ? b + 1 : a;
  sel = at; anc = r.n > 1 ? at + r.n - 1 : null;
  refresh();
  let msg = `${r.n}마디를 ${insert ? `${b + 1}마디 뒤에 끼워넣었어요` : `${a + 1}마디부터 붙여넣었어요`}`;
  if (!insert && r.added) msg += ` (마디 ${r.added}개 추가)`;
  if (r.moved || r.lost) msg += ` — 박자가 달라 노트 ${r.moved}개 옮김, ${r.lost}개 빠짐`;
  toast(msg);
}
$('#cpy').addEventListener('click', () => doCopy(false));
$('#cut').addEventListener('click', () => doCopy(true));
$('#pst').addEventListener('click', () => doPaste(false));
$('#ins').addEventListener('click', () => doPaste(true));
clipUi();
$('#rs').addEventListener('click', () => { snap(); S.m[sel].rs = S.m[sel].rs ? 0 : 1; refresh(); });
$('#br').addEventListener('click', () => {
  if (!sel) { toast('첫 마디는 원래 줄 처음이에요'); return; }
  snap(); S.m[sel].br = S.m[sel].br ? 0 : 1; refresh();
});
$('#mpl').addEventListener('change', e => { snap(); S.mpl = e.target.value === 'auto' ? 'auto' : +e.target.value; refresh(); });
$('#re').addEventListener('click', () => { snap(); S.m[sel].re = S.m[sel].re ? 0 : 1; refresh(); });
$('#rc').addEventListener('change', e => { snap(); S.m[sel].rc = +e.target.value; refresh(); });
$('#pre').addEventListener('change', e => {
  const P = preK(e.target.value);
  if (!P) return;
  snap(); S.m[sel] = fromPre(P, tsOf(S, S.m[sel]), S.m[sel]); refresh(); // 2/4 마디면 2박만
  toast(`${sel + 1}마디에 '${P.k}' 패턴을 넣었어요`);
});
$('#ts').addEventListener('change', e => {
  if (player.playing) player.stop();
  snap();
  const r = changeTs(S, e.target.value);
  refresh();
  if (r.moved || r.lost) toast(`박자를 바꾸면서 노트 ${r.moved}개가 옮겨지고 ${r.lost}개가 빠졌어요 — 되돌리기 가능`);
});
$('#bts').addEventListener('change', e => { // 선택한 마디(범위)만 박자 바꾸기
  if (player.playing) player.stop();
  snap();
  const [a, b] = range(), ts = e.target.value || S.ts;
  let lost = 0;
  for (let i = a; i <= b; i++) lost += Math.max(0, setMeasureTs(S, i, ts));
  refresh();
  toast(`${a === b ? `${a + 1}마디` : `${a + 1}~${b + 1}마디`}를 ${ts}로${lost ? ` — 넘치는 박의 노트 ${lost}개가 빠졌어요(되돌리기 가능)` : ''}`);
});
$('#png').addEventListener('click', () => savePng(S));
const selPart = i => { const p = parts(S)[i]; if (!p) return; sel = p.start; anc = p.end > p.start ? p.end : null; rmode = false; revealed = -1; refresh(); toast(`'${p.name}' ${p.end - p.start + 1}마디 전체 선택`); };
pressable($('#pbtns'), el => +el.dataset.i, selPart);
let editT = 0; // 이미 켜진 파트 버튼을 한 번 더 누르면(두 번 누르기가 아니면) 수정 팝업
let lastPb = { i: -1, t: 0 }; // 버튼이 다시 그려져서 dblclick 이벤트 대신 두 번 누름을 직접 셈
$('#pbtns').addEventListener('click', e => { if (e.target.closest('#paddb')) { addBtn(); return; } const sl = e.target.closest('.pslot'); if (sl) { openAdd(sl, +sl.dataset.after); return; } if (slotting) setSlot(false); const b = e.target.closest('.pb'); if (editP && !(b && b.classList.contains('on'))) closeEdit(); if (b) { const i = +b.dataset.i, now = performance.now(), was = b.classList.contains('on'); clearTimeout(editT); if (lastPb.i === i && now - lastPb.t < 400) { lastPb.i = -1; selPart(i); return; } lastPb = { i, t: now }; if (was) { editT = setTimeout(() => openEdit(i), 400); return; } const p = parts(S)[+b.dataset.i]; sel = p.start; anc = null; rmode = false; revealed = -1; refresh(); } });
$('#vmode').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  view = b.dataset.v; revealed = -1;
  try { localStorage.setItem('drumchart-view', view); } catch (err) { /* 저장 불가 */ }
  refresh();
});
$('#pdup').addEventListener('click', () => {
  const ps = parts(S), p = ps[partOf(ps, sel)];
  snap();
  S.m.splice(p.end + 1, 0, ...JSON.parse(JSON.stringify(S.m.slice(p.start, p.end + 1))));
  sel = p.end + 1; anc = null; revealed = -1; refresh();
  toast(`'${p.name}' 파트(${p.end - p.start + 1}마디)를 복제했어요 — 다른 부분만 고치세요`);
});

/* ---------- 파트 추가 (+) ---------- */
let addN = 8;
function addSync() {
  const src = findPart(S, $('#pan').value), cp = !!src && $('#pac').checked;
  $('#pacl').hidden = !src;
  if (src) $('#pact').textContent = `'${src.name}' 내용 복사 (${src.end - src.start + 1}마디)`;
  $('#pnn').value = cp ? src.end - src.start + 1 : addN;
  $('.pnum').classList.toggle('off', cp);
  $('#phint').textContent = cp ? '그대로 복사한 뒤 다른 부분만 고치세요' : '첫 마디 + 나머지는 %로 채워요';
}
let slotting = false, addAfter = -1;
const barNow = () => { const ps = parts(S); partBar(ps, partOf(ps, sel)); };
function setSlot(on) { slotting = on; if (!on) $('#padd').hidden = true; barNow(); }
/** 끝의 + : 1단계로 틈을 펼침(다시 누르면 취소). 이름 붙은 파트가 없는 새 곡이면 고를 자리가 없으니 바로 팝업 */
function addBtn() {
  if ($('#pbar').classList.contains('one')) { openAdd($('#paddb'), S.m.length - 1); return; }
  setSlot(!slotting);
}
function openAdd(btn, after) {
  addAfter = after;
  const d = $('#padd'), r = btn.getBoundingClientRect();
  $('#pan').value = ''; $('#pac').checked = true; addSync();
  $$('#pbtns .pslot').forEach(x => x.classList.toggle('on', x === btn));
  d.hidden = false;
  const w = d.offsetWidth, h = d.offsetHeight;
  d.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left)) + 'px';
  d.style.top = (r.bottom + 6 + h > innerHeight - 8 ? Math.max(8, r.top - h - 6) : r.bottom + 6) + 'px';
  $('#pan').focus();
}
const closeAdd = () => { $('#padd').hidden = true; if (slotting) setSlot(false); };
function doAdd() {
  const name = $('#pan').value.trim();
  if (!name) { $('#pan').focus(); toast('파트 이름을 적어 주세요'); return; }
  if (player.playing) player.stop();
  snap();
  slotting = false;
  const r = addPart(S, addAfter, { name, n: addN, copy: $('#pac').checked });
  sel = r.start; anc = null; revealed = -1; closeAdd(); refresh();
  if (view === 'part') $('.sheet').scrollTop = 0;
  toast(r.copied ? `'${name}' ${r.n}마디를 복사해서 추가했어요` : `'${name}' ${r.n}마디 추가 — 첫 마디에 그루브를 찍으세요`);
}
const setN = v => { addN = Math.max(1, Math.min(MAXN, Math.round(+v) || 1)); $('#pnn').value = addN; };
$('#pan').addEventListener('input', addSync);
$('#pac').addEventListener('change', addSync);
$('#pnm').addEventListener('click', () => setN(addN - 1));
$('#pnp').addEventListener('click', () => setN(addN + 1));
$('#pnn').addEventListener('change', e => setN(e.target.value));
$('#pago').addEventListener('click', doAdd);
$('#pax').addEventListener('click', closeAdd);
$('#padd').addEventListener('keydown', e => {
  if (e.key === 'Enter') { e.preventDefault(); if (e.target.id === 'pnn') setN(e.target.value); doAdd(); }
  if (e.key === 'Escape') { e.stopPropagation(); closeAdd(); }
});
// 파트 줄(#pbtns) 안은 예외: 스크롤바를 잡거나 손가락으로 밀어 스크롤할 때 취소되지 않게. 파트 버튼을 '누르면'(click) 그때 취소
document.addEventListener('pointerdown', e => { if ((slotting || !$('#padd').hidden) && !e.target.closest('#padd,#pbtns')) closeAdd(); });

/* ---------- 파트 수정 (켜진 파트 버튼 다시 누르기) ---------- */
let editP = null, editN = 0; // editN: 바꿀 마디 수
function editSync() {
  if (!editP) return; // 닫힌 뒤 늦게 오는 change 이벤트
  const n = sameName(S, editP.old), d = $('#pedit');
  $('#peal').hidden = n < 2;
  $('#peat').textContent = `'${editP.old}' ${n}개 모두 바꾸기`;
  const cur = editP.end - editP.start + 1, dn = editN - cur;
  $('#peh').textContent = !$('#pen').value.trim() ? '이름을 비우면 앞 파트에 합쳐져요'
    : dn > 0 ? `끝에 % 마디 ${dn}개를 붙여요` : dn < 0 ? `끝에서 ${-dn}마디를 지워요` : `${editP.start + 1}~${editP.end + 1}마디`;
  $('#peh').classList.toggle("warn", dn < 0);
  d.dataset.n = n;
}
function openEdit(i) {
  const p = parts(S)[i]; if (!p) return;
  editP = { ...p, old: S.m[p.start].sec }; editN = p.end - p.start + 1; $('#penn').value = editN;
  $('#pen').value = S.m[p.start].sec; $('#pea').checked = true; editSync();
  const d = $('#pedit'), b = $(`#pbtns .pb[data-i="${i}"]`), r = b.getBoundingClientRect();
  d.hidden = false;
  const w = d.offsetWidth, h = d.offsetHeight;
  d.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left)) + 'px';
  d.style.top = (r.bottom + 6 + h > innerHeight - 8 ? Math.max(8, r.top - h - 6) : r.bottom + 6) + 'px';
  $('#pen').focus(); $('#pen').select();
}
const closeEdit = () => { $('#pedit').hidden = true; editP = null; };
function doEdit() {
  { const v = Math.round(+$('#penn').value); if (v >= 1) editN = Math.min(MAXN, v); } // 칸에 적힌 값 그대로
  const nn = $('#pen').value.trim(), d = editN - (editP.end - editP.start + 1);
  if (nn === editP.old && !d) { closeEdit(); return; }
  if (!nn && editP.start === 0) { toast('첫 파트는 이름을 비울 수 없어요'); return; }
  if (player.playing) player.stop();
  snap(); // 이름·마디 수를 한 번에 → 되돌리기 한 번
  const t = [];
  if (d) { resizePart(S, editP.start, editN); t.push(`${editN}마디로`); if (sel > editP.start + editN - 1 && sel <= editP.end) sel = editP.start + editN - 1; anc = null; }
  if (nn !== editP.old) { const k = renamePart(S, editP.start, nn, !$('#peal').hidden && $('#pea').checked); t.unshift(nn ? `'${editP.old || editP.name}' → '${nn}'${k > 1 ? ` (${k}개)` : ''}` : '파트 표시를 지웠어요'); }
  sel = Math.min(sel, S.m.length - 1);
  closeEdit(); refresh(); toast(t.join(', ') + (d < 0 ? ' — 되돌리기로 복구할 수 있어요' : ''));
}
$('#pen').addEventListener('input', editSync);
const setEN = v => { editN = Math.max(1, Math.min(MAXN, Math.round(+v) || 1)); $('#penn').value = editN; editSync(); };
$('#penm').addEventListener('click', () => setEN(editN - 1));
$('#penp').addEventListener('click', () => setEN(editN + 1));
$('#penn').addEventListener('change', e => setEN(e.target.value));
// 폰에서 숫자를 치고 바로 저장을 누르면 change가 늦게 올 수 있어서, 치는 동안에도 값을 반영 (칸 내용은 안 건드림)
$('#penn').addEventListener('input', e => { const v = Math.round(+e.target.value); if (v >= 1 && v <= MAXN) { editN = v; editSync(); } });
$('#peok').addEventListener('click', doEdit);
$('#pex').addEventListener('click', closeEdit);
$('#pedel').addEventListener('click', () => {
  if (player.playing) player.stop();
  snap();
  const n = deletePart(S, editP.start), name = editP.name;
  sel = Math.min(editP.start, S.m.length - 1); anc = null; revealed = -1;
  closeEdit(); refresh(); toast(`'${name}' ${n}마디를 삭제했어요 — 되돌리기로 복구할 수 있어요`);
});
$('#pedit').addEventListener('keydown', e => {
  if (e.key === 'Enter') { e.preventDefault(); if (e.target.id === 'penn') setEN(e.target.value); doEdit(); }
  if (e.key === 'Escape') { e.stopPropagation(); closeEdit(); }
});
document.addEventListener('pointerdown', e => { if (editP && !e.target.closest('#pedit,#pbtns')) closeEdit(); });

/* ---------- 송폼 붙여넣기 ---------- */
let fmode = 'append';
const songEmpty = () => S.m.every(m => !m.mode && !m.sec && !m.cue && m.b.every(b => Object.values(b.n).every(a => a.every(v => !v))));
function formPreview() {
  const items = parseForm($('#ftx').value);
  $('#fok').disabled = !items.length;
  if (!items.length) { $('#fpv').innerHTML = '<span class="fe">파트를 적으면 여기 미리 보여요</span>'; return; }
  const T = JSON.parse(JSON.stringify(S)); // 복사본에 해 보고 결과만 보여 줌
  applyForm(T, items, songEmpty() ? 'append' : fmode);
  const ps = parts(T), newStart = songEmpty() || fmode === 'replace' ? 0 : ps.findIndex(p => p.start >= S.m.length);
  $('#fpv').innerHTML = ps.map((p, i) => `<span class="fp${i < newStart ? ' old' : ''}">${esc(p.name)}${p.n > 1 ? String(p.n).split('').map(d => SUB[d]).join('') : ''}<small>${p.end - p.start + 1}</small></span>`).join('')
    + `<div class="ft">${items.length}개 파트 · 합계 ${T.m.length}마디</div>`;
}
function formOpen() {
  fmode = 'append'; $('#ftx').value = '';
  $('#fmode').hidden = songEmpty();
  $$('#fmode button').forEach(b => b.classList.toggle('on', b.dataset.m === fmode));
  formPreview(); $('#fdlg').hidden = false; $('#ftx').focus();
}
const formClose = () => { $('#fdlg').hidden = true; };
$('#pform2').addEventListener('click', formOpen);
$('#ftx').addEventListener('input', formPreview);
$('#fmode').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; fmode = b.dataset.m; $$('#fmode button').forEach(x => x.classList.toggle('on', x === b)); formPreview(); });
$('#fx').addEventListener('click', formClose);
$('#fdlg').addEventListener('click', e => { if (e.target.id === 'fdlg') formClose(); });
$('#fdlg').addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); formClose(); } });
$('#fok').addEventListener('click', () => {
  const items = parseForm($('#ftx').value); if (!items.length) return;
  if (player.playing) player.stop();
  snap();
  const was = songEmpty(), before = S.m.length, mode = was ? 'append' : fmode;
  applyForm(S, items, mode);
  sel = mode === 'replace' || was ? 0 : Math.min(before, S.m.length - 1); // 새로 만든 첫 파트로
  anc = null; revealed = -1; formClose(); refresh();
  toast(`파트 ${items.length}개를 만들었어요${mode === 'replace' ? ' — 되돌리기로 이전 송폼을 복구할 수 있어요' : ''}`);
});

/* ---------- 곡 목록 ---------- */
const ago = t => {
  const s = (Date.now() - t) / 1000;
  if (s < 60) return '방금';
  if (s < 3600) return `${Math.floor(s / 60)}분 전`;
  if (s < 86400) return `${Math.floor(s / 3600)}시간 전`;
  const d = new Date(t);
  return `${d.getMonth() + 1}월 ${d.getDate()}일`;
};
/*
 * 곡 목록 = 폴더(세트리스트)들 + 전체 곡.
 * 폴더엔 곡을 '가리키기'만 해서 한 곡이 여러 폴더에 들어감(고치면 모든 폴더에 반영). 폴더에서 빼도 곡은 남음.
 * 넣는 길 두 가지: 폴더 안 "+ 곡 추가"(체크해서 한꺼번에, 체크한 순서대로) / 곡 줄의 "폴더" 버튼(폴더 칩을 눌러 넣고 빼기)
 */
let armed = null, armedF = null, menuF = null, pickF = null, picked = [], chipsFor = null;
const meta1 = x => `${esc(x.ts)} · ${x.n}마디 · ${ago(x.t)}`;
const entry = id => lib.list.find(x => x.id === id);
function libList() {
  const L = lib, h = [];
  L.folders.forEach(f => {
    const songs = f.ids.map(entry).filter(Boolean);
    h.push(`<section class="lf${f.open ? ' open' : ''}" data-f="${esc(f.id)}">
      <div class="lfh"><button class="lft" data-tog aria-expanded="${f.open}"><i>${f.open ? '▾' : '▸'}</i><b>${esc(f.name)}</b><small>${songs.length}곡</small></button><button class="lfm${menuF === f.id ? ' on' : ''}" data-fm aria-label="폴더 메뉴">⋯</button></div>`);
    if (menuF === f.id) h.push(`<div class="lfmenu"><input class="lfn" value="${esc(f.name)}" maxlength="40" aria-label="폴더 이름"><button class="btn" data-ren>이름 저장</button><button class="btn" data-fexp ${songs.length ? '' : 'disabled'}>폴더 내보내기</button><button class="btn lfdel${armedF === f.id ? ' arm' : ''}" data-fdel>${armedF === f.id ? '정말 삭제 (곡은 남아요)' : '폴더 삭제'}</button></div>`);
    if (f.open) {
      h.push('<ol class="lfl">' + songs.map((x, k) => `<li class="lfi${x.id === S.id ? ' on' : ''}" data-k="${k}"><span class="dh" aria-label="끌어서 순서 바꾸기">≡</span><button class="lo" data-id="${esc(x.id)}"><b><em>${k + 1}.</em> ${esc(x.title || '제목 없음')}</b><span>${meta1(x)}</span></button><button class="lrm" data-rm="${k}" aria-label="폴더에서 빼기">빼기</button></li>`).join('') + '</ol>');
      if (pickF === f.id) {
        const rest = sorted(L).filter(x => !f.ids.includes(x.id));
        h.push(`<div class="lpick"><p>넣을 곡을 순서대로 누르세요</p><ul>${rest.map(x => { const k = picked.indexOf(x.id); return `<li><button class="lpk${k >= 0 ? ' on' : ''}" data-pk="${esc(x.id)}"><i>${k >= 0 ? k + 1 : ''}</i><b>${esc(x.title || '제목 없음')}</b><span>${meta1(x)}</span></button></li>`; }).join('') || '<li class="lempty">더 넣을 곡이 없어요</li>'}</ul>
          <div class="bar"><button class="btn" data-pcancel>취소</button><button class="btn pri" data-pok ${picked.length ? '' : 'disabled'}>${picked.length ? picked.length + '곡 넣기' : '곡을 고르세요'}</button></div></div>`);
      } else h.push(`<div class="ladds"><button class="ladd" data-add>+ 곡 추가</button><button class="ladd" data-addnew>+ 새 악보</button></div>`);
    }
    h.push('</section>');
  });
  h.push(`<div class="lallh">전체 곡 <small>${L.list.length}곡 · 최근 수정 순</small></div><ul class="lall">` + sorted(L).map(x => {
    const fs = foldersOf(L, x.id);
    return `<li class="${x.id === S.id ? 'on' : ''}"><div class="lrow">
      <button class="lo" data-id="${esc(x.id)}"><b>${esc(x.title || '제목 없음')}</b><span>${meta1(x)}${fs.length ? ' · 📁 ' + fs.map(f => esc(f.name)).join(', ') : ''}</span></button>
      <button class="lfb${chipsFor === x.id ? ' on' : ''}" data-chips="${esc(x.id)}">폴더</button><button class="lexp" data-exp="${esc(x.id)}" aria-label="파일로 내보내기">내보내기</button>
      <button class="lx${armed === x.id ? ' arm' : ''}" data-x="${esc(x.id)}" aria-label="삭제">${armed === x.id ? '정말 삭제' : '삭제'}</button></div>
      ${chipsFor === x.id ? `<div class="lchips">${L.folders.map(f => `<button class="lchip${f.ids.includes(x.id) ? ' on' : ''}" data-chip="${esc(f.id)}" data-sid="${esc(x.id)}">${f.ids.includes(x.id) ? '✓ ' : '+ '}${esc(f.name)}</button>`).join('')}<button class="lchip new" data-chipnew="${esc(x.id)}">+ 새 폴더</button></div>` : ''}</li>`;
  }).join('') + '</ul>');
  $('#lul').innerHTML = h.join('');
  $('#lcount').textContent = `${L.list.length}곡 · 폴더 ${L.folders.length}개`;
}
function libOpen() { armed = armedF = menuF = pickF = chipsFor = null; picked = []; libList(); $('#lib').hidden = false; }
const libClose = () => { $('#lib').hidden = true; };
const libSave = () => { saveLib(lib); libList(); };
$('#libb').addEventListener('click', libOpen);
$('#lclose').addEventListener('click', libClose);
$('#lib').addEventListener('click', e => { if (e.target.id === 'lib') libClose(); });
$('#lnf').addEventListener('click', () => {
  const f = newFolder(lib, ''); menuF = f.id; libSave();
  const i = $('#lul .lfn'); if (i) { i.focus(); i.select(); }
  toast('폴더 이름을 적고 "이름 저장"을 누르세요');
});
$('#lul').addEventListener('click', e => {
  const t = e.target, sec = t.closest('.lf'), fid = sec && sec.dataset.f, f = fid && folder(lib, fid);
  const o = t.closest('.lo');
  if (o && !t.closest('.lpick')) { const s = readSong(o.dataset.id); if (s) { openSong(s); libClose(); } else toast('이 곡을 읽지 못했어요'); return; }
  if (t.closest('[data-tog]')) { f.open = !f.open; if (!f.open && pickF === fid) pickF = null; libSave(); return; }
  if (t.closest('[data-fm]')) { menuF = menuF === fid ? null : fid; armedF = null; libList(); return; }
  if (t.closest('[data-ren]')) { renameFolder(lib, fid, sec.querySelector('.lfn').value); menuF = null; libSave(); return; }
  if (t.closest('[data-fexp]')) {
    const songs = f.ids.map(readSong).filter(Boolean);
    saveFile(`${safeName(f.name)}.drum.json`, JSON.stringify(folderFile(f.name, songs)));
    toast(`'${f.name}' ${songs.length}곡을 파일 하나로 내보냈어요`); return;
  }
  if (t.closest('[data-fdel]')) { if (armedF !== fid) { armedF = fid; libList(); return; } removeFolder(lib, fid); armedF = menuF = null; libSave(); toast('폴더를 지웠어요 — 곡은 그대로 있어요'); return; }
  if (t.closest('[data-rm]')) { removeAt(lib, fid, +t.closest('[data-rm]').dataset.rm); libSave(); return; }
  if (t.closest('[data-add]')) { pickF = fid; picked = []; libList(); return; }
  if (t.closest('[data-addnew]')) { // 폴더 안에서 바로 새 악보: 만들어서 이 폴더 끝에 넣고 열기
    const ns = Object.assign(newSong(S.bpm), { id: uid() });
    openSong(ns); addToFolder(lib, fid, [ns.id]); saveLib(lib); libClose();
    toast(`'${f.name}'에 새 악보를 만들었어요`); return;
  }
  const pk = t.closest('[data-pk]');
  if (pk) { const id = pk.dataset.pk, k = picked.indexOf(id); if (k >= 0) picked.splice(k, 1); else picked.push(id); libList(); return; }
  if (t.closest('[data-pcancel]')) { pickF = null; picked = []; libList(); return; }
  if (t.closest('[data-pok]')) { const n = addToFolder(lib, fid, picked); pickF = null; picked = []; libSave(); toast(`'${f.name}'에 ${n}곡을 넣었어요`); return; }
  const ch = t.closest('[data-chips]');
  if (ch) { chipsFor = chipsFor === ch.dataset.chips ? null : ch.dataset.chips; libList(); return; }
  const cp = t.closest('[data-chip]');
  if (cp) { const on = toggleIn(lib, cp.dataset.chip, cp.dataset.sid); libSave(); toast(on ? `'${folder(lib, cp.dataset.chip).name}'에 넣었어요` : '폴더에서 뺐어요'); return; }
  const cn = t.closest('[data-chipnew]');
  if (cn) { const nf = newFolder(lib, ''); toggleIn(lib, nf.id, cn.dataset.chipnew); menuF = nf.id; libSave(); const i = $('#lul .lfn'); if (i) { i.focus(); i.select(); } $('#lul').scrollTop = 0; toast('새 폴더에 넣었어요 — 이름을 적어 주세요'); return; }
  const ex = t.closest('[data-exp]');
  if (ex) { const s = readSong(ex.dataset.exp); if (s) { saveFile(`${safeName(s.title)}.drum.json`, JSON.stringify(songFile(s))); toast('파일로 내보냈어요'); } return; }
  const x = t.closest('.lx');
  if (x) {
    const id = x.dataset.x;
    if (armed !== id) { armed = id; libList(); return; }
    removeSong(lib, id); armed = null;
    if (id === S.id) { const nx = lib.list.length ? readSong(sorted(lib)[0].id) : null; openSong(nx || Object.assign(newSong(S.bpm), { id: uid() })); }
    libList(); toast('곡을 삭제했어요');
  }
});
$('#lul').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.classList.contains('lfn')) e.target.closest('.lf').querySelector('[data-ren]').click(); });

/* 폴더 안 순서: ≡ 손잡이를 끌어서 (마우스·손가락 둘 다) */
$('#lul').addEventListener('pointerdown', e => {
  const hnd = e.target.closest('.dh'); if (!hnd) return;
  e.preventDefault();
  const li = hnd.closest('.lfi'), ol = li.parentElement, fid = li.closest('.lf').dataset.f, from = +li.dataset.k;
  li.classList.add('drag'); // (줄을 DOM에서 옮기면 포인터 캡처가 풀려서, 문서 전체에서 듣기)
  const move = ev => {
    const sibs = [...ol.children].filter(c => c !== li);
    const after = sibs.find(c => { const r = c.getBoundingClientRect(); return ev.clientY < r.top + r.height / 2; });
    ol.insertBefore(li, after || null);
  };
  const up = () => {
    removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
    const to = [...ol.children].indexOf(li);
    moveIn(lib, fid, from, to); libSave();
  };
  addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
});

$('#lnew').addEventListener('click', () => { openSong(Object.assign(newSong(S.bpm), { id: uid() })); libClose(); toast('새 악보를 만들었어요'); });
$('#ldup').addEventListener('click', () => { const c = JSON.parse(JSON.stringify(S)); c.id = uid(); c.title = (S.title || '제목 없음') + ' 사본'; openSong(c); libClose(); toast('지금 악보를 복제했어요'); });
$('#lbak').addEventListener('click', () => {
  const d = new Date(), tag = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  const songs = lib.list.map(x => readSong(x.id)).filter(Boolean);
  saveFile(`drum-chart-backup-${tag}.json`, JSON.stringify(backupFile(lib, songs)));
});
/** 파일 불러오기 (곡·폴더·전체 백업 모두, 여러 개 한꺼번에) — 곡은 새 곡으로 추가, 폴더는 새 폴더로 */
async function importFiles(files) {
  let ns = 0, nf = 0, bad = 0;
  for (const file of files) {
    try {
      const { songs, folders } = parseImport(JSON.parse(await file.text()));
      if (!songs.length) { bad++; continue; }
      const ids = songs.map(sd => { try { const x = fix(sd); x.id = uid(); writeSong(lib, x); ns++; return x.id; } catch (err) { return null; } });
      [...folders].reverse().forEach(fd => { const f = newFolder(lib, fd.name); addToFolder(lib, f.id, fd.idx.map(i => ids[i]).filter(Boolean)); nf++; });
    } catch (err) { bad++; }
  }
  saveLib(lib); libList();
  toast(ns ? `${ns}곡${nf ? `, 폴더 ${nf}개` : ''}를 가져왔어요${bad ? ` (못 읽은 파일 ${bad}개)` : ''}` : '가져올 곡이 없어요');
}
['#lres', '#limp'].forEach(sel => $(sel).addEventListener('change', e => { const fs = [...e.target.files]; e.target.value = ''; if (fs.length) importFiles(fs); }));

/* ---------- 공유 코드 ---------- */
let dmode = '';
function dlg(mode) {
  dmode = mode;
  const t = $('#dt');
  $('#dlg').hidden = false;
  if (mode === 'copy') {
    $('#dh').textContent = '공유 코드';
    $('#dp').textContent = '이 코드를 다른 기기의 "코드 불러오기"에 붙여 넣으면 같은 악보가 새 곡으로 열려요.';
    const { id, ...rest } = S;
    t.value = btoa(unescape(encodeURIComponent(JSON.stringify(rest)))); t.readOnly = true;
    $('#dok').textContent = '복사'; t.select();
  } else {
    $('#dh').textContent = '코드 불러오기';
    $('#dp').textContent = '공유 코드를 붙여 넣으면 곡 목록에 새 곡으로 추가돼요. 지금 악보는 그대로 남아요.';
    t.value = ''; t.readOnly = false; $('#dok').textContent = '불러오기'; t.focus();
  }
}
$('#cp').addEventListener('click', () => dlg('copy'));
$('#ld').addEventListener('click', () => dlg('load'));
$('#dx').addEventListener('click', () => { $('#dlg').hidden = true; });
$('#dlg').addEventListener('click', e => { if (e.target.id === 'dlg') $('#dlg').hidden = true; });
$('#dok').addEventListener('click', () => {
  const t = $('#dt');
  if (dmode === 'copy') {
    navigator.clipboard.writeText(t.value).then(() => { toast('복사했어요'); $('#dlg').hidden = true; }, () => { t.select(); toast('자동 복사가 막혀 있어요. 선택된 코드를 직접 복사하세요'); });
    return;
  }
  try {
    const o = fix(JSON.parse(decodeURIComponent(escape(atob(t.value.trim())))));
    o.id = uid(); openSong(o); $('#dlg').hidden = true; toast('새 곡으로 불러왔어요');
  } catch (err) { toast('코드를 읽을 수 없어요'); }
});
$('#nw').addEventListener('click', () => $('#lnew').click());

/* ---------- 키보드 (PC) ---------- */
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { $('#dlg').hidden = true; libClose(); }
  if (e.target.closest('input:not([type=checkbox]),textarea,select') || !$('#dlg').hidden || !$('#lib').hidden) return;
  if (e.code === 'Space' && videoClock.ready()) return; // 영상이 있으면 Space는 영상 재생/멈춤 (video.js)
  if (e.code === 'Space') { e.preventDefault(); player.toggle(); }
  else if (e.key === 'PageDown') { e.preventDefault(); goPart(1); }
  else if (e.key === 'PageUp') { e.preventDefault(); goPart(-1); }
  else if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && !e.shiftKey && videoClock.ready()) return; // 영상이 있으면 ←/→는 영상 5초 이동 (video.js)
  else if (e.key === 'ArrowRight') pick(Math.min(S.m.length - 1, sel + 1), e.shiftKey);
  else if (e.key === 'ArrowLeft') pick(Math.max(0, sel - 1), e.shiftKey);
  else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c' && !String(getSelection())) { e.preventDefault(); doCopy(false); }
  else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'x') { e.preventDefault(); doCopy(true); }
  else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v') { e.preventDefault(); doPaste(e.shiftKey); }
  else if ((e.key === 'Delete' || e.key === 'Backspace') && e.shiftKey) { e.preventDefault(); delRange(); }
  else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); clearRange(); }
  else if (e.key === 'Escape' && slotting) setSlot(false);
  else if (e.key === 'Escape' && (anc != null || rmode)) clearSel();
  else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
  else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); }
  else if (!e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 't') tap();
});

/* ---------- 시작 ---------- */
initVideo('drumscore-v1-yt');
initDock();
initPip();
metro = initMetro({ song: () => S, player, setBpm: v => setBpm(v), tap: () => tap(), save, ui });
perf = initPerf({ song: () => S, sel: () => sel, player, setBpm: v => setBpm(v), go: mi => { sel = mi; anc = null; revealed = -1; refresh(); } });
const setZoom = z => { zoom = Math.round(Math.max(0.5, Math.min(2.5, z)) * 10) / 10; try { localStorage.setItem('drumchart-zoom', zoom); } catch (e) { /* 저장 불가 */ } draw(); };
$('#zm').addEventListener('click', () => setZoom(zoom - 0.1));
$('#zp').addEventListener('click', () => setZoom(zoom + 0.1));
$('#zv').addEventListener('dblclick', () => setZoom(1));
initRecorder({
  song: () => S, sel: () => sel, player, snap, undo, refresh, setBpm,
  show: mi => { sel = mi; anc = null; refresh(); },
  mark: c => mark(c, true), unmark,
});

/* ---------- 도크 탭: 노트 / 메모·기호 / 녹음 ---------- */
function panel(name) {
  $$('.dtabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.p === name));
  $$('.pn').forEach(p => { p.hidden = p.dataset.p !== name; });
  try { localStorage.setItem('drumchart-panel', name); } catch (e) { /* 저장 불가 */ }
}
$('.dtabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) panel(b.dataset.p); });
try { const p = localStorage.getItem('drumchart-panel'); if (p) panel(p); } catch (e) { /* 기본 */ }
let lastW = 0;
const ro = new ResizeObserver(() => { const w = $('#score').clientWidth; if (w !== lastW) { lastW = w; draw(); } });
ro.observe($('#score'));
refresh();
try { document.fonts.ready.then(() => { draw(); fw(); grow(); }); } catch (e) { /* 폰트 API 없음 */ }
