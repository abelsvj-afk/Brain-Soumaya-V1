/** Soumaya on the main screen while the chat is closed. Tap to talk; ✕ takes her off (bring her back from the chat). */
import { SoumayaEye } from "./SoumayaEye.js";

export default function SoumayaOnHud({ away, onTalk, onRemove }: { away: boolean; onTalk: () => void; onRemove: () => void }) {
  return (
    <div className="hud-soumaya">
      <button type="button" className="hud-soumaya-talk" onClick={onTalk} aria-label={away ? "Soumaya is out scouting. Open chat" : "Talk to Soumaya"}>
        {away ? <span className="hud-soumaya-away">◆ Out scouting</span> : <SoumayaEye live size={76} />}
      </button>
      <button type="button" className="hud-soumaya-off" onClick={onRemove} aria-label="Take Soumaya off the screen">
        ✕
      </button>
    </div>
  );
}
