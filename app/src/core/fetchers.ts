import type { GithubData, NpmData, SourceData } from './types';

export type FetchFn = typeof fetch;

const GH_API = 'https://api.github.com';
const NPM_REGISTRY = 'https://registry.npmjs.org';
const NPM_DOWNLOADS = 'https://api.npmjs.org/downloads/point/last-week';

/** Extract the total count from a `per_page=1` Link header's rel="last" page. */
export function countFromLinkHeader(link: string | null): number | null {
  if (!link) return null;
  const last = /<[^>]*[?&]page=(\d+)[^>]*>;\s*rel="last"/.exec(link);
  return last ? Number.parseInt(last[1], 10) : null;
}

// ---------------------------------------------------------------------------
// Pure parsers: raw API JSON -> normalized data. Exercised by fixture tests.
// ---------------------------------------------------------------------------

export function parseGithubRepo(json: any): Omit<GithubData, 'contributorsCount' | 'releasesCount' | 'latestCommitAt' | 'latestCommitSha'> {
  return {
    fullName: String(json.full_name ?? ''),
    description: json.description ?? null,
    homepage: json.homepage ? String(json.homepage) : null,
    archived: Boolean(json.archived),
    licenseSpdx: json.license?.spdx_id ?? null,
    licenseName: json.license?.name ?? null,
    createdAt: String(json.created_at ?? ''),
    pushedAt: String(json.pushed_at ?? ''),
    stars: Number(json.stargazers_count ?? 0),
    forks: Number(json.forks_count ?? 0),
    openIssues: Number(json.open_issues_count ?? 0),
    defaultBranch: String(json.default_branch ?? ''),
  };
}

export function parseGithubLatestCommit(json: any): { at: string; sha: string } | null {
  const first = Array.isArray(json) ? json[0] : null;
  if (!first?.commit) return null;
  const at = first.commit.committer?.date ?? first.commit.author?.date ?? null;
  return at ? { at: String(at), sha: String(first.sha ?? '') } : null;
}

export function parseNpmPackage(json: any): Omit<NpmData, 'weeklyDownloads'> {
  const latest = String(json['dist-tags']?.latest ?? '');
  const license =
    typeof json.license === 'string'
      ? json.license
      : json.license?.type
        ? String(json.license.type)
        : null;
  const maintainers = Array.isArray(json.maintainers)
    ? json.maintainers.map((m: any) => String(m?.name ?? '')).filter(Boolean)
    : [];
  return {
    name: String(json.name ?? ''),
    description: json.description ?? null,
    license,
    maintainers,
    latestVersion: latest,
    latestPublishedAt: latest && json.time?.[latest] ? String(json.time[latest]) : null,
    repositoryUrl: json.repository?.url ? String(json.repository.url) : null,
    homepage: json.homepage ? String(json.homepage) : null,
  };
}

export function parseNpmDownloads(json: any): number | null {
  return typeof json?.downloads === 'number' ? json.downloads : null;
}

// ---------------------------------------------------------------------------
// Live fetchers. Errors are reported, never disguised: a failed fetch yields
// a SourceData with fetchError set and no data, so every check becomes
// UNAVAILABLE instead of being invented.
// ---------------------------------------------------------------------------

function ghErrorMessage(status: number, remaining: string | null): string {
  if (status === 404) return 'GitHub repository not found (HTTP 404).';
  if (status === 403 && remaining === '0') {
    return 'GitHub API rate limit reached for this IP (HTTP 403). Try again later; unauthenticated requests are limited.';
  }
  return `GitHub API request failed (HTTP ${status}).`;
}

export async function fetchGithub(id: string, fetchFn: FetchFn = fetch): Promise<SourceData> {
  const fetchedAt = new Date().toISOString();
  const base: SourceData = { kind: 'github', id, fetchedAt };
  try {
    const repoRes = await fetchFn(`${GH_API}/repos/${id}`, {
      headers: { Accept: 'application/vnd.github+json' },
    });
    if (!repoRes.ok) {
      return { ...base, fetchError: ghErrorMessage(repoRes.status, repoRes.headers.get('x-ratelimit-remaining')) };
    }
    const repoJson = await repoRes.json();
    const repo = parseGithubRepo(repoJson);

    // Secondary facts: each is best-effort and recorded as null (unknown)
    // when its request fails, so checks degrade to UNAVAILABLE honestly.
    let contributorsCount: number | null = null;
    let releasesCount: number | null = null;
    let latestCommit: { at: string; sha: string } | null = null;
    try {
      const cRes = await fetchFn(`${GH_API}/repos/${id}/contributors?per_page=1&anon=false`, {
        headers: { Accept: 'application/vnd.github+json' },
      });
      if (cRes.ok) {
        const linkCount = countFromLinkHeader(cRes.headers.get('link'));
        const body = await cRes.json();
        contributorsCount = linkCount ?? (Array.isArray(body) ? body.length : null);
      }
    } catch { /* stays null */ }
    try {
      const rRes = await fetchFn(`${GH_API}/repos/${id}/releases?per_page=1`, {
        headers: { Accept: 'application/vnd.github+json' },
      });
      if (rRes.ok) {
        const linkCount = countFromLinkHeader(rRes.headers.get('link'));
        const body = await rRes.json();
        releasesCount = linkCount ?? (Array.isArray(body) ? body.length : null);
      }
    } catch { /* stays null */ }
    try {
      const cmRes = await fetchFn(`${GH_API}/repos/${id}/commits?per_page=1`, {
        headers: { Accept: 'application/vnd.github+json' },
      });
      if (cmRes.ok) latestCommit = parseGithubLatestCommit(await cmRes.json());
    } catch { /* stays null */ }

    return {
      ...base,
      github: {
        ...repo,
        contributorsCount,
        releasesCount,
        latestCommitAt: latestCommit?.at ?? null,
        latestCommitSha: latestCommit?.sha ?? null,
      },
    };
  } catch (err) {
    return { ...base, fetchError: `Network error while contacting the GitHub API: ${err instanceof Error ? err.message : String(err)}` };
  }
}

export async function fetchNpm(id: string, fetchFn: FetchFn = fetch): Promise<SourceData> {
  const fetchedAt = new Date().toISOString();
  const base: SourceData = { kind: 'npm', id, fetchedAt };
  try {
    const res = await fetchFn(`${NPM_REGISTRY}/${id.replace('/', '%2f')}`);
    if (!res.ok) {
      return {
        ...base,
        fetchError: res.status === 404
          ? 'npm package not found (HTTP 404).'
          : `npm registry request failed (HTTP ${res.status}).`,
      };
    }
    const pkg = parseNpmPackage(await res.json());

    let weeklyDownloads: number | null = null;
    try {
      const dRes = await fetchFn(`${NPM_DOWNLOADS}/${encodeURIComponent(id)}`);
      if (dRes.ok) weeklyDownloads = parseNpmDownloads(await dRes.json());
    } catch { /* stays null */ }

    return { ...base, npm: { ...pkg, weeklyDownloads } };
  } catch (err) {
    return { ...base, fetchError: `Network error while contacting the npm registry: ${err instanceof Error ? err.message : String(err)}` };
  }
}
