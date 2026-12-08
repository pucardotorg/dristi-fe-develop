/**
 * Bridge a backend scrutiny flag to the filing form's defect target, so the existing
 * correction screen (which reads/writes the draft by `DefectTarget`) can be driven from the
 * backend's corrections instead of the sandbox tasks store.
 *
 * The backend flags fields by a court ref (`CHQ-1[0]`, `JUR-9`) — field id + 0-based
 * ordinal; this maps the ones the filing form can render to their `{step, instance, field}`.
 * Fields the form has no control for (a notice's delivery/return, the delay prayer) map to
 * `null`: the screen shows those read-only, to keep as filed with an explanation. Pure, so
 * it is tested without the form.
 */

import type { DefectTarget } from "@/lib/tasks/types";
import type { TargetableStep } from "./targets";

/**
 * Backend field id → the filing form step and field key it is edited by.
 *
 * The auto-marked derived dates — cause of action (`JUR-9`) and complaint filing (`JUR-10`),
 * and the delay (`JUR-11`) — are deliberately absent: the form computes them (service + 15
 * days; today) and shows them read-only, so they are not correctable fields. The backend
 * answers a chain-marked date when its source date is answered, so leaving them out here is
 * safe for submit — the filer corrects the source date and these follow.
 */
const FIELD_TARGET: Record<string, { step: TargetableStep; field: string }> = {
  "LIT-5": { step: "complainant", field: "age" },
  "LIT-9": { step: "complainant", field: "res" },
  "CHQ-1": { step: "cheque", field: "dateOnCheque" },
  "CHQ-3": { step: "cheque", field: "amount" },
  "CHQ-8": { step: "cheque", field: "presentDate" },
  "CHQ-9": { step: "cheque", field: "returnDate" },
  "LDN-2": { step: "demand-notice", field: "dispatchDate" },
  "LDN-6": { step: "demand-notice", field: "deliveryDate" },
};

/** The field id and 0-based ordinal of a ref like `CHQ-1[0]`, or `null` if it is not one. */
export function parseFieldRef(ref: string): { fieldId: string; instance: number } | null {
  const match = /^([A-Z]+-\d+)(?:\[(\d+)\])?$/.exec(ref);
  if (!match) return null;
  return { fieldId: match[1] ?? "", instance: match[2] !== undefined ? Number(match[2]) : 0 };
}

/**
 * The filing-form target for a field flag's ref, or `null` when the form has no control for
 * it (the screen then shows that item read-only, to keep with an explanation). `label` and
 * `sectionLabel` are the officer's words, carried onto the target for the screen's breadcrumb.
 */
export function fieldTargetForRef(
  ref: string,
  label: string,
  sectionLabel: string,
): DefectTarget | null {
  const parsed = parseFieldRef(ref);
  if (!parsed) return null;
  const map = FIELD_TARGET[parsed.fieldId];
  if (!map) return null;
  return {
    kind: "field",
    step: map.step,
    instance: parsed.instance,
    field: map.field,
    label,
    sectionLabel,
  };
}
