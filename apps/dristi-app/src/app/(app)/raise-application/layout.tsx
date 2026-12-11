import { requireFlag } from "@/lib/flags/server";

/** Raise application sits behind `FF_RAISE_APPLICATION`; with it off, the address answers "not found". */
export default function RaiseApplicationLayout({ children }: { children: React.ReactNode }) {
  requireFlag("FF_RAISE_APPLICATION");
  return children;
}
