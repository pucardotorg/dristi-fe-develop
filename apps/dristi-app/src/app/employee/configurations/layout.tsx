import { requireFlag } from "@/lib/flags/server";

/** Every /employee/configurations screen sits behind `FF_COURT_CONFIGURATIONS`; with it off, the address answers "not found". */
export default function Layout({ children }: { children: React.ReactNode }) {
  requireFlag("FF_COURT_CONFIGURATIONS");
  return children;
}
