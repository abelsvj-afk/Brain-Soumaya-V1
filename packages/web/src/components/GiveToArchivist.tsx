/**
 * "Give it to the Archivist for a while" (docs/specs/time-capsules-2026-12-31.md §4, §8): a memory you already have comes
 * back to you on a day you choose. It stays where it is in the meantime; only its return is kept.
 */
import { useState } from "react";
import type { CapsuleWhen } from "@brain/shared";
import { sealCapsule, capsulesChanged } from "../api/capsules.js";
import { QuietSeal, backWords } from "./QuietSeal.js";

export function GiveToArchivist({ nodeId }: { nodeId: number }) {
  const [open, setOpen] = useState(false);
  const [when, setWhen] = useState<CapsuleWhen | null>(null);
  const [title, setTitle] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<string | null>(null);

  if (!open) {
    return (
      <div className="give-archivist">
        <button type="button" className="ingest-more" onClick={() => setOpen(true)}>
          📜 Give it to the Archivist for a while
        </button>
        {said && <p role="status">{said}</p>}
      </div>
    );
  }
  const give = async () => {
    if (!when) return;
    setBusy(true);
    const r = await sealCapsule({ when, nodeId });
    setBusy(false);
    if (!r.ok) return setSaid(r.error);
    setSaid(`She'll bring it back to you ${backWords(when, title)}. It stays here meanwhile.`);
    setOpen(false);
    capsulesChanged();
  };
  return (
    <div className="give-archivist">
      <QuietSeal
        forward
        value={when}
        onChange={(w, t) => {
          setWhen(w);
          setTitle(t ?? null);
        }}
      />
      <div className="row">
        <button type="button" disabled={!when || busy} onClick={() => void give()}>
          {busy ? "…" : "Give it to her"}
        </button>
        <button type="button" className="ingest-more" onClick={() => setOpen(false)}>
          Cancel
        </button>
      </div>
      {said && <p role="alert">{said}</p>}
    </div>
  );
}
