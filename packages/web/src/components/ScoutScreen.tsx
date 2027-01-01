/**
 * Her scout, live: the route on the chart, where she is right now, and who
 * she is seeing. Spec: docs/specs/scout-screen-2026-12-28.md.
 */
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { STRAIN_COLOURS, STRAIN_NAMES, WORLD_COORDS, durationWords, scoutPhase, type ScoutTrip, type ScoutView } from "@brain/shared";
import { CrackleVeins, StaticArt, StrainRing, strainArtBase } from "./StaticLooks.js";
import { recallScout, dismissScoutFind, sendScoutErrand, sendScout, setScoutStopped } from "../api/scout.js";
import { useDialogA11y } from "../hooks/useDialogA11y.js";
import { WORLD_NODE_COLORS } from "../lib/worldMap.js";
import { scoutWords } from "../lib/scoutWords.js";
import { TRANSIT_MS } from "./TravelPanel.js";
import { Icon } from "./icons/Icon.js";

type Point = { x: number; y: number };

const when = (iso: string): string =>
  new Date(iso).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

const STARS = Array.from({ length: 90 }, (_, i) => ({ x: ((i * 97.3) % 101) / 101, y: ((i * 53.7) % 89) / 89, r: 1 + (i % 4) / 2 }));
const SHAPES = ["◆", "▲", "●", "■", "★"];
const shapeFor = (name: string) => SHAPES[[...name].reduce((n, c) => n + c.charCodeAt(0), 0) % SHAPES.length]!;

const MAX_ZOOM = 6;
/** Zoom level and the chart point held in the middle. */
type Zoom = { k: number; cx: number; cy: number };

/** A point `at` of the way along the curved route between two chart points. */
function along(a: Point, b: Point, at: number): Point {
  const m = { x: (a.x + b.x) / 2 + (a.y - b.y) * 0.18, y: (a.y + b.y) / 2 + (b.x - a.x) * 0.18 };
  const u = 1 - at;
  return { x: u * u * a.x + 2 * u * at * m.x + at * at * b.x, y: u * u * a.y + 2 * u * at * m.y + at * at * b.y };
}

function Chart({ view, nowMs }: { view: ScoutView; nowMs: number }) {
  const home = WORLD_COORDS.home!;
  const worlds = view.worlds.filter((w) => WORLD_COORDS[w.key]);
  const points = [home, ...worlds.map((w) => WORLD_COORDS[w.key]!)];
  const pad = 110;
  const minX = Math.min(...points.map((p) => p.x)) - pad;
  const minY = Math.min(...points.map((p) => p.y)) - pad;
  const width = Math.max(...points.map((p) => p.x)) + pad - minX;
  const height = Math.max(...points.map((p) => p.y)) + pad - minY;
  // Zooming narrows what is shown; marks and names keep their screen size, so
  // crowded worlds pull apart. Drag to move, pinch, wheel or the buttons to zoom.
  const [zoom, setZoom] = useState<Zoom>({ k: 1, cx: 0, cy: 0 });
  const fingers = useRef(new Map<number, Point>());
  const vw = width / zoom.k;
  const vh = height / zoom.k;
  const clamp = (z: Zoom): Zoom => {
    const k = Math.min(MAX_ZOOM, Math.max(1, z.k));
    const hold = (c: number, from: number, span: number) => Math.min(from + span - span / k / 2, Math.max(from + span / k / 2, c));
    return { k, cx: hold(z.cx, minX, width), cy: hold(z.cy, minY, height) };
  };
  const { cx, cy } = clamp(zoom);
  const unit = Math.max(vw, vh) / 400; // chart units per screen pixel, near enough
  const zoomBy = (factor: number) => setZoom((z) => clamp({ ...clamp(z), k: z.k * factor }));

  const onPointerDown = (e: PointerEvent<SVGSVGElement>) => {
    (e.target as Element).setPointerCapture?.(e.pointerId);
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  const onPointerMove = (e: PointerEvent<SVGSVGElement>) => {
    const last = fingers.current.get(e.pointerId);
    if (!last) return;
    const now = { x: e.clientX, y: e.clientY };
    const other = [...fingers.current].find(([id]) => id !== e.pointerId)?.[1];
    fingers.current.set(e.pointerId, now);
    if (other) {
      const before = Math.hypot(last.x - other.x, last.y - other.y);
      if (before > 0) zoomBy(Math.hypot(now.x - other.x, now.y - other.y) / before);
      return;
    }
    const box = e.currentTarget.getBoundingClientRect();
    const perPixel = Math.max(vw / (box.width || 1), vh / (box.height || 1));
    setZoom((z) => {
      const c = clamp(z);
      return clamp({ k: c.k, cx: c.cx - (now.x - last.x) * perPixel, cy: c.cy - (now.y - last.y) * perPixel });
    });
  };
  const lift = (e: PointerEvent<SVGSVGElement>) => fingers.current.delete(e.pointerId);

  const t = view.out;
  const dest = t ? WORLD_COORDS[t.destination] : undefined;
  const p = t ? scoutPhase(t, nowMs) : null;
  const me = p && dest && p.phase !== "home" ? along(home, dest, p.at) : null;
  // The trail lies behind her: toward Home on the way out, toward the world on the way back.
  const behind = p?.phase === "back" ? 1 : -1;
  const route = dest ? Array.from({ length: 33 }, (_, i) => along(home, dest, i / 32)) : [];
  const said = me && t ? scoutWords(view, nowMs) : "She is aboard with you at Home";

  return (
    <div className="scout-map">
    <svg
      className={`scout-chart${zoom.k > 1 ? " zoomed" : ""}`}
      viewBox={`${cx - vw / 2} ${cy - vh / 2} ${vw} ${vh}`}
      role="img"
      aria-label={said}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={lift}
      onPointerCancel={lift}
      onWheel={(e) => zoomBy(e.deltaY < 0 ? 1.2 : 1 / 1.2)}
    >
      {STARS.map((s, i) => (
        <circle key={i} className="scout-star" style={{ animationDelay: `${(i % 9) * 0.4}s` }} cx={minX + s.x * width} cy={minY + s.y * height} r={s.r * unit * 0.6} />
      ))}
      {route.length > 0 && <polyline className="scout-route" points={route.map((q) => `${q.x},${q.y}`).join(" ")} strokeWidth={unit * 1.5} strokeDasharray={`${unit * 3} ${unit * 7}`} />}
      {[{ key: "home", name: "Home" }, ...worlds].map((w) => {
        const q = WORLD_COORDS[w.key]!;
        const color = WORLD_NODE_COLORS[w.key] ?? "#cfe0ff";
        return (
          <g key={w.key}>
            <circle cx={q.x} cy={q.y} r={unit * 24} fill={color} opacity={0.16} className={p?.phase === "there" && t?.destination === w.key ? "scout-watched" : undefined} />
            <circle cx={q.x} cy={q.y} r={unit * 9} fill={color} />
            <text x={q.x} y={q.y + unit * 28} textAnchor="middle" fontSize={unit * 13} className="scout-label">
              {w.name.charAt(0).toUpperCase() + w.name.slice(1)}
            </text>
          </g>
        );
      })}
      {me && dest && p && p.phase !== "there" &&
        Array.from({ length: 16 + view.reading * 6 }, (_, i) => {
          const at = p.at + behind * (i + 1) * (view.reading ? 0.014 : 0.018);
          if (at < 0 || at > 1) return null;
          const q = along(home, dest, at);
          const fade = 1 - i / (16 + view.reading * 6);
          // From the second stage the trail braids across her path.
          const weave = view.reading >= 2 ? Math.sin(i * 0.9) * unit * 7 * (i % 2 ? 1 : -1) : 0;
          // Through the Static her trail dims and drags (docs/specs/static-swells-and-first-knot-2027-01-01.md).
          const through = !!t?.staticStrain;
          return <circle key={i} className={through ? "scout-trail through-static" : "scout-trail"} style={{ animationDelay: `${i * 0.09}s` }} cx={q.x + weave} cy={q.y - weave + (through ? unit * 2 * (1 - fade) : 0)} r={unit * (1 + (through ? 2.5 : 4) * fade)} opacity={(through ? 0.4 : 0.75) * fade} />;
        })}
      {me && t?.staticStrain && (
        <circle className={`scout-strain-ring strain-${t.staticStrain}`} cx={me.x} cy={me.y + unit * 2} r={unit * 20} fill="none" stroke={STRAIN_COLOURS[t.staticStrain]} strokeWidth={unit * 2} strokeDasharray={t.staticStrain === "crackle" ? `${unit * 6} ${unit * 4}` : undefined} />
      )}
      {me && (
        <g className={p?.phase === "there" ? "scout-me orbiting" : "scout-me"} style={{ transformOrigin: `${me.x}px ${me.y}px` }}>
          <g transform={p?.phase === "there" ? `translate(${unit * 22} 0)` : undefined}>
            <circle className="scout-ping" cx={me.x} cy={me.y} r={unit * 14} strokeWidth={unit * 1.5} />
            {Array.from({ length: view.reading }, (_, i) => {
              const a = (Math.PI * 2 * i) / view.reading - Math.PI / 2;
              return <rect key={i} className="scout-facet" x={me.x + Math.cos(a) * unit * 19 - unit * 3} y={me.y + Math.sin(a) * unit * 19 - unit * 3} width={unit * 6} height={unit * 6} />;
            })}
            <path d={`M ${me.x} ${me.y - unit * 9} l ${unit * 8} ${unit * 9} l ${-unit * 8} ${unit * 9} l ${-unit * 8} ${-unit * 9} Z`} fill="#fff" stroke="#ffe9a8" strokeWidth={unit * 2} />
          </g>
        </g>
      )}
    </svg>
    <div className="scout-zoom">
      <button type="button" aria-label="Zoom in" disabled={zoom.k >= MAX_ZOOM} onClick={() => zoomBy(1.6)}>
        +
      </button>
      <button type="button" aria-label="Zoom out" disabled={zoom.k <= 1} onClick={() => zoomBy(1 / 1.6)}>
        −
      </button>
      {zoom.k > 1 && (
        <button type="button" onClick={() => setZoom({ k: 1, cx: 0, cy: 0 })}>
          Fit
        </button>
      )}
      {me && (
        <button type="button" onClick={() => setZoom(clamp({ k: Math.max(zoom.k, 2.5), cx: me.x, cy: me.y }))}>
          Find her
        </button>
      )}
    </div>
    </div>
  );
}

/** "Hesk was on a long run." → a small card. */
function Sightings({ lines }: { lines: string[] }) {
  return (
    <ul className="scout-seen">
      {lines.map((line, i) => {
        const m = /^(.*?) was (.*)\.$/.exec(line);
        return (
          <li key={line} style={{ animationDelay: `${Math.min(i, 8) * 0.12}s` }}>
            <span className="scout-who" aria-hidden="true">
              {m ? shapeFor(m[1]!) : "·"}
            </span>
            {m ? (
              <span>
                <b>{m[1]}</b> was {m[2]}
              </span>
            ) : (
              <span>{line}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

const FIND_NAMES = {
  rubbing: "A rubbing",
  memory: "Something of yours",
  plot: "A plot going cold",
  journey: "A Journey slowing",
  note: "A note from the quiet",
} as const;

function ErrandLines({ errand }: { errand: NonNullable<ScoutTrip["errand"]> }) {
  return (
    <span>
      You asked {errand.npcName}: {errand.question}{" "}
      {errand.reply ? (
        <>
          {errand.npcName} said: <q>{errand.reply}</q>
        </>
      ) : (
        errand.failed
      )}
    </span>
  );
}

/** For a day after she is home: where she went and what came of it. */
function Report({ view, nowMs }: { view: ScoutView; nowMs: number }) {
  const last = view.trips[0];
  if (!last?.endedAt || nowMs - Date.parse(last.endedAt) > 24 * 60 * 60_000) return null;
  const brought = view.finds.filter((f) => f.tripId === last.id);
  const seen = last.saw.length;
  return (
    <div className="scout-card" role="status">
      <strong>Back from {last.destinationName}</strong>
      <span>
        {!last.reached
          ? "She turned back before she got there."
          : seen === 0
            ? "She recorded nothing there."
            : `She recorded ${seen} ${seen === 1 ? "thing" : "things"} there.`}
      </span>
      {last.errand && <ErrandLines errand={last.errand} />}
      {brought.map((f) => (
        <span key={f.tripId}>
          {FIND_NAMES[f.kind]}: <q>{f.line}</q>
        </span>
      ))}
    </div>
  );
}

const tripLine = (t: ScoutTrip): string =>
  `${when(t.departedAt)} · ${t.destinationName}${t.reached ? "" : ` (turned back ${Math.round(t.progress * 100)}% of the way)`}`;

export default function ScoutScreen({
  view,
  onView,
  onClose,
  onFuelSpent,
  embedded = false,
}: {
  view: ScoutView | null;
  onView: (v: ScoutView) => void;
  onClose: () => void;
  onFuelSpent: () => void;
  /** Inside her panel: no dialog of its own (the panel holds focus and Escape) and no second Close. */
  embedded?: boolean;
}) {
  const ref = useRef<HTMLElement | null>(null);
  useDialogA11y(ref, onClose, !embedded);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [choosing, setChoosing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const t = view?.out ?? null;
  const p = t ? scoutPhase(t, nowMs) : null;
  const price = view?.teleportCost ?? 0;
  const flyHome = t && p ? (p.phase === "back" ? p.msLeft : Math.min(nowMs, Date.parse(t.arrivesAt)) - Date.parse(t.departedAt)) : 0;
  const headingHome = !!t && (t.turnedBack || p?.phase === "back");

  const recall = async (body: { mode: "fly" } | { mode: "teleport"; maxFuel: number }) => {
    setBusy(true);
    setNotice(null);
    const r = await recallScout(body);
    setBusy(false);
    if (!r) {
      setNotice("That didn’t reach the server. Try again.");
      return;
    }
    onView(r.view);
    setChoosing(false);
    if (r.refused === "fuel") setNotice(`Not enough fuel: it takes ${price}.`);
    else if (r.refused === "price") setNotice("She has flown further, so the price changed. Check it and try again.");
    else if (body.mode === "teleport" && !r.refused) {
      setNotice("She is aboard.");
      onFuelSpent();
    }
  };

  const send = async (destination: string) => {
    setBusy(true);
    setNotice(null);
    const r = await sendScout(destination);
    setBusy(false);
    if (!r) {
      setNotice("That didn’t reach the server. Try again.");
      return;
    }
    onView(r.view);
    if (r.refused === "out") setNotice("She is already out.");
    else if (r.refused) setNotice("She can’t go there right now.");
  };

  const ask = async (id: string) => {
    setBusy(true);
    setNotice(null);
    const r = await sendScoutErrand(id);
    setBusy(false);
    if (!r) {
      setNotice("That didn’t reach the server. Try again.");
      return;
    }
    onView(r.view);
    if (r.refused === "elsewhere") setNotice("They have gone somewhere you have not been. Try again later.");
    else if (r.refused === "out") setNotice("She is already out.");
    else if (r.refused) setNotice("She can’t take that one right now.");
  };

  return (
    <section className={embedded ? "scout-screen embedded" : "scout-screen"} role={embedded ? undefined : "dialog"} aria-label="Her scout" ref={ref}>
      {!embedded && (
        <header className="scout-bar">
          <h3>Her scout</h3>
          <button type="button" onClick={onClose}>
            <Icon name="close" size={18} /> Close
          </button>
        </header>
      )}
      {!view ? (
        <p role="status">Looking for her…</p>
      ) : (
        <div className="scout-body">
          <Chart view={view} nowMs={nowMs} />
          <div className="scout-card">
            <strong>{scoutWords(view, nowMs)}</strong>
            {t && p ? (
              <>
                <div className="scout-bar-track" aria-hidden="true">
                  <i style={{ width: `${(p.phase === "back" ? 1 - p.at : p.at) * 100}%` }} />
                </div>
                {p.phase === "out" && <span>{durationWords(p.msLeft)} to go. Your ship would take {TRANSIT_MS.warp / 1000} seconds.</span>}
                <span>Why she went: {t.reason}</span>
                {t.staticStrain && (
                  <span className={`scout-static-line strain-${t.staticStrain}`}>
                    <CrackleVeins seed={t.id} count={3} className="scout-static-veins" />
                    <StaticArt
                      base={strainArtBase(t.staticStrain)}
                      className="scout-static-art"
                      passing={p.phase === "out" || p.phase === "there"}
                      label={`${STRAIN_NAMES[t.staticStrain]} on her light. Tap to push it back.`}
                      drawn={<StrainRing strain={t.staticStrain} />}
                    />
                    She's pushing through the Static over {t.destinationName}, and {STRAIN_NAMES[t.staticStrain]} is building on her light, so this trip
                    runs slower.
                  </span>
                )}
                {!choosing ? (
                  <button type="button" onClick={() => setChoosing(true)} disabled={busy}>
                    {headingHome ? "Bring her home now" : "Call her back"}
                  </button>
                ) : (
                  <span className="scout-choices">
                    {!headingHome && (
                      <button type="button" disabled={busy} onClick={() => void recall({ mode: "fly" })}>
                        Let her fly home · free · {durationWords(flyHome)}
                      </button>
                    )}
                    <button type="button" disabled={busy} onClick={() => void recall({ mode: "teleport", maxFuel: price })}>
                      Teleport her now · {price} fuel
                    </button>
                    <button type="button" disabled={busy} onClick={() => setChoosing(false)}>
                      Never mind
                    </button>
                  </span>
                )}
              </>
            ) : (
              <span>
                {!view.hasSomewhereToGo
                  ? "Visit a world first; she only goes where you have been."
                  : view.stopped
                    ? "She stays aboard until you let her scout again."
                    : "Send her below, or she slips out on her own once the app has been closed for 15 minutes."}
              </span>
            )}
            {notice && <span role="status">{notice}</span>}
          </div>

          {!t && !view.stopped && view.worlds.length > 0 && (
            <div className="scout-card">
              <strong>Send her</strong>
              <span className="scout-choices">
                {view.worlds.map((w) => (
                  <button key={w.key} type="button" disabled={busy} onClick={() => void send(w.key)}>
                    {w.name.charAt(0).toUpperCase() + w.name.slice(1)} · {durationWords(w.travelMs)}
                  </button>
                ))}
              </span>
            </div>
          )}

          {!t && !view.stopped && view.errands.length > 0 && (
            <div className="scout-card">
              <strong>Ask someone something</strong>
              {view.errands.map((e) => (
                <button key={e.id} type="button" disabled={busy || !e.destinationName} onClick={() => void ask(e.id)}>
                  {e.npcName}: {e.question} · {e.destinationName ?? "somewhere you have not been"}
                </button>
              ))}
            </div>
          )}

          {t && (
            <div className="scout-card">
              <strong>What she is seeing</strong>
              {t.saw.length > 0 ? <Sightings lines={t.saw} /> : <span>Nothing yet. She records once she arrives.</span>}
            </div>
          )}
          {!t && <Report view={view} nowMs={nowMs} />}
          {view.finds.length > 0 && (
            <div className="scout-card">
              <strong>
                What she brought back <span aria-hidden="true">{"◇".repeat(view.reading)}</span>
              </strong>
              {view.reading >= 2 && <span>She reads deeper now.</span>}
              <ul className="scout-finds">
                {view.finds.map((f) => (
                  <li key={f.tripId}>
                    <b>{FIND_NAMES[f.kind]}</b>
                    <q>{f.line}</q>
                    <span>{[f.why, f.layer, f.belongs].filter(Boolean).join(" ")}</span>
                    <button type="button" onClick={() => void dismissScoutFind(f.tripId).then((v) => v && onView(v))}>
                      Not this one
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {view.together.length > 0 && (
            <details className="scout-card">
              <summary>Seen together</summary>
              <Sightings lines={[...new Set(view.together.map((s) => s.line))]} />
              <span>
                {when(view.together[0]!.seenAt)} · {view.together[0]!.worldName}
              </span>
            </details>
          )}
          {view.trips.length > 0 && (
            <div className="scout-card">
              <strong>Past trips</strong>
              {view.trips.map((trip) => (
                <details key={trip.departedAt}>
                  <summary>{tripLine(trip)}</summary>
                  <p>{trip.reason}</p>
                  {trip.errand && <ErrandLines errand={trip.errand} />}
                  {trip.saw.length > 0 && <Sightings lines={trip.saw} />}
                </details>
              ))}
            </div>
          )}
          <div className="scout-card">
            <span role={view.lastCheck?.failed ? "alert" : undefined}>
              {!view.lastCheck
                ? "Not checked since the app was last updated."
                : view.lastCheck.failed
                  ? `Her last check failed (${when(view.lastCheck.at)}).`
                  : `Last checked ${when(view.lastCheck.at)}.`}
            </span>
            <button type="button" onClick={() => void setScoutStopped(!view.stopped).then((v) => v && onView(v))}>
              {view.stopped ? "Let her scout" : "Stop her scouting"}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
