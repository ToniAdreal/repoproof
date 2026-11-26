import { describe, expect, it } from 'vitest';
import { canonicalStringify, sealChecks, verifyChain } from '../src/core/chain';
import { buildReport } from '../src/core/report';
import { demoGithubSource } from '../src/data/demoSnapshot';
import type { CheckResult, ProvenanceReport } from '../src/core/types';

const sampleChecks: CheckResult[] = [
  {
    id: 'a',
    name: 'Check A',
    status: 'pass',
    finding: 'All good.',
    evidence: [{ field: 'license.spdx_id', value: 'MIT', source: 'GET example' }],
  },
  {
    id: 'b',
    name: 'Check B',
    status: 'warn',
    finding: 'Something to note.',
    evidence: [],
  },
];

describe('canonicalStringify', () => {
  it('sorts object keys recursively and is order-insensitive', () => {
    const a = canonicalStringify({ b: 1, a: { d: 4, c: 3 } });
    const b = canonicalStringify({ a: { c: 3, d: 4 }, b: 1 });
    expect(a).toBe(b);
    expect(a).toBe('{"a":{"c":3,"d":4},"b":1}');
  });
});

describe('sealChecks / verifyChain', () => {
  function sealedReport(): ProvenanceReport {
    const { chain, seal } = sealChecks(sampleChecks);
    return {
      version: 1,
      sourceInput: 'acme/widget',
      kind: 'github',
      subject: 'acme/widget',
      createdAt: '2026-11-26T15:00:00.000Z',
      demoSnapshot: false,
      checks: sampleChecks,
      verdict: { level: 'mixed', counts: { pass: 1, warn: 1, fail: 0, unavailable: 0 }, summary: 'x' },
      chain,
      seal,
    };
  }

  it('seals a report that verifies as intact', () => {
    const report = sealedReport();
    expect(report.chain).toHaveLength(2);
    expect(report.seal).toBe(report.chain[1].hash);
    expect(verifyChain(report)).toEqual({ ok: true });
  });

  it('detects a tampered finding', () => {
    const report = sealedReport();
    report.checks = [
      { ...sampleChecks[0], finding: 'Edited after the fact.' },
      sampleChecks[1],
    ];
    const result = verifyChain(report);
    expect(result.ok).toBe(false);
    expect(result.brokenAt).toBe(0);
  });

  it('detects tampered evidence', () => {
    const report = sealedReport();
    report.checks = [
      {
        ...sampleChecks[0],
        evidence: [{ field: 'license.spdx_id', value: 'GPL-3.0', source: 'GET example' }],
      },
      sampleChecks[1],
    ];
    expect(verifyChain(report).ok).toBe(false);
  });

  it('detects a forged seal', () => {
    const report = sealedReport();
    report.seal = 'f'.repeat(64);
    expect(verifyChain(report).ok).toBe(false);
  });

  it('detects a dropped chain entry', () => {
    const report = sealedReport();
    report.chain = report.chain.slice(0, 1);
    expect(verifyChain(report).ok).toBe(false);
  });
});

describe('buildReport on the bundled demo snapshot', () => {
  it('produces a sealed, verifiable report with a strong verdict', () => {
    const report = buildReport('react/react', demoGithubSource, new Date('2026-11-26T15:00:00Z'));
    expect(report.subject).toBe('react/react');
    expect(report.demoSnapshot).toBe(true);
    expect(report.verdict.level).toBe('strong');
    expect(report.verdict.counts.pass).toBe(report.checks.length);
    expect(verifyChain(report)).toEqual({ ok: true });
  });
});
