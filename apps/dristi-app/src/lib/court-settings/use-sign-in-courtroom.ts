"use client";

import * as React from "react";

import { getRepository } from "./data";

type Chosen = { username: string; courtroom: string | null };

/**
 * The courtroom this username chose in Settings to sign in to, for the sign-in screen;
 * null until it is known, when none was chosen, or when the choice can't be read (not
 * connected yet, or failed): the screen then offers the account's first room, as it
 * would anyway.
 */
export function useSignInCourtroom(username: string): string | null {
  const [chosen, setChosen] = React.useState<Chosen | null>(null);

  React.useEffect(() => {
    if (!username) return;
    let current = true;
    getRepository()
      .getSignInCourtroom(username)
      .then(
        (courtroom) => {
          if (current) setChosen({ username, courtroom });
        },
        () => {
          // A preference only: the first room stands in, as it does for no choice.
        },
      );
    return () => {
      current = false;
    };
  }, [username]);

  return chosen?.username === username ? chosen.courtroom : null;
}
