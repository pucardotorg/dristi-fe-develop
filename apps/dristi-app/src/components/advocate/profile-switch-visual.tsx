"use client";

import { ChevronRightIcon } from "lucide-react";

import { cn } from "@/lib/utils";

import "./profile-switch.css";

/** Initials for the avatar, without the "Adv." honorific. */
function initialsOf(name: string) {
  const parts = name
    .replace(/^Adv\.\s*/, "")
    .trim()
    .split(/\s+/);
  return (
    (parts[0]?.[0] ?? "") + (parts.length > 1 ? (parts.at(-1)?.[0] ?? "") : "")
  ).toUpperCase();
}

function ProfileNode({
  caption,
  name,
  profile,
  current,
}: {
  caption: string;
  name: string;
  profile: string;
  /** The profile being left reads quieter; the one being entered carries the brand. */
  current: boolean;
}) {
  return (
    <div className="flex w-28 min-w-0 flex-col items-center gap-2 text-center sm:w-36">
      <span className="text-caption text-muted-foreground">{caption}</span>
      <span
        aria-hidden
        className={cn(
          "flex size-12 items-center justify-center rounded-full text-body font-semibold",
          current
            ? "bg-surface-sunken text-muted-foreground"
            : "bg-primary text-primary-foreground",
        )}
      >
        {initialsOf(name)}
      </span>
      <span className="flex flex-col">
        <span
          className={cn("text-body-compact", current ? "text-muted-foreground" : "font-semibold")}
        >
          {profile}
        </span>
        <span className="text-caption text-muted-foreground">{name}</span>
      </span>
    </div>
  );
}

/**
 * The profile now, an arrow that flows, and the profile after switching: one line,
 * centred, so the step reads as a switch before a word of it is read (owner,
 * 2026-11-26). Same person both sides; only the profile changes.
 */
export function ProfileSwitchVisual({
  name,
  fromCaption,
  fromProfile,
  toCaption,
  toProfile,
  label,
}: {
  name: string;
  fromCaption: string;
  fromProfile: string;
  toCaption: string;
  toProfile: string;
  /** Read by screen readers in place of the picture, "Advocate profile to Litigant profile". */
  label: string;
}) {
  return (
    <div role="img" aria-label={label} className="flex items-center justify-center gap-2 sm:gap-4">
      <ProfileNode caption={fromCaption} name={name} profile={fromProfile} current />
      <div aria-hidden className="mb-10 flex w-14 shrink-0 items-center sm:w-28">
        <div className="profile-switch-track flex-1">
          <span className="profile-switch-pulse" />
        </div>
        <ChevronRightIcon className="-ml-2 size-5 text-primary" strokeWidth={2.5} />
      </div>
      <ProfileNode caption={toCaption} name={name} profile={toProfile} current={false} />
    </div>
  );
}
