# 러버덕스 운영실

카카오로 로그인하는 팀 운영 앱. Vercel(화면과 로그인 서버) + Firebase(자료 저장).

| 위치 | 내용 |
| --- | --- |
| `public/` | 화면. `config.js`에 Firebase 웹 앱 값 세 개를 넣는다 |
| `api/` | 카카오 로그인(`login` → 카카오 → `callback` → `session`), 매주 일정 확인(`schedule`), 컴퓨터에서 모은 기록 받기(`import`), 휴대폰 알림(`notify`) |
| `vercel.json` | 서버를 서울에 두고, 매주 월요일 새벽 6시대에 `schedule`을, 아침 8시부터 밤 9시까지 시간마다 `tick/[h]`(→ `notify`)를 부른다 |
| `firestore.rules` | 누가 무엇을 보고 고칠 수 있는지. 고치면 Firebase 콘솔 규칙 탭에 다시 붙여 넣는다 |

## Vercel 환경 변수

`KAKAO_REST_KEY`, `KAKAO_CLIENT_SECRET`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`

매주 일정 확인은 처음에 꺼져 있다. **게임원의 허락을 받은 뒤** 아래 둘을 넣고 다시 배포하면 켜진다.

- `CRON_SECRET`: 아무 긴 글자(16자 이상). 예약 실행이 아닌 접속을 막는다
- `GAMEONE_SCHEDULE_URLS`: `https://gameone.kr/league/schedule/content/all?lig_idx=733&club_idx=36022 https://gameone.kr/league/schedule/content/all?lig_idx=725&club_idx=36022`

읽은 일정은 `base/auto`에 들어가고, 운영진이 경기 화면에서 '반영하기'를 눌러야 우리 경기가 바뀐다. robots.txt가 막거나 접속을 거절당하면 멈추고 화면에 알린다.

## 컴퓨터에서 모은 기록 넣기

`gameone_boxscore.py`가 만든 `앱에_넣을_기록.json`은 앱의 기록 > 붙여 넣기 > '수집 파일 넣기'에서 고른다. 파일을 고르지 않고 바로 보내려면 `IMPORT_KEY`(16자 이상)를 넣고 다시 배포한 뒤, 컴퓨터의 `앱연결.txt`에 앱 주소와 같은 글자를 한 줄씩 적는다. 비어 있으면 아무것도 받지 않는다.

## 회비와 리그비

`dues`에는 월 회비(문서 이름이 `2026-12`)와 따로 걷는 돈(리그비, 벌금: `kind`, `title`, `amount`, `who`, `paid`, 들어온 날 `at`)이 함께 있다. 월 회비만 볼 때는 `Bank.isYm`으로 거른다. 쓰던 현황표를 옮긴 파일을 넣으면 `staff/_bank`의 `closed`에 기준일과 잔액이 남고, 그날까지의 통장 거래는 건너뛴다. 그때 들어온 납부는 `set`에 적어, 뒤에 들어온 입금과 겹치지 않게 한다.

## 통장 거래내역 넣기

카카오뱅크 거래내역 엑셀을 총무 화면에서 고르면 `public/bank.js`가 브라우저 안에서 열어 회비(`dues`)와 장부(`ledger`)로 나눈다. 파일과 비밀번호는 어디에도 보내지 않는다. 같은 거래를 알아보는 이름표는 `dues`의 `bank`와 `ledger` 문서 이름(`b`로 시작)에 남고, 건너뛸 거래와 이름이 다른 입금자는 운영진만 읽는 `staff/_bank`에 둔다.

이 값들과 `앱연결.txt`, 자료 파일(`rubberducks-data.json`), 통장 거래내역, 회비 현황 파일은 GitHub에 올리지 않는다.

## 휴대폰 알림

알림을 켠 사람의 브라우저로 직접 보낸다(웹 푸시). 심사, 비용, 전화번호, 추가 환경 변수가 없다. 서명 열쇠는 `FIREBASE_PRIVATE_KEY`에서 만들어 내므로(`api/_push.js`), 그 키를 바꾸면 각자 앱을 다시 열 때 새 열쇠로 등록된다.

- 누구에게 무엇을 보낼지는 `public/notify.js`가 정하고 화면과 서버가 함께 쓴다. 고치면 `api/_notify.js`에도 똑같이 복사한다
- 때와 조건이 정해진 것은 자동, 상황을 보고 정하는 것은 운영진이 단추로 보낸다
  - 자동: 투표가 열린 날(`open`), 투표 마감 전(`vote`), 경기 전날 참석자(`eve`), 회비(`due`), 가입 승인(`join`, 승인하는 순간 앱이 부탁한다)
  - 직접: 라인업(`line`), 새 모임·기타 투표(`poll`), 경기 변경·취소(`game`), 투표와 돈 재촉(`vote`, `due`). 같은 내용은 10분에 한 번만 나간다
- 자동으로 보내는 때는 `base/notify`에 있다: `oh` 열린 날 시각, `vote`('12' 마감 전날과 당일, '1' 전날, '2' 당일, '' 안 보냄)와 `vh` 시각, `eh` 경기 전날 시각, `due` 매달 며칠과 `dh` 시각. `oh`, `eh`, `due`는 0이면 안 보낸다. 정한 적이 없으면 9시, 전날과 당일 19시, 19시, 25일 19시다
- 각자 투표(`vote`), 경기(`game`), 회비(`due`) 가운데 받을 종류를 고른다. 가입 승인은 늘 보낸다
- 무료 Vercel은 예약 하나가 하루 한 번만 돌아서 시각마다 예약을 하나씩 둔다(`vercel.json`)
- 기기 주소 `subs`, 각자 받을 종류 `prefs`, 보낸 기록 `sent`는 `firestore.rules`에 일부러 넣지 않았다. 앱에서는 읽을 수 없고 서버만 쓴다
- 카카오톡 안에서 연 창은 알림을 지원하지 않고, 아이폰은 홈 화면에 추가한 앱에서만 켤 수 있다

## 카카오에 등록할 주소

`https://(내 주소)/api/callback`

## 코드를 고칠 때

이 저장소는 공개다. 선수 이름, 기록, 키는 올리지 않는다. 비공개로 바꾸면 무료 Vercel은 계정 주인이 올린 커밋만 배포하므로, 고친 코드는 다른 가지에 올리고 주인이 GitHub에서 병합한다.

기록의 연도는 시즌이다. 분류에 '26년'처럼 연도가 있으면 그 해, 없으면 1, 2월 경기는 앞 시즌으로 본다(`app.js`의 `yr`).

회식, 훈련, 리그 같은 모임·기타 투표는 `polls` 문서 하나에 질문과 모두의 답(`a`의 선수별 칸)을 함께 둔다. 답은 `app.js`의 `part`로 자기 칸만 고쳐 저장하고, `firestore.rules`도 자기 칸만 허락한다.

마이 페이지의 비교 계산은 `public/my.js`, KBO 타자 기록은 `public/kbo2026.js`에 있다(출처와 라이선스는 파일 첫 줄). 운영진이 기록 → 붙여 넣기에서 직접 넣은 표는 `base/kbo`에 저장되고, 있으면 그것을 먼저 쓴다.

`public/boxscore.js`를 고치면 `api/_boxscore.js`에도 똑같이 복사한다. `app.js`의 `CAN`, `TABS`는 `firestore.rules`와 맞아야 한다.
