import { requireFlag } from "@/lib/flags/server";

/**
 * The bail bond signing link (`/bond`) sits behind `FF_BAIL_BOND_LINK`; with it off, the
 * link answers "not found".
 */
export default function BondLayout({ children }: { children: React.ReactNode }) {
  requireFlag("FF_BAIL_BOND_LINK");
  return children;
}
