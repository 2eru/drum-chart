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
  pip.js        PC 미니 플레이어 (위치·크기, DOM은 안 옮겨서 유튜브가 다시 로드되지 않음)
  dock.js       도크 높이·도구 열 너비 손잡이
  video.js      참고 영상 패널 (유튜브·파일, 10초 이동, 속도, A-B 반복) + 녹음용 영상 시계
  record.js     실시간 입력의 순수 로직: 키 배치, 양자화(가장 가까운 칸), 합치기 (DOM 없음)
  recorder.js   실시간 입력 화면: 영상/메트로놈 기준 녹음, 바퀴 단위 취소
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

## 실시간 입력 (PC)

- 키: Space 킥 · V 하이햇 페달 · F 스네어 · J 하이햇 · K 오픈 하이햇 · U 크래시 · I 라이드 · E/R/T 하이·미드·플로어탐 · Shift 악센트 · Esc 끝
- **탭 싱크**: 영상을 틀고 1박부터 4분음표마다 Enter → BPM과 1박(A)을 계산(최소제곱 직선, `fitBeats`). **싱크 클릭**으로 영상에 맞춘 메트로놈을 듣고 `,` `.`로 A를 10ms씩 조정.
- **영상 기준**: 영상의 1박(A) = 선택한 마디의 1박으로 녹음. 영상 시간으로 계산해서 A-B 반복마다 저절로 다시 맞고 0.5× 재생도 그대로 맞음. 반복할 때마다 노트가 합쳐짐.
- **메트로놈 기준**: 영상 A가 없으면 1마디 예비 박 뒤 지정 마디 수만큼 녹음.
- 칸은 각 박의 분할 기준으로 반올림 → 셋잇단 구간은 먼저 분할을 셋잇단으로 바꿔 두기.
- 한 바퀴 = 되돌리기 1칸. 손이 늦게 찍히면 "지연 보정(ms)"을 올리기.

## 화면 (PC)

폭 1000px·높이 600px 이상이면: 위는 악보(여기만 스크롤), 아래 도크는 [도구 | 격자]. 영상은 화면 위에 떠 있는 미니 플레이어(제목줄로 끌기, 모서리로 크기, S/M/L, 접으면 조작 바만).
도크 높이와 도구 열 너비는 손잡이로 조절(더블클릭은 기본값).
재생·녹음 중에는 악보와 격자에 진행 위치가 표시되고, "재생 따라가기"를 켜 두면 격자가 진행 마디를 따라감(녹음은 항상).
