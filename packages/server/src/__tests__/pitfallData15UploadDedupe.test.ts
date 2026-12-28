import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { createDb, type DbHandle } from "../db/client.js";
import { HashEmbeddingProvider } from "../embeddings/hash.js";
import { EMBED_DIM } from "../db/vec.js";
import { KnowledgeRepo } from "../repositories/knowledge.repo.js";
import { ingestDocument } from "../knowledge/ingest.js";
import { AttachmentsRepo } from "../repositories/attachments.repo.js";

/**
 * DATA-15 (pitfall audit, Area 2): uploads had no dedupe — an ordinary
 * retry after a timeout re-ingested a knowledge document wholesale
 * (twin chunks polluting companion-knowledge search) and duplicated
 * multi-MB attachment blobs. Uploads are now deduped by content hash:
 * documents per space (hash of the text), attachments per node (hash
 * of the bytes); a re-send returns the existing row.
 */

const embeddings = new HashEmbeddingProvider(EMBED_DIM);
let handle: DbHandle;

const DOC_TEXT =
  "The quarterly maintenance checklist lives here. " +
  "It covers the air filter, the oil, and the tire rotation schedule in detail.";

beforeEach(() => {
  handle = createDb(":memory:");
  handle.sqlite
    .prepare(`INSERT INTO nodes (space_id, label, type, content) VALUES ('legacy','Note A','other','a')`)
    .run();
  handle.sqlite
    .prepare(`INSERT INTO nodes (space_id, label, type, content) VALUES ('legacy','Note B','other','b')`)
    .run();
});
afterEach(() => handle.sqlite.close());

describe("DATA-15 — knowledge document uploads dedupe by content hash", () => {
  it("re-sending the same document returns the existing doc — no twin, no re-chunking", async () => {
    const first = await ingestDocument(handle, { embeddings }, { name: "checklist.md", text: DOC_TEXT }, "legacy");
    const retry = await ingestDocument(handle, { embeddings }, { name: "checklist.md", text: DOC_TEXT }, "legacy");

    expect(retry.id).toBe(first.id);
    expect(retry.deduplicated).toBe(true);
    const docs = new KnowledgeRepo(handle, "legacy").listDocs();
    expect(docs.length).toBe(1);
    expect(docs[0]!.chunks).toBe(first.chunks);
  });

  it("different text is a different document", async () => {
    const a = await ingestDocument(handle, { embeddings }, { name: "a.md", text: DOC_TEXT }, "legacy");
    const b = await ingestDocument(handle, { embeddings }, { name: "b.md", text: DOC_TEXT + " Extra." }, "legacy");
    expect(b.id).not.toBe(a.id);
    expect(new KnowledgeRepo(handle, "legacy").listDocs().length).toBe(2);
  });

  it("the same text in another brain is that brain's own document", async () => {
    const a = await ingestDocument(handle, { embeddings }, { name: "a.md", text: DOC_TEXT }, "legacy");
    const b = await ingestDocument(handle, { embeddings }, { name: "a.md", text: DOC_TEXT }, "other-space");
    expect(b.id).not.toBe(a.id);
    expect(new KnowledgeRepo(handle, "other-space").listDocs().length).toBe(1);
  });
});

describe("DATA-15 — attachment uploads dedupe by byte hash per node", () => {
  const b64 = (s: string) => Buffer.from(s).toString("base64");

  it("re-sending the same file to the same memory returns the existing attachment", () => {
    const repo = new AttachmentsRepo(handle, "legacy");
    const first = repo.create(1, "spec.md", "text/markdown", 5, b64("hello"));
    const retry = repo.create(1, "spec.md", "text/markdown", 5, b64("hello"));
    expect(retry.id).toBe(first.id);
    expect(repo.listByNode(1).length).toBe(1);
  });

  it("different bytes are a different attachment; same bytes on another memory are separate", () => {
    const repo = new AttachmentsRepo(handle, "legacy");
    const a = repo.create(1, "a.txt", "text/plain", 3, b64("abc"));
    const b = repo.create(1, "b.txt", "text/plain", 3, b64("abd"));
    const c = repo.create(2, "a.txt", "text/plain", 3, b64("abc"));
    expect(b.id).not.toBe(a.id);
    expect(c.id).not.toBe(a.id);
    expect(repo.listByNode(1).length).toBe(2);
    expect(repo.listByNode(2).length).toBe(1);
  });
});
