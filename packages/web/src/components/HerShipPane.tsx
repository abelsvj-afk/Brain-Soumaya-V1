/** Her ship: what she is working on, her log, the fleet and fleet defense (moved here from the Soumaya tab in Panels). */
import { useState, type ComponentProps } from "react";
import type { GraphData } from "@brain/shared";
import { FleetPanel } from "./FleetPanel.js";
import { HerGrowth } from "./HerGrowth.js";
import { HerFaction } from "./HerFaction.js";
import { lazyPanel } from "../lib/lazyPanel.js";

const SoumayaPanel = lazyPanel(() => import("./SoumayaPanel.js").then((m) => m.SoumayaPanel));
const FleetMissionsPanel = lazyPanel(() => import("./FleetMissionsPanel.js").then((m) => m.default));
const FleetDefensePanel = lazyPanel(() => import("./FleetDefensePanel.js").then((m) => m.default));

type Props = Omit<ComponentProps<typeof SoumayaPanel>, "nodes"> & {
  graph: GraphData;
  getFleetStatus?: ComponentProps<typeof FleetPanel>["getStatus"];
  /** Close the panel and follow her ship in the galaxy. */
  onShowShip: () => void;
};

export default function HerShipPane({ graph, getFleetStatus, onShowShip, ...panel }: Props) {
  const [growthOpen, setGrowthOpen] = useState(true);
  const [fleetOpen, setFleetOpen] = useState(true);
  const [defenseOpen, setDefenseOpen] = useState(false);
  return (
    <div className="dock-body subtab-wrap">
      <button type="button" className="her-primary" onClick={onShowShip}>
        ◎ Show her ship in the galaxy
      </button>
      <HerFaction />
      <details className="dock-section growth-section" open={growthOpen} onToggle={(e) => setGrowthOpen((e.target as HTMLDetailsElement).open)}>
        <summary>✦ Her light — Lumen and her stats</summary>
        {growthOpen && <HerGrowth />}
      </details>
      <SoumayaPanel {...panel} nodes={graph.nodes} />
      <details className="dock-section fleet-section" open={fleetOpen} onToggle={(e) => setFleetOpen((e.target as HTMLDetailsElement).open)}>
        <summary>🚀 Fleet — her support craft</summary>
        {fleetOpen && <FleetPanel getStatus={getFleetStatus ?? (() => undefined)} onFocus={panel.onFocus} />}
        {/* A fleet out on a mission shows as out here, with its destination and return. */}
        {fleetOpen && <FleetMissionsPanel />}
      </details>
      <details className="dock-section fleet-defense-section" open={defenseOpen} onToggle={(e) => setDefenseOpen((e.target as HTMLDetailsElement).open)}>
        <summary>🛡️ Fleet defense — what you chose to let go</summary>
        {defenseOpen && <FleetDefensePanel nodes={graph.nodes} />}
      </details>
    </div>
  );
}
