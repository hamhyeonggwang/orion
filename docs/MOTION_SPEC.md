# ORION — Motion Spec

> 애플 감성의 핵심은 모션이다. 타이밍·이징을 정확히 지킬 것.
> 라이브러리: Framer Motion 권장.

## 1. 이징 (Easing)

```ts
// 애플 시그니처 — 부드럽게 빠졌다 안착
export const EASE_APPLE = [0.22, 1, 0.36, 1] as const;
// 빠른 반응(인식)
export const EASE_SNAP  = [0.4, 0, 0.2, 1] as const;
```

## 2. 코어 호흡 (IDLE)

천천히, 거의 눈치채지 못할 정도로. "살아있다"는 인상만.

```ts
animate={{
  scale: [1, 1.06, 1],
  opacity: [0.85, 1, 0.85],
}}
transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
```

- glow(box-shadow)도 같은 주기로 미세하게 확장/수축.

## 3. 인식 (RECOGNIZING)

명령 입력 직후 0.4s. 코어가 반응한다.

```ts
// 코어 밝기 펄스
animate={{ scale: [1, 1.15, 1.05], filter: ["brightness(1)", "brightness(1.6)", "brightness(1.2)"] }}
transition={{ duration: 0.4, ease: EASE_SNAP }}

// ripple (코어 둘레로 퍼지는 링)
initial={{ scale: 1, opacity: 0.6 }}
animate={{ scale: 2.4, opacity: 0 }}
transition={{ duration: 0.8, ease: "easeOut" }}
```

상태 텍스트는 모듈명과 함께 페이드 인:
`"CLINIC 호출 중..."` (mono, --text-secondary)

## 4. 소환 (SUMMONING → ACTIVE)

모듈이 코어에서 피어오르듯. blur가 걷히며 또렷해진다.

```ts
initial={{ opacity: 0, scale: 0.92, filter: "blur(10px)", y: 12 }}
animate={{ opacity: 1, scale: 1,    filter: "blur(0px)",  y: 0  }}
transition={{ duration: 0.5, ease: EASE_APPLE }}
```

- 배경 코어는 동시에 dim: `opacity 1 → 0.4`, `blur 0 → 4px`.
- 카드 내부 항목은 **stagger**로 순차 등장 (한꺼번에 X):

```ts
// 부모
transition={{ staggerChildren: 0.06, delayChildren: 0.15 }}
// 자식 항목
initial={{ opacity: 0, y: 8 }}
animate={{ opacity: 1, y: 0 }}
transition={{ duration: 0.35, ease: EASE_APPLE }}
```

## 5. 해제 (DISMISSING → IDLE)

이것이 시그니처 모션. 패널이 코어로 빨려들어간다.

```ts
exit={{
  opacity: 0,
  scale: 0.6,
  filter: "blur(8px)",
  y: -40,                 // 코어 위치 방향으로 수렴
}}
transition={{ duration: 0.45, ease: [0.4, 0, 1, 1] }}  // 가속하며 흡수
```

- 동시에 코어 복귀: `opacity 0.4 → 1`, `blur 4px → 0`, 살짝 brighten 후 안정.
- 여러 모듈이 떠 있었다면 모두 같은 코어 좌표로 수렴.

## 6. 명령 입력선 (CommandBar)

```ts
// 포커스 시
animate={{ width: "min(640px, 86vw)", borderColor: "var(--glass-border)" }}
transition={{ duration: 0.35, ease: EASE_APPLE }}

// 전송 직후: 입력 텍스트가 코어로 흘러가는 미세 모션(선택)
```

## 7. Reduced Motion

`prefers-reduced-motion: reduce`일 때:
- 호흡·ripple·수렴 모션 제거.
- 소환/해제는 단순 `opacity` 페이드(0.2s)로 대체.
- scale/blur/translate 변환 없음.

```ts
const reduce = useReducedMotion();
const summon = reduce
  ? { initial: { opacity: 0 }, animate: { opacity: 1 }, transition: { duration: 0.2 } }
  : { /* 위 4번 소환 스펙 */ };
```

## 8. 타이밍 요약표

| 단계 | 지속 | 이징 |
|------|------|------|
| 코어 호흡 | 4s loop | easeInOut |
| 인식 펄스 | 0.4s | EASE_SNAP |
| ripple | 0.8s | easeOut |
| 소환 | 0.5s | EASE_APPLE |
| 항목 stagger | 0.06s 간격 | EASE_APPLE |
| 해제(흡수) | 0.45s | 가속 ease-in |
