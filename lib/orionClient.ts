// ORiON Agent Router(#7) 클라이언트 — 실제 모드(?real=1)에서만 사용.
// 백엔드가 LLM(#8)으로 의도를 분류하고 SQLite(#9)에 기록한 결과를 받는다.
// 어떤 실패든 null을 돌려주면 호출부가 로컬 commandRouter로 폴백한다 (무대 안정성).

import type { RouteResult } from "./commandRouter";

// 백엔드 주소: localStorage(런타임 ?api= 저장) > 빌드 환경변수 > 로컬 기본.
// 터널 URL이 바뀌어도 재배포 없이 ?api=<주소> 한 번으로 갱신된다.
function apiBase(): string {
  if (typeof window !== "undefined") {
    const saved = localStorage.getItem("orion.api");
    if (saved) return saved;
  }
  return process.env.NEXT_PUBLIC_ORION_API ?? "http://localhost:8000";
}

/** JSON 헤더 + (있으면) PIN 인증 헤더. 터널로 노출된 백엔드 보호용. */
function authHeaders(): Record<string, string> {
  const h: Record<string, string> = { "Content-Type": "application/json" };
  if (typeof window !== "undefined") {
    const pin = localStorage.getItem("orion.pin");
    if (pin) h["X-Orion-Pin"] = pin;
  }
  return h;
}

export interface RagHit {
  doc_title: string;
  section: string;
  source: string;
  category: string;
  score: number;
  content: string;
}

export interface CommandResult {
  module: RouteResult; // ModuleKey | "DISMISS" | null
  reply: string;
  source: "llm" | "fallback";
  model?: string;
  logId: number;
  hits?: RagHit[]; // RESEARCH일 때 vault 의미검색 결과
}

export interface AnswerResult {
  answer: string;
  hits: RagHit[];
  model?: string; // 실제 답변에 쓰인 모델 (auto면 해소된 결과)
}

export interface ModelInfo {
  id: string;
  label: string;
  desc: string;
}

export interface NoteResult {
  saved: boolean;
  path: string;
  filename: string;
}

/** RESEARCH 후속(스트리밍) — 토큰이 도착할 때마다 onToken, 첫 이벤트로 onModel.
 *  성공 시 true. 실패 시 false → 호출부가 비스트리밍 requestAnswer로 폴백. */
export async function streamAnswer(
  text: string,
  model: string | undefined,
  onToken: (t: string) => void,
  onModel: (m: string) => void,
): Promise<boolean> {
  try {
    const res = await fetch(`${apiBase()}/answer/stream`, {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({ text, model }),
    });
    if (!res.ok || !res.body) return false;
    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let buf = "";
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      let idx: number;
      while ((idx = buf.indexOf("\n\n")) >= 0) {
        const line = buf.slice(0, idx).replace(/^data: /, "").trim();
        buf = buf.slice(idx + 2);
        if (!line) continue;
        try {
          const d = JSON.parse(line);
          if (d.model) onModel(d.model);
          if (d.token) onToken(d.token);
        } catch {
          /* 부분 라인은 무시 */
        }
      }
    }
    return true;
  } catch {
    return false;
  }
}

/** NOTE 후속 — vault에 노트 저장. 실패 시 null. */
export async function saveNote(
  title: string,
  content: string,
  signal?: AbortSignal,
): Promise<NoteResult | null> {
  try {
    const res = await fetch(`${apiBase()}/note`, {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({ title, content }),
      signal,
    });
    if (!res.ok) return null;
    return (await res.json()) as NoteResult;
  } catch {
    return null;
  }
}

/** 답변 모델 카탈로그. 실패 시 빈 배열. */
export async function listModels(): Promise<ModelInfo[]> {
  try {
    const res = await fetch(`${apiBase()}/models`, { headers: authHeaders() });
    if (!res.ok) return [];
    return (await res.json()).models ?? [];
  } catch {
    return [];
  }
}

/** ?real=1일 때 명령을 백엔드로 보낸다. 실패 시 null → 호출부가 로컬 폴백. */
export async function sendCommand(
  text: string,
  signal?: AbortSignal,
): Promise<CommandResult | null> {
  try {
    const res = await fetch(`${apiBase()}/command`, {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({ text }),
      signal,
    });
    if (!res.ok) return null;
    return (await res.json()) as CommandResult;
  } catch {
    return null;
  }
}

/** RESEARCH 후속 — vault 근거 LLM 답변. 검색보다 느려서 카드 표시 후 별도 호출.
 *  model이 null/"auto"면 백엔드가 질문 복잡도로 자동 선택. */
export async function requestAnswer(
  text: string,
  model?: string,
  signal?: AbortSignal,
): Promise<AnswerResult | null> {
  try {
    const res = await fetch(`${apiBase()}/answer`, {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({ text, model }),
      signal,
    });
    if (!res.ok) return null;
    return (await res.json()) as AnswerResult;
  } catch {
    return null;
  }
}
