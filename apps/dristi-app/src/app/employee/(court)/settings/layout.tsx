import { requireFlag } from "@/lib/flags/server";

/** Every /employee/settings screen sits behind `FF_COURT_SETTINGS`, as its rail row does; with it off, the address answers "not found". */
export default function Layout({ children }: { children: React.ReactNode }) {
  requireFlag("FF_COURT_SETTINGS");
  return children;
}
