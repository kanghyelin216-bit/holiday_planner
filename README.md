# 📅 특일 D-day 플래너

공공데이터포털 **한국천문연구원_특일 정보** API로 공휴일·기념일을 조회하고, 다가오는 휴일 D-day와 나만의 기념일 노트를 관리하는 웹앱입니다.

- **배포 주소**: [https://kanghyelin216-bit.github.io/holiday_planner/]
- **테스트 계정**: kmoonki@hywoman.ac.kr / 123456 / 홍길동

## 1. 프로젝트 주제
- 선정 API: 한국천문연구원_특일 정보 (`getRestDeInfo` 공휴일, `getAnniversaryInfo` 기념일)
- 기획 의도: 휴가 계획 시 다음 휴일까지 며칠 남았는지 바로 보고, 기억하고 싶은 기념일을 메모로 남기기 위함

## 2. 기능 및 구성
| 구분 | 내용 |
|---|---|
| 기본 | Firebase Authentication 회원가입(이메일 ID·비밀번호·이름) / 로그인 / 로그아웃 — 달력은 로그인 없이 열람, **노트 저장·내 노트 열람 시에만 로그인 팝업** |
| API 조회 | 월 달력에 공휴일·기념일 표시, 다음 휴일 3개 D-day (휴가 플래너) |
| 자율 선택 | **나만의 기념일 노트**: 달력 날짜 클릭 → 노트 작성(키워드·매년 반복), 별도 페이지 "내 기념일 노트"에서 키워드 칩 필터 + 검색 + D-day 카드, 수정/삭제, "오늘은 무슨 날?"은 날짜 패널에서 그날 특일 확인 후 바로 저장 |

**기술 스택**: Vanilla JavaScript(ES Module), HTML/CSS, Firebase Auth·Firestore, GitHub Pages

**폴더 구조**
```
├── index.html
├── style.css
├── app.js
├── firebase-config.js
└── README.md
```

## 3. 트러블슈팅

- **문제 1 - 사용하기 불편한 화면 구성**
  - 상황: AI가 처음 만들어 준 코드는 목록 조회와 입력 폼 중심이라, 날짜를 직접 골라 기념일을 적어야 해서 불편했습니다.
  - 해결: 달력을 첫 화면으로 바꾸고, 날짜를 누르면 그날의 특일을 확인하고 바로 노트를 쓰도록 수정했습니다. 노트는 별도 페이지인 "내 기념일 노트"에서 모아 보게 분리했습니다.

- **문제 2 - 로그인이 첫 화면을 가로막는 구조**
  - 상황: 처음에는 접속하자마자 로그인해야 해서, 달력만 보고 싶은 사용자도 가입부터 해야 했습니다.
  - 해결: 달력은 로그인 없이 볼 수 있게 하고, 노트를 저장하거나 "내 기념일 노트" 페이지에 들어갈 때만 로그인 팝업이 뜨도록 바꿨습니다. 로그인하면 쓰던 노트 작성이 끊기지 않고 이어집니다.

- **문제 3 - 기념일을 찾고 남은 날을 확인하기 어려움**
  - 상황: 노트가 쌓이면 원하는 기념일을 찾기 어렵고, 며칠 남았는지도 한눈에 보이지 않았습니다.
  - 해결: 노트마다 키워드(생일, 100일 등)를 저장하게 하고, 키워드 필터와 검색창을 추가했습니다. D-day를 큰 숫자로 표시하고, 매년 반복되는 생일 같은 기념일은 반복 옵션으로 다음 해 D-day가 계산되게 했습니다.

- **문제 4 - 디자인 가독성**
  - 상황: 처음 디자인은 어둡고 단조로워 보기 불편했습니다.
  - 해결: 밝은 파스텔 톤과 카드 형태로 다시 디자인했고, 공휴일은 빨간색으로 구분되도록 했습니다.

## 4. 회고

- **배운 점**: 공공데이터를 API로 불러와서 화면에 보여주는 게 생각보다 어렵지 않고, 웹앱을 만들기가 쉽다는 걸 알게 되었습니다. AI가 만든 코드를 그대로 쓰기보다, 직접 써 보면서 불편한 점을 찾아 수정을 요구하니 훨씬 쓸 만한 앱이 되었습니다.
- **개선하고 싶은 점**: 지금은 과제용 앱이지만, 앞으로는 알림 기능 같은 걸 더 넣어서 실제 사람들이 쓰는 웹앱으로 발전시키고 싶습니다.

## 설정 방법
1. Firebase 프로젝트 생성 → Authentication(이메일/비밀번호) 활성화 → Firestore 생성
2. `firebase-config.js`에 Firebase 설정값과 data.go.kr **Decoding** 인증키 입력
3. Firestore 규칙:
```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{uid} { allow read, write: if request.auth != null && request.auth.uid == uid; }
    match /notes/{id} {
      allow create: if request.auth != null && request.resource.data.uid == request.auth.uid;
      allow read, update, delete: if request.auth != null && resource.data.uid == request.auth.uid;
    }
  }
}
```
4. GitHub 저장소(Public)에 푸시 → Settings > Pages > Branch `main` / root 배포
5. 배포 주소에서 테스트 계정을 **직접 회원가입**
