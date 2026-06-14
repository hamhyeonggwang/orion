"use client";

import { useEffect, useState } from "react";
import { MODULE_META } from "@/lib/modules";
import { PanelShell, PanelItem } from "./Panel";

type SaveState = "saving" | "done" | "error";

/** saveState가 주어지면(실제 모드) 외부 제어, 없으면(데모) 목 저장 애니메이션 */
export default function NoteModule({
  saveState,
  notePath = "",
}: {
  saveState?: SaveState;
  notePath?: string;
}) {
  const meta = MODULE_META.NOTE;
  const [localState, setLocalState] = useState<SaveState>("saving");

  useEffect(() => {
    if (saveState) return; // 실제 모드는 외부에서 상태를 넘긴다
    const id = setTimeout(() => setLocalState("done"), 1400);
    return () => clearTimeout(id);
  }, [saveState]);

  const state = saveState ?? localState;

  return (
    <PanelShell title={meta.title} sub={notePath ? "OTwiki vault" : meta.sub}>
      <PanelItem>
        {state === "saving" && (
          <div className="flex items-center gap-2.5 py-2 font-mono text-sm text-text-secondary">
            <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[rgba(255,255,255,.2)] border-t-[var(--core-from)]" />
            <span>vault에 저장 중...</span>
          </div>
        )}
        {state === "done" && (
          <div className="py-2">
            <div className="flex items-center gap-2.5 font-mono text-sm text-accent-ok">
              <span>✓</span>
              <span>vault에 저장 완료</span>
            </div>
            {notePath && (
              <div className="mt-1.5 break-all font-mono text-[11px] tracking-[0.3px] text-text-tertiary">
                {notePath}
              </div>
            )}
          </div>
        )}
        {state === "error" && (
          <div className="flex items-center gap-2.5 py-2 font-mono text-sm text-accent-warn">
            <span>⚠</span>
            <span>저장 실패 — vault 서버를 확인하세요</span>
          </div>
        )}
      </PanelItem>
    </PanelShell>
  );
}
