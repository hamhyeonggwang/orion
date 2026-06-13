# ORION — Personal AI OS

> Command-first AI operating system. 학술대회 데모용 플랫폼.
> "Calm until called" — 평소엔 고요하고, 명령하면 기능이 소환된다.

## 한 줄 정의

여러 영역(Clinic / Research / Schedule …)을 대시보드로 펼쳐놓지 **않는다**.
화면 중앙엔 숨쉬는 ORION 코어 하나뿐. 사용자가 명령하면 해당 모듈만
소환(summon)되어 떠올랐다가, 작업이 끝나면 코어로 빨려들어가며 사라진다.

레퍼런스: Iron Man의 JARVIS HUD + Apple의 미니멀 모션 감성.

## 핵심 인터랙션 (이것이 데모의 전부)

```
[고요] 코어가 천천히 숨쉰다 · 하단에 입력선 하나
  ↓  "오늘 임상 일정 보여줘"
[인식] 코어가 밝아지며 ripple · "CLINIC 호출 중..."
  ↓
[소환] CLINIC 패널만 blur→clear 로 등장 (다른 영역은 보이지 않음)
  ↓  "고마워" / 빈 곳 탭
[해제] 패널이 코어로 빨려들어가듯 사라짐 → 다시 고요
```

**원칙: 한 번에 하나의 모듈만 focus. 동시에 여러 영역을 펼치지 않는다.**

## 기술 스택 (선생님 기본값 준수)

- Framework: **Next.js** (App Router) + TypeScript
- 모션: **Framer Motion** (애플 이징 cubic-bezier(0.22, 1, 0.36, 1))
- 스타일: Tailwind CSS + CSS 변수 (디자인 토큰은 `docs/DESIGN_SYSTEM.md`)
- 폰트: SF Pro Display/Text, 한글 **Pretendard**
- 배포: GitHub → **Vercel** 대시보드 연결
- (선택) AI 연동: Claude API · MCP (Notion / Calendar / Gmail)

## 문서 맵 (작업 전 반드시 참조)

| 파일 | 내용 |
|------|------|
| `docs/PRD.md` | 제품 요구사항 · 모듈 정의 · 명령 매핑 |
| `docs/DESIGN_SYSTEM.md` | 애플 감성 디자인 토큰 (색·타이포·여백) |
| `docs/MOTION_SPEC.md` | 소환/해제 모션 명세 (타이밍·이징) |
| `docs/DEMO_SCRIPT.md` | 학술대회 무대 시연 시나리오 |
| `.claude/skills/orion-ui/SKILL.md` | ORION UI 구현 규칙 (컴포넌트 작성 시 자동 참조) |

## 작업 규칙

1. UI/컴포넌트 작성 전 `.claude/skills/orion-ui/SKILL.md`를 먼저 읽는다.
2. 색·여백·모션 값은 임의로 정하지 말고 `DESIGN_SYSTEM.md` / `MOTION_SPEC.md`에서 가져온다.
3. **데모가 목적이다.** 기능을 100개 만들지 말고, 3~4개 시나리오를 매끄럽게.
4. `prefers-reduced-motion` 존중. 키보드 포커스 가시성 확보.
5. 모듈은 컴포넌트로 분리해 명령 라우터가 동적으로 소환할 수 있게 한다.

## 디렉토리 구조

```
orion/
├── CLAUDE.md
├── docs/
│   ├── PRD.md
│   ├── DESIGN_SYSTEM.md
│   ├── MOTION_SPEC.md
│   └── DEMO_SCRIPT.md
├── .claude/skills/orion-ui/SKILL.md
├── app/
│   ├── page.tsx              # 고요한 코어 화면 (진입점)
│   └── layout.tsx
├── components/
│   ├── Core.tsx              # 숨쉬는 ORION 코어
│   ├── CommandBar.tsx        # 하단 명령 입력선
│   ├── SummonLayer.tsx       # 모듈 소환/해제 컨테이너
│   └── modules/
│       ├── ClinicModule.tsx
│       ├── ResearchModule.tsx
│       └── ScheduleModule.tsx
└── lib/
    └── commandRouter.ts      # 명령 → 모듈 매핑
```
