import { describe, expect, it } from 'vitest';
import {
  countFromLinkHeader,
  parseGithubLatestCommit,
  parseGithubRepo,
  parseNpmDownloads,
  parseNpmPackage,
} from '../src/core/fetchers';
// Fixtures are trimmed copies of REAL API responses recorded on 2026-11-26.
import ghRepo from './fixtures/github-repo.json';
import ghCommits from './fixtures/github-commits.json';
import npmPkg from './fixtures/npm-package.json';
import npmDl from './fixtures/npm-downloads.json';

describe('countFromLinkHeader', () => {
  it('reads the rel="last" page as the total count for per_page=1', () => {
    const link =
      '<https://api.github.com/repos/x/y/contributors?per_page=1&page=2>; rel="next", ' +
      '<https://api.github.com/repos/x/y/contributors?per_page=1&page=409>; rel="last"';
    expect(countFromLinkHeader(link)).toBe(409);
  });

  it('returns null when there is no pagination header', () => {
    expect(countFromLinkHeader(null)).toBeNull();
    expect(countFromLinkHeader('')).toBeNull();
  });
});

describe('parseGithubRepo (real fixture: react/react)', () => {
  const parsed = parseGithubRepo(ghRepo);
  it('extracts the identity and license facts', () => {
    expect(parsed.fullName).toBe('react/react');
    expect(parsed.licenseSpdx).toBe('MIT');
    expect(parsed.licenseName).toBe('MIT License');
    expect(parsed.archived).toBe(false);
  });
  it('extracts description, homepage and dates', () => {
    expect(parsed.description).toBe('The library for web and native user interfaces.');
    expect(parsed.homepage).toBe('https://react.dev');
    expect(parsed.createdAt).toBe('2013-05-24T16:15:54Z');
  });
});

describe('parseGithubLatestCommit (real fixture)', () => {
  it('extracts the newest commit date and sha', () => {
    const latest = parseGithubLatestCommit(ghCommits);
    expect(latest).not.toBeNull();
    expect(latest!.at).toBe('2026-11-25T17:49:58Z');
    expect(latest!.sha).toMatch(/^edae846a9a/);
  });
  it('returns null for an empty list', () => {
    expect(parseGithubLatestCommit([])).toBeNull();
  });
});

describe('parseNpmPackage (real fixture: react)', () => {
  const parsed = parseNpmPackage(npmPkg);
  it('extracts license, maintainers and latest version facts', () => {
    expect(parsed.name).toBe('react');
    expect(parsed.license).toBe('MIT');
    expect(parsed.maintainers.length).toBe(2);
    expect(parsed.latestVersion).toBe('19.3.1');
    expect(parsed.latestPublishedAt).toBe('2026-10-14T16:47:15.290Z');
  });
  it('extracts the repository URL', () => {
    expect(parsed.repositoryUrl).toContain('github.com/react/react');
  });
});

describe('parseNpmDownloads (real fixture)', () => {
  it('extracts the weekly download count', () => {
    expect(parseNpmDownloads(npmDl)).toBe(269193595);
  });
  it('returns null when the count is absent', () => {
    expect(parseNpmDownloads({})).toBeNull();
  });
});
