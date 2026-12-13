# drum-chart

폰과 PC에서 쓰는 드럼 악보 에디터. 유튜브나 영상 파일을 띄워 놓고 들으면서 바로 채보할 수 있어요.

## 구조

```
src/
  data.js       악기·박자·프리셋, 악보 생성·검증·변환 (DOM 없음)
  notation.js   음표 길이 표현, 재생 순서(반복·D.S.·Coda) (DOM 없음)
  render.js     곡 → SVG 악보
  audio.js      합성 드럼 소리와 재생 스케줄러
  store.js      곡 목록 저장 (localStorage, 곡마다 따로)
  export.js     PNG·파일 저장
  video.js      참고 영상 패널 (유튜브·파일, 10초 이동, 속도, A-B 반복)
  main.js       상태와 화면 연결
  dom.js        작은 DOM 도우미
  styles.css
index.html      화면 틀 (개발 땐 src/를 모듈로 직접 불러옴)
build.mjs       배포용: dist/index.html 한 파일로 합침
test/           기보 규칙·데이터 테스트 (node:test)
```

## 명령

```bash
npm install          # 처음 한 번 (esbuild)
npm run dev          # http://localhost:5173 — 모듈은 file:// 로 열면 안 돌아가서 서버가 필요
npm test             # 테스트
npm run build        # dist/index.html 생성 (파일 하나, 더블클릭으로도 열림 — 단 유튜브는 웹 서버에서만)
```

## 배포 (GitHub Pages)

1. 저장소 Settings → Pages → Source를 **GitHub Actions**로
2. `main`에 push 하면 `.github/workflows/pages.yml`이 테스트 → 빌드 → 배포

## 저장 데이터

- 곡은 브라우저 localStorage에 저장 (`drumchart-lib`, `drumchart-song-<id>`)
- 첫 버전의 `drumscore-v1` 저장본은 처음 실행할 때 곡 목록으로 복사(원본은 그대로 둠)
- 기기 이동·백업은 곡 목록의 "전체 백업 저장 / 백업 불러오기"
