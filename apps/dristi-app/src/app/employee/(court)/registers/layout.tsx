import { requireFlag } from "@/lib/flags/server";

/** Every /employee/registers screen sits behind `FF_COURT_REGISTERS`; with it off, the address answers "not found". */
export default function Layout({ children }: { children: React.ReactNode }) {
  requireFlag("FF_COURT_REGISTERS");
  return children;
}
