import { requireFlag } from "@/lib/flags/server";

/**
 * The feedback kit (`/feedback-kit`) sits behind `FF_FEEDBACK_KIT`; with it off, the page
 * answers "not found".
 */
export default function FeedbackKitLayout({ children }: { children: React.ReactNode }) {
  requireFlag("FF_FEEDBACK_KIT");
  return children;
}
