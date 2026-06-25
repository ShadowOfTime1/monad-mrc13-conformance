import { parseAbiItem } from "viem";
import { registryAbi } from "../abi.js";
import { recentLogs } from "../context.js";
import type { Check, CheckContext } from "../types.js";
import { conforms, violates, inconclusive } from "../types.js";

const STRING_FIELDS = ["name", "website", "description", "logo", "socials", "additionalInfo"] as const;
const META_EVENT = parseAbiItem("event MetadataUpdated(uint64 indexed validatorId, address indexed writer, string field)");

// The validator to read: the one under test, else the most recent one seen in a
// recent window of MetadataUpdated logs.
async function sampleValidator(ctx: CheckContext): Promise<number | null> {
  if (ctx.validatorId !== null) return ctx.validatorId;
  const logs = await recentLogs(ctx.pub, ctx.registry, META_EVENT);
  for (let i = logs.length - 1; i >= 0; i--) {
    const id = logs[i].args?.validatorId;
    if (id !== undefined) return Number(id);
  }
  return null;
}

async function getMetadata(ctx: CheckContext, id: number): Promise<Record<string, unknown>> {
  return (await ctx.pub.readContract({
    address: ctx.registry,
    abi: registryAbi,
    functionName: "getMetadata",
    args: [BigInt(id)],
  })) as Record<string, unknown>;
}

export const readChecks: Check[] = [
  {
    id: "read.getMetadata.shape",
    title: "getMetadata returns the six-field metadata struct",
    phase: "read",
    spec: "MRC-13 Metadata struct: name, website, description, logo, socials, additionalInfo (all strings).",
    async run(ctx) {
      const id = await sampleValidator(ctx);
      if (id === null) return inconclusive("No validator to read (pass --validator, or no recent records).");
      const m = await getMetadata(ctx, id);
      const missing = STRING_FIELDS.filter((f) => typeof m[f] !== "string");
      if (missing.length) return violates(`Fields not present as strings: ${missing.join(", ")}`, { id, got: m });
      return conforms(`Struct carries all six string fields (validator ${id}).`, { id });
    },
  },
  {
    id: "read.getName.consistency",
    title: "getName equals the name field of getMetadata",
    phase: "read",
    spec: "Convenience getter getName must match getMetadata().name.",
    async run(ctx) {
      const id = await sampleValidator(ctx);
      if (id === null) return inconclusive("No validator to read (pass --validator).");
      const m = await getMetadata(ctx, id);
      const name = (await ctx.pub.readContract({ address: ctx.registry, abi: registryAbi, functionName: "getName", args: [BigInt(id)] })) as string;
      if (name === m.name) return conforms(`getName matches getMetadata().name (validator ${id}).`, { id, name });
      return violates(`getName="${name}" but getMetadata().name="${m.name}"`, { id });
    },
  },
  {
    id: "read.hasMetadata.consistency",
    title: "hasMetadata agrees with whether a record exists",
    phase: "read",
    spec: "hasMetadata returns true once a record has been written for the validator.",
    async run(ctx) {
      const id = await sampleValidator(ctx);
      if (id === null) return inconclusive("No validator to read (pass --validator).");
      const has = (await ctx.pub.readContract({ address: ctx.registry, abi: registryAbi, functionName: "hasMetadata", args: [BigInt(id)] })) as boolean;
      if (typeof has !== "boolean") return violates(`hasMetadata returned a non-boolean: ${String(has)}`, { id });
      const m = await getMetadata(ctx, id);
      const populated = STRING_FIELDS.some((f) => typeof m[f] === "string" && (m[f] as string).length > 0);
      if (populated && !has) return violates(`Record has content but hasMetadata is false (validator ${id}).`, { id });
      return conforms(`hasMetadata=${has} is consistent with the record (validator ${id}).`, { id, has });
    },
  },
];

// Runs last (after the write checks) so a write made during this run is in the
// recent log window. Read-only runs against a quiet registry stay inconclusive.
export const eventDecodableCheck: Check = {
  id: "read.event.decodable",
  title: "MetadataUpdated events are emitted and decodable",
  phase: "read",
  spec: "Writes emit MetadataUpdated(uint64 indexed validatorId, address indexed writer, string field).",
  async run(ctx) {
    const logs = await recentLogs(ctx.pub, ctx.registry, META_EVENT);
    if (!logs.length) return inconclusive("No MetadataUpdated events in the recent block window.");
    const a = logs[logs.length - 1].args || {};
    if (a.validatorId === undefined || a.writer === undefined || a.field === undefined) {
      return violates("MetadataUpdated decoded without the expected fields.", { sample: a });
    }
    return conforms(`${logs.length} recent MetadataUpdated event(s) decode to the standard shape.`, {
      count: logs.length,
      last: { validatorId: Number(a.validatorId), writer: a.writer, field: a.field },
    });
  },
};
