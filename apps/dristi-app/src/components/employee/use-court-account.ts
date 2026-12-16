"use client";

import { useCourt } from "@/components/court/court-provider";
import { useCourtRole } from "@/components/employee/use-court-role";
import { COURT_ACCOUNTS, courtAccounts, type CourtAccount } from "@/lib/employee/sign-in";

/**
 * The account behind the live seat, in this state's spelling: its name, username and
 * courtrooms. Read from the seat rather than the sign-in, as the rail's foot does, so a
 * seat switched in Court settings never leaves a screen naming the previous person.
 */
export function useCourtAccount(): CourtAccount {
  const seat = useCourtRole();
  const { court } = useCourt();
  return courtAccounts(court)[seat] ?? COURT_ACCOUNTS[seat];
}
