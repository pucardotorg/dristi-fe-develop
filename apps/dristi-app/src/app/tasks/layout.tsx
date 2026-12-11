import type { Metadata } from "next";

import { TasksProvider } from "@/lib/tasks/store";
import { AppShell } from "@/components/shell/app-shell";
import { requireFlag } from "@/lib/flags/server";

export const metadata: Metadata = {
  title: "Take action",
};

/**
 * The tasks area: one store, one shell, one toaster for every screen under `/tasks`.
 * Behind `FF_TAKE_ACTION`: with it off, every address here answers "not found".
 */
export default function TasksLayout({ children }: { children: React.ReactNode }) {
  requireFlag("FF_TAKE_ACTION");
  return (
    <TasksProvider>
      <AppShell>{children}</AppShell>
    </TasksProvider>
  );
}
