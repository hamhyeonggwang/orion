"use client";

import { AnimatePresence } from "framer-motion";
import type { ModuleKey } from "@/lib/modules";
import ClinicModule from "./modules/ClinicModule";
import ResearchModule from "./modules/ResearchModule";
import ScheduleModule from "./modules/ScheduleModule";
import NoteModule from "./modules/NoteModule";

const MODULES: Record<ModuleKey, () => JSX.Element> = {
  CLINIC: ClinicModule,
  RESEARCH: ResearchModule,
  SCHEDULE: ScheduleModule,
  NOTE: NoteModule,
};

/**
 * 활성 모듈 1개만 소환/해제. mode="wait"로 이전 모듈이 코어로
 * 완전히 흡수된 뒤 새 모듈이 등장 → One focus at a time (SKILL 규칙 2).
 */
export default function SummonLayer({ active }: { active: ModuleKey | null }) {
  const Module = active ? MODULES[active] : null;
  return (
    <div className="pointer-events-none fixed inset-0 z-[3] flex items-center justify-center pb-[16vh]">
      <AnimatePresence mode="wait">
        {Module && <Module key={active} />}
      </AnimatePresence>
    </div>
  );
}
