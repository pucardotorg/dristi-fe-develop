import type { Metadata } from "next";

import { ScheduleScreen } from "@/components/employee/schedule-screen";
import { UNDATED_HEARINGS } from "@/lib/employee/registers";

export const metadata: Metadata = { title: UNDATED_HEARINGS.label };

/**
 * Cases with no next hearing date — the old "Schedule hearing" queue, now a card under the
 * Dashboard's Registers tab rather than a rail row (court rail cleanup, owner 2026-11-23).
 * A static segment, so it wins over `registers/[registerId]`.
 *
 * The screen is a client component throughout: the filters, paging and row menus are all
 * interaction. There is no backend behind it — `lib/employee/schedule.ts` says exactly what
 * the data is and is not.
 */
export default function EmployeeUndatedHearingsPage() {
  return <ScheduleScreen />;
}
