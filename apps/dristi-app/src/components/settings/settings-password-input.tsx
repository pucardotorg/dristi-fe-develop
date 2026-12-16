"use client";

import * as React from "react";
import { EyeIcon, EyeOffIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";

type SettingsPasswordInputProps = Omit<React.ComponentProps<typeof InputGroupInput>, "type">;

/**
 * A password field with a show / hide eye at its end, the same as the sign-in page's
 * (stakeholder review A7, 9 Dec 2026). Each field shows or hides on its own.
 */
export function SettingsPasswordInput(props: SettingsPasswordInputProps) {
  const t = useTranslations();
  const [revealed, setRevealed] = React.useState(false);
  return (
    <InputGroup>
      <InputGroupInput {...props} type={revealed ? "text" : "password"} />
      <InputGroupAddon align="inline-end">
        <InputGroupButton
          size="icon-sm"
          aria-label={t(
            revealed ? "settingsPasswordInput_hidePassword" : "settingsPasswordInput_showPassword",
          )}
          aria-pressed={revealed}
          onClick={() => setRevealed((value) => !value)}
        >
          {revealed ? <EyeOffIcon aria-hidden /> : <EyeIcon aria-hidden />}
        </InputGroupButton>
      </InputGroupAddon>
    </InputGroup>
  );
}
