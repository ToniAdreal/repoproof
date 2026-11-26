# RepoProof — Demo Script (2–3 minutes)

Format: screen recording of the live app, voiceover narration. No face cam.
Run `cd app && npm run dev` before recording. Total target: ~2:30.

---

**Beat 1 — The problem (0:00–0:25)**
On screen: RepoProof workbench, empty input.
Narration: "Every dependency you add is a trust decision, and it's usually
made on vibes — a README that says 'actively maintained', a badge that
says 'MIT'. RepoProof asks a narrower question: can you verify what this
project claims about itself, from the public record?"

**Beat 2 — Run a live GitHub check (0:25–0:55)**
On screen: Type `expressjs/express`, click **Run checks**. The report
appears: verdict banner, then the check cards.
Narration: "Paste a GitHub repo and RepoProof fetches the public record —
no API key, no backend. Eight checks run: license, archived status,
recent activity, releases, description, homepage, contributor count,
and project age. Express passes all eight, so the verdict is Strong."

**Beat 3 — Evidence, not assertions (0:55–1:25)**
On screen: Scroll to one check card (license or activity) and linger on
its evidence table.
Narration: "Every finding shows its evidence: the exact field, the exact
value, and the API it came from. This isn't the tool's opinion — it's the
record, quoted. If a fetch fails, the check doesn't guess; it reports
UNAVAILABLE, and the verdict drops accordingly."

**Beat 4 — A mixed case (1:25–1:50)**
On screen: Clear the input, type `zod`, run. Show the WARN card for
maintainers.
Narration: "Now an npm package. Zod is healthy on license, freshness,
repository link, and downloads — but it has exactly one maintainer.
That's a bus-factor warning, so the verdict is Mixed: verified, with an
open question. The verdict is never a magic score; it's derived from
these counts, shown right on the banner."

**Beat 5 — The seal (1:50–2:20)**
On screen: Scroll to the Evidence chain seal box, click **Verify seal**,
show the "Seal verified" message.
Narration: "Each check is hashed into a SHA-256 chain, and the seal is
the final hash. Click Verify seal and the whole chain recomputes. If
anyone edits a finding or an evidence value after the fact, verification
fails at exactly that entry. The report can be shared without trusting
the person sharing it."

**Beat 6 — Offline demo + close (2:20–2:40)**
On screen: Click the demo-snapshot link; the react/react report loads
with its snapshot label.
Narration: "No network? The bundled demo snapshot uses real values
recorded from the GitHub API, labelled as a snapshot, so the full flow
still runs offline. RepoProof: don't trust the claim — check the record."
