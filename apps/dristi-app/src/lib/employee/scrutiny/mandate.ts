/**
 * What a PSS Act complaint files in place of the cheque: one debit mandate and the debits
 * that failed on it, as the officer reads them (consolidated PSS PRD `MND-1`…`MND-10`,
 * `DBT-1`…`DBT-6`).
 *
 * The e-filing draft has no fields for these yet, so they come beside it. When the form
 * asks for them, the draft carries them and this type goes.
 */
export interface ScrutinyMandate {
  type: string;
  umrn: string;
  /** What the mandate's scan reads, where the filer kept another UMRN over it. */
  umrnRead?: string;
  /** ISO date. */
  datedOn: string;
  agreementNumber: string;
  ifsc: string;
  bankName: string;
  bankBranch: string;
  accountNumber: string;
  filed: boolean;
  debits: ScrutinyDebit[];
}

export interface ScrutinyDebit {
  amount: string;
  /** ISO dates. */
  presentedOn: string;
  dishonouredOn: string;
  bankInformedOn: string;
  reason: string;
  transactionNumber?: string;
}

/** The cheque's papers, as a PSS Act file names them; every other paper keeps its name. */
export function mandateDocumentName(name: string): string {
  return name.replace(/^Cheque return memo/, "Return memo").replace(/^Cheque/, "Debit mandate");
}
