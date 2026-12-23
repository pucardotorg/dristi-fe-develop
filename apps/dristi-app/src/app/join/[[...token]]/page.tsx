import { JoinPage } from "./join-flow";

export const dynamicParams = false;

export function generateStaticParams() {
  // `/join` has to be generated too. It is the entry for everyone who did not scan a
  // summons QR — an advocate at their desk, a clerk, someone who found the site through
  // search — and it was 404ing because only the token form was listed.
  // `demo` is the cheque bounce case, `demo-848` the PSS Act one.
  return [{ token: [] }, { token: ["demo"] }, { token: ["demo-848"] }];
}

export default function Page() {
  return <JoinPage />;
}
