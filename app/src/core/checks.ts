import type { CheckResult, EvidenceItem, GithubData, NpmData, SourceData } from './types';

function monthsAgo(now: Date, months: number): Date {
  const d = new Date(now);
  d.setMonth(d.getMonth() - months);
  return d;
}

function ev(field: string, value: unknown, source: string): EvidenceItem {
  return { field, value: value === null || value === undefined ? '(absent)' : String(value), source };
}

function unavailable(id: string, name: string, reason: string): CheckResult {
  return { id, name, status: 'unavailable', finding: reason, evidence: [] };
}

const GH_REPO_SRC = (id: string) => `GET api.github.com/repos/${id}`;
const GH_CONTRIB_SRC = (id: string) => `GET api.github.com/repos/${id}/contributors?per_page=1`;
const GH_RELEASES_SRC = (id: string) => `GET api.github.com/repos/${id}/releases?per_page=1`;
const GH_COMMITS_SRC = (id: string) => `GET api.github.com/repos/${id}/commits?per_page=1`;
const NPM_SRC = (id: string) => `GET registry.npmjs.org/${id}`;
const NPM_DL_SRC = (id: string) => `GET api.npmjs.org/downloads/point/last-week/${id}`;

export function githubChecks(data: GithubData, subject: string, now: Date): CheckResult[] {
  const src = GH_REPO_SRC(subject);
  const checks: CheckResult[] = [];

  checks.push(
    data.licenseSpdx && data.licenseSpdx !== 'NOASSERTION'
      ? {
          id: 'gh-license',
          name: 'License present and identified',
          status: 'pass',
          finding: `Repository declares the ${data.licenseName ?? data.licenseSpdx} license (${data.licenseSpdx}).`,
          evidence: [ev('license.spdx_id', data.licenseSpdx, src), ev('license.name', data.licenseName, src)],
        }
      : {
          id: 'gh-license',
          name: 'License present and identified',
          status: 'fail',
          finding: 'No license was identified by the GitHub API. Without a license, reuse rights are unclear.',
          evidence: [ev('license', data.licenseSpdx, src)],
        },
  );

  checks.push(
    data.archived
      ? {
          id: 'gh-archived',
          name: 'Repository not archived',
          status: 'fail',
          finding: 'Repository is archived: it is read-only and no longer maintained.',
          evidence: [ev('archived', true, src)],
        }
      : {
          id: 'gh-archived',
          name: 'Repository not archived',
          status: 'pass',
          finding: 'Repository is not archived.',
          evidence: [ev('archived', false, src)],
        },
  );

  if (data.latestCommitAt) {
    const commitDate = new Date(data.latestCommitAt);
    const recent = commitDate >= monthsAgo(now, 12);
    checks.push({
      id: 'gh-activity',
      name: 'Recent activity (commit within 12 months)',
      status: recent ? 'pass' : 'fail',
      finding: recent
        ? `Most recent commit is dated ${data.latestCommitAt.slice(0, 10)}, within the last 12 months.`
        : `Most recent commit is dated ${data.latestCommitAt.slice(0, 10)}, more than 12 months ago.`,
      evidence: [
        ev('commits[0].commit.committer.date', data.latestCommitAt, GH_COMMITS_SRC(subject)),
        ev('commits[0].sha', data.latestCommitSha, GH_COMMITS_SRC(subject)),
        ev('pushed_at', data.pushedAt, src),
      ],
    });
  } else {
    checks.push(unavailable('gh-activity', 'Recent activity (commit within 12 months)', 'The latest commit could not be retrieved, so activity cannot be verified.'));
  }

  if (data.releasesCount !== null) {
    checks.push({
      id: 'gh-releases',
      name: 'Releases published',
      status: data.releasesCount > 0 ? 'pass' : 'warn',
      finding: data.releasesCount > 0
        ? `${data.releasesCount} release(s) have been published.`
        : 'No releases have been published; consumers must rely on raw tags or commits.',
      evidence: [ev('releases.count', data.releasesCount, GH_RELEASES_SRC(subject))],
    });
  } else {
    checks.push(unavailable('gh-releases', 'Releases published', 'The releases list could not be retrieved.'));
  }

  checks.push(
    data.description
      ? {
          id: 'gh-description',
          name: 'Description present',
          status: 'pass',
          finding: `Repository describes itself as: "${data.description}"`,
          evidence: [ev('description', data.description, src)],
        }
      : {
          id: 'gh-description',
          name: 'Description present',
          status: 'warn',
          finding: 'Repository has no description.',
          evidence: [ev('description', null, src)],
        },
  );

  checks.push(
    data.homepage
      ? {
          id: 'gh-homepage',
          name: 'Homepage or documentation link',
          status: 'pass',
          finding: `Repository links to ${data.homepage}.`,
          evidence: [ev('homepage', data.homepage, src)],
        }
      : {
          id: 'gh-homepage',
          name: 'Homepage or documentation link',
          status: 'warn',
          finding: 'Repository lists no homepage or documentation link.',
          evidence: [ev('homepage', null, src)],
        },
  );

  if (data.contributorsCount !== null) {
    checks.push({
      id: 'gh-contributors',
      name: 'More than one contributor',
      status: data.contributorsCount > 1 ? 'pass' : 'warn',
      finding: data.contributorsCount > 1
        ? `${data.contributorsCount} contributors are credited.`
        : 'Only 1 contributor is credited: a bus-factor risk if that person stops.',
      evidence: [ev('contributors.count', data.contributorsCount, GH_CONTRIB_SRC(subject))],
    });
  } else {
    checks.push(unavailable('gh-contributors', 'More than one contributor', 'The contributors list could not be retrieved.'));
  }

  const created = new Date(data.createdAt);
  const mature = created <= monthsAgo(now, 6);
  checks.push({
    id: 'gh-age',
    name: 'Project age over 6 months',
    status: mature ? 'pass' : 'warn',
    finding: mature
      ? `Repository was created on ${data.createdAt.slice(0, 10)}, more than 6 months ago.`
      : `Repository was created on ${data.createdAt.slice(0, 10)}, less than 6 months ago: a young project with little track record.`,
    evidence: [ev('created_at', data.createdAt, src)],
  });

  return checks;
}

export function npmChecks(data: NpmData, subject: string, now: Date): CheckResult[] {
  const src = NPM_SRC(subject);
  const checks: CheckResult[] = [];

  checks.push(
    data.license
      ? {
          id: 'npm-license',
          name: 'License declared',
          status: 'pass',
          finding: `Package declares the ${data.license} license.`,
          evidence: [ev('license', data.license, src)],
        }
      : {
          id: 'npm-license',
          name: 'License declared',
          status: 'fail',
          finding: 'Package metadata declares no license.',
          evidence: [ev('license', null, src)],
        },
  );

  checks.push({
    id: 'npm-maintainers',
    name: 'More than one maintainer',
    status: data.maintainers.length > 1 ? 'pass' : 'warn',
    finding: data.maintainers.length > 1
      ? `${data.maintainers.length} maintainers are listed: ${data.maintainers.join(', ')}.`
      : data.maintainers.length === 1
        ? `Only 1 maintainer is listed (${data.maintainers[0]}): a bus-factor risk.`
        : 'No maintainers are listed in the registry metadata.',
    evidence: [ev('maintainers', data.maintainers.join(', ') || null, src)],
  });

  if (data.latestPublishedAt) {
    const published = new Date(data.latestPublishedAt);
    const recent = published >= monthsAgo(now, 12);
    checks.push({
      id: 'npm-freshness',
      name: 'Latest version published within 12 months',
      status: recent ? 'pass' : 'fail',
      finding: recent
        ? `Latest version ${data.latestVersion} was published on ${data.latestPublishedAt.slice(0, 10)}.`
        : `Latest version ${data.latestVersion} was published on ${data.latestPublishedAt.slice(0, 10)}, more than 12 months ago.`,
      evidence: [
        ev('dist-tags.latest', data.latestVersion, src),
        ev(`time.${data.latestVersion}`, data.latestPublishedAt, src),
      ],
    });
  } else {
    checks.push(unavailable('npm-freshness', 'Latest version published within 12 months', 'The publish date of the latest version is not present in the registry metadata.'));
  }

  const repoUrl = data.repositoryUrl;
  const parseable = repoUrl ? /github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+/.test(repoUrl) : false;
  checks.push(
    repoUrl && parseable
      ? {
          id: 'npm-repository',
          name: 'Repository link present and parseable',
          status: 'pass',
          finding: `Package links to source repository ${repoUrl}.`,
          evidence: [ev('repository.url', repoUrl, src)],
        }
      : {
          id: 'npm-repository',
          name: 'Repository link present and parseable',
          status: 'warn',
          finding: repoUrl
            ? `Repository URL "${repoUrl}" is present but does not resolve to a recognizable GitHub repository.`
            : 'Package metadata has no repository link, so the published code cannot be traced to its source.',
          evidence: [ev('repository.url', repoUrl, src)],
        },
  );

  if (data.weeklyDownloads !== null) {
    checks.push({
      id: 'npm-downloads',
      name: 'Weekly downloads reported',
      status: 'pass',
      finding: `The npm downloads API reports ${data.weeklyDownloads.toLocaleString('en-US')} downloads in the last week.`,
      evidence: [ev('downloads', data.weeklyDownloads, NPM_DL_SRC(subject))],
    });
  } else {
    checks.push(unavailable('npm-downloads', 'Weekly downloads reported', 'The npm downloads API did not return a count for this package.'));
  }

  return checks;
}

/** Run the right battery for the source. A failed fetch makes every check UNAVAILABLE. */
export function runChecks(source: SourceData, now: Date): CheckResult[] {
  if (source.kind === 'github') {
    if (!source.github) {
      const reason = `GitHub metadata could not be fetched (${source.fetchError ?? 'unknown error'}), so no claim about this repository can be verified.`;
      const names: Record<string, string> = {
        'gh-license': 'License present and identified',
        'gh-archived': 'Repository not archived',
        'gh-activity': 'Recent activity (commit within 12 months)',
        'gh-releases': 'Releases published',
        'gh-description': 'Description present',
        'gh-homepage': 'Homepage or documentation link',
        'gh-contributors': 'More than one contributor',
        'gh-age': 'Project age over 6 months',
      };
      return Object.entries(names).map(([id, name]) => unavailable(id, name, reason));
    }
    return githubChecks(source.github, source.id, now);
  }
  if (!source.npm) {
    const reason = `npm metadata could not be fetched (${source.fetchError ?? 'unknown error'}), so no claim about this package can be verified.`;
    const names: Record<string, string> = {
      'npm-license': 'License declared',
      'npm-maintainers': 'More than one maintainer',
      'npm-freshness': 'Latest version published within 12 months',
      'npm-repository': 'Repository link present and parseable',
      'npm-downloads': 'Weekly downloads reported',
    };
    return Object.entries(names).map(([id, name]) => unavailable(id, name, reason));
  }
  return npmChecks(source.npm, source.id, now);
}
