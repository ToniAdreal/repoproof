import { useMemo, useState } from 'react';
import { parseInput } from './core/parse';
import { fetchGithub, fetchNpm } from './core/fetchers';
import { buildReport } from './core/report';
import { verifyChain, type ChainVerification } from './core/chain';
import { loadHistory, saveToHistory, clearHistory } from './core/history';
import { demoGithubSource, DEMO_SNAPSHOT_DATE } from './data/demoSnapshot';
import type { CheckStatus, ProvenanceReport } from './core/types';

const STATUS_LABEL: Record<CheckStatus, string> = {
  pass: 'PASS',
  warn: 'WARN',
  fail: 'FAIL',
  unavailable: 'UNAVAILABLE',
};

const VERDICT_LABEL: Record<ProvenanceReport['verdict']['level'], string> = {
  strong: 'Strong — claims verified',
  mixed: 'Mixed — verified with open questions',
  weak: 'Weak — a claim is contradicted',
  insufficient: 'Insufficient evidence',
};

export default function App() {
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<ProvenanceReport | null>(null);
  const [verification, setVerification] = useState<ChainVerification | null>(null);
  const [history, setHistory] = useState<ProvenanceReport[]>(() => loadHistory());

  const parsed = useMemo(() => parseInput(input), [input]);

  async function run() {
    setError(null);
    setVerification(null);
    if (!parsed) {
      setError('Could not understand that input. Paste a GitHub repository (owner/repo or its URL), or an npm package name (optionally prefixed with "npm:").');
      return;
    }
    setBusy(true);
    try {
      const source = parsed.kind === 'github' ? await fetchGithub(parsed.id) : await fetchNpm(parsed.id);
      const built = buildReport(input.trim(), source);
      setReport(built);
      setHistory(saveToHistory(built));
    } finally {
      setBusy(false);
    }
  }

  function runDemo() {
    setError(null);
    setVerification(null);
    const built = buildReport('react/react (bundled snapshot)', demoGithubSource, new Date(`${DEMO_SNAPSHOT_DATE}T15:00:00Z`));
    setReport(built);
    setHistory(saveToHistory(built));
  }

  function openFromHistory(r: ProvenanceReport) {
    setReport(r);
    setVerification(null);
    setError(null);
  }

  return (
    <div className="page">
      <header className="masthead">
        <h1>RepoProof</h1>
        <p className="tagline">
          Before you depend on an open-source project, check whether you can verify what it
          claims about itself. RepoProof reads the public record, runs a battery of checks,
          and seals every finding to its evidence in a SHA-256 hash chain.
        </p>
      </header>

      <section className="panel">
        <label htmlFor="source-input" className="panel-label">
          GitHub repository or npm package
        </label>
        <div className="input-row">
          <input
            id="source-input"
            type="text"
            placeholder="e.g. react/react, https://github.com/expressjs/express, npm:lodash, zod"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !busy) void run(); }}
          />
          <button type="button" onClick={() => void run()} disabled={busy || !input.trim()}>
            {busy ? 'Checking…' : 'Run checks'}
          </button>
        </div>
        <div className="input-meta">
          {input.trim() && (
            <span>
              {parsed
                ? <>Detected: <strong>{parsed.kind === 'github' ? 'GitHub repository' : 'npm package'}</strong> — {parsed.id}</>
                : <span className="hint-error">Not recognized yet — try owner/repo or a package name.</span>}
            </span>
          )}
          <button type="button" className="link-button" onClick={runDemo}>
            No network? Load the bundled demo snapshot (react/react, recorded {DEMO_SNAPSHOT_DATE})
          </button>
        </div>
        {error && <p className="error-box">{error}</p>}
      </section>

      {report && (
        <section className="report">
          <div className={`verdict verdict-${report.verdict.level}`}>
            <div className="verdict-head">
              <h2>{report.subject}</h2>
              <span className="verdict-badge">{VERDICT_LABEL[report.verdict.level]}</span>
            </div>
            <p>{report.verdict.summary}</p>
            <p className="counts">
              {report.verdict.counts.pass} pass · {report.verdict.counts.warn} warn ·{' '}
              {report.verdict.counts.fail} fail · {report.verdict.counts.unavailable} unavailable
              {' '}(of {report.checks.length} checks — the verdict is derived from exactly these counts)
            </p>
            {report.demoSnapshot && (
              <p className="snapshot-note">
                Demo snapshot: this report was built from values recorded from the live GitHub API
                on {DEMO_SNAPSHOT_DATE}, not from a fetch just now.
              </p>
            )}
            {report.fetchError && <p className="error-box">{report.fetchError}</p>}
          </div>

          <div className="checks">
            {report.checks.map((check) => (
              <article key={check.id} className={`check-card status-${check.status}`}>
                <div className="check-head">
                  <h3>{check.name}</h3>
                  <span className={`status-pill status-${check.status}`}>{STATUS_LABEL[check.status]}</span>
                </div>
                <p className="finding">{check.finding}</p>
                {check.evidence.length > 0 && (
                  <table className="evidence">
                    <tbody>
                      {check.evidence.map((item, i) => (
                        <tr key={i}>
                          <td className="ev-field">{item.field}</td>
                          <td className="ev-value">{item.value}</td>
                          <td className="ev-source">{item.source}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </article>
            ))}
          </div>

          <div className="seal-box">
            <h3>Evidence chain seal</h3>
            <p>
              Each check above was serialized canonically and hashed into a chain; the seal is the
              final hash. If any finding or evidence value is edited afterwards, verification fails
              at the altered entry.
            </p>
            <p className="seal-hash">{report.seal}</p>
            <button type="button" onClick={() => setVerification(verifyChain(report))}>
              Verify seal
            </button>
            {verification && (
              <p className={verification.ok ? 'verify-ok' : 'verify-bad'}>
                {verification.ok
                  ? 'Seal verified: the report is intact, every entry recomputes.'
                  : `Seal broken at entry ${verification.brokenAt}: ${verification.reason}`}
              </p>
            )}
          </div>
        </section>
      )}

      {history.length > 0 && (
        <section className="panel history">
          <div className="history-head">
            <h2>Recent reports</h2>
            <button
              type="button"
              className="link-button"
              onClick={() => { clearHistory(); setHistory([]); }}
            >
              Clear history
            </button>
          </div>
          <ul>
            {history.map((r) => (
              <li key={r.seal}>
                <button type="button" className="history-item" onClick={() => openFromHistory(r)}>
                  <span className="history-subject">{r.subject}</span>
                  <span className="history-kind">{r.kind}</span>
                  <span className={`history-verdict verdict-text-${r.verdict.level}`}>
                    {VERDICT_LABEL[r.verdict.level]}
                  </span>
                  <span className="history-date">{new Date(r.createdAt).toLocaleString()}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <footer className="footer">
        <p>
          RepoProof reads public metadata only. It does not audit code, scan for vulnerabilities,
          or judge quality — it checks whether a project's public claims can be verified against
          the public record. Built for Arbiter Hacks V1.
        </p>
      </footer>
    </div>
  );
}
