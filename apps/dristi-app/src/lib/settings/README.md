# Settings

What the Settings page shows about the signed-in account.

- `account-details.ts`: turns the account from `GET /users/me` into what Settings shows:
  the name, and for an advocate or clerk the registration number and court approval.
- `use-account-details.ts`: reads the account each time Settings opens, with loading,
  error and retry. Sign-in reads it only once, so this is where a changed name shows.
- `data/`: Settings' own backend calls. `getRegistrationDocument` gives the advocate's
  or clerk's bar ID from their registration request (`GET /dristi-requests/`).
- `use-registration-document.ts`: reads that bar ID once Settings knows the account is
  an advocate or clerk, with loading, error, retry and "not connected yet".

Reads from: `lib/auth` (`getCurrentAccount`).
