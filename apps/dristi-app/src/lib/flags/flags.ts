/**
 * Feature flags: the one list of features that can be switched off (issue #94).
 *
 * Each feature has its own flag, so it can later be switched on its own. For now every flag
 * follows `FF_ALPHA_RELEASE`: on in the alpha deployment, off everywhere else. The value is
 * read on the server at request time (`./server.ts`), so one Docker image serves both.
 *
 * Flags only decide what the UI shows and calls. They are not a permission check.
 */

/** Every flag the app knows. Add one here, with its entry in `FLAGS`. */
export type FlagName = "FF_BULK_EFILING";

/** Where a flag's value comes from. More sources (the backend's flag list) come later. */
type FlagSource = "alpha-release";

type FlagDefinition = {
  source: FlagSource;
  /** What the flag hides when it is off. */
  description: string;
};

export const FLAGS: Readonly<Record<FlagName, FlagDefinition>> = {
  FF_BULK_EFILING: {
    source: "alpha-release",
    description: "Bulk filing: the dashboard card and every /filings/bulk screen.",
  },
};

export type Flags = Readonly<Record<FlagName, boolean>>;

/** The server environment the flags are worked out from. */
export type FlagEnv = { FF_ALPHA_RELEASE?: string };

/**
 * Whether an env value means on. Only "true" does, in any case and ignoring spaces:
 * `.env.example` documents "true", and the release notes write "True".
 */
export function isOn(raw: string | undefined): boolean {
  return raw?.trim().toLowerCase() === "true";
}

/** Every flag's value for this environment. Unset or unreadable means off. */
export function resolveFlags(env: FlagEnv): Flags {
  const alphaRelease = isOn(env.FF_ALPHA_RELEASE);
  const names = Object.keys(FLAGS) as FlagName[]; // the keys of FLAGS, typed by FlagName
  return Object.fromEntries(
    names.map((name) => [name, FLAGS[name].source === "alpha-release" && alphaRelease]),
  ) as Flags; // built from every FlagName above, so no flag is missing
}

/** Every flag off: what a real user sees, and the answer outside the provider. */
export const FLAGS_OFF: Flags = resolveFlags({});
