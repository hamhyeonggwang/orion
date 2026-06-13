"use client";

import { useEffect, useState } from "react";
import { MODULE_META } from "@/lib/modules";
import { PanelShell, PanelItem } from "./Panel";

type SaveState = "saving" | "done" | "error";

export default function NoteModule() {
  const meta = MODULE_META.NOTE;
  const [state, setState] = useState<SaveState>("saving");

  useEffect(() => {
    // 목 저장 — 무대 안정성을 위해 네트워크 없이 성공 처리.
    // 실제 Notion MCP 연동 시 이 자리를 fetch로 교체하고 catch → "error".
    const id = setTimeout(() => setState("done"), 1400);
    return () => clearTimeout(id);
  }, []);

  return (
    <PanelShell title={meta.title} sub={meta.sub}>
      <PanelItem>
        {state === "saving" && (
          <div className="flex items-center gap-2.5 py-2 font-mono text-sm text-text-secondary">
            <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[rgba(255,255,255,.2)] border-t-[var(--core-from)]" />
            <span>LIFE OS에 저장 중...</span>
          </div>
        )}
        {state === "done" && (
          <div className="flex items-center gap-2.5 py-2 font-mono text-sm text-accent-ok">
            <span>✓</span>
            <span>LIFE OS에 저장 완료</span>
          </div>
        )}
        {state === "error" && (
          <div className="flex items-center gap-2.5 py-2 font-mono text-sm text-accent-warn">
            <span>⚠</span>
            <span>저장 실패 — 로컬에 임시 보관됨</span>
          </div>
        )}
      </PanelItem>
    </PanelShell>
  );
}
