import { requireFlag } from "@/lib/flags/server";

/** Every /employee/delay-condonation screen sits behind `FF_COURT_COGNIZANCE`; with it off, the address answers "not found". */
export default function Layout({ children }: { children: React.ReactNode }) {
  requireFlag("FF_COURT_COGNIZANCE");
  return children;
}
