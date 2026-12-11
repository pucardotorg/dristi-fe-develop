import { requireFlag } from "@/lib/flags/server";

/** Every /employee/approve-copy-application screen sits behind `FF_COURT_APPROVE_COPY`; with it off, the address answers "not found". */
export default function Layout({ children }: { children: React.ReactNode }) {
  requireFlag("FF_COURT_APPROVE_COPY");
  return children;
}
