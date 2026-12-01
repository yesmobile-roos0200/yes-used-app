# yes-used-app · 중고관리앱 새 앱 (2단계, 시험 단계)

- 화면: 지금 앱(Apps Script 배포 151) index V44를 그대로 사용. 서버 호출(google.script.run)만 `used2-adapter.js`가 슈퍼베이스로 연결.
- 읽기 계산: `server_v43.js` = 지금 앱 Code V43 원문을 브라우저에서 실행(시트 읽기만 시험 DB로 바꿔 끼움).
- 저장: 시험 전용 표(used_t2_*)의 저장 함수(used_t2_save · used_t2_cash_save)만 사용. 운영 표·운영 시트는 안 씀.
- 로그인: 예스AI 게시판과 같은 계정(같은 저장 키). 데이터는 로그인 + RLS로 보호, 이 저장소엔 비밀키 없음(공개 키만).
- 진행: 예스AI 게시판 #81(진행서) · #80(기능 체크리스트).
