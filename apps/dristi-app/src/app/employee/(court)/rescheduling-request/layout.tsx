import { requireFlag } from "@/lib/flags/server";

/** Every /employee/rescheduling-request screen sits behind `FF_COURT_HEARINGS`; with it off, the address answers "not found". */
export default function Layout({ children }: { children: React.ReactNode }) {
  requireFlag("FF_COURT_HEARINGS");
  return children;
}
