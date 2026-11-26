import { sha256Hex } from './sha256';
import type { ChainEntry, CheckResult, ProvenanceReport } from './types';

/** Deterministic JSON: object keys sorted recursively, no whitespace. */
export function canonicalStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value) ?? 'null';
  }
  if (Array.isArray(value)) {
    return `[${value.map(canonicalStringify).join(',')}]`;
  }
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalStringify(v)}`).join(',')}}`;
}

export const GENESIS_HASH = '0'.repeat(64);

/** Build the hash chain over a list of check results. */
export function sealChecks(checks: CheckResult[]): { chain: ChainEntry[]; seal: string } {
  const chain: ChainEntry[] = [];
  let prevHash = GENESIS_HASH;
  checks.forEach((check, index) => {
    const payloadHash = sha256Hex(canonicalStringify(check));
    const hash = sha256Hex(prevHash + payloadHash);
    chain.push({ index, checkId: check.id, payloadHash, prevHash, hash });
    prevHash = hash;
  });
  return { chain, seal: prevHash };
}

export interface ChainVerification {
  ok: boolean;
  /** Index of the first entry that does not verify, when ok is false. */
  brokenAt?: number;
  reason?: string;
}

/**
 * Recompute the chain from the report's checks and compare it with the
 * stored entries and seal. Any edit to a check, its evidence, or the chain
 * itself is detected at the first altered entry.
 */
export function verifyChain(report: ProvenanceReport): ChainVerification {
  if (report.chain.length !== report.checks.length) {
    return { ok: false, brokenAt: Math.min(report.chain.length, report.checks.length), reason: 'Chain length does not match the number of checks.' };
  }
  let prevHash = GENESIS_HASH;
  for (let i = 0; i < report.checks.length; i++) {
    const check = report.checks[i];
    const entry = report.chain[i];
    const payloadHash = sha256Hex(canonicalStringify(check));
    if (entry.checkId !== check.id) {
      return { ok: false, brokenAt: i, reason: `Entry ${i} names check "${entry.checkId}" but the report has "${check.id}" there.` };
    }
    if (entry.payloadHash !== payloadHash) {
      return { ok: false, brokenAt: i, reason: `Check "${check.id}" was altered after the report was sealed (payload hash mismatch).` };
    }
    if (entry.prevHash !== prevHash) {
      return { ok: false, brokenAt: i, reason: `Entry ${i} does not link to the previous entry's hash.` };
    }
    const hash = sha256Hex(prevHash + payloadHash);
    if (entry.hash !== hash) {
      return { ok: false, brokenAt: i, reason: `Entry ${i}'s own hash does not recompute.` };
    }
    prevHash = hash;
  }
  if (report.seal !== prevHash) {
    return { ok: false, brokenAt: report.chain.length - 1, reason: 'The report seal does not match the end of the chain.' };
  }
  return { ok: true };
}
