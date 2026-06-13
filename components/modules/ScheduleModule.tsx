"use client";

import { MODULE_META, SCHEDULE_ROWS } from "@/lib/modules";
import { PanelShell, Row } from "./Panel";

export default function ScheduleModule() {
  const meta = MODULE_META.SCHEDULE;
  return (
    <PanelShell title={meta.title} sub={meta.sub}>
      {SCHEDULE_ROWS.map((r) => (
        <Row key={`${r.t}-${r.label}`} {...r} />
      ))}
    </PanelShell>
  );
}
