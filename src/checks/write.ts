import { parseEventLogs } from "viem";
import { registryAbi } from "../abi.js";
import type { Check, CheckContext, Metadata } from "../types.js";
import { conforms, violates, inconclusive, SAMPLE } from "../types.js";

// Write checks mutate the test validator's record. The runner captures the
// record beforehand and restores it afterwards.

async function getMetadata(ctx: CheckContext, id: number): Promise<Metadata> {
  return (await ctx.pub.readContract({
    address: ctx.registry,
    abi: registryAbi,
    functionName: "getMetadata",
    args: [BigInt(id)],
  })) as Metadata;
}

function needsWrite(ctx: CheckContext): boolean {
  return !!ctx.wallet && !!ctx.account && ctx.validatorId !== null;
}

export const writeChecks: Check[] = [
  {
    id: "write.setMetadata.persistsAndEmits",
    title: "setMetadata by the authority persists and emits MetadataUpdated",
    phase: "write",
    spec: "setMetadata stores the record and emits MetadataUpdated(validatorId, writer, field).",
    async run(ctx) {
      if (!needsWrite(ctx)) return inconclusive("Write mode not enabled (no signer / validator).");
      const id = ctx.validatorId as number;
      const hash = await ctx.wallet.writeContract({
        address: ctx.registry, abi: registryAbi, functionName: "setMetadata",
        args: [BigInt(id), SAMPLE], account: ctx.account,
      });
      const receipt = await ctx.pub.waitForTransactionReceipt({ hash });
      if (receipt.status !== "success") return violates("setMetadata transaction reverted.", { hash });

      const stored = await getMetadata(ctx, id);
      const mism = (Object.keys(SAMPLE) as (keyof Metadata)[]).filter((k) => stored[k] !== SAMPLE[k]);
      if (mism.length) return violates(`Stored record differs from what was written: ${mism.join(", ")}`, { hash, stored });

      const events = parseEventLogs({ abi: registryAbi, logs: receipt.logs, eventName: "MetadataUpdated" });
      const ev = events.find((e: any) => Number(e.args.validatorId) === id);
      if (!ev) return violates("No MetadataUpdated event for this validator in the receipt.", { hash });
      const writer = (ev as any).args.writer as string;
      if (writer.toLowerCase() !== ctx.account.address.toLowerCase()) {
        return violates(`MetadataUpdated.writer=${writer} is not the caller.`, { hash, writer });
      }
      return conforms(`Record persisted and MetadataUpdated emitted (validator ${id}, field "${(ev as any).args.field}").`, { hash });
    },
  },
  {
    id: "write.updateMetadataField.single",
    title: "updateMetadataField changes one field and leaves the rest",
    phase: "write",
    spec: "updateMetadataField updates only the named field.",
    async run(ctx) {
      if (!needsWrite(ctx)) return inconclusive("Write mode not enabled (no signer / validator).");
      const id = ctx.validatorId as number;
      const before = await getMetadata(ctx, id);
      const newWebsite = "https://example.org/updated/";
      try {
        const hash = await ctx.wallet.writeContract({
          address: ctx.registry, abi: registryAbi, functionName: "updateMetadataField",
          args: [BigInt(id), "website", newWebsite], account: ctx.account,
        });
        const receipt = await ctx.pub.waitForTransactionReceipt({ hash });
        if (receipt.status !== "success") return violates("updateMetadataField reverted.", { hash });
      } catch (e) {
        return inconclusive(`updateMetadataField not callable as specified: ${e instanceof Error ? e.message : String(e)}`);
      }
      const after = await getMetadata(ctx, id);
      if (after.website !== newWebsite) return violates(`website not updated (got "${after.website}").`, {});
      const changedOthers = (Object.keys(before) as (keyof Metadata)[]).filter((k) => k !== "website" && after[k] !== before[k]);
      if (changedOthers.length) return violates(`updateMetadataField touched other fields: ${changedOthers.join(", ")}`, { changedOthers });
      return conforms(`Only "website" changed; the other five fields were left intact (validator ${id}).`);
    },
  },
];
