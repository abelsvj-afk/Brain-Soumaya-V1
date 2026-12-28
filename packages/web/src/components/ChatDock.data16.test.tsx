import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";

/**
 * DATA-16 (pitfall audit, Area 2): ChatDock's initial history load must
 * survive a stored value that is valid JSON but NOT an array (corrupt
 * write, older build's shape). The useState initializer used to return
 * the parsed value unchecked, so `messages` became a non-array and the
 * render path threw — the dock stayed broken for that brain until
 * storage was manually cleared. The sibling reader readStoredMessages()
 * already guards with Array.isArray; the initializer must use it.
 */

const askChat = vi.fn();
const getSpaceId = vi.fn(() => "space1");
const ingestText = vi.fn();
const distillChat = vi.fn();
vi.mock("../api/client.js", () => ({
  askChat: (...a: unknown[]) => askChat(...a),
  getSpaceId: () => getSpaceId(),
  ingestText: (...a: unknown[]) => ingestText(...a),
  distillChat: (...a: unknown[]) => distillChat(...a),
}));
const pushToast = vi.fn();
vi.mock("./Toasts.js", () => ({ pushToast: (...a: unknown[]) => pushToast(...a) }));
vi.mock("../voice.js", () => ({
  isVoiceSupported: () => false,
  isVoiceEnabled: () => false,
  setVoiceEnabled: () => {},
  speak: () => {},
  stopSpeaking: () => {},
}));
const extractFileText = vi.fn();
vi.mock("../lib/extractFileText.js", () => ({
  extractFileText: (...a: unknown[]) => extractFileText(...a),
}));

import { ChatDock } from "./ChatDock.js";

const CHAT_KEY = "brain.chat.space1";

beforeEach(() => {
  vi.resetAllMocks();
  getSpaceId.mockReturnValue("space1");
  localStorage.clear();
});
afterEach(() => cleanup());

describe("DATA-16 — non-array stored chat history degrades to an empty conversation", () => {
  it("a JSON object under the chat key does not break the dock", () => {
    localStorage.setItem(CHAT_KEY, JSON.stringify({ not: "an array" }));
    render(<ChatDock onClose={() => {}} onFocus={() => {}} />);
    // The dock renders its composer instead of throwing on [...messages].
    expect(screen.getByRole("textbox")).toBeTruthy();
  });

  it("a JSON number under the chat key does not break the dock", () => {
    localStorage.setItem(CHAT_KEY, "42");
    render(<ChatDock onClose={() => {}} onFocus={() => {}} />);
    expect(screen.getByRole("textbox")).toBeTruthy();
  });

  it("a valid stored history still loads", async () => {
    localStorage.setItem(
      CHAT_KEY,
      JSON.stringify([{ role: "user", text: "an earlier message" }]),
    );
    render(<ChatDock onClose={() => {}} onFocus={() => {}} />);
    expect(await screen.findByText("an earlier message")).toBeTruthy();
  });
});
