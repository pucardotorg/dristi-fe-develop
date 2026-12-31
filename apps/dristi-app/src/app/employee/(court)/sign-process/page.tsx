import type { Metadata } from "next";

import { ProcessManagementScreen } from "@/components/process/process-management-screen";

export const metadata: Metadata = { title: "Process management" };

/**
 * Process management: the process this court has issued, from the envelope it waits on to
 * the return the court records. The rail's "Process management" row leads here; the URL
 * keeps its old name so links and bookmarks keep working.
 *
 * The screen is a client component throughout: tabs, pills, selection, the envelope pile
 * and the acts are all interaction, and the line comes through `useProcesses()`.
 */
export default function EmployeeSignProcessPage() {
  return <ProcessManagementScreen />;
}
