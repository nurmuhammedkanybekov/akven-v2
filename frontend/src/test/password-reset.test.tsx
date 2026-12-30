import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AuthProvider, useAuth } from "../auth/AuthContext";
import { ForgotPasswordPage } from "../pages/ForgotPassword";
import { ResetPasswordPage } from "../pages/ResetPassword";

const reply = (status: number, body?: unknown) => new Response(body === undefined ? null : JSON.stringify(body), { status });
const sentBody = (call: unknown[]) => JSON.parse((call[1] as RequestInit).body as string);

afterEach(() => { vi.restoreAllMocks(); sessionStorage.clear(); window.location.hash = ""; });

describe("a forgotten password", () => {
  it("asks for the link and does not say whether the account exists", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(reply(202));
    render(<MemoryRouter><ForgotPasswordPage /></MemoryRouter>);
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "aida@mail.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Send the link" }));
    expect(await screen.findByText(/If this email has an account/)).toBeInTheDocument();
    expect(sentBody(fetchMock.mock.calls[0])).toEqual({ email: "aida@mail.com", lang: "en" });
  });

  it("takes the token out of the address and sends it with the new password", async () => {
    window.location.hash = "#t=secret-from-the-email";
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(reply(204));
    render(<MemoryRouter><ResetPasswordPage /></MemoryRouter>);
    await waitFor(() => expect(window.location.hash).toBe(""));
    fireEvent.change(screen.getByLabelText("New password"), { target: { value: "three-warm-socks" } });
    fireEvent.click(screen.getByRole("button", { name: "Save the password" }));
    expect(await screen.findByText(/Your new password is set/)).toBeInTheDocument();
    expect(sentBody(fetchMock.mock.calls[0])).toMatchObject({ token: "secret-from-the-email", password: "three-warm-socks" });
  });

  it("says in the shop's words that a used link is over", async () => {
    window.location.hash = "#t=used";
    vi.spyOn(globalThis, "fetch").mockResolvedValue(reply(400, { detail: "x", code: "RESET_LINK_BAD" }));
    render(<MemoryRouter><ResetPasswordPage /></MemoryRouter>);
    fireEvent.change(screen.getByLabelText("New password"), { target: { value: "three-warm-socks" } });
    fireEvent.click(screen.getByRole("button", { name: "Save the password" }));
    expect(await screen.findByText(/already used/)).toBeInTheDocument();
  });
});

describe("signing out", () => {
  function Out() { const { session, signOut } = useAuth(); return <button onClick={signOut}>{session ? "in" : "out"}</button>; }

  it("ends the token on the server too", async () => {
    sessionStorage.setItem("akven-session", JSON.stringify({ token: "t1", email: "a@akven.test", role: "CUSTOMER" }));
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(reply(204));
    render(<MemoryRouter><AuthProvider><Out /></AuthProvider></MemoryRouter>);
    fireEvent.click(screen.getByRole("button"));
    expect(await screen.findByText("out")).toBeInTheDocument();
    expect(fetchMock.mock.calls[0][0]).toBe("/api/auth/logout");
    expect((fetchMock.mock.calls[0][1]?.headers as Record<string, string>).Authorization).toBe("Bearer t1");
  });
});
