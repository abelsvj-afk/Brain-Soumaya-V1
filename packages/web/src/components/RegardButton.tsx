import { useEffect, useState } from "react";

/**
 * "✦ The Regard": shown only while Eternity's Regard is in the sky (the same `eternity:presence` signal that adds it).
 * Tapping turns the view to face him (Graph3D at home, the shared sky in a world) and he looks back. A mark and words,
 * never colour alone.
 */
export default function RegardButton() {
  const [present, setPresent] = useState(false);
  useEffect(() => {
    const on = (e: Event) => setPresent((e as CustomEvent<{ visible?: boolean }>).detail?.visible !== false);
    window.addEventListener("eternity:presence", on);
    return () => window.removeEventListener("eternity:presence", on);
  }, []);
  if (!present) return null;
  return (
    <button
      type="button"
      className="regard-button"
      onClick={() => window.dispatchEvent(new CustomEvent("eternity:regard-focus"))}
      aria-label="Look toward the Regard"
      title="Turn to face the Regard"
    >
      <span className="regard-button-mark" aria-hidden="true">
        ✦
      </span>
      The Regard
    </button>
  );
}
