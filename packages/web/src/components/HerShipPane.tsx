import { useState } from "react";
import type { GraphNode } from "@brain/shared";
import { FleetPanel } from "./FleetPanel.js";
import type { FleetStatus } from "../graph/Graph3D.js";
import { lazyPanel } from "../lib/lazyPanel.js";

const SoumayaPanel = lazyPanel(() => import("./SoumayaPanel.js").then((m) => m.SoumayaPanel));
const FleetMissionsPanel = lazyPanel(() => import("./FleetMissionsPanel.js").then((m) => m.default));
const FleetDefensePanel = lazyPanel(() => import("./FleetDefensePanel.js").then((m) => m.default));

/**
 * The Ship tab of her panel (docs/specs/soumaya-panel-2026-12-30.md): everything that used to be the Soumaya tab in
 * Panels (her console, the Fleet with its missions, Fleet defense), plus "Show her in the galaxy", which used to be her
 * ship in the Focus fan. Nothing here is new behaviour; it is the same pieces in one place.
 */
export function HerShipPane({
  spaceName = "Soumaya",
  nodes,
  onFocus,
  getFleetStatus,
  showShipTask,
  setShowShipTask,
  shipViewMode,
  setShipViewMode,
  tasks,
  onReorderTasks,
  onShowShip,
  following,
}: {
  spaceName?: string;
  nodes: GraphNode[];
  onFocus: (id: number) => void;
  getFleetStatus?: () => FleetStatus | undefined;
  showShipTask?: boolean;
  setShowShipTask?: (v: boolean) => void;
  shipViewMode?: "orbit" | "cockpit";
  setShipViewMode?: (v: "orbit" | "cockpit") => void;
  tasks?: any[]; // eslint-disable-line @typescript-eslint/no-explicit-any
  onReorderTasks?: (newOrder: any[]) => void; // eslint-disable-line @typescript-eslint/no-explicit-any
  /** Fly the camera to her ship (the old 🛸 in the Focus fan). Absent: the button is not shown. */
  onShowShip?: () => void;
  /** The camera is following her ship right now. */
  following?: boolean;
}) {
  const [fleetOpen, setFleetOpen] = useState(true); // IM-68: Fleet starts open/prominent
  // Fleet defense (Wave 2): closed by default; closed, it mounts nothing and fetches nothing.
  const [defenseOpen, setDefenseOpen] = useState(false);
  return (
    <div className="subtab-wrap her-ship">
      {onShowShip && (
        <div className="her-card her-ship-go">
          <button type="button" className="her-go" onClick={onShowShip} aria-pressed={!!following}>
            <span aria-hidden="true">◎</span> {following ? "Following her ship ✓" : "Show her in the galaxy"}
          </button>
        </div>
      )}
      <SoumayaPanel
        spaceName={spaceName}
        onFocus={onFocus}
        showShipTask={showShipTask}
        setShowShipTask={setShowShipTask}
        shipViewMode={shipViewMode}
        setShipViewMode={setShipViewMode}
        tasks={tasks}
        onReorderTasks={onReorderTasks}
        nodes={nodes}
      />
      <details
        className="dock-section fleet-section"
        open={fleetOpen}
        onToggle={(e) => setFleetOpen((e.target as HTMLDetailsElement).open)}
      >
        <summary>🚀 Fleet — her support craft</summary>
        {fleetOpen && <FleetPanel getStatus={getFleetStatus ?? (() => undefined)} onFocus={onFocus} />}
        {/* Fleet missions live inside the Fleet section, not a second fleet UI. */}
        {fleetOpen && <FleetMissionsPanel />}
      </details>
      <details
        className="dock-section fleet-defense-section"
        open={defenseOpen}
        onToggle={(e) => setDefenseOpen((e.target as HTMLDetailsElement).open)}
      >
        <summary>🛡️ Fleet defense — what you chose to let go</summary>
        {defenseOpen && <FleetDefensePanel nodes={nodes} />}
      </details>
    </div>
  );
}
