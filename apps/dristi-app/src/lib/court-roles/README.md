# court-roles — court sign-in and the identity behind it

The court login (`components/employee/court-sign-in-block.tsx`) talks to one interface,
`CourtRolesRepository` (`data/repository.ts`). `getCourtRolesRepository()`
(`data/index.ts`) picks who answers from `NEXT_PUBLIC_DATA_SOURCE` (`lib/data/source.ts`):
the demo accounts (`data/sandbox.ts`) or the backend (`data/http.ts`).

```
screen → getCourtRolesRepository().signIn(mobile, password)
            │  api → POST /sessions/  then  GET /court-roles/me/  (+ GET /users/me/ for the name)
            │  sandbox → a demo account, any password
            ▼
         CourtIdentity { name, mobile, establishments[] }
```

`establishments[]` (spec 0029 §9.2) carries the caller's effective **actions**, which the
UI gates on — never role names (RLE-08). `actions.ts` derives the chrome's seat
(`CourtRole`) from those actions, and the login block builds the courtroom picker from
`establishments[].courtrooms[]`, falling back to the establishment when a caller is
assigned establishment-wide (then `courtrooms` is empty).

## Reads from

- **auth** (`@/lib/auth`) — the `AuthError` type for sign-in failures. The backend
  implementation reaches `POST /sessions` directly (not through `getAuthService`) so
  court data stays independent of `NEXT_PUBLIC_AUTH_SOURCE`.

## Not integrated yet

- **District** — `court-roles/me` carries no district, so the session's district is set
  from the establishment name for now (see `open-questions.md`).
- **Court-staff display name** — read from `GET /users/me/`; seeded staff accounts carry
  a name there. When they do not, the rail falls back to the mobile number.
