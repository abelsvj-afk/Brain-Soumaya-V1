import { useEffect, useState } from "react";
import { getCheckinReminder, setCheckinReminder } from "../api/checkin.js";

/** Settings: the evening check-in reminder (off by default; one push at 20:00 inside the daily limit and quiet hours). */
export function CheckinReminderToggle() {
  const [on, setOn] = useState<boolean | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    void getCheckinReminder().then((v) => setOn(v ?? false));
  }, []);
  if (on === null) return null;
  return (
    <label className="settings-toggle">
      <span>
        Evening check-in reminder
        <em>
          One notification at 8 pm on days you haven't said how the day felt. It shares the one notification a day and
          respects quiet hours.{failed ? " Couldn't save that — try again." : ""}
        </em>
      </span>
      <button
        className={`switch ${on ? "on" : ""}`}
        aria-pressed={on}
        aria-label="Evening check-in reminder"
        onClick={() => {
          const next = !on;
          setOn(next);
          void setCheckinReminder(next).then((v) => {
            if (v === null) {
              setOn(!next);
              setFailed(true);
            } else setFailed(false);
          });
        }}
      >
        <span className="knob" />
      </button>
    </label>
  );
}
