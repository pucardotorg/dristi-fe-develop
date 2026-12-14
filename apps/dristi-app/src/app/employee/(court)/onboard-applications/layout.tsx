import { requireFlag } from "@/lib/flags/server";

/** Every /employee/onboard-applications screen sits behind `FF_COURT_APPLICATIONS`; with it off, the address answers "not found". */
export default function Layout({ children }: { children: React.ReactNode }) {
  requireFlag("FF_COURT_APPLICATIONS");
  return children;
}
