import { requireFlag } from "@/lib/flags/server";

/** Every /cases screen sits behind `FF_CASES`; with it off, the address answers "not found". */
export default function CasesAreaLayout({ children }: { children: React.ReactNode }) {
  requireFlag("FF_CASES");
  return children;
}
