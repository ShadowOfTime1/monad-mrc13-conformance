import type { Report, Verdict } from "./types.js";

const MARK: Record<Verdict, string> = { conforms: "ok  ", violates: "FAIL", inconclusive: "skip" };
const LABEL: Record<Verdict, string> = { conforms: "CONFORMS", violates: "VIOLATES", inconclusive: "INCONCLUSIVE" };

export function renderConsole(report: Report): string {
  const t = report.target;
  const out: string[] = [];
  out.push(`\nMRC-13 Conformance (${t.network})`);
  out.push(`  registry   ${t.registry}`);
  out.push(`  chainId    ${t.chainId ?? "?"}   mode ${t.mode}${t.validatorId !== null ? `   validator ${t.validatorId}` : ""}`);
  out.push("");
  for (const r of report.results) {
    out.push(`  [${MARK[r.verdict]}] ${r.id}`);
    if (r.verdict !== "conforms") out.push(`         ${r.detail}`);
  }
  const s = report.summary;
  out.push("");
  out.push(`  ${s.conforms} conform, ${s.violates} violate, ${s.inconclusive} inconclusive (${s.total} checks, ${report.durationMs}ms)`);
  out.push("");
  return out.join("\n");
}

export function renderMarkdown(report: Report): string {
  const s = report.summary;
  const t = report.target;
  const out: string[] = [];
  out.push(`# MRC-13 Conformance Report`);
  out.push("");
  out.push(`Registry: \`${t.registry}\` on \`${t.network}\` (chainId \`${t.chainId ?? "?"}\`)`);
  out.push(`Mode: ${t.mode}${t.validatorId !== null ? `, test validator ${t.validatorId}` : ""}`);
  out.push(`Run ${report.startedAt}, ${report.durationMs} ms, tool v${report.tool.version}`);
  out.push("");
  out.push(`${s.conforms} conform, ${s.violates} violate, ${s.inconclusive} inconclusive (${s.total} checks).`);
  out.push("");
  out.push(`| | Check | Verdict | Detail |`);
  out.push(`|---|---|---|---|`);
  for (const r of report.results) {
    out.push(`| ${MARK[r.verdict].trim()} | \`${r.id}\` | ${LABEL[r.verdict]} | ${escape(r.detail)} |`);
  }
  out.push("");
  out.push(`## Checks and the spec behavior each pins`);
  out.push("");
  for (const r of report.results) {
    out.push(`### \`${r.id}\` (${LABEL[r.verdict]})`);
    out.push(`${r.title}`);
    out.push("");
    out.push(`> ${r.spec}`);
    out.push("");
    out.push(`${r.detail}`);
    out.push("");
  }
  return out.join("\n");
}

function escape(s: string): string {
  return s.replace(/\|/g, "\\|").replace(/\n/g, " ");
}
