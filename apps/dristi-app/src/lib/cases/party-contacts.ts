/**
 * Contact details for the people on a case (View Case `PTY-33`–`PTY-40`), in
 * the shape e-filing collects them (efiling.md §5, §6, §8, §13).
 *
 * **What a person has is the record's; what a pane shows is the role's.** One
 * person keeps one set of details wherever they appear: Anjali Nair is a party
 * in person on one case, an accused on another and a power of attorney holder
 * on a third, and her phone does not change between them. Which of those
 * details a pane shows depends on the role she is shown in (`CONTACT_RULES`):
 * a police station is shown for an accused and not for a complainant, an age
 * is shown for a person and never for an institution.
 *
 * **Demo data.** People in the authored case packs have their details written
 * out in `parties-dummy.json` (`contactRegister`), including the edge cases a
 * reviewer needs to see: a detail never given, an accused whose phone and
 * email the filer declared unknown, a current address that differs from the
 * permanent one. Everyone else gets steady made-up details from their name,
 * so a case outside the packs does not read as empty.
 */
import type { Address } from "@/lib/filing/types";
import pack from "./parties-dummy.json";

/** One address on record, with the police station that serves it when held. */
export type RecordAddress = {
  /** Permanent or current (LIT-7, LIT-9, LIT-14, LIT-16). Absent elsewhere. */
  kind?: "permanent" | "current";
  address: Address;
  policeStation?: string;
};

export type Gender = "male" | "female" | "other";

export type PersonContact = {
  age?: number;
  gender?: Gender;
  phone?: string;
  email?: string;
  /**
   * The filer declared they know neither the phone nor the email (ACC-6,
   * ACC-7, ACC-16, ACC-17). Not the same as a detail never given: the screen
   * says "Not known", not "Not given".
   */
  notKnown?: boolean;
  /** An institution complainant's CIN or PAN (LIT-18a). */
  cinPan?: string;
  addresses: RecordAddress[];
};

/** The roles of `PTY-33`–`PTY-40`, each with its own set of details. */
export type ContactRole =
  | "complainant-individual"
  | "complainant-institution"
  | "authorised-representative"
  | "accused-individual"
  | "accused-institution"
  | "person-in-charge"
  | "poa-holder"
  | "witness";

/**
 * What each role shows beyond phone, email and addresses, which every role
 * shows. Designation is shown where the role has one, from the party record.
 */
export type ContactRule = {
  age: boolean;
  gender: boolean;
  cinPan: boolean;
  /** Each address with its police station (`PTY-36`–`PTY-38`). */
  policeStation: boolean;
  /** Addresses named permanent and current, as e-filing asks for them. */
  addressKinds: boolean;
};

export const CONTACT_RULES: Record<ContactRole, ContactRule> = {
  /* PTY-33 */
  "complainant-individual": {
    age: true,
    gender: true,
    cinPan: false,
    policeStation: false,
    addressKinds: true,
  },
  /* PTY-34 */
  "complainant-institution": {
    age: false,
    gender: false,
    cinPan: true,
    policeStation: false,
    addressKinds: false,
  },
  /* PTY-35 */
  "authorised-representative": {
    age: true,
    gender: true,
    cinPan: false,
    policeStation: false,
    addressKinds: false,
  },
  /* PTY-36. E-filing §8 asks no age for an accused; shown anyway (owner,
     Dec 17), so it reads "Not given" until the record holds one. */
  "accused-individual": {
    age: true,
    gender: false,
    cinPan: false,
    policeStation: true,
    addressKinds: false,
  },
  /* PTY-37 */
  "accused-institution": {
    age: false,
    gender: false,
    cinPan: false,
    policeStation: true,
    addressKinds: false,
  },
  /* PTY-38 */
  "person-in-charge": {
    age: false,
    gender: false,
    cinPan: false,
    policeStation: true,
    addressKinds: false,
  },
  /* PTY-39 */
  "poa-holder": {
    age: true,
    gender: false,
    cinPan: false,
    policeStation: false,
    addressKinds: true,
  },
  /* PTY-40. E-filing takes a police station per witness address (WIT-8);
     View Case does not list it, so it stays off. */
  witness: { age: true, gender: false, cinPan: false, policeStation: false, addressKinds: false },
};

/** What a litigant row is, for the rule above. */
export function litigantContactRole(party: {
  side: "complainant" | "accused";
  kind: "individual" | "entity";
  represents?: unknown;
}): ContactRole {
  if (party.side === "complainant") {
    return party.kind === "entity" ? "complainant-institution" : "complainant-individual";
  }
  if (party.represents) return "person-in-charge";
  return party.kind === "entity" ? "accused-institution" : "accused-individual";
}

/** How one address is named on the pane. */
export type AddressLabel =
  | { kind: "permanent-and-current" }
  | { kind: "permanent" }
  | { kind: "current" }
  | { kind: "address" }
  | { kind: "numbered"; number: number };

/**
 * Names each address. Where a role asks for permanent and current addresses
 * and only a permanent one is held, the filer said the two are the same
 * (LIT-8), so that one address is both.
 */
export function addressLabels(role: ContactRole, addresses: RecordAddress[]): AddressLabel[] {
  if (CONTACT_RULES[role].addressKinds) {
    const onlyPermanent = addresses.length === 1 && addresses[0]?.kind === "permanent";
    return addresses.map((row) =>
      onlyPermanent
        ? { kind: "permanent-and-current" }
        : row.kind
          ? { kind: row.kind }
          : { kind: "address" },
    );
  }
  return addresses.length === 1
    ? [{ kind: "address" }]
    : addresses.map((_, index) => ({ kind: "numbered", number: index + 1 }));
}

/* ------------------------------------------------------------------ */
/* The demo record                                                      */
/* ------------------------------------------------------------------ */

type DummyAddress = Address & { kind?: string; policeStation?: string };

type DummyContact = {
  age?: number;
  gender?: string;
  phone?: string;
  email?: string;
  notKnown?: boolean;
  cinPan?: string;
  addresses: DummyAddress[];
};

const CONTACT_REGISTER = pack.contactRegister as Partial<Record<string, DummyContact>>;

function isGender(value: string): value is Gender {
  return value === "male" || value === "female" || value === "other";
}

function fromRegister(name: string, row: DummyContact): PersonContact {
  if (row.gender !== undefined && !isGender(row.gender)) {
    throw new Error(`Unknown gender "${row.gender}" for "${name}" in contactRegister`);
  }
  if (row.addresses.length === 0) {
    throw new Error(`"${name}" has no address in contactRegister: e-filing requires one`);
  }
  return {
    age: row.age,
    gender: row.gender,
    phone: row.phone,
    email: row.email,
    notKnown: row.notKnown,
    cinPan: row.cinPan,
    addresses: row.addresses.map(({ kind, policeStation, ...address }) => {
      if (kind !== undefined && kind !== "permanent" && kind !== "current") {
        throw new Error(`Unknown address kind "${kind}" for "${name}" in contactRegister`);
      }
      return { kind, address, policeStation };
    }),
  };
}

/** Kerala towns with their district, pincode and a police station there. */
const PLACES = [
  { city: "Kochi", district: "Ernakulam", pin: "682011", police: "Ernakulam Town North" },
  { city: "Thrissur", district: "Thrissur", pin: "680001", police: "Thrissur East" },
  { city: "Kozhikode", district: "Kozhikode", pin: "673001", police: "Kozhikode Town" },
  { city: "Kollam", district: "Kollam", pin: "691001", police: "Kollam East" },
  { city: "Alappuzha", district: "Alappuzha", pin: "688001", police: "Alappuzha South" },
  { city: "Kottayam", district: "Kottayam", pin: "686001", police: "Kottayam West" },
  { city: "Palakkad", district: "Palakkad", pin: "678001", police: "Palakkad Town South" },
] as const;

const STREETS = ["MG Road", "Market Road", "Temple Road", "Church Road", "Station Road"];

/** A steady number from a name, so the same person reads the same everywhere. */
function seed(name: string): number {
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return hash;
}

function madeUp(name: string, kind: "individual" | "entity"): PersonContact {
  const n = seed(name);
  const place = PLACES[n % PLACES.length];
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ".")
    .replace(/^\.|\.$/g, "");
  const digits = String(n % 1_000_000_000).padStart(9, "0");
  return {
    age: kind === "individual" ? 30 + (n % 36) : undefined,
    phone: `9${digits.slice(0, 4)} ${digits.slice(4)}`,
    email: `${slug}@example.com`,
    addresses: [
      {
        kind: "permanent",
        address: {
          line1: `${(n % 400) + 1}, ${STREETS[n % STREETS.length]}`,
          city: place.city,
          pin: place.pin,
          district: place.district,
          state: "Kerala",
        },
        policeStation: place.police,
      },
    ],
  };
}

/** Everything the record holds for this person. */
export function contactFor(name: string, kind: "individual" | "entity"): PersonContact {
  const row = CONTACT_REGISTER[name];
  return row ? fromRegister(name, row) : madeUp(name, kind);
}

/**
 * "Line 1" and "City, District · State PIN": the address as two lines. A
 * district named for its city ("Kollam, Kollam") is said once.
 */
export function addressLines(address: Address): [string, string] {
  const place =
    address.city.trim() === address.district.trim()
      ? address.city
      : [address.city, address.district].filter(Boolean).join(", ");
  return [
    address.line1,
    [place, `${address.state} ${address.pin}`]
      .map((part) => part.trim())
      .filter(Boolean)
      .join(" · "),
  ];
}
