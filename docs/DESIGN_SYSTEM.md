# ORION — Design System

> 애플 감성: 절제, 여백, 부드러운 모션, 단 하나의 시그니처(코어).
> 모든 UI 값은 이 문서에서 가져온다. 임의 색/여백 금지.

## 1. 시그니처 — ORION 코어

화면에서 기억될 단 하나의 요소. 천천히 숨쉬는(pulse) 빛의 구체.
- 평소: 은은하게 호흡, blur가 깔린 부드러운 광원
- 인식 시: 밝아지며 ripple
- 모듈 해제 시: 모든 패널이 이 코어로 수렴

## 2. 컬러 토큰

```css
:root {
  /* 배경 — near-black, 살짝 따뜻하게 */
  --bg-base:        #0A0A0C;
  --bg-elevated:    #141416;

  /* 글래스 (애플 frosted) */
  --glass-fill:     rgba(255, 255, 255, 0.06);
  --glass-border:   rgba(255, 255, 255, 0.10);
  --glass-blur:     40px;

  /* 코어 그라데이션 */
  --core-from:      #5E9EFF;   /* 블루 */
  --core-to:        #A78BFA;   /* 바이올렛 */
  --core-glow:      rgba(94, 158, 255, 0.45);

  /* 텍스트 */
  --text-primary:   #F5F5F7;
  --text-secondary: #86868B;
  --text-tertiary:  #5A5A5E;

  /* 상태 액센트 (절제해서 사용) */
  --accent-ok:      #30D158;   /* 완료 */
  --accent-warn:    #FF9F0A;   /* 미완·주의 */
}
```

> 액센트는 "필요한 한 곳"에만. 화면 전체가 컬러풀해지면 애플 감성이 깨진다.

## 3. 타이포그래피

```css
--font-display: "SF Pro Display", "Pretendard", -apple-system, sans-serif;
--font-text:    "SF Pro Text", "Pretendard", -apple-system, sans-serif;
--font-mono:    "SF Mono", "JetBrains Mono", monospace;  /* HUD 데이터용 */
```

| 역할 | 크기 | 두께 | 자간 |
|------|------|------|------|
| 코어 상태 텍스트 | 13px | 500 | +0.5px (uppercase 권장) |
| 모듈 타이틀 | 22px | 600 | -0.2px |
| 본문 | 15px | 400 | 0 |
| 데이터 라벨 | 12px | 500 | +0.3px |
| 캡션 | 11px | 400 | +0.2px |

- 한글은 Pretendard로 자연스럽게 폴백.
- 데이터·수치는 `--font-mono`로 JARVIS HUD 느낌을 살짝.

## 4. 레이아웃 · 여백

```css
--radius-module: 24px;
--radius-card:   18px;
--radius-pill:   999px;

--space-1: 4px;  --space-2: 8px;  --space-3: 12px;
--space-4: 16px; --space-5: 24px; --space-6: 32px;
--space-7: 48px; --space-8: 64px;
```

- **화면의 60%는 비워둔다.** 여백이 곧 고요함.
- 모듈 카드는 화면 중앙~상단, 최대 폭 약 720px.
- 입력선(CommandBar)은 하단 고정, 좌우 여백 넉넉히.

## 5. 글래스 카드 (모듈) 기본 스타일

```css
.module-card {
  background: var(--glass-fill);
  border: 1px solid var(--glass-border);
  backdrop-filter: blur(var(--glass-blur)) saturate(140%);
  -webkit-backdrop-filter: blur(var(--glass-blur)) saturate(140%);
  border-radius: var(--radius-module);
  box-shadow: 0 24px 80px rgba(0, 0, 0, 0.5);
  color: var(--text-primary);
}
```

## 6. 코어 스타일 참고

```css
.core {
  width: 120px; height: 120px;
  border-radius: 50%;
  background: radial-gradient(circle at 35% 35%,
              var(--core-from), var(--core-to));
  box-shadow: 0 0 60px 10px var(--core-glow);
  /* 호흡 애니메이션은 MOTION_SPEC.md 참조 */
}
```

## 7. 접근성 기준 (quality floor)

- `prefers-reduced-motion: reduce` → pulse·소환 모션을 fade로 축소.
- 포커스 링: `outline: 2px solid var(--core-from); outline-offset: 2px;`
- 텍스트 대비: 본문은 `--text-primary` on `--bg-base` (충분한 대비 확보).
- 명령 입력선은 키보드만으로 완전 조작 가능해야 한다.
