import { requireFlag } from "@/lib/flags/server";

/** Every /employee/sign-witness-deposition screen sits behind `FF_COURT_SIGNING`; with it off, the address answers "not found". */
export default function Layout({ children }: { children: React.ReactNode }) {
  requireFlag("FF_COURT_SIGNING");
  return children;
}
