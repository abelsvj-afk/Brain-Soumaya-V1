import { useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent as ReactMouseEvent, type ReactNode } from "react";
import { FIRST_DOOR, STORY, WORLD_NAMES, storyNeighbours, type StoryEntry } from "@brain/shared";
import { Icon } from "./icons/Icon.js";
import { useDialogA11y } from "../hooks/useDialogA11y.js";
import { useStoryBook } from "../hooks/useStoryBook.js";
import { useStoryFlavor } from "../hooks/useStoryFlavor.js";
import { BOOK_H, BOOK_W, KIND_WORD, SKY_INNER, SKY_RIM, brightness, entryWords, skyAt, skyLayout, skyWedges } from "../lib/storyBook.js";
import { getNarrationMode, playNarration, setNarrationMode, stopNarration, type NarrationMode } from "../lib/narration.js";
import { useEffect } from "react";
import VoiceConsole from "./VoiceConsole.js";
import BookRoads from "./BookRoads.js";
import BookLines from "./BookLines.js";
import BookTraces from "./BookTraces.js";
import BookSetDown from "./BookSetDown.js";
import { countWords, markNewArtSeen, NEW_ART_ENTRIES, preloadStoryArt, readNewArtSeen, STORY_ART } from "../lib/storyArt.js";
import { getNarrationStatus } from "../api/story.js";
import { sentenceAt, splitCaptionSentences } from "../lib/captions.js";

const BY_ID = new Map(STORY.entries.map((e) => [e.id, e]));
/** The entries the sky shows, in canon order (the order of its points). */
const LIVE = STORY.entries.filter((e) => !e.retired);
/** How far (screen pixels) a tap on the sky reaches to find a light: 44 px across, the app's tap-target floor. */
const TAP_REACH_PX = 22;
/** The Book's pages (docs/specs/book-redesign-2026-12-29.md): one shows at a time. Voices is the owner's only. */
type BookTab = "sky" | "roads" | "lines" | "setdown" | "reading" | "voices";
const worldWord = (w: string) => (w === "anywhere" ? "anywhere" : (WORLD_NAMES[w] ?? w));

/** One mark per kind, so no meaning rides on colour alone: object ● · account ◆ · sight ◎ · echo ○ (dashed) · companion ✦. */
function Mark({ kind, found, glow }: { kind: StoryEntry["kind"]; found: boolean; glow: number }) {
  const stroke = found ? "#ffe9a8" : "rgba(180,200,235,0.5)";
  const fill = found ? "#ffe9a8" : "none";
  const dash = found ? undefined : "3 3";
  const o = found ? glow : 1;
  switch (kind) {
    case "object":
      return <circle r={6} fill={fill} stroke={stroke} strokeDasharray={dash} opacity={o} />;
    case "account":
      return <rect x={-6} y={-6} width={12} height={12} transform="rotate(45)" fill={fill} stroke={stroke} strokeDasharray={dash} opacity={o} />;
    case "sight":
      return (
        <g opacity={o} fill="none" stroke={stroke} strokeDasharray={dash}>
          <circle r={8} />
          <circle r={3} fill={found ? "#ffe9a8" : "none"} />
        </g>
      );
    case "echo":
      return <circle r={7} fill="none" stroke={stroke} strokeWidth={found ? 2.2 : 1.2} strokeDasharray={found ? "2 3" : dash} opacity={o} />;
    case "companion":
      return <path d="M0 -9 L2.6 -2.6 L9 0 L2.6 2.6 L0 9 L-2.6 2.6 L-9 0 L-2.6 -2.6z" fill={fill} stroke={stroke} strokeDasharray={dash} opacity={o} />;
  }
}

/**
 * The Sixteenth's Book (docs/lore/DRAFT_4_THE_DEEP_READING.md §10, docs/specs/lore-storage-2026-10-30.md). A night sky, not a list: what you have found is a light, what you
 * have not is only a shape. NO counts, percentages or "locked" anywhere. Nothing here can be lost; fading is only a cue to recall. Lay two lights beside each other and,
 * if the story joins them, a thread appears — otherwise nothing happens (and nothing is lost).
 */
export default function StoryBook({
  onClose,
  openId = null,
  initialTab,
  onReadCapsule,
}: {
  onClose: () => void;
  openId?: string | null;
  /** Open on a page other than the sky (the Society's "Open the Book's Lines"). */
  initialTab?: BookTab;
  /** Read something that has come back from the Quiet (the sheet lives in App). */
  onReadCapsule?: (id: number) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useDialogA11y(ref, onClose);
  const { book, loaded, reload, link, unlink, saveNote, recall } = useStoryBook(true);
  const { flavor, on: flavorOn, setOn: setFlavorOn } = useStoryFlavor(true);
  const [selected, setSelected] = useState<string | null>(openId);
  const [laying, setLaying] = useState<string | null>(null);
  const [said, setSaid] = useState("");
  const [speaking, setSpeaking] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  // Which voice you are getting, and why — so "it used my phone's voice" is never a mystery.
  const [studio, setStudio] = useState<{ on: boolean; issue: string | null } | null>(null);
  const [fallbackWhy, setFallbackWhy] = useState<string | null>(null);
  useEffect(() => {
    void getNarrationStatus().then(setStudio);
  }, []);
  const [draft, setDraft] = useState<{ id: string; text: string } | null>(null);
  const now = Date.now();

  const layout = useMemo(() => new Map(skyLayout(LIVE).map((p) => [p.id, p])), []);
  const wedges = useMemo(() => skyWedges(LIVE), []);
  const live = LIVE;
  const [tab, setTab] = useState<BookTab>(initialTab ?? "sky");
  const tabsRef = useRef<HTMLDivElement>(null);
  // The owner's preview (docs/specs/living-worlds-dialogue-2026-10-31.md S1): every entry lit so the lore can be read without playing for days. READ-ONLY — it is a view, nothing is
  // sent to the server and no find, link or note is recorded; the real Book is untouched when it is switched off.
  const [preview, setPreview] = useState(false);
  const finds = useMemo(
    () => (preview ? STORY.entries.filter((e) => !e.retired).map((e) => ({ entryId: e.id, foundAt: new Date().toISOString(), source: "preview", lastRecalledAt: null, recallCount: 0 })) : book.finds),
    [preview, book.finds],
  );
  const foundById = useMemo(() => new Map(finds.map((f) => [f.entryId, f])), [finds]);
  const foundSet = useMemo(() => new Set(finds.map((f) => f.entryId)), [finds]);
  // Warm the paintings of what is really found (not the owner's preview) so a card's picture shows at once.
  useEffect(() => {
    if (!book.finds.length) return;
    const t = setTimeout(() => preloadStoryArt(book.finds.map((f) => f.entryId)), 300);
    return () => clearTimeout(t);
  }, [book.finds]);
  const latest = !preview && finds.length ? [...finds].sort((a, b) => b.foundAt.localeCompare(a.foundAt))[0]!.entryId : null;
  // The tremor: neighbours of the newest find give a faint shimmer — never an arrow.
  const tremor = useMemo(() => {
    // Emphasis, not a hint: with nothing found yet, the door this brain's tide surfaces first gives the faint shimmer. Every door is still equally there.
    if (!latest) return new Set([FIRST_DOOR[flavor.tide.first]]);
    return new Set(storyNeighbours(STORY, latest).filter((n) => !foundSet.has(n)));
  }, [latest, foundSet, flavor.tide.first]);
  const sel = selected ? BY_ID.get(selected) : undefined;
  const selFind = selected ? foundById.get(selected) : undefined;
  // New art (Item 5): which newly illustrated entries this device has
  // already opened. Opening one clears it from the unseen set, so the
  // first-open notice counts down and the sky badge goes away.
  const [newArtSeen, setNewArtSeen] = useState<ReadonlySet<string>>(() => readNewArtSeen());
  // The card badge: the entry opened while still unseen keeps its "New art"
  // badge for this viewing, even though opening it already marked it seen.
  // Only a found entry can be marked seen — tapping an unfound shape must not
  // silently spend the pop-up before the picture can ever show.
  const [justOpenedNew, setJustOpenedNew] = useState<string | null>(null);
  useEffect(() => {
    if (!selected || !NEW_ART_ENTRIES.includes(selected) || !foundSet.has(selected)) {
      setJustOpenedNew(null);
      return;
    }
    if (!readNewArtSeen().has(selected)) setJustOpenedNew(selected);
    else setJustOpenedNew(null);
    markNewArtSeen(selected);
    setNewArtSeen(readNewArtSeen());
  }, [selected, foundSet]);
  const unseenNewArt = useMemo(
    () => NEW_ART_ENTRIES.filter((id) => foundSet.has(id) && !newArtSeen.has(id)),
    [foundSet, newArtSeen],
  );
  const noteOf = (id: string) => book.notes.find((n) => n.entryId === id)?.note ?? "";

  const tap = async (id: string) => {
    if (laying && laying !== id && foundSet.has(id)) {
      const r = await link(laying, id);
      setSaid(r?.lit ? "A thread of light joins them." : "");
      setLaying(null);
      setSelected(id);
      return;
    }
    setLaying(null);
    setSaid("");
    setSelected(id);
  };
  // One tap handler for the whole sky. Lights sit as close as ~27 sky units, so per-light hit circles
  // can never be 44 px on a phone (they render at 12–30 px, smaller still while an entry shrinks the
  // sky). Instead a tap anywhere picks the nearest light within TAP_REACH_PX on screen.
  const onSkyTap = (ev: ReactMouseEvent<SVGSVGElement>) => {
    // A tap on a light's own mark always opens that light.
    const hit = (ev.target as Element).closest?.("[data-entry]")?.getAttribute("data-entry");
    if (hit) {
      void tap(hit);
      return;
    }
    // A tap on the sky between lights reaches out to the nearest one.
    const svg = ev.currentTarget;
    const ctm = typeof svg.getScreenCTM === "function" ? svg.getScreenCTM() : null;
    if (!ctm || !(ctm.a > 0) || typeof DOMPoint !== "function") return;
    const pt = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(ctm.inverse());
    const id = nearestLight(pt.x, pt.y, Math.max(14, TAP_REACH_PX / ctm.a));
    if (id) void tap(id);
  };
  const nearestLight = (x: number, y: number, reach: number): string | null => {
    let best: string | null = null;
    let bestD = reach * reach;
    for (const [id, p] of layout) {
      const d = (p.x - x) ** 2 + (p.y - y) ** 2;
      if (d <= bestD) { bestD = d; best = id; }
    }
    return best;
  };
  const [mode, setMode] = useState<NarrationMode>(() => getNarrationMode());
  // A reveal while the Book is already open: show that card and re-read the Book so the new light is there.
  useEffect(() => {
    if (!openId) return;
    setTab("sky");
    setSelected(openId);
    void reload();
  }, [openId, reload]);
  const listen = (entry: StoryEntry, text: string) => {
    if (speaking) {
      stopNarration();
      setSpeaking(false);
      setProgress(null);
      return;
    }
    setSpeaking(true);
    void playNarration({ entryId: entry.id, register: flavor.register, tide: flavor.tide.first, text, onProgress: setProgress, onFallback: setFallbackWhy, onEnd: () => { setSpeaking(false); setProgress(null); } }).then((how) => {
      if (how === "none") { setSpeaking(false); setProgress(null); }
    });
  };
  // A find that opened the Book (narration "on") begins reading as soon as its words are ready. Leaving the Book stops it.
  const autoRef = useRef<string | null>(null);
  useEffect(() => {
    if (!openId || mode !== "on" || autoRef.current === openId || !foundSet.has(openId)) return;
    const e = BY_ID.get(openId);
    const w = e ? entryWords(e, foundSet, flavor) : null;
    if (!e || !w?.text) return;
    autoRef.current = openId;
    listen(e, [w.text, w.second].filter(Boolean).join(" "));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openId, mode, foundSet, flavor]);
  useEffect(() => () => stopNarration(), []);
  // The first-open notice, in words not digits (the Book shows no digits
  // anywhere): how many found entries are newly illustrated and still unseen.
  const newArtCount = countWords(unseenNewArt.length);
  const newArtCountCap = newArtCount.charAt(0).toUpperCase() + newArtCount.slice(1);

  // The voice line: which narrator reads, and why — shown beside Listen and on the Reading page.
  const voiceLine =
    studio === null
      ? ""
      : studio.on
        ? fallbackWhy
          ? `Narrator: this device’s voice just now — ${fallbackWhy}.`
          : "Narrator: the studio voice."
        : `Narrator: this device’s voice — ${studio.issue ?? "the studio voice is unavailable"}.`;
  const tabs: { id: BookTab; label: string }[] = [
    { id: "sky", label: "Sky" },
    { id: "roads", label: "Roads" },
    { id: "lines", label: "Lines" },
    { id: "setdown", label: "Set down" },
    { id: "reading", label: "Reading" },
    ...(book.owner ? [{ id: "voices" as const, label: "Voices" }] : []),
  ];
  const onTabKey = (ev: ReactKeyboardEvent) => {
    if (ev.key !== "ArrowRight" && ev.key !== "ArrowLeft" && ev.key !== "Home" && ev.key !== "End") return;
    ev.preventDefault();
    const i = tabs.findIndex((t) => t.id === tab);
    const next = ev.key === "Home" ? 0 : ev.key === "End" ? tabs.length - 1 : (i + (ev.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
    setTab(tabs[next]!.id);
    tabsRef.current?.querySelectorAll<HTMLButtonElement>("[role=tab]")[next]?.focus();
  };
  const found = useMemo(() => new Set(book.finds.map((f) => f.entryId)), [book.finds]);

  return (
    <div className="book-scrim" onClick={onClose}>
      <div className={`book-panel${sel && tab === "sky" ? " has-entry" : ""}${laying && tab === "sky" ? " is-laying" : ""}`} role="dialog" aria-label="The Sixteenth's Book" ref={ref} onClick={(e) => e.stopPropagation()}>
        <header className="book-head">
          <h2>The Sixteenth’s Book</h2>
          <button type="button" className="book-close" onClick={onClose} aria-label="Close">
            <Icon name="close" size={20} />
            <span>Close</span>
          </button>
        </header>
        <div className="book-tabs" role="tablist" aria-label="Book pages" ref={tabsRef} onKeyDown={onTabKey}>
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              id={`book-tab-${t.id}`}
              aria-selected={tab === t.id}
              aria-controls={`book-page-${t.id}`}
              tabIndex={tab === t.id ? 0 : -1}
              className="book-tab"
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === "sky" && (
          <div className="book-page book-page-sky" role="tabpanel" id="book-page-sky" aria-labelledby="book-tab-sky">
            <div className="book-sky-top">
              <p className="book-lede">What you notice in the worlds is kept here as a light.</p>
              <details className="book-how">
                <summary>How this book works</summary>
                <p className="book-foreword">
                  This book keeps what you notice, and no two who tell it agree. Stand still where something feels wrong. Listen where it is quiet. Ask the people you meet what they carry.
                  What you find will be here, a light at a time.
                </p>
              </details>
              {unseenNewArt.length > 0 && (
                <p className="book-new-art" role="status">
                  {unseenNewArt.length === 1
                    ? "One entry is newly illustrated — find its light in the sky."
                    : `${newArtCountCap} entries are newly illustrated — find their lights in the sky.`}
                </p>
              )}
              {book.owner && (
                <label className="book-preview">
                  <input type="checkbox" checked={preview} onChange={(e) => setPreview(e.target.checked)} /> Preview everything (owner — a view only; nothing is recorded)
                </label>
              )}
            </div>
            {laying && (
              <p className="book-laying" role="status">
                <span>Choose another light to lay beside it.</span>
                <button type="button" onClick={() => setLaying(null)}>
                  Cancel
                </button>
              </p>
            )}
            <div className="book-sky-area">
              <div className="book-sky-wrap">
                <svg className="book-sky" viewBox={`0 0 ${BOOK_W} ${BOOK_H}`} role="group" aria-label="The sky of what is kept" onClick={onSkyTap}>
                  <defs>
                    <radialGradient id="book-glow-grad">
                      <stop offset="0%" stopColor="#ffe9a8" stopOpacity="0.55" />
                      <stop offset="100%" stopColor="#ffe9a8" stopOpacity="0" />
                    </radialGradient>
                  </defs>
                  {/* Each world's wedge, marked by a faint divider and never named: a name would say where an unfound shape is. */}
                  <g className="book-wedges" aria-hidden="true">
                    {wedges.map((w) => {
                      const a = skyAt(w.start, SKY_INNER);
                      const b = skyAt(w.start, SKY_RIM);
                      return <line key={w.world} x1={a.x} y1={a.y} x2={b.x} y2={b.y} />;
                    })}
                  </g>
                  {book.links
                    .filter((l) => l.lit)
                    .map((l) => {
                      const a = layout.get(l.a);
                      const b = layout.get(l.b);
                      return a && b ? <line key={`${l.a}|${l.b}`} className="book-thread" x1={a.x} y1={a.y} x2={b.x} y2={b.y} /> : null;
                    })}
                  {live.map((e) => {
                    const p = layout.get(e.id)!;
                    const f = foundById.get(e.id);
                    const glow = f ? brightness(f, now) : 1;
                    const fading = !!f && glow < 0.7;
                    // New art (Item 5): a found, still-unseen newly illustrated entry wears a small gold dot in the sky until it is opened.
                    const isNewArt = !!f && NEW_ART_ENTRIES.includes(e.id) && !newArtSeen.has(e.id);
                    const label = f ? `${e.title}, ${KIND_WORD[e.kind]}${fading ? ", fading — recall it to relight" : ""}${isNewArt ? ", newly illustrated" : ""}` : `Not found yet, ${KIND_WORD[e.kind]}`;
                    return (
                      <g
                        key={e.id}
                        transform={`translate(${p.x} ${p.y})`}
                        className={`book-point${f ? " is-found" : ""}${selected === e.id ? " is-selected" : ""}${tremor.has(e.id) ? " is-tremor" : ""}${isNewArt ? " is-new-art" : ""}`}
                        role="button"
                        tabIndex={0}
                        aria-label={label}
                        aria-pressed={selected === e.id}
                        data-entry={e.id}
                        onKeyDown={(ev) => {
                          if (ev.key === "Enter" || ev.key === " ") {
                            ev.preventDefault();
                            void tap(e.id);
                          }
                        }}
                      >
                        <circle r={14} fill="transparent" />
                        {f && <circle r={13} className="book-glow" fill="url(#book-glow-grad)" opacity={glow} />}
                        <Mark kind={e.kind} found={!!f} glow={glow} />
                        {isNewArt && <circle r={3.5} cx={10} cy={-10} className="book-new-dot" />}
                        {selected === e.id && <circle r={13} className="book-ring" fill="none" />}
                      </g>
                    );
                  })}
                </svg>
                <p className="book-legend" aria-hidden="true">● held · ◆ told · ◎ noticed · ○ heard · ✦ walked beside</p>
              </div>
              {sel ? (
                <section className="book-card" aria-label={selFind ? sel.title : "A shape waiting"}>
                  <button type="button" className="book-card-close" onClick={() => { setSelected(null); setLaying(null); }} aria-label="Close this entry">
                    <Icon name="close" size={18} />
                  </button>
                  {selFind && STORY_ART[sel.id] && justOpenedNew === sel.id && <p className="book-new-badge">New art</p>}
                  {selFind ? (
                    <FoundCard
                      entry={sel}
                      art={STORY_ART[sel.id] ? <img className="book-art" src={STORY_ART[sel.id]!.src} alt={STORY_ART[sel.id]!.alt} loading="lazy" decoding="async" /> : null}
                      words={entryWords(sel, foundSet, flavor)}
                      note={draft?.id === sel.id ? draft.text : noteOf(sel.id)}
                      laid={book.links.filter((l) => l.a === sel.id || l.b === sel.id).map((l) => (l.a === sel.id ? l.b : l.a))}
                      speaking={speaking}
                      progress={progress}
                      canListen={mode !== "off"}
                      voiceLine={voiceLine}
                      laying={laying === sel.id}
                      onListen={() => listen(sel, [entryWords(sel, foundSet, flavor).text, entryWords(sel, foundSet, flavor).second].filter(Boolean).join(" "))}
                      onRecall={() => void recall(sel.id)}
                      onLay={() => setLaying(laying === sel.id ? null : sel.id)}
                      onUnlay={(other) => void unlink(sel.id, other)}
                      onNote={(t) => setDraft({ id: sel.id, text: t })}
                      onSaveNote={async () => {
                        if (draft && (await saveNote(sel.id, draft.text))) setDraft(null);
                      }}
                    />
                  ) : (
                    <p className="book-shape-words">
                      A shape waits here — <em>{KIND_WORD[sel.kind]}</em>. It will light when you find it.
                    </p>
                  )}
                </section>
              ) : (
                <p className="book-hint">Tap a light to read it, or a shape to see what kind of thing waits there.</p>
              )}
            </div>
            <div className="book-said" role="status" aria-live="polite">{said}</div>
          </div>
        )}

        {tab === "roads" && (
          <div className="book-page" role="tabpanel" id="book-page-roads" aria-labelledby="book-tab-roads">
            <BookRoads found={found} />
          </div>
        )}

        {tab === "lines" && (
          <div className="book-page" role="tabpanel" id="book-page-lines" aria-labelledby="book-tab-lines">
            <BookLines found={found} />
            <BookTraces />
          </div>
        )}

        {tab === "setdown" && (
          <div className="book-page" role="tabpanel" id="book-page-setdown" aria-labelledby="book-tab-setdown">
            <BookSetDown onRead={onReadCapsule} />
          </div>
        )}

        {tab === "reading" && (
          <div className="book-page" role="tabpanel" id="book-page-reading" aria-labelledby="book-tab-reading">
            <p className="book-voice" role="status">{voiceLine}</p>
            <fieldset className="book-narration">
              <legend>Read the lore to me</legend>
              {(["ask", "on", "off"] as const).map((m) => (
                <label key={m}>
                  <input
                    type="radio"
                    name="book-narration"
                    checked={mode === m}
                    onChange={() => {
                      setNarrationMode(m);
                      setMode(m);
                    }}
                  />
                  <span>{m === "ask" ? "When I ask" : m === "on" ? "Whenever I find something" : "Never"}</span>
                </label>
              ))}
            </fieldset>
            <label className="book-flavor">
              <input type="checkbox" checked={flavorOn} onChange={(e) => void setFlavorOn(e.target.checked)} />
              <span>
                Let the telling lean toward me. It colours how the story speaks to you — its voice and which door shows first. It never changes the story, and nothing of yours is read for it.
              </span>
            </label>
          </div>
        )}

        {tab === "voices" && book.owner && (
          <div className="book-page" role="tabpanel" id="book-page-voices" aria-labelledby="book-tab-voices">
            <VoiceConsole />
          </div>
        )}
      </div>
    </div>
  );
}

function FoundCard(p: {
  entry: StoryEntry;
  /** The painting, if this entry has an approved one: shown after the title, so the name is always the first thing you read. */
  art: ReactNode;
  words: { text: string | null; second: string | null };
  note: string;
  laid: string[];
  speaking: boolean;
  progress: number | null;
  canListen: boolean;
  voiceLine: string;
  laying: boolean;
  onListen: () => void;
  onRecall: () => void;
  onLay: () => void;
  onUnlay: (other: string) => void;
  onNote: (t: string) => void;
  onSaveNote: () => void;
}) {
  const { entry, words } = p;
  return (
    <>
      <h3>{entry.title}</h3>
      <p className="book-meta">
        {KIND_WORD[entry.kind]} · {worldWord(entry.world)}
      </p>
      {p.art}
      <Caption text={words.text ?? "It is here. The words for it have not come yet."} second={words.second} progress={p.speaking ? p.progress : null} />
      <div className="book-actions">
        {p.canListen && words.text && (
          <button type="button" onClick={p.onListen}>
            {p.speaking ? "Stop" : "Listen"}
          </button>
        )}
        <button type="button" onClick={p.onRecall}>
          Recall this
        </button>
        <button type="button" onClick={p.onLay} aria-pressed={p.laying}>
          {p.laying ? "Choose another light…" : "Lay beside another"}
        </button>
      </div>
      {p.canListen && words.text && p.voiceLine && <p className="book-voice book-voice-card">{p.voiceLine}</p>}
      {p.laid.length > 0 && (
        <ul className="book-laid" aria-label="Laid beside">
          {p.laid.map((id) => (
            <li key={id}>
              <span>{BY_ID.get(id)?.title ?? id}</span>
              <button type="button" onClick={() => p.onUnlay(id)} aria-label={`Take ${BY_ID.get(id)?.title ?? id} away`}>
                Take away
              </button>
            </li>
          ))}
        </ul>
      )}
      <label className="book-note">
        <span>Your note (only you see this)</span>
        <textarea value={p.note} maxLength={2000} rows={3} onChange={(e) => p.onNote(e.target.value)} />
      </label>
      <button type="button" className="book-save" onClick={p.onSaveNote}>
        Keep the note
      </button>
    </>
  );
}

/** The words, with the sentence being read marked (underlined and heavier — never colour alone). With no voice playing it is just the text. */
function Caption({ text, second, progress }: { text: string; second: string | null; progress: number | null }) {
  const a = splitCaptionSentences(text);
  const b = second ? splitCaptionSentences(second) : [];
  const now = sentenceAt([...a, ...b], progress);
  const render = (list: string[], offset: number) =>
    list.map((s, i) => (
      <span key={i} className={now === offset + i ? "book-now" : undefined} aria-current={now === offset + i ? "true" : undefined}>
        {s}{" "}
      </span>
    ));
  return (
    <>
      <p className="book-text">{render(a, 0)}</p>
      {b.length > 0 && <p className="book-text book-second">{render(b, a.length)}</p>}
    </>
  );
}
