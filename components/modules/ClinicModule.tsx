"use client";

import { CLINIC_ROWS, MODULE_META } from "@/lib/modules";
import { PanelShell, Row } from "./Panel";

export default function ClinicModule() {
  const meta = MODULE_META.CLINIC;
  return (
    <PanelShell title={meta.title} sub={meta.sub}>
      {CLINIC_ROWS.map((r) => (
        <Row key={`${r.t}-${r.label}`} {...r} />
      ))}
    </PanelShell>
  );
}
