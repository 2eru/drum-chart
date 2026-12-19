// 배포용 빌드: src/ 모듈과 CSS를 묶어 dist/index.html 한 파일로 만듦
import { build } from 'esbuild';
import { readFile, writeFile, mkdir } from 'node:fs/promises';

// 버전 = 빌드 시각(한국 시간). 화면 아래 표시 + 새 버전 확인(version.txt)에 씀
const v = new Date(Date.now() + 9 * 3600e3).toISOString().slice(5, 16).replace('T', ' ');
const js = (await build({ entryPoints: ['src/main.js'], define: { __BUILD__: JSON.stringify(v) }, bundle: true, format: 'iife', minify: true, target: 'es2020', write: false, legalComments: 'none' }))
  .outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const css = (await build({ entryPoints: ['src/styles.css'], bundle: true, minify: true, write: false })).outputFiles[0].text;

let html = await readFile('index.html', 'utf8');
const swap = (from, to) => {
  if (!html.includes(from)) throw new Error('템플릿에서 못 찾음: ' + from);
  html = html.replace(from, () => to);
};
swap('<link rel="stylesheet" href="./src/styles.css">', `<style>${css}</style>`);
swap('<script type="module" src="./src/main.js"></script>', `<script>${js}</script>`);
swap('버전 dev', `버전 ${v}`);
await mkdir('dist', { recursive: true });
await writeFile('dist/index.html', html);
await writeFile('dist/version.txt', v); // 앱이 열릴 때 이걸 캐시 없이 읽어서, 다르면 새 버전으로 다시 불러옴
console.log(`dist/index.html ${(html.length / 1024).toFixed(1)} KB`);
