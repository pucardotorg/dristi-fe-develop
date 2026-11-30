"use client";

import { SettingsCard } from "@/components/settings/settings-card";
import type { TemplatePlace } from "@/lib/templates/types";

import { TemplatesPanel } from "./templates-panel";

/**
 * Settings › Templates: the section's name and “New … template” in the card's header;
 * the search, the tabs and the table in its body.
 */
export function TemplatesSettingsSection({ places }: { places: readonly TemplatePlace[] }) {
  return (
    <TemplatesPanel
      places={places}
      frame={(body, newButton) => (
        <SettingsCard sectionTitle headerAction={newButton}>
          <div className="flex min-w-0 flex-col gap-4">{body}</div>
        </SettingsCard>
      )}
    />
  );
}
