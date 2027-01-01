import { durationWords, scoutPhase, scoutTravelMs, type ScoutTrip } from "@brain/shared";
import { getScout } from "../api/scout.js";
import { TRANSIT_MS } from "./TravelPanel.js";
import { useMemo, useRef, useState, type PointerEvent, useEffect } from "react";
import { Icon } from "./icons/Icon.js";
import { useDialogA11y } from "../hooks/useDialogA11y.js";
import { WORLDS_TRAVEL_ENABLED } from "@brain/shared";
import { useTravel, readTraversedRoutes } from "../hooks/useTravel.js";
import { STRAIN_COLOURS, STRAIN_NAMES, KNOT_OF_STRAIN } from "@brain/shared";
import StaticCard from "./StaticCard.js";
import {
  chainTo,
  deriveMapData,
  WORLD_MAP_VIEWBOX,
  type MapData,
} from "../lib/worldMap.js";

/**
 * The world map (Rev 116) — a full-screen star map over a transparent
 * background: the live galaxy shows through, and the map is drawn over
 * it. Nodes are discovered worlds, edges are discovered routes; the
 * current or most recent journey's leg draws bright, the rest faint.
 * Every edge carries its fuel cost, always. Selecting a world shows the
 * whole chain's price; travelling still happens in the travel panel, on
 * the server's word — the map invents no shortcut and departs nowhere.
 *
 * What it never shows: undiscovered worlds (hidden entirely — no
 * "unknown" markers), Eternity's world and route (absent until
 * discovered), and anything that counts what you have not found. The
 * one hint is a faint, unnamed, unclickable shimmer in a far region —
 * no label, no route, no distance, no interaction.
 *
 * Performance (Q7): this is a UI overlay, not a scene. It renders once
 * on open and on interaction only — there is no animation loop, no
 * per-frame work, nothing that runs while it sits still. Panning and
 * zooming redraw only while you are interacting. Reduced motion gets the
 * identical map (nothing here moves on its own), same information, same
 * controls.
 *
 * Dark contract, same as the panel's: while the flag is off this renders
 * nothing and fetches nothing.
 */

interface ViewTransform {
  x: number;
  y: number;
  k: number;
}

const HOME_VIEW: ViewTransform = { x: 0, y: 0, k: 1 };

function edgeMid(e: { x1: number; y1: number; x2: number; y2: number }): { x: number; y: number } {
  return { x: (e.x1 + e.x2) / 2, y: (e.y1 + e.y2) / 2 };
}

export default function WorldMap({
  enabled = WORLDS_TRAVEL_ENABLED,
  onClose,
  onTravelTo,
}: {
  enabled?: boolean;
  onClose: () => void;
  onTravelTo: (worldKey: string) => void;
}) {
  const travel = useTravel(enabled);
  const [selected, setSelected] = useState<string | null>(null);
  const [view, setView] = useState<ViewTransform>(HOME_VIEW);
  const dragRef = useRef<{ px: number; py: number; vx: number; vy: number } | null>(null);
  // Escape closes, Tab stays inside, focus returns to where it was (owner: the map had no way out but one oddly-worded button).
  const dialogRef = useRef<HTMLElement | null>(null);
  useDialogA11y(dialogRef, onClose);

  // The map derives from the server's travel state plus the client's
  // traversed-routes record — the same record the skip rule reads. It
  // fetches nothing of its own.
  const data: MapData | null = useMemo(() => {
    if (!travel.state) return null;
    return deriveMapData({
      currentWorld: travel.state.currentWorld,
      activeJourney: travel.state.activeJourney,
      traversed: readTraversedRoutes(),
      ordinances: travel.state.ordinances,
    });
  }, [travel.state]);

  // Where her scout is right now, if she is out.
  const [scouted, setScouted] = useState<ScoutTrip | null>(null);
  useEffect(() => {
    let alive = true;
    void getScout().then((v) => alive && setScouted(v?.out ?? null));
    return () => {
      alive = false;
    };
  }, []);

  if (!enabled) return null;

  const state = travel.state;
  const fuel = state?.fuel;
  const activeJourney = state?.activeJourney ?? null;
  const selectedNode = selected ? (data?.nodes.find((n) => n.key === selected) ?? null) : null;
  const selectedChain = selectedNode && data ? chainTo(selectedNode.key, data) : null;
  const nodeByKey = new Map((data?.nodes ?? []).map((n) => [n.key, n]));
  // The Static where it lies (docs/specs/static-swells-and-first-knot-2027-01-01.md): the server's word, rolled when you looked.
  const swellAt = new Map((state?.static?.swells ?? []).map((s) => [s.world, s]));
  const selectedSwell = selectedNode ? swellAt.get(selectedNode.key) : undefined;

  const zoomBy = (factor: number) =>
    setView((v) => ({ ...v, k: Math.min(2.5, Math.max(0.6, v.k * factor)) }));

  const onPointerDown = (e: PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return;
    if (e.target instanceof Element) e.target.setPointerCapture?.(e.pointerId);
    dragRef.current = { px: e.clientX, py: e.clientY, vx: view.x, vy: view.y };
  };
  const onPointerMove = (e: PointerEvent<SVGSVGElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    setView((v) => ({ ...v, x: drag.vx + (e.clientX - drag.px) / v.k, y: drag.vy + (e.clientY - drag.py) / v.k }));
  };
  const endDrag = () => {
    dragRef.current = null;
  };

  return (
    <section className="world-map" role="dialog" aria-label="World map" ref={dialogRef}>
      <header className="world-map-bar">
        <h3>World map</h3>
        {fuel && (
          <span className="world-map-fuel">
            Fuel {Math.floor(fuel.fuel)} / {fuel.capacity}
          </span>
        )}
        {/* It only closes the map — it never leaves a world — so it says so (it used to read "Back to your galaxy"). */}
        <button type="button" className="world-map-close" onClick={onClose} aria-label="Close map">
          <Icon name="close" size={18} /> Close map
        </button>
      </header>

      {travel.error && (
        <p role="alert" className="world-map-fallback">
          {travel.error}
        </p>
      )}
      {!state && !travel.error && (
        <p className="world-map-fallback">Checking the chart…</p>
      )}
      {state && data && data.nodes.length <= 2 && (
        <p className="world-map-empty">Worlds appear here as you reach them. Open Travel from the Tools menu to set out.</p>
      )}

      {state && data && (
        <>
          <svg
            className="world-map-canvas"
            viewBox={`0 0 ${WORLD_MAP_VIEWBOX.width} ${WORLD_MAP_VIEWBOX.height}`}
            role="group"
            aria-label="World map — the worlds you have discovered and the routes between them"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={endDrag}
            onPointerLeave={endDrag}
            onWheel={(e) => zoomBy(e.deltaY < 0 ? 1.15 : 1 / 1.15)}
          >
            <defs>
              <radialGradient id="world-map-shimmer">
                <stop offset="0%" stopColor="#cfe0ff" stopOpacity="0.5" />
                <stop offset="60%" stopColor="#cfe0ff" stopOpacity="0.14" />
                <stop offset="100%" stopColor="#cfe0ff" stopOpacity="0" />
              </radialGradient>
            </defs>
            <g transform={`translate(${view.x} ${view.y}) scale(${view.k})`}>
              {data.stars.map((s, i) => (
                <circle key={i} cx={s.x} cy={s.y} r={s.r} fill="#e8ecff" opacity={s.opacity} />
              ))}
              {/* The shimmer (Q6): faint, unnamed, unclickable. It is not a
                  button, has no label and no handler, and never takes a
                  pointer event — it says something is out there, nothing more.
                  Once Eternity's world is discovered the node itself is on
                  the map and the shimmer retires (data.shimmer is null). */}
              {data.shimmer && (
                <circle
                  cx={data.shimmer.x}
                  cy={data.shimmer.y}
                  r={30}
                  fill="url(#world-map-shimmer)"
                  pointerEvents="none"
                  aria-hidden="true"
                />
              )}
              {data.edges.map((e) => {
                const a = nodeByKey.get(e.from);
                const b = nodeByKey.get(e.to);
                if (!a || !b) return null;
                const mid = edgeMid({ x1: a.x, y1: a.y, x2: b.x, y2: b.y });
                return (
                  <g key={`${e.from}>${e.to}`}>
                    <line
                      x1={a.x}
                      y1={a.y}
                      x2={b.x}
                      y2={b.y}
                      className={`world-map-edge${e.bright ? " bright" : ""}${e.traveled ? " traveled" : ""}`}
                    />
                    <text
                      x={mid.x}
                      y={mid.y - 8}
                      textAnchor="middle"
                      className="world-map-edge-label"
                    >
                      {e.costLabel}
                    </text>
                  </g>
                );
              })}
              {(() => {
                const from = nodeByKey.get("home");
                const to = scouted ? nodeByKey.get(scouted.destination) : undefined;
                if (!scouted || !from || !to) return null;
                const where = scoutPhase(scouted, Date.now());
                if (where.phase === "home") return null;
                const x = from.x + (to.x - from.x) * where.at;
                const y = from.y + (to.y - from.y) * where.at;
                const said =
                  where.phase === "there"
                    ? `Her scout is at ${scouted.destinationName}`
                    : `Her scout is ${Math.round(where.at * 100)}% of the way out${where.phase === "back" ? ", heading home" : ""}`;
                return (
                  <g role="img" aria-label={said} pointerEvents="none">
                    <line x1={from.x} y1={from.y} x2={x} y2={y} stroke="#ffe9a8" strokeWidth={1.5} strokeDasharray="2 6" />
                    {/* Tiny on purpose: she is small against the chart. */}
                    <path d={`M ${x} ${y - 5} l 5 5 l -5 5 l -5 -5 Z`} fill="#ffe9a8" />
                    <text x={x} y={y - 10} textAnchor="middle" className="world-map-edge-label">
                      ✦ her scout
                    </text>
                  </g>
                );
              })()}
              {data.nodes.map((n) => (
                <g
                  key={n.key}
                  role="button"
                  tabIndex={0}
                  aria-label={n.isCurrent ? `${n.name} — you are here` : n.name}
                  aria-pressed={selected === n.key}
                  className={`world-map-node${n.isCurrent ? " current" : ""}${selected === n.key ? " selected" : ""}`}
                  onClick={() => setSelected(n.key)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setSelected(n.key);
                    }
                  }}
                >
                  <circle cx={n.x} cy={n.y} r={26} fill="transparent" />
                  {n.isCurrent && <circle cx={n.x} cy={n.y} r={22} className="world-map-ring" />}
                  {selected === n.key && <circle cx={n.x} cy={n.y} r={22} className="world-map-ring selected" />}
                  <circle cx={n.x} cy={n.y} r={14} fill={n.color} stroke="#05070f" strokeWidth={2} />
                  {swellAt.has(n.key) && (
                    <g className={`world-map-static strain-${swellAt.get(n.key)!.strain}`} aria-hidden="true">
                      <circle cx={n.x} cy={n.y} r={18} fill="none" className="world-map-static-crackle" />
                      <circle cx={n.x} cy={n.y} r={21.5} fill="none" stroke={STRAIN_COLOURS[swellAt.get(n.key)!.strain]} strokeWidth={1.6} strokeDasharray="3 2" />
                      {swellAt.get(n.key)!.heldBy && <path d={`M${n.x - 6} ${n.y - 26} q6 -8 12 0 q-6 8 -12 0`} className="world-map-knot" />}
                    </g>
                  )}
                  <text x={n.x} y={n.y + 34} textAnchor="middle" className="world-map-node-label">
                    {n.name}
                  </text>
                  {n.isCurrent && (
                    <text x={n.x} y={n.y + 50} textAnchor="middle" className="world-map-here-label">
                      You are here
                    </text>
                  )}
                  {swellAt.has(n.key) && (
                    <text x={n.x} y={n.y + (n.isCurrent ? 66 : 50)} textAnchor="middle" className="world-map-static-label">
                      Static · {STRAIN_NAMES[swellAt.get(n.key)!.strain]}
                      {swellAt.get(n.key)!.heldBy ? ` · ${KNOT_OF_STRAIN[swellAt.get(n.key)!.strain].name}` : ""}
                    </text>
                  )}
                </g>
              ))}
            </g>
          </svg>

          <div className="world-map-controls">
            <button type="button" onClick={() => zoomBy(1.25)} aria-label="Zoom in">
              +
            </button>
            <button type="button" onClick={() => zoomBy(1 / 1.25)} aria-label="Zoom out">
              −
            </button>
            <button type="button" onClick={() => setView(HOME_VIEW)}>
              Reset view
            </button>
          </div>

          {selectedNode && (
            <div className="world-map-detail">
              <strong>{selectedNode.name}</strong>
              <span> {selectedNode.blurb}</span>
              {selectedSwell && <StaticCard swell={selectedSwell} worldName={selectedNode.name} />}
              {selectedNode.key !== "home" && selectedNode.key !== "eternity" && (
                <span className="world-map-note">
                  From Home: {TRANSIT_MS.warp / 1000} seconds by ship; {durationWords(scoutTravelMs(selectedNode.key))} for
                  her scout alone.
                </span>
              )}
              {selectedNode.isCurrent ? (
                <span className="world-map-here">You are here.</span>
              ) : selectedNode.key === "eternity" ? (
                <>
                  {/* Eternity's world: the map never states a one-leg price
                      for it — the way there is a three-leg chain through
                      two other worlds, and the server settles the chain
                      at departure. The button focuses the travel panel;
                      the panel and the server enforce the rest. */}
                  <span className="world-map-chain">
                    Warp there · fuel by distance for each leg — the way runs through two other worlds first, so travel step by step.
                  </span>
                  {activeJourney ? (
                    <span className="world-map-note">
                      You&rsquo;re already travelling — finish this trip first.
                    </span>
                  ) : (
                    <button type="button" onClick={() => onTravelTo(selectedNode.key)}>
                      Travel to {selectedNode.name}
                    </button>
                  )}
                </>
              ) : selectedChain ? (
                <>
                  <span className="world-map-chain">
                    Warp there · {selectedChain.totalWarp} fuel for the whole trip
                    {selectedChain.totalWarp === 0 ? " — free" : ""} · Drift there · free
                  </span>
                  {activeJourney ? (
                    <span className="world-map-note">
                      You&rsquo;re already travelling — finish this trip first.
                    </span>
                  ) : (
                    <button type="button" onClick={() => onTravelTo(selectedNode.key)}>
                      Travel to {selectedNode.name}
                    </button>
                  )}
                </>
              ) : (
                <span className="world-map-note">No route on the map reaches here yet.</span>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
