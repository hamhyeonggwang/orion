---
name: orion-ui
description: Use this skill whenever building or editing any UI for the ORION Personal AI OS — the command-first, "calm until called" demo platform with an Apple-minimal, JARVIS-inspired aesthetic. Triggers include creating the core orb, command bar, the summon/dismiss motion, or any Clinic/Research/Schedule/Note module component. Enforces the design tokens, motion timings, and the one-focus-at-a-time interaction model.
---

# ORION UI Skill

ORION을 위한 UI를 만들거나 고칠 때 따르는 규칙. 색·여백·모션 값을 임의로
정하지 말고 여기 + `docs/DESIGN_SYSTEM.md` + `docs/MOTION_SPEC.md`에서 가져온다.

## 절대 규칙 (위반 시 ORION이 아니다)

1. **Calm until called** — 기본 화면엔 코어 + 입력선만. 영역을 펼쳐놓지 않는다.
2. **One focus at a time** — 동시에 여러 모듈을 표시하지 않는다. 새 모듈 소환 시
   이전 모듈은 코어로 흡수시킨다.
3. **Summon, not navigate** — 탭/메뉴/사이드바로 이동하는 UI를 만들지 않는다.
   명령(텍스트/음성) → 모듈 마운트가 유일한 진입.
4. **Dismiss to calm** — 작업 종료 시 모듈은 코어 방향으로 수렴하며 unmount.
5. 색/타이포/여백은 CSS 변수(`--bg-base`, `--core-from` 등)로만. 하드코딩 금지.

## 컴포넌트 책임

| 컴포넌트 | 책임 |
|----------|------|
| `Core` | 숨쉬는 코어. IDLE 호흡 / RECOGNIZING ripple / dim 상태 관리 |
| `CommandBar` | 하단 입력선. 텍스트 입력, (선택) Web Speech API |
| `SummonLayer` | 현재 활성 모듈 1개를 AnimatePresence로 소환/해제 |
| `modules/*` | 각 영역 UI. 평소 unmount, 명령 시 마운트. 목 데이터 사용 |
| `lib/commandRouter` | 명령 문자열 → 모듈 키 매핑 (+ 데모 모드 폴백) |

## 상태 머신 (구현 기준)

```
IDLE → RECOGNIZING(0.4s) → SUMMONING → ACTIVE → DISMISSING → IDLE
```
상태는 단일 소스(예: zustand 또는 상위 useState)로 관리. 모듈은 ACTIVE에서만 존재.

## 모션 구현 체크 (MOTION_SPEC.md 준수)

- 소환: `opacity 0→1, scale 0.92→1, blur 10px→0, y 12→0`, 0.5s, EASE_APPLE.
- 해제: `scale →0.6, blur →8px, y →-40(코어 방향)`, 0.45s, 가속 ease-in.
- 모듈 내부 항목은 `staggerChildren: 0.06`로 순차 등장.
- `AnimatePresence`로 모듈 전환 시 exit 모션이 반드시 재생되게 한다.
- `useReducedMotion()` 분기 필수 — reduce면 opacity 페이드(0.2s)로 대체.

## 글래스 카드

`docs/DESIGN_SYSTEM.md`의 `.module-card` 스펙 사용:
`backdrop-filter: blur(40px) saturate(140%)` + 1px 글래스 보더 + 큰 soft shadow.
프로젝터 대비를 위해 카드 뒤 코어는 dim 처리(가독성 확보).

## 카피 (UI 문구) 톤

- 명령형·능동태. "Save" 아니라 "노션에 저장".
- 상태 텍스트는 짧고 mono: `CLINIC 호출 중...`, `저장 완료`.
- 빈 상태는 초대형 문구로: "오리온에게 말하세요".
- 한글 우선, 데이터 라벨만 영문 대문자 허용(HUD 감성).

## 품질 바닥선

- 모바일까지 반응형(데모는 데스크톱/프로젝터 기준이나 깨지지 않게).
- 키보드 포커스 가시(`outline: 2px solid var(--core-from)`).
- `prefers-reduced-motion` 존중.
- 데모 안정성: `?demo=1` 플래그로 목 데이터 + 고정 시나리오 동작.

## 하지 말 것

- 네비게이션 바, 탭 바, 햄버거 메뉴, 사이드바.
- 여러 모듈 동시 표시 / 대시보드식 그리드 나열.
- 임의 색·그림자·라운드 값. 토큰 외 컬러 도입.
- 과한 애니메이션 남발 — 시그니처(코어 수렴) 하나에 보랏빛을 집중한다.
