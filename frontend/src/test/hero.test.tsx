import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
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

  it("lights up the person the mouse points at, and nobody after it leaves", () => {
    const { container } = render(<MemoryRouter><Hero /></MemoryRouter>);
    const word = screen.getByRole("link", { name: "for her" });
    fireEvent.pointerEnter(word);
    expect(container.querySelector(".av-front")).toHaveAttribute("data-who", "her");
    fireEvent.pointerLeave(word);
    expect(container.querySelector(".av-front")).not.toHaveAttribute("data-who");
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
