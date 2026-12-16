import { requireFlag } from "@/lib/flags/server";

/** Every /vakalatnama screen sits behind `FF_VAKALATNAMA`; with it off, the address answers "not found". */
export default function VakalatnamaLayout({ children }: { children: React.ReactNode }) {
  requireFlag("FF_VAKALATNAMA");
  return children;
}
