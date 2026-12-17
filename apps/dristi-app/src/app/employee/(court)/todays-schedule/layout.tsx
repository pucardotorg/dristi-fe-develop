import { requireFlag } from "@/lib/flags/server";

/** Every /employee/todays-schedule screen sits behind `FF_COURT_COMBINED_VIEWS`; with it off, the address answers "not found". */
export default function Layout({ children }: { children: React.ReactNode }) {
  requireFlag("FF_COURT_COMBINED_VIEWS");
  return children;
}
