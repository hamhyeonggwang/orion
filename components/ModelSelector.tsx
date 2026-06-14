"use client";

import type { ModelInfo } from "@/lib/orionClient";

/**
 * 답변 모델 셀렉터 — 우측 상단에 은은하게. hover/focus 시 선명해진다.
 * AUTO면 질문 복잡도로 백엔드가 자동 선택, 나머지는 수동 고정.
 */
export default function ModelSelector({
  models,
  selected,
  onSelect,
}: {
  models: ModelInfo[];
  selected: string;
  onSelect: (id: string) => void;
}) {
  if (models.length === 0) return null;
  return (
    <div className="pointer-events-auto fixed right-5 top-5 z-[5] flex gap-1.5 opacity-35 transition-opacity duration-300 ease-apple hover:opacity-100 focus-within:opacity-100">
      {models.map((m) => (
        <button
          key={m.id}
          type="button"
          onClick={() => onSelect(m.id)}
          title={m.desc}
          aria-pressed={selected === m.id}
          className={`rounded-pill border px-3 py-1 font-mono text-[11px] tracking-[0.3px] transition-[color,border-color,background-color] duration-200 ${
            selected === m.id
              ? "border-[rgba(94,158,255,.5)] bg-[rgba(94,158,255,.12)] text-core-from"
              : "border-[var(--glass-border)] text-text-secondary hover:text-text-primary"
          }`}
        >
          {m.label}
        </button>
      ))}
    </div>
  );
}
