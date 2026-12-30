import { requireFlag } from "@/lib/flags/server";

/** `/hearings` sits behind `FF_HEARINGS`; with it off, the address answers "not found". */
export default function HearingsLayout({ children }: { children: React.ReactNode }) {
  requireFlag("FF_HEARINGS");
  return children;
}
