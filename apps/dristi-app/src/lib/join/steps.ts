/**
 * "Step 2 of 7" beside the title of the join windows (design critique, Dec 24). The total
 * must not change partway, so screens that only some people see are not steps of their own:
 * the litigants' mobile numbers belong to "who you represent", and switching profile
 * replaces the rest of the journey.
 */
export type StepCount = { step: number; total: number };

const ADVOCATE_STEPS: Record<string, number> = {
  lookup: 1,
  code: 2,
  details: 3,
  account: 4,
  role: 5,
  verify: 5,
  vakalatnama: 6,
  pay: 7,
};

const LITIGANT_STEPS: Record<string, number> = { lookup: 1, code: 2, details: 3, identity: 4 };

/**
 * `searched`: the person looks the case up. From a summons link the case is known, so
 * that step is not there and the count starts at the code.
 */
function stepIn(steps: Record<string, number>, stage: string, searched: boolean): StepCount | null {
  const place = steps[stage];
  if (!place) return null;
  const skipped = searched || stage === "lookup" ? 0 : 1;
  return { step: place - skipped, total: Math.max(...Object.values(steps)) - skipped };
}

export const advocateJoinStep = (stage: string, searched: boolean) =>
  stepIn(ADVOCATE_STEPS, stage, searched);

export const litigantJoinStep = (stage: string, searched: boolean) =>
  stepIn(LITIGANT_STEPS, stage, searched);
