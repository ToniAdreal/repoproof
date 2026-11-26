import { runChecks } from './checks';
import { sealChecks } from './chain';
import type { CheckResult, CheckStatus, ProvenanceReport, SourceData, Verdict } from './types';

/**
 * Verdict rules (worst-check-wins, deliberately simple and auditable):
 * - every check unavailable        -> "insufficient" (nothing could be verified)
 * - any check failed               -> "weak" (a claim is contradicted by evidence)
 * - any warning or unavailable     -> "mixed" (verified, with open questions)
 * - otherwise                      -> "strong" (every check passed)
 * The counts are always shown next to the verdict; there is no hidden score.
 */
export function deriveVerdict(checks: CheckResult[]): Verdict {
  const counts: Record<CheckStatus, number> = { pass: 0, warn: 0, fail: 0, unavailable: 0 };
  for (const c of checks) counts[c.status] += 1;

  if (counts.unavailable === checks.length) {
    return {
      level: 'insufficient',
      counts,
      summary: 'Insufficient evidence: the source metadata could not be fetched, so nothing about this project could be verified.',
    };
  }
  if (counts.fail > 0) {
    return {
      level: 'weak',
      counts,
      summary: `${counts.fail} check(s) failed: at least one thing this project appears to claim is contradicted by the public record. Read the failed checks before depending on it.`,
    };
  }
  if (counts.warn > 0 || counts.unavailable > 0) {
    return {
      level: 'mixed',
      counts,
      summary: 'The verifiable claims hold up, but there are open questions: see the warnings and any checks that could not be completed.',
    };
  }
  return {
    level: 'strong',
    counts,
    summary: 'Every check passed: the public record supports what this project claims about itself.',
  };
}

export function buildReport(sourceInput: string, source: SourceData, now: Date = new Date()): ProvenanceReport {
  const checks = runChecks(source, now);
  const verdict = deriveVerdict(checks);
  const { chain, seal } = sealChecks(checks);
  return {
    version: 1,
    sourceInput,
    kind: source.kind,
    subject: source.id,
    createdAt: now.toISOString(),
    demoSnapshot: Boolean(source.demoSnapshot),
    ...(source.fetchError ? { fetchError: source.fetchError } : {}),
    checks,
    verdict,
    chain,
    seal,
  };
}
