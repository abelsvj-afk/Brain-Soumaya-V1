import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { LoginScreen } from "./LoginScreen.js";

vi.mock("../api/client.js", () => ({
  authSpace: vi.fn(),
}));

vi.mock("./SoumayaEye.js", () => ({
  SoumayaEye: () => <span aria-hidden="true" />,
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("LoginScreen passcode requirements", () => {
  it("keeps the four-character minimum for existing-brain login", () => {
    render(<LoginScreen onAuthed={() => {}} />);

    const passcode = screen.getByLabelText("Passcode") as HTMLInputElement;
    const submit = screen.getByRole("button", { name: "Enter my galaxy" });

    expect(passcode.minLength).toBe(4);
    expect(passcode.placeholder).toBe("at least 4 characters");

    fireEvent.change(screen.getByLabelText("Username"), {
      target: { value: "pilot77" },
    });
    fireEvent.change(passcode, { target: { value: "1234" } });

    expect((submit as HTMLButtonElement).disabled).toBe(false);
  });

  it("requires eight characters to create a new brain", () => {
    render(<LoginScreen onAuthed={() => {}} />);

    fireEvent.click(screen.getByRole("button", { name: "Create New Galaxy" }));

    const passcode = screen.getByLabelText("Passcode") as HTMLInputElement;
    expect(passcode.minLength).toBe(8);
    expect(passcode.placeholder).toBe("at least 8 characters");

    fireEvent.change(screen.getByLabelText("Username"), {
      target: { value: "pilot77" },
    });
    fireEvent.change(screen.getByLabelText("Brain / Companion name"), {
      target: { value: "Luna" },
    });
    fireEvent.change(passcode, { target: { value: "1234567" } });

    const submit = screen.getByRole("button", { name: "Create my galaxy" });
    expect((submit as HTMLButtonElement).disabled).toBe(true);

    fireEvent.change(passcode, { target: { value: "12345678" } });
    expect((submit as HTMLButtonElement).disabled).toBe(false);
  });

  it("switches back to the legacy login minimum when changing tabs", () => {
    render(<LoginScreen onAuthed={() => {}} />);

    fireEvent.click(screen.getByRole("button", { name: "Create New Galaxy" }));
    expect((screen.getByLabelText("Passcode") as HTMLInputElement).minLength).toBe(8);

    fireEvent.click(screen.getByRole("button", { name: "Enter My Galaxy" }));
    expect((screen.getByLabelText("Passcode") as HTMLInputElement).minLength).toBe(4);
    expect(screen.getByPlaceholderText("at least 4 characters")).toBeTruthy();
  });
});
