import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactElement } from "react";
import {
  CURRENT_KEYS,
  CURRENT_LABELS,
  FACTIONS,
  FACTION_MARK,
  groundWords,
  timesWords,
  NPC_CAST,
  WORLD_GOVERNORS,
  WORLD_NAMES,
  colourCaption,
  currentWord,
  faction,
  factionLore,
  faithLabel,
  faithLine,
  npcLocation,
  ordinanceOf,
  petitionAsks,
  rankFactions,
  societyHeadline,
  trendLines,
  worldLife,
  type CastMember,
  type FactionId,
} from "@brain/shared";
import { Icon } from "./icons/Icon.js";
import { useDialogA11y } from "../hooks/useDialogA11y.js";
import { useSociety } from "../hooks/useSociety.js";
import { useStoryBook } from "../hooks/useStoryBook.js";
import { readMet } from "../graph/npcPresence.js";
import { getSpaceId } from "../api/http.js";

/** One page shows at a time (docs/specs/society-upgrade-2026-12-31.md §3). On a wide screen Today and Factions sit side by side. */
type SocietyTab = "today" | "factions" | "worlds" | "people";
const TABS: { id: SocietyTab; label: string }[] = [
  { id: "today", label: "Today" },
  { id: "factions", label: "Factions" },
  { id: "worlds", label: "Worlds" },
  { id: "people", label: "People" },
];
const WIDE_QUERY = "(min-width: 1100px)";
const WORLD_ORDER = ["great-station", "growing-place", "quiet-archive", "deep-past", "scale", "people", "faded-ward", "road-to-the-seam", "the-village", "the-unmade-hour", "the-siege", "the-yard", "the-long-morning", "the-folded-letter", "eternity"];

/** World names read as titles here ("The Great Station"), not mid-sentence. */
const worldTitle = (w: string) => {
  const n = WORLD_NAMES[w] ?? w;
  return n.charAt(0).toUpperCase() + n.slice(1);
};
const DOING_WORD: Partial<Record<string, string>> = { work: "working", trade: "trading", refuel: "refuelling", travel: "travelling", discuss: "talking", worship: "at worship", rest: "resting", patrol: "on patrol", wander: "wandering" };


function useWide(): boolean {
  const [wide, setWide] = useState(() => typeof window !== "undefined" && !!window.matchMedia?.(WIDE_QUERY).matches);
  useEffect(() => {
    const mq = window.matchMedia?.(WIDE_QUERY);
    if (!mq) return;
    const on = () => setWide(mq.matches);
    mq.addEventListener?.("change", on);
    return () => mq.removeEventListener?.("change", on);
  }, []);
  return wide;
}

/**
 * The Society: what runs through your galaxy lately, how the factions lean on it, who governs the worlds you have reached, and the
 * people you have met. A MIRROR, NOT A VERDICT: it never scores you. People you have not met are shapes, not names; a faction's
 * history opens as you find its entries in the Book.
 */
export default function SocietyPanel({
  onClose,
  onTravel,
  onBook,
  onTalkToHer,
}: {
  onClose: () => void;
  /** Plan a trip to a world (opens the Travel sheet on it). */
  onTravel?: (world: string) => void;
  /** Open the Book on its Lines page. */
  onBook?: () => void;
  /** Open Soumaya's chat with nothing pre-filled (the one gentle offer, §3). */
  onTalkToHer?: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useDialogA11y(ref, onClose);
  const { society, reflect, loaded, setReflect, trend, reached, currentWorld, petitions, petition, market, ground } = useSociety(true);
  const groundOf = (id: FactionId) => ground.find((g) => g.faction === id) ?? { faction: id, times: 0, thisWeek: 0, lastAt: null };
  const { book } = useStoryBook(true);
  const wide = useWide();
  const [tab, setTab] = useState<SocietyTab>("today");
  const [openFaction, setOpenFaction] = useState<FactionId | null>(null);
  const tabsRef = useRef<HTMLDivElement>(null);
  // Toasts already on screen would sit over the header (U4); new ones are held by App while this is open.
  useEffect(() => {
    document.body.classList.add("society-open");
    return () => document.body.classList.remove("society-open");
  }, []);

  const now = Date.now();
  const found = useMemo(() => new Set(book.finds.map((f) => f.entryId)), [book.finds]);
  const met = useMemo(() => {
    const m = readMet(getSpaceId());
    return new Set(Object.keys(m).filter((k) => (m[k]?.count ?? 0) > 0));
  }, []);
  const reachedSet = useMemo(() => new Set(reached), [reached]);
  const reachedWorlds = WORLD_ORDER.filter((w) => reachedSet.has(w));
  const ranked = rankFactions(society);
  const changes = trendLines(trend);
  const weightRising = trend.weight === "rising";
  const known = (m: CastMember) => met.has(m.id);
  const nameOf = (m: CastMember) => (known(m) ? m.name : m.faction ? `someone of ${faction(m.faction)!.name}` : "a traveller");

  // The day's notable moments, from worlds you have reached only: a pair talking, trading or at worship together.
  const notable = useMemo(() => {
    const out: string[] = [];
    for (const w of reachedWorlds) {
      const life = worldLife(w, now, society);
      const seen = new Set<string>();
      for (const p of life) {
        if (out.length >= 3) break;
        if (seen.has(p.member.id) || !p.doing.partnerId) continue;
        const partner = life.find((x) => x.member.id === p.doing.partnerId);
        if (!partner) continue;
        seen.add(p.member.id).add(partner.member.id);
        const verb = p.doing.kind === "discuss" ? `talking about ${p.doing.topic ?? "the day"}` : DOING_WORD[p.doing.kind] ?? "together";
        out.push(`In ${WORLD_NAMES[w] ?? w}, ${nameOf(p.member)} and ${nameOf(partner.member)} are ${verb}.`);
      }
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reachedWorlds.join(","), society, met]);

  const shown: SocietyTab[] = wide ? ["today", "worlds", "people"] : ["today", "factions", "worlds", "people"];
  const visibleTabs = TABS.filter((t) => shown.includes(t.id)).map((t) => (wide && t.id === "today" ? { ...t, label: "Today & factions" } : t));
  const active: SocietyTab = wide && tab === "factions" ? "today" : tab;
  const onTabKey = (e: KeyboardEvent) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    const i = visibleTabs.findIndex((t) => t.id === active);
    const next = visibleTabs[(i + (e.key === "ArrowRight" ? 1 : visibleTabs.length - 1)) % visibleTabs.length]!;
    setTab(next.id);
    tabsRef.current?.querySelector<HTMLButtonElement>(`#society-tab-${next.id}`)?.focus();
  };

  const goTo = (w: string) => {
    if (w === currentWorld) onClose();
    else onTravel?.(w);
  };

  const today = (
    <section className="society-page" aria-label="Today">
      <p className="society-headline">{societyHeadline(society)}</p>
      {society.reflects && society.confidence < 0.35 && <p className="society-note">Your galaxy hasn't said much on these themes yet, so the world leans on a fairly neutral day.</p>}
      {!society.reflects && (
        <p className="society-note">{reflect ? (loaded ? "Not enough in your galaxy yet to read: the world runs on a neutral day." : "Reading…") : "Reflection is off: the world runs on a neutral day, and nothing of yours is read."}</p>
      )}
      <div className="society-swatch-row">
        <span className="society-swatch" style={{ background: society.color.css }} aria-hidden="true" />
        <span>
          {colourCaption(society)} {faithLine(society.belief)}
        </span>
      </div>
      <ul className="society-currents" aria-label="The currents">
        {CURRENT_KEYS.map((k) => (
          <li key={k}>
            <span className="society-current-name">
              <i style={{ background: `hsl(${CURRENT_LABELS[k].hue} 70% 55%)` }} aria-hidden="true" /> {CURRENT_LABELS[k].name}
            </span>
            <span className="society-bar" aria-hidden="true">
              <b style={{ width: `${Math.round(society.currents[k] * 100)}%`, background: `hsl(${CURRENT_LABELS[k].hue} 70% 55%)` }} />
            </span>
            <span className="society-word">
              {currentWord(society.currents[k])}
              {trend[k] && <span className="society-trend"> {trend[k] === "rising" ? "▲" : "▼"}</span>}
            </span>
          </li>
        ))}
      </ul>
      {changes.length > 0 && (
        <div className="society-changes">
          <h3>This week</h3>
          <ul>
            {changes.map((c) => (
              <li key={c.key}>
                <span aria-hidden="true">{c.trend === "rising" ? "▲" : "▼"}</span> {c.text}
              </li>
            ))}
          </ul>
          {weightRising && onTalkToHer && (
            <button type="button" className="society-btn" onClick={onTalkToHer}>
              Talk it through with Soumaya
            </button>
          )}
        </div>
      )}
      {notable.length > 0 && (
        <div className="society-notable">
          <h3>In the worlds just now</h3>
          <ul>
            {notable.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </div>
      )}
      <details className="society-why">
        <summary>Why does it show this?</summary>
        <p>
          It counts plain words and their weight across your last 90 days of memories (up to 400), on the server, offline, and throws the text away: only small numbers and words ever leave it.
          "This week" compares your last seven days with the rest. It is a heuristic: it can be wrong, and a memory is not a deed. Shadow and light both show up as weather in the world, and the world
          answers heaviness with care.
        </p>
      </details>
      <label className="society-reflect">
        <input type="checkbox" checked={reflect} onChange={(e) => void setReflect(e.target.checked)} />
        <span>Let the society reflect my brain. Off = a neutral society; nothing of yours is read.</span>
      </label>
    </section>
  );

  const detail = openFaction ? factionPage(openFaction) : null;
  // Petitions (Slice C, §5): once a day, back one faction you have met in one reached world; tomorrow its decree there is likelier.
  const [asking, setAsking] = useState<{ world: string; faction?: FactionId } | null>(null);
  const [petitionError, setPetitionError] = useState<string | null>(null);
  const [backing, setBacking] = useState(false);
  const [justBacked, setJustBacked] = useState<string | null>(null);
  const decreeName = (f: FactionId) => petitionAsks(f)?.text.split(" — ")[0] ?? "";
  const canPetition = !petitions.today && petitions.canBack.length > 0;
  async function back(world: string, f: FactionId) {
    setBacking(true);
    setPetitionError(null);
    const err = await petition(world, f);
    setBacking(false);
    if (err) setPetitionError(err);
    else {
      setAsking(null);
      setJustBacked(world);
    }
  }
  const mark = (f: FactionId, settling = false) => (
    <span className={`society-backed-mark${settling ? " is-settling" : ""}`} style={{ color: faction(f)!.color }} aria-hidden="true">
      {FACTION_MARK[f]}
    </span>
  );
  function confirmBox(world: string, f: FactionId): ReactElement {
    const def = faction(f)!;
    return (
      <div className="society-petition-ask" role="group" aria-label={`Back ${def.name} in ${worldTitle(world)} tomorrow?`}>
        <p>
          Back {def.name} in {worldTitle(world)} tomorrow? They will ask its governors for <em>{decreeName(f)}</em>. You can ask once a day.
        </p>
        <div className="society-petition-actions">
          <button type="button" className="society-btn" disabled={backing} onClick={() => void back(world, f)}>
            {backing ? "Asking…" : "Back"}
          </button>
          <button type="button" className="society-btn society-btn-quiet" onClick={() => setAsking(null)}>
            Not today
          </button>
        </div>
        {petitionError && (
          <p className="society-note" role="alert">
            {petitionError}
          </p>
        )}
      </div>
    );
  }
  /** The petition line under a world on the Worlds page: what you asked, the answer, or the offer to ask. */
  function worldPetition(w: string): ReactElement | null {
    if (!WORLD_GOVERNORS[w]) return null;
    const inForce = petitions.inForce?.world === w ? petitions.inForce : null;
    const today = petitions.today?.world === w ? petitions.today : null;
    const lines: ReactElement[] = [];
    if (inForce) {
      const granted = ordinanceOf(society, w).id === petitionAsks(inForce.faction)?.id;
      lines.push(
        <p key="in" className="society-petition">
          {mark(inForce.faction)} You backed {faction(inForce.faction)!.name} here yesterday:{" "}
          {granted ? <>{decreeName(inForce.faction)} is the governors' answer.</> : <>the governors kept to their own plans today.</>}
        </p>,
      );
    }
    if (today) {
      lines.push(
        <p key="today" className="society-petition">
          {mark(today.faction, justBacked === w)} You backed {faction(today.faction)!.name} here for tomorrow.
        </p>,
      );
    } else if (canPetition) {
      if (asking?.world === w && asking.faction) lines.push(<div key="ask">{confirmBox(w, asking.faction)}</div>);
      else if (asking?.world === w)
        lines.push(
          <div key="pick" className="society-petition-ask" role="group" aria-label={`Back a faction in ${worldTitle(w)} tomorrow`}>
            <p>Who should speak for you here tomorrow?</p>
            <div className="society-petition-actions">
              {petitions.canBack.map((f) => (
                <button key={f} type="button" className="society-btn" onClick={() => setAsking({ world: w, faction: f })}>
                  {mark(f)} {faction(f)!.name}
                </button>
              ))}
              <button type="button" className="society-btn society-btn-quiet" onClick={() => setAsking(null)}>
                Not today
              </button>
            </div>
          </div>,
        );
      else
        lines.push(
          <button key="offer" type="button" className="society-petition-offer" onClick={() => setAsking({ world: w })}>
            Back a faction here tomorrow
          </button>,
        );
    }
    return lines.length > 0 ? <div className="society-petition-row">{lines}</div> : null;
  }
  /** On a faction's page: back it in a reached world, or say why you can't yet. */
  function petitionBlock(id: FactionId): ReactElement | null {
    const def = faction(id)!;
    if (petitions.today) {
      return petitions.today.faction === id ? (
        <p className="society-petition">
          {mark(id, !!justBacked)} You backed {def.name} in {worldTitle(petitions.today.world)} for tomorrow.
        </p>
      ) : null;
    }
    if (!petitions.canBack.includes(id)) return <p className="society-note">Meet one of its people to back {def.name} in a world.</p>;
    const where = reachedWorlds.filter((w) => WORLD_GOVERNORS[w]);
    if (where.length === 0) return null;
    if (asking?.faction === id) return confirmBox(asking.world, id);
    return (
      <div className="society-petition-ask" role="group" aria-label={`Back ${def.name} tomorrow`}>
        <p>Back {def.name} tomorrow in:</p>
        <div className="society-petition-actions">
          {where.map((w) => (
            <button key={w} type="button" className="society-btn" onClick={() => setAsking({ world: w, faction: id })}>
              {worldTitle(w)}
            </button>
          ))}
        </div>
      </div>
    );
  }

  /** Faction ground (step 3 §4): one stone per time you stood with them, beside the words (never a bar alone). */
  function groundBlock(id: FactionId) {
    const g = groundOf(id);
    const def = faction(id)!;
    const stones = Math.min(g.times, 12);
    return (
      <div className="society-ground" data-times={g.times}>
        {g.times > 0 && (
          <span className="society-ground-stones" aria-hidden="true">
            {Array.from({ length: stones }, (_, i) => (
              <span key={i} className="society-ground-stone" style={{ color: def.color, animationDelay: `${(i * 0.37) % 3}s` }}>
                {FACTION_MARK[id]}
              </span>
            ))}
            {g.times > stones && <span className="society-ground-more">…</span>}
          </span>
        )}
        <p className="society-ground-words">
          {groundWords(g)}
          {g.thisWeek > 0 && <> {g.thisWeek === g.times ? "All of it this week." : `This week: ${timesWords(g.thisWeek)}.`}</>}
        </p>
        {g.times === 0 && <p className="society-note">When one of their people books in and you do what they ask, it is kept here for good.</p>}
      </div>
    );
  }

  function factionPage(id: FactionId) {
    const def = faction(id)!;
    const f = society.factions.find((x) => x.id === id)!;
    const call = def.callings.find((c) => c.id === f.calling.id);
    const doing = call ? Object.entries(call.bias).sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0)).map(([k]) => DOING_WORD[k]).filter(Boolean).slice(0, 2) : [];
    const lore = factionLore(id, found);
    const governs = WORLD_ORDER.filter((w) => WORLD_GOVERNORS[w] === id);
    const governsReached = governs.filter((w) => reachedSet.has(w));
    const members = NPC_CAST.filter((m) => m.faction === id);
    return (
      <div className="society-faction-page">
        <button type="button" className="society-back" onClick={() => setOpenFaction(null)}>
          ‹ All factions
        </button>
        <h3>
          <span className="society-mark" style={{ color: def.color }} aria-hidden="true">
            {FACTION_MARK[id]}
          </span>{" "}
          {def.name}
        </h3>
        <p className="society-charter">{def.charter}</p>
        {groundBlock(id)}
        {lore.open.map((t) => (
          <p key={t} className="society-lore">
            {t}
          </p>
        ))}
        {lore.more && <p className="society-note">There is more to {def.name} than its charter.</p>}
        <p>
          Called today to <em>{f.calling.text.toLowerCase()}</em>
          {doing.length > 0 && <>: its people are mostly {doing.join(" and ")}.</>}
        </p>
        {governs.length > 0 && (
          <p>
            Governs{" "}
            {governsReached.length > 0 ? governsReached.map(worldTitle).join(", ") : "places you haven't been yet"}
            {governsReached.length < governs.length && governsReached.length > 0 ? ", and places you haven't been yet" : ""}.
          </p>
        )}
        {petitionBlock(id)}
        <h4>Its people</h4>
        <ul className="society-people-list">
          {members.map((m) => {
            const where = npcLocation(m, now);
            return known(m) ? (
              <li key={m.id}>
                <strong>{m.name}</strong> <span className="society-faith">· now in {WORLD_NAMES[where] ?? where}</span>
              </li>
            ) : (
              <li key={m.id} className="society-unmet">
                <span aria-hidden="true">◌</span> Someone you haven't met
              </li>
            );
          })}
        </ul>
        {onBook && (
          <button type="button" className="society-btn" onClick={onBook}>
            Open the Book's Lines
          </button>
        )}
      </div>
    );
  }

  const factions = (
    <section className="society-page" aria-label="Factions">
      {detail ?? (
        <ul className="society-factions">
          {ranked.map((r) => {
            const def = faction(r.id)!;
            const f = society.factions.find((x) => x.id === r.id)!;
            return (
              <li key={r.id}>
                <button type="button" className="society-faction-card" onClick={() => setOpenFaction(r.id)} aria-label={`${def.name}: ${r.word}.${groundOf(r.id).times > 0 ? ` ${groundWords(groundOf(r.id))}` : ""} Open its page.`}>
                  <span className="society-faction-name">
                    <span className="society-mark" style={{ color: def.color }} aria-hidden="true">
                      {FACTION_MARK[r.id]}
                    </span>{" "}
                    {def.name} <span className="society-rank">{r.word}</span>
                  </span>
                  <span className="society-faction-line">
                    {def.tagline} Called today to <em>{f.calling.text.toLowerCase()}</em>.
                  </span>
                  {groundOf(r.id).times > 0 && (
                    <span className="society-faction-ground">
                      <span className="society-ground-stone" style={{ color: def.color }} aria-hidden="true">
                        {FACTION_MARK[r.id]}
                      </span>{" "}
                      {groundWords(groundOf(r.id))}
                    </span>
                  )}
                  <span className="society-chev" aria-hidden="true">
                    ›
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );

  const worlds = (
    <section className="society-page" aria-label="Worlds">
      {reachedWorlds.length === 0 ? (
        <p className="society-note">Worlds appear here once you have been to them. Travel opens from Tools.</p>
      ) : (
        <>
        {!petitions.today && petitions.canBack.length === 0 && (
          <p className="society-note">Once you have met someone of a faction, you can back it in a world for a day.</p>
        )}
        <ul className="society-worlds">
          {reachedWorlds.map((w) => {
            const o = ordinanceOf(society, w);
            const gov = faction(WORLD_GOVERNORS[w]);
            const here = worldLife(w, now, society);
            const metHere = here.filter((p) => known(p.member));
            const unmetHere = here.length - metHere.length;
            return (
              <li key={w}>
                <button type="button" className="society-world-card" onClick={() => goTo(w)} aria-label={w === currentWorld ? `${worldTitle(w)}: you are here. Close the panel.` : `${worldTitle(w)}: plan a trip there.`}>
                  <span className="society-world-name">
                    {worldTitle(w)}
                    {gov && (
                      <span className="society-gov">
                        <span aria-hidden="true" style={{ color: gov.color }}>
                          {FACTION_MARK[gov.id]}
                        </span>{" "}
                        {gov.name}
                      </span>
                    )}
                    {w === currentWorld && <span className="society-here">You are here</span>}
                  </span>
                  <span className="society-ordinance">{o.text}</span>
                  {o.effectWords && <span className="society-effect">⚖ {o.effectWords}</span>}
                  {here.length > 0 && (
                    <span className="society-faith">
                      {metHere.map((p) => p.member.name).join(", ")}
                      {metHere.length > 0 && unmetHere > 0 ? ", " : ""}
                      {unmetHere > 0 ? (
                        <>
                          <span aria-hidden="true">{"◌ ".repeat(unmetHere).trim()}</span> {metHere.length > 0 ? "and people you haven't met" : "people you haven't met"}
                        </>
                      ) : (
                        ""
                      )}
                    </span>
                  )}
                </button>
                {market && market.world === w && market.lines.length > 0 && (
                  <ul className="society-market" aria-label="The Station's market today">
                    {market.lines.map((l) => (
                      <li key={l.text}>
                        <span className={`society-market-mark is-${l.mark === "▲" ? "up" : l.mark === "▼" ? "down" : "shut"}`} aria-hidden="true">
                          {l.mark}
                        </span>{" "}
                        {l.text}
                      </li>
                    ))}
                  </ul>
                )}
                {worldPetition(w)}
              </li>
            );
          })}
        </ul>
        </>
      )}
    </section>
  );

  const people = (
    <section className="society-page" aria-label="People">
      {met.size === 0 && <p className="society-note">People you meet in the worlds are listed here, with where they are now.</p>}
      <ul className="society-people">
        {NPC_CAST.filter((m) => known(m)).map((m) => {
          const where = npcLocation(m, now);
          const life = worldLife(where, now, society).find((p) => p.member.id === m.id);
          const f = faction(m.faction);
          return (
            <li key={m.id}>
              <span className="society-person-name">
                <strong>{m.name}</strong>
                {f && (
                  <span className="society-gov">
                    <span aria-hidden="true" style={{ color: f.color }}>
                      {FACTION_MARK[f.id]}
                    </span>{" "}
                    {f.name}
                  </span>
                )}
              </span>
              <span>
                In {WORLD_NAMES[where] ?? where}
                {life ? `, ${life.doing.caption}` : ""}
                {life ? <span className="society-faith"> ({faithLabel(life.faith)})</span> : null}
              </span>
              {where === currentWorld ? (
                <span className="society-note">You're here: look for them under Who's here.</span>
              ) : reachedSet.has(where) && onTravel ? (
                <button type="button" className="society-btn society-btn-small" onClick={() => onTravel(where)}>
                  Go to {WORLD_NAMES[where] ?? where}
                </button>
              ) : null}
            </li>
          );
        })}
      </ul>
      {FACTIONS.map((f) => {
        const unmet = NPC_CAST.filter((m) => m.faction === f.id && !known(m)).length;
        return unmet > 0 ? (
          <p key={f.id} className="society-unmet">
            <span aria-hidden="true">{"◌ ".repeat(unmet).trim()}</span> {f.name}: people you haven't met yet
          </p>
        ) : null;
      })}
    </section>
  );

  const pages: Record<SocietyTab, ReactElement> = { today, factions, worlds, people };
  return (
    <div className="society-scrim" onClick={onClose}>
      <div className={`society-panel${wide ? " society-wide" : ""}`} role="dialog" aria-label="Society" ref={ref} onClick={(e) => e.stopPropagation()}>
        <header className="society-head">
          <h2>Society</h2>
          <button type="button" className="society-close" onClick={onClose} aria-label="Close">
            <Icon name="close" size={20} />
            <span>Close</span>
          </button>
        </header>
        <p className="society-lede">
          The people of the worlds, and what moves them. A <strong>mirror, not a verdict</strong>: never whether you are good or bad.
        </p>
        <div className="society-tabs" role="tablist" aria-label="Society pages" ref={tabsRef} onKeyDown={onTabKey}>
          {visibleTabs.map((t) => (
            <button
              key={t.id}
              id={`society-tab-${t.id}`}
              type="button"
              role="tab"
              aria-selected={active === t.id}
              aria-controls={`society-page-${t.id}`}
              tabIndex={active === t.id ? 0 : -1}
              className={`society-tab${active === t.id ? " on" : ""}`}
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="society-body" role="tabpanel" id={`society-page-${active}`} aria-labelledby={`society-tab-${active}`}>
          {wide && active === "today" ? (
            <div className="society-split">
              {today}
              {factions}
            </div>
          ) : (
            pages[active]
          )}
        </div>
      </div>
    </div>
  );
}
