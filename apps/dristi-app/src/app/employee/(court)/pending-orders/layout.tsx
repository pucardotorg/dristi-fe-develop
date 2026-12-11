import { requireFlag } from "@/lib/flags/server";

/** Every /employee/pending-orders screen sits behind `FF_COURT_PENDING_ORDERS`; with it off, the address answers "not found". */
export default function Layout({ children }: { children: React.ReactNode }) {
  requireFlag("FF_COURT_PENDING_ORDERS");
  return children;
}
