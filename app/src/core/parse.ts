import type { SourceKind } from './types';

export interface ParsedInput {
  kind: SourceKind;
  /** Canonical id: "owner/repo" for GitHub, package name for npm. */
  id: string;
}

const GITHUB_SLUG = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const NPM_NAME = /^(@[A-Za-z0-9_.-]+\/)?[A-Za-z0-9_.-]+$/;

/**
 * Parse what the user pasted into a source reference.
 * Accepts: "owner/repo", a github.com URL, "npm:name", a bare npm package
 * name (including @scope/name), or an npmjs.com package URL.
 * Returns null when the input cannot be understood.
 */
export function parseInput(raw: string): ParsedInput | null {
  const input = raw.trim();
  if (!input) return null;

  const npmPrefix = /^npm:(.+)$/i.exec(input);
  if (npmPrefix) {
    const name = npmPrefix[1].trim();
    return NPM_NAME.test(name) ? { kind: 'npm', id: name } : null;
  }

  const ghPrefix = /^github:(.+)$/i.exec(input);
  if (ghPrefix) {
    const slug = ghPrefix[1].trim().replace(/\.git$/, '');
    return GITHUB_SLUG.test(slug) ? { kind: 'github', id: slug } : null;
  }

  const ghUrl = /github\.com\/([^/\s]+)\/([^/\s#?]+)/i.exec(input);
  if (ghUrl) {
    const slug = `${ghUrl[1]}/${ghUrl[2].replace(/\.git$/, '')}`;
    return GITHUB_SLUG.test(slug) ? { kind: 'github', id: slug } : null;
  }

  const npmUrl = /npmjs\.com\/package\/((?:@[^/\s]+\/)?[^/\s#?]+)/i.exec(input);
  if (npmUrl) {
    return NPM_NAME.test(npmUrl[1]) ? { kind: 'npm', id: npmUrl[1] } : null;
  }

  if (GITHUB_SLUG.test(input) && !input.startsWith('@')) {
    return { kind: 'github', id: input };
  }

  if (NPM_NAME.test(input)) {
    return { kind: 'npm', id: input };
  }

  return null;
}
