import { buildContext, restoreBaseline, type BuildOptions } from "./context.js";
import { allChecks } from "./checks/index.js";
import type { CheckResult, Report } from "./types.js";

export interface RunOptions extends BuildOptions {
  version: string;
}

export interface RunResult {
  report: Report;
  restored: boolean | null; // null if nothing to restore
}

export async function run(opts: RunOptions): Promise<RunResult> {
  const startedAtMs = performance.now();
  const startedAt = new Date().toISOString();
  const ctx = await buildContext(opts);
  const chainId = await ctx.pub.getChainId().catch(() => null);

  const results: CheckResult[] = [];
  let ranWrite = false;
  for (const check of allChecks) {
    if (check.phase === "write") ranWrite = true;
    const t0 = performance.now();
    let outcome;
    try {
      outcome = await check.run(ctx);
    } catch (e) {
      outcome = { verdict: "inconclusive" as const, detail: `Check threw: ${e instanceof Error ? e.message : String(e)}` };
    }
    results.push({
      id: check.id, title: check.title, phase: check.phase, spec: check.spec,
      durationMs: Math.round(performance.now() - t0), ...outcome,
    });
  }

  // Put the test validator's record back the way we found it.
  let restored: boolean | null = null;
  if (ranWrite && ctx.wallet && ctx.baseline) restored = await restoreBaseline(ctx);

  let conforms = 0, violates = 0, inconclusive = 0;
  for (const r of results) {
    if (r.verdict === "conforms") conforms++;
    else if (r.verdict === "violates") violates++;
    else inconclusive++;
  }

  const report: Report = {
    tool: { name: "monad-mrc13-conformance", version: opts.version },
    target: {
      registry: opts.registry,
      network: opts.network,
      chainId: chainId !== null ? String(chainId) : null,
      validatorId: ctx.validatorId,
      mode: ctx.wallet ? "full" : "read-only",
    },
    startedAt,
    durationMs: Math.round(performance.now() - startedAtMs),
    summary: { total: results.length, conforms, violates, inconclusive },
    results,
  };
  return { report, restored };
}
