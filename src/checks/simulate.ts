import { parseAbiItem } from "viem";
import { registryAbi } from "../abi.js";
import { authorityOf, findUnknownValidatorId, recentLogs } from "../context.js";
import type { Check, CheckContext } from "../types.js";
import { conforms, violates, inconclusive, SAMPLE } from "../types.js";

const META_EVENT = parseAbiItem("event MetadataUpdated(uint64 indexed validatorId, address indexed writer, string field)");
// A caller that is not any validator's authority.
const PROBE = "0x00000000000000000000000000000000DeaDBeef" as const;

async function validatorWithAuthority(ctx: CheckContext): Promise<number | null> {
  if (ctx.validatorId !== null) return ctx.validatorId;
  const logs = await recentLogs(ctx.pub, ctx.registry, META_EVENT);
  for (let i = logs.length - 1; i >= 0; i--) {
    const id = logs[i].args?.validatorId;
    if (id !== undefined && (await authorityOf(ctx.pub, Number(id))) !== null) return Number(id);
  }
  return null;
}

// A revert on simulate (eth_call) means the write would be rejected. No funds or
// signing involved; the caller is just an address override.
async function expectRevert(ctx: CheckContext, validatorId: number, caller: `0x${string}`): Promise<boolean> {
  try {
    await ctx.pub.simulateContract({
      address: ctx.registry,
      abi: registryAbi,
      functionName: "setMetadata",
      args: [BigInt(validatorId), SAMPLE],
      account: caller,
    });
    return false; // did not revert
  } catch {
    return true; // reverted, as expected
  }
}

export const simulateChecks: Check[] = [
  {
    id: "sim.unauthorized.rejected",
    title: "setMetadata from a non-authority caller reverts",
    phase: "simulate",
    spec: "Only the validator's staking authority (or an authorized delegate) may write.",
    async run(ctx) {
      const id = await validatorWithAuthority(ctx);
      if (id === null) return inconclusive("No validator with a resolvable authority to test against.");
      const auth = await authorityOf(ctx.pub, id);
      if (auth && auth.toLowerCase() === PROBE.toLowerCase()) return inconclusive("Probe address happens to be the authority.");
      const reverted = await expectRevert(ctx, id, PROBE);
      return reverted
        ? conforms(`A non-authority setMetadata for validator ${id} reverts.`, { id, caller: PROBE })
        : violates(`A non-authority caller was allowed to write metadata for validator ${id}.`, { id });
    },
  },
  {
    id: "sim.unknownValidator.rejected",
    title: "setMetadata for a validator with no staking authority reverts",
    phase: "simulate",
    spec: "Writing for a validator the staking precompile does not know must be rejected.",
    async run(ctx) {
      const ghost = await findUnknownValidatorId(ctx.pub);
      if (ghost === null) return inconclusive("Could not find an unregistered validator id to probe.");
      const reverted = await expectRevert(ctx, ghost, PROBE);
      return reverted
        ? conforms(`setMetadata for unknown validator ${ghost} reverts.`, { ghost })
        : violates(`setMetadata succeeded for validator ${ghost}, which has no staking authority.`, { ghost });
    },
  },
];
