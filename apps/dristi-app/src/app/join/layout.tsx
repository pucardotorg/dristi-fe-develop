import { requireFlag } from "@/lib/flags/server";

/**
 * The summons link (`/join/<token>`) sits behind `FF_JOIN_CASE`, like Join a case's rail
 * row and Home cards; with it off, the link answers "not found".
 */
export default function JoinLinkLayout({ children }: { children: React.ReactNode }) {
  requireFlag("FF_JOIN_CASE");
  return children;
}
