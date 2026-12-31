/** The evening mood tap (docs/specs/sunday-recap-and-evening-mood-2026-12-31.md §3). */
import type { CheckinKept, CheckinMood, CheckinToday } from "@brain/shared";
import { API, afetch } from "./http.js";

export async function getCheckinToday(): Promise<CheckinToday | null> {
  try {
    const res = await afetch(`${API}/checkin/today`);
    return res.ok ? ((await res.json()) as CheckinToday) : null;
  } catch {
    return null;
  }
}

/** Null when it could not be kept (the row says so in words). */
export async function putCheckin(mood: CheckinMood, line?: string): Promise<CheckinKept | null> {
  try {
    const res = await afetch(`${API}/checkin/today`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(line ? { mood, line } : { mood }),
    });
    return res.ok ? ((await res.json()) as CheckinKept) : null;
  } catch {
    return null;
  }
}

/** The evening reminder push (off by default). Null when it could not be read or set. */
export async function getCheckinReminder(): Promise<boolean | null> {
  try {
    const res = await afetch(`${API}/checkin/reminder`);
    return res.ok ? ((await res.json()) as { on: boolean }).on : null;
  } catch {
    return null;
  }
}

export async function setCheckinReminder(on: boolean): Promise<boolean | null> {
  try {
    const res = await afetch(`${API}/checkin/reminder`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ on }),
    });
    return res.ok ? ((await res.json()) as { on: boolean }).on : null;
  } catch {
    return null;
  }
}
