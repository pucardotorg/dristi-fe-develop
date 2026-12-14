import { requireFlag } from "@/lib/flags/server";

/** Every /people screen sits behind `FF_PEOPLE`; with it off, the address answers "not found". */
export default function PeopleLayout({ children }: { children: React.ReactNode }) {
  requireFlag("FF_PEOPLE");
  return children;
}
