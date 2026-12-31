# Process management

The court's process line: summons, notices, warrants, proclamations and attachments, from
the party's envelope to the return the court records. Screen:
`components/process/process-management-screen.tsx` at `/employee/sign-process` (the URL
keeps its old name; the rail says "Process management").

Design source: iteration 6 of the process-management concepts (owner, 26 Nov), built on
`process.md` v14.10 and product's replies of 26 Nov (A1 no Recall, A3 signing never
sends, A5/A13 Kerala launch channels).

## Files

| File               | What                                                                              |
| ------------------ | --------------------------------------------------------------------------------- |
| `types.ts`         | `CourtProcess` and the return / send result shapes                                |
| `process.ts`       | Rules: seat, tabs and pills, grouping, expiry, acts (pure; the sandbox runs them) |
| `document.ts`      | The paper (demo text) and Download                                                |
| `sandbox.ts`       | Demo line, every day an offset from today. Sandbox only                           |
| `data/`            | Contract, IndexedDB sandbox (reseeds on every page load), empty `http.ts`         |
| `use-processes.ts` | The hook the screen reads through                                                 |

Non-delivery reasons are master data (`DSP-09`, §13.2): the screen reads them with
`listReturnReasons()`; the sandbox answers Kerala's two lists, and against the backend the
reason picker says "not connected yet" until engineering maps it.

## Reads from

- `lib/employee/seat-roles.ts`: which seat holds envelope receiver, process signer,
  dispatcher and reporter.
- `lib/employee/content.ts`: the court's name and the demo staff name.

Neither has a repository; both are static. The rail's count
(`lib/employee/navigation.ts`) is a demo count from `sandbox.ts`, like the other rail
rows' counts.
