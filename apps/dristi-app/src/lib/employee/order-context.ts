/**
 * What the order composer knows about the case it is drafting for — the people a process
 * can go to and whether the accused has joined.
 *
 * Both doors onto the composer read it: a hearing (`ORD-05`) and a complaint at
 * cognizance (`ORD-06`). Kept apart from `order-composer.ts`, which holds the rules and
 * knows nothing about where a case's people come from.
 */

import { casePeopleFor, type CaseMatter } from "./case-people";
import type { ComposerContext } from "./order-composer";

/**
 * The composer's context for a matter: the people a process can go to, with their
 * addresses, mobiles and emails, and whether the accused has joined the case — both read
 * from `case-people.ts`, the court side's one source for the people on a case. A complaint
 * at cognizance passes `stage: "cognizance"`: nothing has issued, so nobody has joined.
 */
export function composerContextFor(matter: CaseMatter): ComposerContext {
  return { ...casePeopleFor(matter), caseType: matter.caseType };
}
