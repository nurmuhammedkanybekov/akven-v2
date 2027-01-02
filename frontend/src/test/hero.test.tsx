import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { Header } from "../components/Header";
import { Hero } from "../shop/home/Hero";

describe("the first screen", () => {
  it("is one sentence whose words open the shelves", () => {
    render(<MemoryRouter><Hero /></MemoryRouter>);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Korean socks for him, for her, for kids");
    expect(screen.getByRole("link", { name: "for him" })).toHaveAttribute("href", "/men");
    expect(screen.getByRole("link", { name: "for her" })).toHaveAttribute("href", "/women");
    expect(screen.getByRole("link", { name: "for kids" })).toHaveAttribute("href", "/kids");
  });

  it("lights up the person whose word the mouse points at, without a flash between two words", () => {
    vi.useFakeTimers();
    const { container } = render(<MemoryRouter><Hero /></MemoryRouter>);
    const stage = container.querySelector(".av-front")!;
    const wait = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });
    const him = screen.getByRole("link", { name: "for him" }), her = screen.getByRole("link", { name: "for her" });
    fireEvent.pointerEnter(him); wait(100);
    expect(stage).toHaveAttribute("data-who", "him");
    fireEvent.pointerLeave(him); wait(60);
    expect(stage).toHaveAttribute("data-who", "him");
    fireEvent.pointerEnter(her); wait(10);
    expect(stage).toHaveAttribute("data-who", "her");
    fireEvent.pointerLeave(her); wait(300);
    expect(stage).not.toHaveAttribute("data-who");
    vi.useRealTimers();
  });

  it("stays still while the mouse only crosses the picture", () => {
    vi.useFakeTimers();
    const { container } = render(<MemoryRouter><Hero /></MemoryRouter>);
    fireEvent.pointerEnter(container.querySelector(".av-front__person--him")!);
    act(() => { vi.advanceTimersByTime(500); });
    expect(container.querySelector(".av-front")).not.toHaveAttribute("data-who");
    vi.useRealTimers();
  });
});

describe("the settings in the header", () => {
  it("open with one button that shows the choice, and close with Escape", () => {
    render(<MemoryRouter><Header /></MemoryRouter>);
    const button = screen.getByRole("button", { name: /^English, \$/ });
    expect(button).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(button);
    expect(button).toHaveAttribute("aria-expanded", "true");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(button).toHaveFocus();
  });
});
