import { redirect } from "next/navigation";

import { UNDATED_HEARINGS } from "@/lib/employee/registers";

/** The old "Schedule hearing" address, kept so a saved link lands on Undated hearings. */
export default function EmployeeScheduleHearingPage() {
  redirect(UNDATED_HEARINGS.href);
}
