import { requireFlag } from "@/lib/flags/server";

/**
 * The demo summons (`/summons`) sits behind `FF_SUMMONS`, like the sign-in help's button
 * that opens it; with it off, the page answers "not found".
 */
export default function SummonsLayout({ children }: { children: React.ReactNode }) {
  requireFlag("FF_SUMMONS");
  return children;
}
