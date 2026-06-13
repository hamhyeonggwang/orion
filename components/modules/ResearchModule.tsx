"use client";

import { MODULE_META, RESEARCH_METRICS } from "@/lib/modules";
import { MetricRow, PanelShell } from "./Panel";

export default function ResearchModule() {
  const meta = MODULE_META.RESEARCH;
  return (
    <PanelShell title={meta.title} sub={meta.sub}>
      {RESEARCH_METRICS.map((m) => (
        <MetricRow key={m.name} {...m} />
      ))}
    </PanelShell>
  );
}
