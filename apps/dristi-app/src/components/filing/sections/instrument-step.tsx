"use client";

import * as React from "react";

import { getStep, stepTitle } from "@/lib/filing/steps";
import { useFiling } from "@/lib/filing/store";
import { ChequeSection } from "@/components/filing/sections/cheque-section";
import { MandateSection } from "@/components/filing/sections/mandate-section";

/**
 * The step that holds the dishonoured instrument: the cheque on a Section 138 draft, the
 * mandate and its failed debits on a PSS Act draft. Same place in the walk, same route.
 */
export function InstrumentStep() {
  const { draft } = useFiling();
  const pss = draft.caseType === "pss25";

  // The route's tab title is the cheque's, set before the draft is known; a PSS Act draft
  // names its own step there too (PSS-02).
  React.useEffect(() => {
    if (!pss) return;
    const cheque = getStep("cheque").title;
    document.title = document.title.replace(cheque, stepTitle("cheque", "pss25"));
  }, [pss]);

  return pss ? <MandateSection /> : <ChequeSection />;
}
