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
(실제 겪은 오류로 수정해서 작성하세요. 예시)
- **API 인증키 이중 인코딩**: 인코딩(Encoding) 키를 `encodeURIComponent`로 다시 감싸 `SERVICE_KEY_IS_NOT_REGISTERED` 발생 → **Decoding 키**를 넣고 코드에서 1회만 인코딩
- **데이터가 1건일 때 오류**: `items.item`이 배열이 아닌 객체로 와서 `map` 실패 → 배열로 변환하는 처리 추가
- **Firebase 승인된 도메인**: 배포 후 로그인 실패 → Authentication > 설정 > 승인된 도메인에 `<아이디>.github.io` 추가
- **Firestore 권한 오류**: 기본 규칙 만료 → 아래 보안 규칙 적용

## 4. 회고
(본인의 말로 작성: 배운 점, 개선하고 싶은 부분)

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
