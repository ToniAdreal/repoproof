import { describe, expect, it } from 'vitest';
import { buildReport, deriveVerdict } from '../src/core/report';
import type { CheckResult, SourceData } from '../src/core/types';

const NOW = new Date('2026-11-26T15:00:00Z');

function check(status: CheckResult['status']): CheckResult {
  return { id: `c-${status}-${Math.random()}`, name: 'x', status, finding: 'f', evidence: [] };
}

describe('deriveVerdict', () => {
  it('is "strong" when every check passes', () => {
    const v = deriveVerdict([check('pass'), check('pass')]);
    expect(v.level).toBe('strong');
    expect(v.counts).toEqual({ pass: 2, warn: 0, fail: 0, unavailable: 0 });
  });

  it('is "mixed" when there are warnings but no failures', () => {
    expect(deriveVerdict([check('pass'), check('warn')]).level).toBe('mixed');
  });

  it('is "mixed" when some checks are unavailable but others ran', () => {
    expect(deriveVerdict([check('pass'), check('unavailable')]).level).toBe('mixed');
  });

  it('is "weak" when any check fails (worst-check-wins)', () => {
    expect(deriveVerdict([check('pass'), check('pass'), check('fail')]).level).toBe('weak');
  });

  it('is "insufficient" when every check is unavailable', () => {
    expect(deriveVerdict([check('unavailable'), check('unavailable')]).level).toBe('insufficient');
  });
});

describe('buildReport with a failed fetch', () => {
  it('reports insufficient evidence and carries the fetch error', () => {
    const source: SourceData = {
      kind: 'github',
      id: 'ghost/missing',
      fetchedAt: NOW.toISOString(),
      fetchError: 'GitHub repository not found (HTTP 404).',
    };
    const report = buildReport('ghost/missing', source, NOW);
    expect(report.verdict.level).toBe('insufficient');
    expect(report.fetchError).toContain('404');
    expect(report.checks.every((c) => c.status === 'unavailable')).toBe(true);
  });
});
