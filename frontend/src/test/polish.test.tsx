import { act, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthProvider } from "../auth/AuthContext";
import { CartProvider, useCart } from "../cart/CartContext";
import { LookCloser, sharpOf } from "../components/LookCloser";
import { QuantityStepper } from "../components/QuantityStepper";
import { ThemeSwitch } from "../components/useTheme";
import { ToastProvider, useToast } from "../components/Toast";
import { growInto, plainClick } from "../lib/morph";
import { GiftPage } from "../pages/Gift";
import { FreeDelivery } from "../shop/FreeDelivery";
import { resetGiftCache } from "../shop/useGift";

const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { "Content-Type": "application/json" } });
const zone = (name: string, fee: number, freeFrom: number | null, kind = "COURIER") => ({ id: name, country: "KG", name, fee, freeFrom, daysMin: 1, daysMax: 2, active: true, position: 1, kind });

beforeEach(() => { localStorage.clear(); resetGiftCache(); });
afterEach(() => { vi.unstubAllGlobals(); });

describe("a removed line", () => {
  it("comes back where it was, once", () => {
    const line = (sku: string) => ({ sku, productSlug: sku, productName: sku, variantLabel: "M", colorHex: null, imageUrl: null, unitPrice: 5 });
    const { result } = renderHook(() => useCart(), { wrapper: CartProvider });
    act(() => { for (const s of ["a", "b", "c"]) result.current.add(line(s), 2); });
    const b = result.current.lines[1];
    act(() => result.current.remove("b"));
    expect(result.current.lines.map((l) => l.sku)).toEqual(["a", "c"]);
    act(() => { result.current.restore(b, 1); result.current.restore(b, 1); });
    expect(result.current.lines.map((l) => `${l.sku}${l.quantity}`)).toEqual(["a2", "b2", "c2"]);
  });

  it("is offered back in the message", () => {
    const undo = vi.fn();
    function Ask() { const toast = useToast(); return <button onClick={() => toast("Out of the bag.", "success", { label: "Undo", run: undo })}>go</button>; }
    render(<ToastProvider><Ask /></ToastProvider>);
    fireEvent.click(screen.getByText("go"));
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(undo).toHaveBeenCalledOnce();
    expect(screen.queryByText("Out of the bag.")).toBeNull();
  });
});

describe("free delivery", () => {
  it("names the courier area that is closest to it, and is quiet once it is reached", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => json([zone("Osh", 5, 80), zone("Bishkek", 2, 40), zone("Cargo", 1, 10, "CARGO"), zone("Far", 9, null)])));
    const { rerender, container } = render(<FreeDelivery total={25} />);
    expect(await screen.findByText(/\$15\.00 more and delivery is free: Bishkek/)).toBeInTheDocument();
    rerender(<FreeDelivery total={40} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe("the gift box without socks", () => {
  it("is kept, and the page asks for socks instead of opening an empty bag", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => json({ items: [], page: 1, size: 6, totalItems: 0, totalPages: 0 })));
    Element.prototype.scrollIntoView = vi.fn();
    render(<MemoryRouter initialEntries={["/gift"]}><AuthProvider><ToastProvider><CartProvider><GiftPage /></CartProvider></ToastProvider></AuthProvider></MemoryRouter>);
    fireEvent.click(screen.getByRole("button", { name: /Put the gift box/ }));
    expect(await screen.findByText("The box is ready. Now choose socks to put in it.")).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem("akven-gift-v1")!).box).toBe("NAVY");
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
  });
});

describe("the product picture", () => {
  it("has a sharp copy only when it is one of the shop's own", () => {
    expect(sharpOf("/media/products/argyle-crew--navy-1.webp")).toBe("/media/products/large/argyle-crew--navy-1.avif");
    expect(sharpOf("/media/uploads/abc.webp")).toBeNull();
    expect(sharpOf("https://example.com/media/products/a.webp")).toBeNull();
  });

  it("opens large, goes closer and back, and closes", () => {
    const closed = vi.fn();
    render(<LookCloser url="/media/uploads/a.webp" alt="Argyle" name="Argyle Crew" onClose={closed} />);
    const stage = document.querySelector(".av-look__stage")!;
    expect(stage).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(stage);
    expect(stage).toHaveAttribute("aria-pressed", "true");
    fireEvent.keyDown(stage, { key: "Enter" });
    expect(stage).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(document.querySelector(".av-look__close")!);
    expect(closed).toHaveBeenCalled();
  });

  it("changes the page plainly where the browser cannot animate it", () => {
    const go = vi.fn();
    growInto(document.createElement("div"), ".x", go);
    expect(go).toHaveBeenCalledOnce();
    const click = { button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, defaultPrevented: false };
    expect(plainClick(click)).toBe(true);
    expect(plainClick({ ...click, metaKey: true })).toBe(false);
  });
});

it("light and dark are two words, and the chosen one is marked", () => {
  const set = vi.fn();
  render(<ThemeSwitch theme="light" setTheme={set} />);
  expect(screen.getByRole("button", { name: "Light" })).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(screen.getByRole("button", { name: "Dark" }));
  expect(set).toHaveBeenCalledWith("dark");
});

it("an amount can be typed, and is cut to what is on the shelf", () => {
  const change = vi.fn();
  render(<QuantityStepper value={2} max={60} onChange={change} label="Pairs" />);
  const field = screen.getByRole("textbox", { name: "Pairs" });
  const type = (v: string) => { fireEvent.change(field, { target: { value: v } }); fireEvent.blur(field); };
  type("50"); type("900"); type("0"); type("abc");
  expect(change.mock.calls.map(([n]) => n)).toEqual([50, 60, 1]);
  expect(field).toHaveValue("2");
});
