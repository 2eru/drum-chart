// 배포용 빌드: src/ 모듈과 CSS를 묶어 dist/index.html 한 파일로 만듦
import { build } from 'esbuild';
import { readFile, writeFile, mkdir } from 'node:fs/promises';

const js = (await build({ entryPoints: ['src/main.js'], bundle: true, format: 'iife', minify: true, target: 'es2020', write: false, legalComments: 'none' }))
  .outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const css = (await build({ entryPoints: ['src/styles.css'], bundle: true, minify: true, write: false })).outputFiles[0].text;

let html = await readFile('index.html', 'utf8');
const swap = (from, to) => {
  if (!html.includes(from)) throw new Error('템플릿에서 못 찾음: ' + from);
  html = html.replace(from, () => to);
};
swap('<link rel="stylesheet" href="./src/styles.css">', `<style>${css}</style>`);
swap('<script type="module" src="./src/main.js"></script>', `<script>${js}</script>`);
// 화면 아래에 버전(빌드 시각, 한국 시간) — 폰에 옛 버전이 남아 있는지 바로 확인용
const v = new Date(Date.now() + 9 * 3600e3).toISOString().slice(5, 16).replace('T', ' ');
swap('버전 dev', `버전 ${v}`);
await mkdir('dist', { recursive: true });
await writeFile('dist/index.html', html);
console.log(`dist/index.html ${(html.length / 1024).toFixed(1)} KB`);
