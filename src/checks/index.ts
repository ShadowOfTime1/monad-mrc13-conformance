import type { Check } from "../types.js";
import { readChecks, eventDecodableCheck } from "./read.js";
import { simulateChecks } from "./simulate.js";
import { writeChecks } from "./write.js";

// read (no signer) -> simulate (eth_call, no funds) -> write (mutates, restored
// after) -> event check last, so a write made this run lands in its log window.
export const allChecks: Check[] = [...readChecks, ...simulateChecks, ...writeChecks, eventDecodableCheck];

export { readChecks, simulateChecks, writeChecks, eventDecodableCheck };
