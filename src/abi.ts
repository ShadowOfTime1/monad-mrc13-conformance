// The standard MRC-13 surface a conformance check relies on. Delegation and
// deleteMetadata are implementation-defined extensions (naming varies between
// implementations), so they are not part of the core ABI; the harness checks
// only the standardized behavior.
export const registryAbi = [
  {
    type: "function",
    name: "setMetadata",
    stateMutability: "nonpayable",
    inputs: [
      { name: "validatorId", type: "uint64" },
      {
        name: "data",
        type: "tuple",
        components: [
          { name: "name", type: "string" },
          { name: "website", type: "string" },
          { name: "description", type: "string" },
          { name: "logo", type: "string" },
          { name: "socials", type: "string" },
          { name: "additionalInfo", type: "string" },
        ],
      },
    ],
    outputs: [],
  },
  {
    type: "function",
    name: "updateMetadataField",
    stateMutability: "nonpayable",
    inputs: [
      { name: "validatorId", type: "uint64" },
      { name: "field", type: "string" },
      { name: "value", type: "string" },
    ],
    outputs: [],
  },
  {
    type: "function",
    name: "getMetadata",
    stateMutability: "view",
    inputs: [{ name: "validatorId", type: "uint64" }],
    outputs: [
      {
        name: "",
        type: "tuple",
        components: [
          { name: "name", type: "string" },
          { name: "website", type: "string" },
          { name: "description", type: "string" },
          { name: "logo", type: "string" },
          { name: "socials", type: "string" },
          { name: "additionalInfo", type: "string" },
        ],
      },
    ],
  },
  {
    type: "function",
    name: "getName",
    stateMutability: "view",
    inputs: [{ name: "validatorId", type: "uint64" }],
    outputs: [{ name: "", type: "string" }],
  },
  {
    type: "function",
    name: "hasMetadata",
    stateMutability: "view",
    inputs: [{ name: "validatorId", type: "uint64" }],
    outputs: [{ name: "", type: "bool" }],
  },
  {
    type: "event",
    name: "MetadataUpdated",
    inputs: [
      { name: "validatorId", type: "uint64", indexed: true },
      { name: "writer", type: "address", indexed: true },
      { name: "field", type: "string", indexed: false },
    ],
  },
] as const;

// Staking precompile at 0x...1000. getValidator's first return is the authority
// address, which the registry checks before allowing a write.
export const STAKING_PRECOMPILE = "0x0000000000000000000000000000000000001000" as const;

export const stakingAbi = [
  {
    type: "function",
    name: "getValidator",
    stateMutability: "nonpayable",
    inputs: [{ name: "validatorId", type: "uint64" }],
    outputs: [
      { name: "authAddress", type: "address" },
      { name: "flags", type: "uint64" },
      { name: "stake", type: "uint256" },
      { name: "accRewardPerToken", type: "uint256" },
      { name: "commission", type: "uint256" },
      { name: "unclaimedRewards", type: "uint256" },
      { name: "consensusStake", type: "uint256" },
      { name: "consensusCommission", type: "uint256" },
      { name: "snapshotStake", type: "uint256" },
      { name: "snapshotCommission", type: "uint256" },
      { name: "secpPubkey", type: "bytes" },
      { name: "blsPubkey", type: "bytes" },
    ],
  },
] as const;
