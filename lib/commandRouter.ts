// 명령 문자열 → 모듈 키 매핑 (+ 데모 모드 고정 시나리오)
// 무대 안정성을 위해 키워드 매칭이 빗나가도 폴백되게 한다 (DEMO_SCRIPT 안정화 가이드).

import type { ModuleKey } from "./modules";

export type RouteResult = ModuleKey | "DISMISS" | null;

interface Route {
  keys: string[];
  mod: RouteResult;
}

const ROUTES: Route[] = [
  { keys: ["임상", "세션", "환자", "오늘 일정", "진료"], mod: "CLINIC" },
  { keys: ["연구", "논문", "sllm", "진행", "학습"], mod: "RESEARCH" },
  { keys: ["스케줄", "다음 주", "이번 주", "미팅", "비는", "약속", "일정"], mod: "SCHEDULE" },
  { keys: ["노션", "정리", "저장", "문서"], mod: "NOTE" },
  { keys: ["고마워", "닫아", "됐어", "꺼", "그만"], mod: "DISMISS" },
];

/** 자유 입력 → 모듈/해제/미인식(null) */
export function route(text: string): RouteResult {
  const t = text.toLowerCase();
  for (const r of ROUTES) {
    if (r.keys.some((k) => t.includes(k.toLowerCase()))) return r.mod;
  }
  return null;
}

/**
 * 데모 고정 시나리오 (DEMO_SCRIPT 무대 흐름).
 * STT/오타로 키워드가 빗나가도 정해진 순서대로 진행되게 한다.
 */
export const DEMO_SEQUENCE: RouteResult[] = [
  "CLINIC",
  "RESEARCH",
  "NOTE",
  "DISMISS",
];

/** 데모 모드에서 step 번째 명령이 무엇이든 시퀀스대로 반환 */
export function demoStep(step: number): RouteResult {
  return DEMO_SEQUENCE[step % DEMO_SEQUENCE.length];
}
