# 공연 기록 웹페이지

예매한 공연을 티켓 카드로 모아 기록하는 웹 다이어리입니다. 공연 전에는 D-day와 준비물을, 공연 후에는 후기와 셋리스트를 기록하고, 연간 관람 결산을 보여 줍니다.

Node.js(Express) 서버로 실행하며 Render(https://ticketdiary-web.onrender.com) 에 배포합니다. GitHub Pages(https://scj7565.github.io/ticketdiary-web/) 에서는 서버 없이 샘플 데이터로 화면을 볼 수 있습니다.

## 1. 개요

공연 하나를 ‘티켓 한 장’으로 보고, 예매부터 관람 후 기록, 연말 결산까지 한 흐름으로 관리하는 웹 다이어리

## 2. 구현 내용

- Node.js(Express) 서버: 페이지 제공, KOPIS 공연 정보 중계 API, Render 배포
- 공통 레이아웃(헤더 메뉴, 푸터), 반응형 화면
- 공연 찾기(서버 API로 KOPIS 공연 검색)
- 티켓 추가, 수정, 삭제 및 저장(`localStorage`)
- 티켓 목록(첫 화면, 탭, 예정 → 관람 완료 순 정렬)과 연도별 월별 보기
- 티켓 상세(공연 전/후 화면 자동 전환, 메모, 후기, 셋리스트, 체크리스트)
- 관람 결산(연도별 통계, 공연장 TOP 5, 월별 막대그래프)

## 3. 구현 방안

### 3.1 서버 구성

KOPIS API는 브라우저에서 직접 호출할 수 없어서(CORS 미허용, 서비스 키 노출) Node.js 서버가 대신 호출한다.

| 경로 | 역할 |
|---|---|
| `/` | `public/` 폴더의 페이지 파일 제공(`express.static`) |
| `GET /api/concerts?keyword=검색어` | KOPIS 공연목록 중계(대중음악). XML 응답을 `fast-xml-parser`로 바꿔 JSON으로 돌려준다. 최대 50건 |
| `GET /api/concerts/:id` | KOPIS 공연상세 중계(좌석 가격 안내) |

- 공연 목록의 조회 기간: 검색어가 없으면 오늘부터 180일 뒤까지, 있으면 지난 공연도 찾도록 730일 전부터 365일 뒤까지이다.
- KOPIS 서비스 키는 로컬에서는 `.env` 파일, Render에서는 환경 변수에 두고 서버에서만 읽는다. `.env`는 GitHub에 올리지 않는다.
- KOPIS 방화벽이 요청을 무작위로 막는 경우(400 오류)가 있어 서버에서 짧게 쉬었다가 다시 시도한다.
- 포트는 Render가 정해 주는 `PORT` 환경 변수를 사용하고, 없으면 3000을 사용한다.

### 3.2 데이터 구성

- **공연 정보:** 서버의 `/api/concerts`로 KOPIS의 실제 공연을 불러온다. 서버가 없거나(GitHub Pages) 호출에 실패하면 직접 작성한 샘플 데이터 `public/data/concerts.json`(25건)을 대신 사용한다. 샘플의 필드 이름(`mt20id`, `prfnm`, `prfpdfrom`, `poster` 등)은 KOPIS 응답과 같다.
  - 목록을 불러오는 코드는 `common.js`의 `loadConcerts()` 한 곳에 모은다.
  - 좌석 가격 안내(`pcseguidance`)는 공연상세 응답에만 있으므로, 티켓 추가 창을 열 때 상세 API를 호출한다. 이때 불러오지 못한 티켓은 수정 창을 열 때 다시 호출한다.
- **포스터 이미지:** KOPIS가 제공하는 이미지 주소를 `https`로 바꿔 그대로 표시한다. 샘플 데이터에는 포스터가 없어 “포스터 없음”으로 표시한다.
- **내 기록(쓰기):** 사용자가 추가한 티켓은 객체 배열로 관리하고 `JSON.stringify`로 바꿔 `localStorage`에 저장한다. 페이지가 열리면(`DOMContentLoaded`) `getItem`으로 불러와 `JSON.parse` 후 화면에 표시하고, 삭제는 `indexOf`, `splice`로 처리한다. 티켓에는 공연 정보를 복사해 저장한다. 저장 공간은 접속 주소마다 따로이므로 GitHub Pages와 Render의 기록은 서로 공유되지 않는다.
- **예시 티켓:** 첫 화면을 처음 열 때 `public/data/demo-tickets.json`의 예시 티켓 3장(예정 1장, 관람 완료 2장)을 `localStorage`에 넣는다. 곡 목록은 [setlist.fm](https://www.setlist.fm)의 해당 공연 기록을 옮겼고, 좌석과 후기, 메모는 직접 작성한 것이다. 직접 추가한 티켓은 그대로 두며, 삭제한 예시 티켓은 다시 넣지 않는다.
- **화면 상태:** 다이어리의 선택한 탭, 보기(목록, 월별), 월별 보기의 연도는 `sessionStorage`에 저장해, 상세 페이지에 다녀와도 같은 화면이 유지되게 한다. 목록에서 누른 티켓의 번호도 `sessionStorage`에 적어 두고, 티켓 상세 페이지가 그 번호로 티켓을 찾는다.
- **공연 전/후 판정:** 관람일과 오늘 날짜(`Date`)를 비교해 ‘예정’ / ‘관람 완료’ 상태를 계산한다(별도 저장 없음).

### 3.3 파일 구성

```
ticketdiary-web/
├── server.js             # Express 서버 (페이지 제공 + /api KOPIS 중계)
├── package.json          # 사용 패키지, 시작 명령(npm start)
├── package-lock.json     # 설치한 패키지의 버전 기록
├── .env                  # KOPIS_API_KEY (GitHub에 올리지 않음)
├── .env.example          # .env 작성 예시
├── .gitignore            # node_modules, .env
├── .github/workflows/
│   └── pages.yml         # dev 푸시 때 public 폴더를 GitHub Pages에 배포
└── public/
    ├── index.html        # 내 티켓 다이어리 (첫 화면)
    ├── explore.html      # 공연 찾기 (티켓 추가 창 포함)
    ├── ticket.html       # 티켓 상세 (수정 창 포함)
    ├── summary.html      # 관람 결산
    ├── css/
    │   ├── style.css     # 공통 스타일
    │   └── ...           # 페이지별 css
    ├── js/
    │   ├── common.js     # loadConcerts() 등 데이터 불러오기, 저장, 날짜 함수
    │   └── ...           # 페이지별 js
    └── data/
        ├── concerts.json     # 샘플 공연 데이터
        └── demo-tickets.json # 처음 한 번 넣는 예시 티켓
```

## 4. 추진 일정

| 주차 | 기간 | 내용 |
|:---:|:---:|---|
| 1주 | 11.3 ~ 11.9 | GitHub 저장소 생성, 공통 레이아웃, 메뉴, CSS |
| 2주 | 11.10 ~ 11.16 | 샘플 공연 데이터(`concerts.json`) 작성, 공연 찾기 페이지(JSON 불러오기, 검색), 티켓 추가 창 |
| 3주 | 11.17 ~ 11.23 | `localStorage` 저장, 다이어리 목록(탭, `sessionStorage`), 티켓 상세(공연 전/후), 수정, 삭제 |
| 4주 | 11.24 ~ 11.30 | 결산 페이지, 내 다이어리를 첫 화면으로 구성 |
| 5주 | 12.1 ~ 12.7 | Node.js(Express) 서버, KOPIS 중계 API(`.env`에 키, XML을 JSON으로 변환), Render 배포, 공연 찾기를 서버 API로 연결 |
| 6주 | 12.8 ~ 12.14 | 다이어리 월별 보기, 예시 티켓, 오류 점검, README 정리 |

---

공연 데이터 출처: [KOPIS 공연예술통합전산망](https://www.kopis.or.kr)
