import {
  createPublicClient,
  createWalletClient,
  http,
  defineChain,
  encodeFunctionData,
  decodeFunctionResult,
  type Transport,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { registryAbi, stakingAbi, STAKING_PRECOMPILE } from "./abi.js";
import type { CheckContext, Metadata } from "./types.js";

export interface BuildOptions {
  rpcUrl: string;
  registry: `0x${string}`;
  network: string;
  validatorId?: number;
  privateKey?: `0x${string}`;
}

export async function buildContext(opts: BuildOptions): Promise<CheckContext> {
  const base = createPublicClient({ transport: http(opts.rpcUrl) as Transport });
  const chainId = await base.getChainId();
  const chain = defineChain({
    id: chainId,
    name: opts.network,
    nativeCurrency: { name: "Monad", symbol: "MON", decimals: 18 },
    rpcUrls: { default: { http: [opts.rpcUrl] } },
  });
  const pub = createPublicClient({ chain, transport: http(opts.rpcUrl) as Transport });

  let wallet: any = null;
  let account: any = null;
  // validatorId is a read hint usable without a key; the wallet/baseline need one.
  const validatorId: number | null = opts.validatorId ?? null;
  let baseline: Metadata | null = null;

  if (opts.privateKey && validatorId !== null) {
    account = privateKeyToAccount(opts.privateKey);
    wallet = createWalletClient({ account, chain, transport: http(opts.rpcUrl) as Transport });
    baseline = (await pub.readContract({
      address: opts.registry,
      abi: registryAbi,
      functionName: "getMetadata",
      args: [BigInt(validatorId)],
    })) as Metadata;
  }

  return { pub, wallet, account, registry: opts.registry, network: opts.network, validatorId, baseline };
}

// Authority address the staking precompile reports for a validator (zero address
// if none). getValidator is nonpayable so we eth_call it and decode locally.
export async function authorityOf(pub: any, validatorId: number): Promise<`0x${string}` | null> {
  const data = encodeFunctionData({ abi: stakingAbi, functionName: "getValidator", args: [BigInt(validatorId)] });
  try {
    const { data: ret } = await pub.call({ to: STAKING_PRECOMPILE, data });
    if (!ret) return null;
    const decoded = decodeFunctionResult({ abi: stakingAbi, functionName: "getValidator", data: ret }) as readonly unknown[];
    const auth = decoded[0] as `0x${string}`;
    return auth === "0x0000000000000000000000000000000000000000" ? null : auth;
  } catch {
    return null;
  }
}

// Find a validatorId with no staking authority, for the unknown-validator check.
// Scans a small range of high ids unlikely to be registered.
export async function findUnknownValidatorId(pub: any): Promise<number | null> {
  for (const candidate of [4_000_000_000, 3_999_999_999, 3_999_999_998]) {
    if ((await authorityOf(pub, candidate)) === null) return candidate;
  }
  return null;
}

// Monad RPC enforces a small eth_getLogs block range, so scan a bounded recent
// window rather than fromBlock 0. Returns logs ascending by block. Enough to see
// writes made during this run; not a full-history index.
export async function recentLogs(pub: any, address: `0x${string}`, event: any, lookbackBlocks = 90): Promise<any[]> {
  try {
    const latest = await pub.getBlockNumber();
    const from = latest > BigInt(lookbackBlocks) ? latest - BigInt(lookbackBlocks) : 0n;
    return await pub.getLogs({ address, event, fromBlock: from, toBlock: latest });
  } catch {
    return [];
  }
}

export async function restoreBaseline(ctx: CheckContext): Promise<boolean> {
  if (!ctx.wallet || !ctx.account || ctx.validatorId === null || !ctx.baseline) return false;
  try {
    const hash = await ctx.wallet.writeContract({
      address: ctx.registry,
      abi: registryAbi,
      functionName: "setMetadata",
      args: [BigInt(ctx.validatorId), ctx.baseline],
      account: ctx.account,
    });
    await ctx.pub.waitForTransactionReceipt({ hash });
    return true;
  } catch {
    return false;
  }
}
