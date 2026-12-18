# Invitation Studio

- Additive composition preview only at `/lab/studio/`. Preserve all 205 previously deployed files byte-for-byte.
- Arrival/transport, recipient accounts, guestbook, and reactive quick dock retain their approved functions and persistent nodes; their visual presentations are independently selectable (user request 2026-10-29). Existing links default to the original F presentations.
- Selectable cover, invitation, date, story, and album scenes may change; preserve original handwriting, audio, real photos, fonts, wedding facts, and known story.
- Build-selected demo data only. No URL, parent message, storage, or imported configuration may enable production writes. Guestbook local to this studio; never store real accounts or authentication data.
- Native vertical scrolling, mobile layouts, keyboard focus, reduced motion, effects-off, hidden tabs, and dialog suspension are required.
- Keep composition schema versioned and allowlisted. Save choices locally and in shareable URLs, without collecting guest information.
- Record observations and limitations in docs/invitation-studio and project progress.

## 2026-12-16 — 하객 사진 크게 보기

- 하객 사진은 guest 로더로 표시용 사진을 재사용한다. 크게 보기와 저장 기능을 분리해 이전·다음 이동, 전체 목록 복귀를 유지한다. 앱 입력란과 편집기는 일반 우클릭을 허용한다. 검증 기록은 docs/invitation-studio/guest-gallery-2026-12-16.md에 있다.

**다음** 실제 기기의 길게 누르기 동작을 확인한다.

## 2026-12-05 — 공개 첫 화면 표지 전송 줄이기

- 현재 공개 표지와 일치할 때만 131KB WebP를 HTML과 같이 제공한다. 기존 428KB 표지 별도 요청과 선택하지 않은 기본 표지 프리로드를 제거했다. 스튜디오에서 다른 표지를 공개하면 새 파일 주소를 사용한다.

**다음:** 운영에서 첫 화면과 새 표지 선택의 경로를 확인한다.

## 2026-12-03 — 공개 방명록에서 바로 쓰기

- 공개 화면의 팝업 두 개를 본문 작성란과 목록으로 바꿨다. 최근 3개를 표시하고 더 보기를 누르면 최대 5개를 같은 목록에 추가한다. 서버 등록에 성공한 편지는 이름과 내용이 목록 맨 위에 표시된다.
- 320px 로컬 화면에서 예시 10개를 3·8·10개로 펼치고 등록한 편지가 즉시 보이는 것을 확인했다. 운영에는 확인용 글을 쓰지 않았다.

## 2026-12-03 — 방명록 축하 편지 화면

- 기존 종이 질감과 글꼴을 재사용한 편지 작성창을 추가했다. 입력은 이름과 메시지만 필요하며, 등록한 편지에만 짧은 모션이 적용된다. 모션 감소와 효과 끄기를 따른다.
- 로컬 320px와 390px에서 긴 문구, 닫았다 다시 열기, 등록 뒤 초점 복귀와 효과 끄기를 검증했다. 확인용 메시지는 로컬 시안에만 남겼다.

## 2026-12-03 — 새로 공개한 앨범 사진의 자동 묶음 로딩

- 배포 당시의 미리보기 묶음과 현재 공개 목록의 차이를 API가 일괄 조회한다. 추가 공개한 사진도 하객 화면의 기존 미리보기 요청 하나로 내려오며, 개별 요청은 일시 오류나 변환 실패에 대비해 남겼다.

- 현재 운영의 새 사진 9장과 기존 14장이 같은 묶음에 포함됐고, 브라우저에서 23장 모두 표시되는 것을 확인했다.

## 2026-12-03 — 스튜디오 사진첩 최대 50장

- 스튜디오 사진 추가·미리보기·공동 초안·하객용 사진첩의 개수 한도를 50장으로 맞췄다. 새로 추가하는 화면용 사본은 공동 저장 여유에 맞춰 품질과 해상도를 조정한다. 기존 공개 사진 묶음과 지연 로딩은 유지한다.

**다음:** 실제 사진을 추가할 때 미리보기와 공개 순서를 확인한다.

## 2026-12-03 — 공개 사진첩 지연과 깨진 이미지 표시 수정

- 기존 순차 요청에서 사진당 약 1~1.5초가 걸렸다. 현재 앨범의 표시용 WebP 14장을 Vercel에서 한 번에 가져오고, 사진이 준비되는 동안에는 이미지 아이콘을 숨긴다.
- 미리보기 묶음은 현재 공개 목록을 확인한 후 응답한다. 이후 추가된 사진은 기존 WebP 경로를 사용하며 다음 배포 때 묶음을 갱신할 수 있다. 운영에서 첫 6장과 전체 14장, 표시 오류 0건을 확인했다.

## 2026-12-02 — 하객용 사진첩 불러오기 경량화

- 공개 사진첩의 스튜디오 업로드 사진은 긴 변 최대 720px WebP로 불러온다. 화면 근처 사진부터 동시에 최대 두 장씩 요청하고, 사진첩 본문과 전체 보기에서 같은 파일을 재사용한다. 공개 목록이 스튜디오 사진만 포함하면 기존 앨범 API 호출을 생략한다.

- 운영 적용 후 첫 여섯 장과 전체 보기 14장의 로딩을 브라우저에서 확인했다. 같은 14장의 응답 본문 합계는 1,562,351바이트에서 242,832바이트로 줄었다. 운영 데이터에는 쓰지 않았다.

## 2026-11-01 — V2 선택형 장면 공통 런타임

- 승인된 V2 3단계의 `receipt`/`film`/`polaroid`/`breath`를 공통 런타임 허용 목록에 추가했다. 기본값·기존 표현은 유지하며 새 표현은 선택했을 때만 사용한다. V1/V2/공개 런타임은 같은 형식 1로 저장한 새 선택을 읽는다.
- `scene-accents.mjs`는 사진첩 내부에 짧은 나비 선을 한 번 추가하고 영수증을 스크롤에 맞춰 보여준다. 모션 감소/끄기/대화상자/탭 숨김과 키보드 정보 접근을 지킨다. 사진 노드·음악·입력 상태는 재생성하지 않는다.
- 196개 기존 공개 파일을 바이트 보존하고 새 선택을 위한 published 런타임 8개만 수정, CSS/JS 2개를 추가했다. VER5.6/v6·기존 사진/음악은 동일하다. 상세: `docs/invitation-studio/v2-scenes/README.md`.

**다음:** 새로운 데이터가 필요한 장면은 기존 운영 방명록·사진을 변형하지 말고 별도의 명시적 계약으로 구현한다.

## 2026-10-31 — V2 분석 범위

- 사용자는 첨부 고도화 명세에 대해 우선 분석과 구현 계획만 요청했다. 이번에는 앱 구현·운영 데이터·배포를 변경하지 않는다.
- 현재 화면 2개와 소스를 대조한 계획은 `docs/invitation-studio/v2-analysis/PLAN.md`에 있다. 별도 보호된 `/lab/studio-v2/`의 장면 목록·큰 미리보기·통합 설정을 권장하며 V1을 보존한다.
- 새 가시성·미디어·데이터는 기존 형식을 그대로 사용할 수 있다고 가정하지 않는다. 사용자 기존 선호인 한 사진첩·설명 없음·RSVP 제외와 손글씨/음악·두 회원 관리·명시적 공개를 유지한다.
- 다음 구현은 편집기 기본 동선과 기존 저장 호환부터 시작하고 하객용 신규 연출은 후속 단계로 나눈다.

## 2026-10-31 — 공동 저장·공개 요청의 범위

- 사용자가 wedding과 스튜디오의 공동 저장 및 공개 연결을 승인했다. 기존 연구용 buildApp/demo 경로는 계속 demo이며 URL/import/parent 메시지로 운영 모드를 켤 수 없다.
- `scripts/build-invitation-connected.mjs`만 별도의 운영 하객 entry와 보호된 관리 번들을 만든다. draft와 published는 서버에서 분리하며 공개하기/복원 버튼의 확인 단계에서만 공개본을 변경한다.
- 기존 로컬 보관함/IndexedDB는 자동 이관·삭제하지 않는다. 사용자 명시적 공동 저장만 업로드한다. 운영 QA 쓰기는 금지하고 합성 서버 및 Emulator를 쓴다.
