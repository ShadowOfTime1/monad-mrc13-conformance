#!/usr/bin/env node
import { writeFileSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { run } from "./runner.js";
import { renderConsole, renderMarkdown } from "./report.js";

function flag(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}
const has = (name: string) => process.argv.includes(`--${name}`);

function help(): void {
  console.log(`mrc13-conformance - behavioral conformance checks for an MRC-13 registry

Usage:
  mrc13-conformance --rpc <url> --registry <addr> [options]

Options:
  --rpc <url>          JSON-RPC endpoint (required)
  --registry <addr>    Deployed registry address (required)
  --network <name>     Label for the report (default: monad)
  --validator <id>     Validator id to use for write checks (signer must be its authority)
  --key-env <VAR>      Env var holding the private key for write checks (default: MRC13_PRIVATE_KEY)
  --key <hex>          Private key directly (discouraged; prefer --key-env)
  --out <dir>          Write report.json + report.md
  --fail-on-violation  Exit non-zero if any check VIOLATES

Without a key the harness runs read-only + simulation checks (no writes, no funds).
Write checks mutate the test validator's record and restore it afterwards.
`);
}

async function version(): Promise<string> {
  try {
    const here = dirname(fileURLToPath(import.meta.url));
    return (JSON.parse(readFileSync(join(here, "..", "package.json"), "utf8")).version as string) ?? "0.0.0";
  } catch {
    return "0.0.0";
  }
}

async function main(): Promise<void> {
  if (has("help") || has("h")) return help();
  const rpc = flag("rpc");
  const registry = flag("registry") as `0x${string}` | undefined;
  if (!rpc || !registry) {
    console.error("error: --rpc and --registry are required\n");
    help();
    process.exit(2);
  }
  const network = flag("network") ?? "monad";
  const validatorStr = flag("validator");
  const keyEnv = flag("key-env") ?? "MRC13_PRIVATE_KEY";
  const key = (flag("key") ?? process.env[keyEnv]) as `0x${string}` | undefined;

  const { report, restored } = await run({
    rpcUrl: rpc,
    registry,
    network,
    version: await version(),
    validatorId: validatorStr !== undefined ? Number(validatorStr) : undefined,
    privateKey: key && validatorStr !== undefined ? key : undefined,
  });

  process.stdout.write(renderConsole(report));
  if (restored === true) console.log("  (test validator record restored)\n");
  else if (restored === false) console.log("  WARNING: could not restore the test validator record\n");

  const out = flag("out");
  if (out) {
    mkdirSync(out, { recursive: true });
    writeFileSync(join(out, "report.json"), JSON.stringify(report, null, 2));
    writeFileSync(join(out, "report.md"), renderMarkdown(report));
    console.log(`  reports written to ${out}/report.{json,md}\n`);
  }

  if (has("fail-on-violation") && report.summary.violates > 0) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(2);
});
