// ORION 모듈 목 데이터 — 데모 단일 출처 (PRD §4)
// 평소 unmount, 명령 시 마운트되는 모듈들이 소비한다.

export type ModuleKey = "CLINIC" | "RESEARCH" | "SCHEDULE" | "NOTE";

export type TagKind = "warn" | "ok";

export interface ListRow {
  t: string;
  label: string;
  tag?: string;
  tagKind?: TagKind;
}

export interface Metric {
  name: string;
  val: string;
  /** 진행 막대 폭 (예: "73%"). 없으면 막대 미표시 */
  w?: string;
}

export const MODULE_META: Record<ModuleKey, { title: string; sub: string }> = {
  CLINIC: { title: "CLINIC", sub: "오늘 · 2026.06.13" },
  RESEARCH: { title: "RESEARCH", sub: "sLLM · ICF 분류" },
  SCHEDULE: { title: "SCHEDULE", sub: "이번 주" },
  NOTE: { title: "NOTE", sub: "Notion · LIFE OS" },
};

export const CLINIC_ROWS: ListRow[] = [
  { t: "09:30", label: "K.M. 아동 · 감각통합" },
  { t: "10:30", label: "J.S. 아동 · NDT" },
  { t: "13:00", label: "팀 ICF 회의" },
  { t: "14:00", label: "평가 · MACS", tag: "예정" },
  { t: "15:30", label: "H.R. 아동 · 작업수행" },
  { t: "—", label: "ICF 문서화 미완", tag: "2건 대기", tagKind: "warn" },
];

export const SCHEDULE_ROWS: ListRow[] = [
  { t: "월", label: "KSOT 준비 미팅" },
  { t: "수", label: "강원대 논문 지도", tag: "마감 임박", tagKind: "warn" },
  { t: "목", label: "학생 앱 프로젝트 리뷰" },
  { t: "금", label: "오후 비는 시간", tag: "2시간", tagKind: "ok" },
];

export const RESEARCH_METRICS: Metric[] = [
  { name: "sLLM 학습 진행", val: "73%", w: "73%" },
  { name: "수집 논문", val: "12건" },
  { name: "ICF 분류 데이터", val: "1,240 문장" },
];
