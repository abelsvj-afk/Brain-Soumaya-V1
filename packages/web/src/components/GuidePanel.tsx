import { useEffect, useRef, useState } from "react";
import { GUIDE_TOPICS, buildGuide, guideTopicsFor, type GuideAction, type GuideFacts, type GuideLane } from "@brain/shared";
import { getGuideFacts } from "../api/guide.js";
import { getSpaceId } from "../api/http.js";
import { readMet } from "../graph/npcPresence.js";
import { useDialogA11y } from "../hooks/useDialogA11y.js";
import { renderIcon } from "./icons/Icon.js";

/**
 * "What next?" (docs/specs/what-next-guide-2026-12-26.md): one next step in each lane, from what this brain really holds. Rules are said plainly; the story only ever
 * gives a clue, and says where to stand only when asked. In a world, the worlds and story lanes come first.
 */
export default function GuidePanel({ onClose, onAction }: { onClose: () => void; onAction: (a: GuideAction) => void }) {
  const [facts, setFacts] = useState<GuideFacts | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const [query, setQuery] = useState("");
  const [told, setTold] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useDialogA11y(ref, onClose, true, { initialFocus: "container" });

  useEffect(() => {
    let live = true;
    void getGuideFacts().then((f) => {
      if (!live) return;
      setFacts(f);
      setState(f ? "ready" : "failed");
    });
    return () => {
      live = false;
    };
  }, []);

  const meetings = Object.fromEntries(Object.entries(readMet(getSpaceId())).map(([k, v]) => [k, v?.count ?? 0]));
  const guide = facts ? buildGuide(facts, meetings) : null;
  const inWorld = !!facts && facts.currentWorld !== "home";
  const first = (l: GuideLane) => (l.id === "story" ? 0 : l.id === "worlds" ? 1 : 2);
  const lanes = guide ? (inWorld ? [...guide.lanes].sort((a, b) => first(a) - first(b)) : guide.lanes) : [];
  const asked = query.trim();
  const answers = asked ? guideTopicsFor(asked, 5) : [];

  const go = (a: GuideAction) => {
    onClose();
    onAction(a);
  };
  const button = (a: GuideAction | undefined) =>
    a && (
      <button type="button" className="guide-go" onClick={() => go(a)}>
        {a.label}
      </button>
    );
  const howTo = (t: (typeof GUIDE_TOPICS)[number]) => (
    <details key={t.id} className="guide-topic" open={asked ? true : undefined}>
      <summary>{t.question}</summary>
      <p>{t.answer}</p>
      {button(t.action)}
    </details>
  );

  return (
    <div className="guide-overlay" role="dialog" aria-modal="true" aria-label="What next?" ref={ref} tabIndex={-1}>
      <div className="guide-inner">
        <div className="guide-head">
          <h2>What next?</h2>
          <button type="button" className="panel-close" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>
        <p className="guide-intro">There is no right order. Pick whichever one you feel like.</p>
        <input
          type="search"
          className="guide-search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Ask how something works"
          aria-label="Ask how something works"
        />

        {asked ? (
          <section aria-label="Answers" aria-live="polite">
            {answers.map(howTo)}
            {answers.length === 0 && <p className="guide-intro">Nothing here answers that. Soumaya might know.</p>}
            {button({ label: "Ask Soumaya", kind: "chat", value: asked })}
          </section>
        ) : (
          <>
            {state === "loading" && <p className="guide-intro" role="status">Looking at where you are…</p>}
            {state === "failed" && (
              <>
                <p className="guide-intro" role="alert">I couldn't read where you are right now, so these are the general answers.</p>
                {GUIDE_TOPICS.map(howTo)}
              </>
            )}
            <div className="guide-lanes">
              {lanes.map((l) => {
                const [next, then] = l.steps;
                return (
                  <section key={l.id} className="guide-lane" aria-label={l.title}>
                    <h3>
                      <span aria-hidden="true">{renderIcon(l.icon, 20)}</span> {l.title}
                    </h3>
                    <p className="guide-what">{l.what}</p>
                    {next ? (
                      <div className="guide-next">
                        <strong>{next.title}</strong>
                        <p>{next.how}</p>
                        {button(next.action)}
                      </div>
                    ) : (
                      <div className="guide-next">
                        <p>{l.steady}</p>
                        {button(l.steadyAction)}
                      </div>
                    )}
                    {then && <p className="guide-then">After that: {then.title.charAt(0).toLowerCase() + then.title.slice(1)}.</p>}
                    {l.id === "story" && guide!.roads.map((r) => (
                      <p key={r.title} className="guide-then">
                        <strong>{r.title}:</strong> {r.line}
                      </p>
                    ))}
                    {l.id === "story" && guide!.hush && <p className="guide-then">{guide!.hush}</p>}
                    {l.id === "story" && guide!.clue && (
                      <div className="guide-clue">
                        <p>
                          <em>{guide!.clue.whisper}</em>
                        </p>
                        <p className="guide-then">Heard in {guide!.clue.worldName}.</p>
                        {told ? (
                          <p role="status">{guide!.clue.bearing} Then keep your hands off until something answers.</p>
                        ) : (
                          <button type="button" className="guide-go" onClick={() => setTold(true)}>
                            Tell me where to stand
                          </button>
                        )}
                      </div>
                    )}
                    <div className="guide-topics">{GUIDE_TOPICS.filter((t) => t.lane === l.id).map(howTo)}</div>
                  </section>
                );
              })}
            </div>
            <div className="guide-foot">{button({ label: "Open the full manual", kind: "open", value: "help" })}</div>
          </>
        )}
      </div>
    </div>
  );
}
