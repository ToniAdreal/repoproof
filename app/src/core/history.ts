import type { ProvenanceReport } from './types';

const KEY = 'repoproof.history.v1';
const MAX_ENTRIES = 10;

export function loadHistory(): ProvenanceReport[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ProvenanceReport[]) : [];
  } catch {
    return [];
  }
}

export function saveToHistory(report: ProvenanceReport): ProvenanceReport[] {
  const existing = loadHistory().filter(
    (r) => !(r.subject === report.subject && r.kind === report.kind && r.seal === report.seal),
  );
  const next = [report, ...existing].slice(0, MAX_ENTRIES);
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Storage full or unavailable: history is a convenience, not a requirement.
  }
  return next;
}

export function clearHistory(): void {
  try {
    localStorage.removeItem(KEY);
  } catch { /* ignore */ }
}
