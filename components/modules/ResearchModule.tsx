"use client";

import { MODULE_META, RESEARCH_METRICS } from "@/lib/modules";
import type { RagHit } from "@/lib/orionClient";
import { MetricRow, PanelItem, PanelShell } from "./Panel";

/** RAG 검색 결과 한 줄 — 문서·섹션·유사도 + 본문 미리보기 */
function HitRow({ hit }: { hit: RagHit }) {
  const preview = hit.content.replace(/\s+/g, " ").trim().slice(0, 90);
  return (
    <PanelItem>
      <div className="py-[7px]">
        <div className="flex items-baseline justify-between gap-3">
          <span className="flex-1 truncate text-[15px] text-text-primary">
            {hit.doc_title}
          </span>
          <span className="shrink-0 font-mono text-[11px] tracking-[0.3px] text-text-secondary">
            {hit.section} · {Math.round(hit.score * 100)}%
          </span>
        </div>
        <p className="mt-0.5 truncate text-[12px] text-text-secondary">
          {preview}
        </p>
      </div>
    </PanelItem>
  );
}

/** RESEARCH 모듈 — hits가 있으면 vault 검색 결과(+답변), 없으면 기존 목 지표(폴백) */
export default function ResearchModule({
  hits = [],
  answer = "",
  answerLoading = false,
  modelLabel = "",
}: {
  hits?: RagHit[];
  answer?: string;
  answerLoading?: boolean;
  modelLabel?: string;
}) {
  const meta = MODULE_META.RESEARCH;

  if (hits.length > 0) {
    return (
      <PanelShell title={meta.title} sub={`OTwiki vault · ${hits.length}건`}>
        {(answerLoading || answer) && (
          <PanelItem>
            <div className="pb-1">
              {answerLoading ? (
                <span className="animate-pulse font-mono text-[12px] tracking-[0.3px] text-text-secondary">
                  vault 근거로 답변 생성 중…
                </span>
              ) : (
                <p className="whitespace-pre-wrap text-[14px] leading-relaxed text-text-primary">
                  {answer}
                </p>
              )}
            </div>
            {!answerLoading && answer && modelLabel && (
              <div className="mt-1.5 font-mono text-[10px] tracking-[0.3px] text-core-from opacity-70">
                ⟢ {modelLabel}
              </div>
            )}
            <div className="mb-1 mt-4 font-mono text-[11px] uppercase tracking-[0.5px] text-text-tertiary">
              출처
            </div>
            <div className="mb-1 h-px bg-[var(--glass-border)]" />
          </PanelItem>
        )}
        {hits.map((h, i) => (
          <HitRow key={`${h.source}-${i}`} hit={h} />
        ))}
      </PanelShell>
    );
  }

  return (
    <PanelShell title={meta.title} sub={meta.sub}>
      {RESEARCH_METRICS.map((m) => (
        <MetricRow key={m.name} {...m} />
      ))}
    </PanelShell>
  );
}
