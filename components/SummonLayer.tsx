"use client";

import { AnimatePresence } from "framer-motion";
import type { ModuleKey } from "@/lib/modules";
import type { RagHit } from "@/lib/orionClient";
import ClinicModule from "./modules/ClinicModule";
import ResearchModule from "./modules/ResearchModule";
import ScheduleModule from "./modules/ScheduleModule";
import NoteModule from "./modules/NoteModule";

function renderModule(active: ModuleKey, hits: RagHit[]) {
  switch (active) {
    case "CLINIC":
      return <ClinicModule key="CLINIC" />;
    case "RESEARCH":
      return <ResearchModule key="RESEARCH" hits={hits} />;
    case "SCHEDULE":
      return <ScheduleModule key="SCHEDULE" />;
    case "NOTE":
      return <NoteModule key="NOTE" />;
  }
}

/**
 * 활성 모듈 1개만 소환/해제. mode="wait"로 이전 모듈이 코어로
 * 완전히 흡수된 뒤 새 모듈이 등장 → One focus at a time (SKILL 규칙 2).
 * hits는 RESEARCH 모듈의 vault 검색 결과 (실제 모드에서만 채워짐).
 */
export default function SummonLayer({
  active,
  hits = [],
}: {
  active: ModuleKey | null;
  hits?: RagHit[];
}) {
  return (
    <div className="pointer-events-none fixed inset-0 z-[3] flex items-center justify-center pb-[16vh]">
      <AnimatePresence mode="wait">
        {active && renderModule(active, hits)}
      </AnimatePresence>
    </div>
  );
}
