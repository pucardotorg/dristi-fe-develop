import type { ApprovalStatus, BackendRole, CurrentAccount } from "@/lib/auth";

/** Which details section Settings shows for an account. */
export type AccountKind = "litigant" | "advocate" | "clerk";

/** What Settings shows about the signed-in account, from `GET /users/me`. */
export type AccountDetails = {
  kind: AccountKind;
  /** Null when the backend gave none: Settings then keeps the name it already had. */
  name: string | null;
  /** The Bar registration number (advocate) or clerk registration number (clerk). */
  registrationNumber: string | null;
  approvalStatus: ApprovalStatus | null;
};

/** A power of attorney signs in to the litigant side, so it reads as a litigant here. */
const KIND_OF: Record<BackendRole, AccountKind> = {
  LITIGANT: "litigant",
  POWER_OF_ATTORNEY: "litigant",
  ADVOCATE: "advocate",
  CLERK: "clerk",
};

export function accountDetailsOf(account: CurrentAccount): AccountDetails {
  const kind = KIND_OF[account.role];
  const name = account.name?.trim() || null;
  if (kind === "litigant") {
    return { kind, name, registrationNumber: null, approvalStatus: null };
  }
  return {
    kind,
    name,
    registrationNumber: (kind === "advocate" ? account.barNumber : account.clerkNumber) ?? null,
    approvalStatus: account.approvalStatus ?? null,
  };
}
