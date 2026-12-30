/**
 * The bottom-right action FABs — add a memory, Observatory, chat, settings. Extracted
 * from App.tsx (Post-MVP D4) as a pure presentational component. Behaviour + classNames
 * unchanged (the music FAB + song menu and the focus-cluster stay in App).
 */
import { Icon } from "./icons/Icon.js";
import { SoumayaEye } from "./SoumayaEye.js";

export interface ActionRailProps {
  onIngest: () => void;
  onObservatory: () => void;
  onChat: () => void;
  chatActive: boolean;
  chatPulse: boolean;
  /** Her portrait stands in for the chat icon (taken off from the chat header). Never while the chat shows her. */
  face?: boolean;
  /** What her scout is doing, written under her; null when aboard. Her face stays either way. */
  activity?: string | null;
  spaceName: string;
  onSettings: () => void;
}

export function ActionRail(p: ActionRailProps) {
  const face = !!p.face && !p.chatActive;
  const caption = p.activity || "Chat";
  return (
    <>
      <button className="fab fab-ingest" onClick={p.onIngest} aria-label="Add a memory" title="Add a memory (or press C anywhere — ⌘K opens the command palette)">
        <Icon name="add" />
        <span className="fab-cap">Add</span>
      </button>
      <button className="fab fab-observatory" onClick={p.onObservatory} aria-label="Open the Observatory home" title="Observatory — your daily briefing">
        <Icon name="observatory" />
        {/* "Home" read as "go back to the galaxy" — which is exactly what it does NOT do inside a world (audit: naming). */}
        <span className="fab-cap">Briefing</span>
      </button>
      <button
        className={`fab fab-chat ${face ? "has-face" : ""} ${p.activity ? "busy" : ""} ${p.chatActive ? "on" : ""} ${p.chatPulse ? "pulse" : ""}`}
        onClick={p.onChat}
        aria-label={p.activity ? `Talk to Soumaya. ${p.activity}` : "Talk to Soumaya"}
        title={`Talk to ${p.spaceName || "Soumaya"}`}
      >
        {face ? (
          <>
            <SoumayaEye live size={60} />
            <span className="fab-cap">{caption}</span>
          </>
        ) : (
          <>
            <Icon name="chat" />
            <span className="fab-cap">{caption}</span>
          </>
        )}
      </button>
      <button className="fab fab-settings" onClick={p.onSettings} aria-label="Settings" title="Settings">
        <Icon name="settings" />
        <span className="fab-cap">Settings</span>
      </button>
    </>
  );
}
