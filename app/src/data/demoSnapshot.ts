import type { SourceData } from '../core/types';

/**
 * Offline demo snapshot: REAL values recorded from the live GitHub REST API
 * for react/react on 2026-11-26 (the build date of this project), so the
 * full RepoProof flow can run with no network. It is labelled a snapshot
 * everywhere it appears; live mode is the default for typed input.
 *
 * Recorded responses:
 * - GET api.github.com/repos/facebook/react (redirects to react/react)
 * - GET .../contributors?per_page=1  -> Link header last page = 409
 * - GET .../releases?per_page=1      -> Link header last page = 137
 * - GET .../commits?per_page=1       -> 2026-11-25T17:49:58Z, sha edae846a9a...
 */
export const DEMO_SNAPSHOT_DATE = '2026-11-26';

export const demoGithubSource: SourceData = {
  kind: 'github',
  id: 'react/react',
  fetchedAt: '2026-11-26T14:58:00.000Z',
  demoSnapshot: true,
  github: {
    fullName: 'react/react',
    description: 'The library for web and native user interfaces.',
    homepage: 'https://react.dev',
    archived: false,
    licenseSpdx: 'MIT',
    licenseName: 'MIT License',
    createdAt: '2013-05-24T16:15:54Z',
    pushedAt: '2026-11-25T21:50:28Z',
    latestCommitAt: '2026-11-25T17:49:58Z',
    latestCommitSha: 'edae846a9a',
    contributorsCount: 409,
    releasesCount: 137,
    stars: 252986,
    forks: 51840,
    openIssues: 1606,
    defaultBranch: 'main',
  },
};
