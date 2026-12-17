import { NextResponse } from "next/server";

import { getFlag } from "@/lib/flags/server";

/**
 * Bulk filing's API answers "not found" while `FF_BULK_EFILING` is off, as its screens do.
 * A layout guards pages only, and this covers every `/api/bulk` route, today's and later
 * ones, in one place rather than a check in each handler.
 */
export function proxy() {
  if (!getFlag("FF_BULK_EFILING")) return new NextResponse("Not found", { status: 404 });
  return NextResponse.next();
}

export const config = {
  matcher: "/api/bulk/:path*",
};
