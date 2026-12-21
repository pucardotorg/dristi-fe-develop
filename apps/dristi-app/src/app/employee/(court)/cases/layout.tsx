import { requireFlag } from "@/lib/flags/server";

/** Every /employee/cases screen sits behind `FF_COURT_ALL_CASES`; with it off, the address answers "not found". */
export default function Layout({ children }: { children: React.ReactNode }) {
  requireFlag("FF_COURT_ALL_CASES");
  return children;
}
