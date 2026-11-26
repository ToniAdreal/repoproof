export type SourceKind = 'github' | 'npm';

export type CheckStatus = 'pass' | 'warn' | 'fail' | 'unavailable';

export interface EvidenceItem {
  /** Dotted path of the field in the source API response, e.g. "license.spdx_id". */
  field: string;
  /** The exact value observed, rendered as a string. */
  value: string;
  /** Where the value came from, e.g. "GET api.github.com/repos/react/react". */
  source: string;
}

export interface CheckResult {
  id: string;
  name: string;
  status: CheckStatus;
  /** One-sentence, human-readable statement of what was found. */
  finding: string;
  evidence: EvidenceItem[];
}

/** Normalized GitHub repository facts, extracted from the REST API. */
export interface GithubData {
  fullName: string;
  description: string | null;
  homepage: string | null;
  archived: boolean;
  licenseSpdx: string | null;
  licenseName: string | null;
  createdAt: string;
  pushedAt: string;
  latestCommitAt: string | null;
  latestCommitSha: string | null;
  contributorsCount: number | null;
  releasesCount: number | null;
  stars: number;
  forks: number;
  openIssues: number;
  defaultBranch: string;
}

/** Normalized npm package facts, extracted from the registry API. */
export interface NpmData {
  name: string;
  description: string | null;
  license: string | null;
  maintainers: string[];
  latestVersion: string;
  latestPublishedAt: string | null;
  repositoryUrl: string | null;
  homepage: string | null;
  weeklyDownloads: number | null;
}

export interface SourceData {
  kind: SourceKind;
  /** Canonical identifier, e.g. "react/react" or "react". */
  id: string;
  /** ISO timestamp of when the data was fetched (or the snapshot date in demo mode). */
  fetchedAt: string;
  github?: GithubData;
  npm?: NpmData;
  /** Fetch failure message, when the primary fetch failed. Data is then absent. */
  fetchError?: string;
  /** True when this data comes from the bundled offline snapshot, not a live fetch. */
  demoSnapshot?: boolean;
}

export type VerdictLevel = 'strong' | 'mixed' | 'weak' | 'insufficient';

export interface Verdict {
  level: VerdictLevel;
  counts: Record<CheckStatus, number>;
  summary: string;
}

export interface ChainEntry {
  index: number;
  checkId: string;
  /** SHA-256 of the canonical serialization of the check result. */
  payloadHash: string;
  prevHash: string;
  /** SHA-256 of prevHash + payloadHash. */
  hash: string;
}

export interface ProvenanceReport {
  version: 1;
  /** What the user typed. */
  sourceInput: string;
  kind: SourceKind;
  /** Canonical identifier that was checked. */
  subject: string;
  createdAt: string;
  demoSnapshot: boolean;
  fetchError?: string;
  checks: CheckResult[];
  verdict: Verdict;
  chain: ChainEntry[];
  /** Hash of the last chain entry; the report seal. */
  seal: string;
}
