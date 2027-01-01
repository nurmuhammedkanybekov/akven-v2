import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { expect, it } from "vitest";
import { Shelf } from "../shop/home/Shelf";

it("opens each of the six sections from its compartment, and keeps the ways to men, women, kids and gifts", () => {
  render(<MemoryRouter><Shelf /></MemoryRouter>);
  const sections = screen.getAllByRole("listitem").map((li) => li.querySelector("a")!.getAttribute("href"));
  expect(sections).toEqual(["classic", "casual", "sport", "thermal", "home", "heritage"].map((s) => `/shop?section=${s}`));
  for (const [name, to] of [["For him", "/men"], ["For her", "/women"], ["For kids", "/kids"], ["Gift sets", "/gifts"]])
    expect(screen.getByRole("link", { name })).toHaveAttribute("href", to);
});
