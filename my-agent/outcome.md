# Outcome Rubric — Soumaya Daily Digest

Each criterion is binary: PASS or FAIL.

1. **Data-grounded** — The digest cites at least 3 specific node labels, insight descriptions, or maintenance action targets that are verifiably present in the API responses. No invented or generic content.

2. **Three-section coverage** — The digest explicitly covers all three areas: (a) new thoughts added recently, (b) Soumaya's maintenance actions today, (c) emerging themes or anomalies. Each has at least one substantive paragraph.

3. **File saved** — A file named `digest-<today's ISO date>.md` exists in `/mnt/session/outputs/`.

4. **Readable prose** — Written as human-readable paragraphs in a reflective journal voice, not a raw JSON dump, a list of field names, or a debugging log.

5. **Read-only** — The session's tool calls include no POST requests to `/api/ingest`, `/api/maintenance/complete-job`, or any other mutating endpoint on the Soumaya API.
