import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent } from "@testing-library/react";
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

/** The one Soumaya panel (docs/specs/soumaya-panel-2026-12-30.md): her chat dock with Talk, Ship, Scout and Hangar. */

vi.mock("../api/client.js", () => ({
  askChat: vi.fn(),
  getSpaceId: () => "space1",
  ingestText: vi.fn(),
  distillChat: vi.fn(),
}));
vi.mock("./Toasts.js", () => ({ pushToast: vi.fn() }));
vi.mock("../voice.js", () => ({
  isVoiceSupported: () => false,
  isVoiceEnabled: () => false,
  setVoiceEnabled: () => {},
  speak: () => {},
  stopSpeaking: () => {},
}));

import { ChatDock, type HerTab } from "./ChatDock.js";

function readRepoFile(rel: string): string {
  for (const c of [resolve(process.cwd(), rel), resolve(process.cwd(), "packages/web", rel)]) if (existsSync(c)) return readFileSync(c, "utf8");
  throw new Error(`cannot find ${rel}`);
}
const appSrc = readRepoFile("src/App.tsx");
const dockSrc = readRepoFile("src/components/RightDock.tsx");

function renderPanel(tab: HerTab, onHerTab = vi.fn(), activity: string | null = null) {
  return render(
    <ChatDock
      spaceName="Soumaya"
      onClose={() => {}}
      onFocus={() => {}}
      herTab={tab}
      onHerTab={onHerTab}
      activity={activity}
      herPanes={{ ship: <p>ship pane</p>, scout: <p>scout pane</p>, hangar: <p>hangar pane</p> }}
    />,
  );
}

beforeEach(() => localStorage.clear());
afterEach(cleanup);

describe("her panel", () => {
  it("shows four named tabs, with the open one marked selected", () => {
    renderPanel("ship");
    const tabs = screen.getAllByRole("tab");
    expect(tabs.map((t) => t.textContent?.trim())).toEqual(["💬 Talk", "🛸 Ship", "◆ Scout", "🛠️ Hangar"]);
    expect(tabs.map((t) => t.getAttribute("aria-selected"))).toEqual(["false", "true", "false", "false"]);
    expect(screen.getByText("ship pane")).toBeTruthy();
  });

  it("keeps Talk mounted but hidden on another tab, so a half-typed message survives", () => {
    const { container } = renderPanel("scout");
    const talk = container.querySelector(".chatdock-talk") as HTMLElement;
    expect(talk.hidden).toBe(true);
    expect(talk.querySelector("textarea, input")).toBeTruthy();
    expect(screen.queryByText("ship pane")).toBeNull();
  });

  it("asks for the tab that was tapped", () => {
    const onHerTab = vi.fn();
    renderPanel("talk", onHerTab);
    fireEvent.click(screen.getByRole("tab", { name: /Hangar/ }));
    expect(onHerTab).toHaveBeenCalledWith("hangar");
  });

  it("says what she is doing under her name, or that she is with you", () => {
    renderPanel("talk", vi.fn(), "Returning from Scale · 1 h left");
    expect(screen.getByRole("status").textContent).toContain("Returning from Scale · 1 h left");
    cleanup();
    renderPanel("talk");
    expect(screen.getByRole("status").textContent).toContain("Here with you");
  });

  it("without panes it is the plain chat: no tabs", () => {
    render(<ChatDock spaceName="Soumaya" onClose={() => {}} onFocus={() => {}} />);
    expect(screen.queryAllByRole("tab")).toHaveLength(0);
  });
});

describe("what moved into her panel", () => {
  it("every request for the Soumaya or Hangar tab of Panels opens her panel instead", () => {
    expect(appSrc).toContain('if (panel === "dock" && (tab === "soumaya" || tab === "hangar"))');
    expect(appSrc).toContain('openHer(tab === "soumaya" ? "ship" : "hangar")');
  });
  it("her scout opens as the Scout tab, not a screen of its own, and left Tools", () => {
    expect(appSrc).toContain('<ScoutBeacon view={scout.view} onOpen={() => openHer("scout")} />');
    expect(appSrc).toContain("<ScoutScreen embedded");
    expect(appSrc).not.toContain("onScout=");
  });
  it("Panels no longer lists Soumaya or Hangar", () => {
    expect(dockSrc).toContain('new Set<DockTab>(["soumaya", "hangar"])');
    expect(dockSrc).toContain("!MOVED_TO_HER_PANEL.has(t.id)");
  });
});
