import { redirect } from "next/navigation";

import { TEMPLATES_SETTINGS_HREF } from "@/lib/citizen-settings/settings-sections";

/** Templates are edited in Settings now (fix list A8); old links and bookmarks land there. */
export default function DetailsFormatsPage() {
  redirect(TEMPLATES_SETTINGS_HREF);
}
