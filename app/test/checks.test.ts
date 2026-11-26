import { describe, expect, it } from 'vitest';
import { githubChecks, npmChecks, runChecks } from '../src/core/checks';
import type { GithubData, NpmData, SourceData } from '../src/core/types';

const NOW = new Date('2026-11-26T15:00:00Z');

function healthyGithub(overrides: Partial<GithubData> = {}): GithubData {
  return {
    fullName: 'acme/widget',
    description: 'A widget library.',
    homepage: 'https://widget.example.dev',
    archived: false,
    licenseSpdx: 'MIT',
    licenseName: 'MIT License',
    createdAt: '2022-03-01T00:00:00Z',
    pushedAt: '2026-11-20T00:00:00Z',
    latestCommitAt: '2026-11-20T00:00:00Z',
    latestCommitSha: 'abc123',
    contributorsCount: 12,
    releasesCount: 8,
    stars: 500,
    forks: 40,
    openIssues: 3,
    defaultBranch: 'main',
    ...overrides,
  };
}

function byId(checks: ReturnType<typeof githubChecks>, id: string) {
  const found = checks.find((c) => c.id === id);
  if (!found) throw new Error(`check ${id} missing`);
  return found;
}

describe('githubChecks', () => {
  it('passes every check for a healthy repository', () => {
    const checks = githubChecks(healthyGithub(), 'acme/widget', NOW);
    expect(checks).toHaveLength(8);
    expect(checks.every((c) => c.status === 'pass')).toBe(true);
  });

  it('fails the license check when no license is identified', () => {
    const checks = githubChecks(healthyGithub({ licenseSpdx: null, licenseName: null }), 'acme/widget', NOW);
    expect(byId(checks, 'gh-license').status).toBe('fail');
  });

  it('fails the archived check for an archived repository', () => {
    const checks = githubChecks(healthyGithub({ archived: true }), 'acme/widget', NOW);
    expect(byId(checks, 'gh-archived').status).toBe('fail');
  });

  it('fails activity when the last commit is over 12 months old', () => {
    const checks = githubChecks(healthyGithub({ latestCommitAt: '2024-01-01T00:00:00Z' }), 'acme/widget', NOW);
    expect(byId(checks, 'gh-activity').status).toBe('fail');
  });

  it('marks activity unavailable when the latest commit is unknown', () => {
    const checks = githubChecks(healthyGithub({ latestCommitAt: null }), 'acme/widget', NOW);
    expect(byId(checks, 'gh-activity').status).toBe('unavailable');
  });

  it('warns on a single contributor, no releases, missing description/homepage, and a young repo', () => {
    const checks = githubChecks(
      healthyGithub({
        contributorsCount: 1,
        releasesCount: 0,
        description: null,
        homepage: null,
        createdAt: '2026-09-01T00:00:00Z',
      }),
      'acme/widget',
      NOW,
    );
    expect(byId(checks, 'gh-contributors').status).toBe('warn');
    expect(byId(checks, 'gh-releases').status).toBe('warn');
    expect(byId(checks, 'gh-description').status).toBe('warn');
    expect(byId(checks, 'gh-homepage').status).toBe('warn');
    expect(byId(checks, 'gh-age').status).toBe('warn');
  });

  it('marks releases and contributors unavailable when counts are unknown', () => {
    const checks = githubChecks(
      healthyGithub({ releasesCount: null, contributorsCount: null }),
      'acme/widget',
      NOW,
    );
    expect(byId(checks, 'gh-releases').status).toBe('unavailable');
    expect(byId(checks, 'gh-contributors').status).toBe('unavailable');
  });

  it('attaches evidence with the exact field and value to each check', () => {
    const checks = githubChecks(healthyGithub(), 'acme/widget', NOW);
    const license = byId(checks, 'gh-license');
    expect(license.evidence[0]).toEqual({
      field: 'license.spdx_id',
      value: 'MIT',
      source: 'GET api.github.com/repos/acme/widget',
    });
  });
});

function healthyNpm(overrides: Partial<NpmData> = {}): NpmData {
  return {
    name: 'widget',
    description: 'A widget.',
    license: 'MIT',
    maintainers: ['alice', 'bob'],
    latestVersion: '2.1.0',
    latestPublishedAt: '2026-08-01T00:00:00Z',
    repositoryUrl: 'git+https://github.com/acme/widget.git',
    homepage: null,
    weeklyDownloads: 12345,
    ...overrides,
  };
}

describe('npmChecks', () => {
  it('passes every check for a healthy package', () => {
    const checks = npmChecks(healthyNpm(), 'widget', NOW);
    expect(checks).toHaveLength(5);
    expect(checks.every((c) => c.status === 'pass')).toBe(true);
  });

  it('fails license and freshness for an unmaintained, unlicensed package', () => {
    const checks = npmChecks(
      healthyNpm({ license: null, latestPublishedAt: '2023-01-01T00:00:00Z' }),
      'widget',
      NOW,
    );
    expect(checks.find((c) => c.id === 'npm-license')!.status).toBe('fail');
    expect(checks.find((c) => c.id === 'npm-freshness')!.status).toBe('fail');
  });

  it('warns on a single maintainer and an unparseable repository link', () => {
    const checks = npmChecks(
      healthyNpm({ maintainers: ['solo'], repositoryUrl: 'https://example.com/somewhere' }),
      'widget',
      NOW,
    );
    expect(checks.find((c) => c.id === 'npm-maintainers')!.status).toBe('warn');
    expect(checks.find((c) => c.id === 'npm-repository')!.status).toBe('warn');
  });

  it('marks downloads unavailable when the downloads API gave no count', () => {
    const checks = npmChecks(healthyNpm({ weeklyDownloads: null }), 'widget', NOW);
    expect(checks.find((c) => c.id === 'npm-downloads')!.status).toBe('unavailable');
  });
});

describe('runChecks with a failed fetch', () => {
  it('makes every GitHub check unavailable and invents nothing', () => {
    const source: SourceData = {
      kind: 'github',
      id: 'ghost/missing',
      fetchedAt: NOW.toISOString(),
      fetchError: 'GitHub repository not found (HTTP 404).',
    };
    const checks = runChecks(source, NOW);
    expect(checks).toHaveLength(8);
    expect(checks.every((c) => c.status === 'unavailable')).toBe(true);
    expect(checks.every((c) => c.evidence.length === 0)).toBe(true);
  });

  it('makes every npm check unavailable on a failed fetch', () => {
    const source: SourceData = {
      kind: 'npm',
      id: 'missing-pkg',
      fetchedAt: NOW.toISOString(),
      fetchError: 'npm package not found (HTTP 404).',
    };
    const checks = runChecks(source, NOW);
    expect(checks).toHaveLength(5);
    expect(checks.every((c) => c.status === 'unavailable')).toBe(true);
  });
});
