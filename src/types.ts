export type Verdict = "conforms" | "violates" | "inconclusive";

export type Phase = "read" | "simulate" | "write";

export interface Metadata {
  name: string;
  website: string;
  description: string;
  logo: string;
  socials: string;
  additionalInfo: string;
}

export interface CheckContext {
  // viem PublicClient
  pub: any;
  // viem WalletClient + account, present only in write mode
  wallet: any | null;
  account: any | null;
  registry: `0x${string}`;
  network: string;
  // validator the signer is the authority of (write mode), else null
  validatorId: number | null;
  // metadata captured before write checks, restored afterwards
  baseline: Metadata | null;
}

export interface CheckOutcome {
  verdict: Verdict;
  detail: string;
  evidence?: Record<string, unknown>;
}

export interface Check {
  id: string;
  title: string;
  phase: Phase;
  // standardized spec behavior this check pins
  spec: string;
  run(ctx: CheckContext): Promise<CheckOutcome>;
}

export interface CheckResult extends CheckOutcome {
  id: string;
  title: string;
  phase: Phase;
  spec: string;
  durationMs: number;
}

export interface Report {
  tool: { name: string; version: string };
  target: { registry: string; network: string; chainId: string | null; validatorId: number | null; mode: "read-only" | "full" };
  startedAt: string;
  durationMs: number;
  summary: { total: number; conforms: number; violates: number; inconclusive: number };
  results: CheckResult[];
}

export const conforms = (detail: string, evidence?: Record<string, unknown>): CheckOutcome => ({ verdict: "conforms", detail, evidence });
export const violates = (detail: string, evidence?: Record<string, unknown>): CheckOutcome => ({ verdict: "violates", detail, evidence });
export const inconclusive = (detail: string, evidence?: Record<string, unknown>): CheckOutcome => ({ verdict: "inconclusive", detail, evidence });

export const SAMPLE: Metadata = {
  name: "conformance-probe",
  website: "https://example.org/",
  description: "MRC-13 conformance probe record",
  logo: "https://example.org/logo.png",
  socials: '{"x":"https://x.com/example"}',
  additionalInfo: '{"infrastructure":{"provider":"Example","asn":64512,"region":"US"}}',
};
