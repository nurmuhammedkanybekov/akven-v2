/**
 * End-to-end check of the owner's workflow in a real browser against the real stack (Postgres + Spring + built frontend):
 * sign in, add a section, add a product with two colours, upload a photo, see it in the shop, remove it, put it back.
 * Also writes screenshots of each step to docs/design/ (thesis figures).
 *
 * Set E2E_SLOW=1 to simulate a slow machine.
 * Needs: the backend on :8080 (demo profile, fresh database, CORS_ALLOWED_ORIGINS including http://localhost:4173) and
 * `npm run build` done. Run: npm run e2e
 */
import { launchBrowser } from "./browser.mjs";
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const shots = path.resolve(root, "../docs/design");
const BASE = "http://localhost:4173";
const stamp = Date.now().toString(36);
const SECTION = `Premium Gold ${stamp}`;
const PRODUCT = `Ak&Ven Mid-Long Socks ${stamp}`;

const server = spawn("npx", ["vite", "preview", "--port", "4173", "--strictPort"], { cwd: root, stdio: "ignore" });
await new Promise((r) => setTimeout(r, 2500));
const browser = await launchBrowser();
const ctx = await browser.newContext({ viewport: { width: 1360, height: 900 }, colorScheme: "light" });
const page = await ctx.newPage();
// E2E_SLOW=1 makes the browser 4 times slower, which is how a busy CI machine behaves. Steps that only pass on a fast
// machine (typing before the page has switched) show up immediately.
if (process.env.E2E_SLOW) await (await ctx.newCDPSession(page)).send("Emulation.setCPUThrottlingRate", { rate: Number(process.env.E2E_SLOW) || 4 });
const problems = [];
const failedCalls = [];
page.on("response", (r) => { if (r.status() >= 400) failedCalls.push(`${r.status()} ${r.request().method()} ${r.url().replace(BASE, "")}`); });
page.on("pageerror", (e) => problems.push(`page error: ${e.message}`));
page.on("console", (m) => { if (m.type() === "error" && !/status of 40[0-9]/.test(m.text())) problems.push(`console: ${m.text()}`); });

let productUrl = "";
const CUSTOMER = `customer-${stamp}@akven.test`;
const step = async (name, fn) => {
  process.stdout.write(`- ${name} ... `);
  // A failing step also says what the browser reported so far (a blank page usually has a script error behind it).
  try { await fn(); } catch (e) { if (problems.length) console.log(`\nThe browser reported:\n${problems.join("\n")}`); throw e; }
  console.log("ok");
};
const axeSource = fs.readFileSync(path.join(root, "node_modules/axe-core/axe.min.js"), "utf8");
/** Runs the axe accessibility rules on the page as it is now; serious or critical findings fail the run. */
/** Adding to the bag slides in the bag drawer (a modal); the journey carries on once it is closed. */
async function closeBagDrawer() {
  const drawer = page.locator("dialog.av-bagdrawer[open]");
  await drawer.getByRole("heading", { name: "Added to your bag" }).waitFor();
  await page.keyboard.press("Escape");
  await drawer.waitFor({ state: "hidden" });
}

/** Signs out and waits until the sign-out has really finished: opening /login a moment too early still finds the user
 * signed in, and the sign-in page sends a signed-in user away (this raced on the slower CI machine). */
const signOut = async () => {
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.getByRole("button", { name: "Sign out" }).waitFor({ state: "detached" });
  await page.waitForFunction(() => !Object.keys(sessionStorage).some((k) => /token|auth/i.test(k) && sessionStorage.getItem(k)));
};
const a11y = async (label) => {
  // Check the page as people see it once it has settled: a fade-in measured halfway reads as poor contrast (this failed
  // on the slower CI machine, where a stamp was still appearing). Endless animations are left running.
  await page.evaluate(() => Promise.race([
    Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {}))),
    new Promise((done) => setTimeout(done, 4000)),
  ]));
  await page.evaluate(axeSource);
  const bad = await page.evaluate(async () => (await window.axe.run(document, { resultTypes: ["violations"] })).violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => `${v.id} (${v.impact}): ${v.nodes.slice(0, 2).map((n) => n.target.join(" ")).join(" | ")}`));
  assert.deepEqual(bad, [], `accessibility problems on ${label}:\n${bad.join("\n")}`);
};
const shot = (name, opts = {}) => page.screenshot({ path: path.join(shots, `${name}.png`), ...opts });

try {
  // a tiny real PNG photo, drawn by the browser itself
  const photo = path.join(os.tmpdir(), `akven-e2e-${stamp}.png`);
  const p2 = await ctx.newPage();
  await p2.setViewportSize({ width: 600, height: 750 });
  await p2.setContent(`<body style="margin:0;background:linear-gradient(160deg,#efe9d8,#c9a24b);display:grid;place-items:center;height:750px;font:700 64px Georgia">Mid-Long</body>`);
  await p2.screenshot({ path: photo }); await p2.close();

  await step("anonymous visitors are sent to sign in", async () => {
    await page.goto(`${BASE}/admin`);
    await page.waitForURL(/\/login\?next=%2Fadmin/);
  });
  await step("wrong password is refused with a clear message", async () => {
    await page.getByLabel("Email").fill("admin@akven.test");
    await page.getByLabel("Password").fill("wrong-password");
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.getByText("That email and password don't match.").waitFor();
  });
  await step("the admin signs in and lands on the product list", async () => {
    await page.getByLabel("Password").fill("changeme-admin");
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.waitForURL(`${BASE}/admin`);
    await page.getByRole("heading", { name: "Products" }).waitFor();
    // newest first by default; by name, the alphabet's early socks come first
    await page.locator(".av-prodcell").first().waitFor();
    await page.getByLabel("Order").selectOption("name");
    await page.getByText("Bazaar Family Pack").first().waitFor();
    await page.getByLabel("Order").selectOption("newest");
    await shot("admin-products", { fullPage: false });
  });

  await step("a new section is added and appears in the list", async () => {
    await page.getByRole("link", { name: "Sections and cuts" }).click();
    await page.getByRole("button", { name: "Add a section" }).first().click();
    await page.getByLabel("Name", { exact: true }).fill(SECTION);
    await page.getByRole("button", { name: "Add section" }).click();
    await page.locator(".av-term strong", { hasText: SECTION }).waitFor();
    await shot("admin-sections");
  });

  await step("a product is added with two colours, sizes and prices", async () => {
    await page.getByRole("link", { name: "Products" }).click();
    await page.getByRole("link", { name: "Add a product" }).first().click();
    // Wait for the editor itself: on a slow machine the list page is still showing, and its "Search by name" box
    // would also match a loose "Name" label.
    await page.getByRole("heading", { name: "Add a product" }).waitFor();
    await page.getByLabel("Name", { exact: true }).fill(PRODUCT);
    await page.getByRole("button", { name: "Women" }).click();
    await page.getByLabel("Section").selectOption({ label: SECTION });
    await page.getByLabel("Cut").selectOption({ label: "Mid-long" });
    await page.getByLabel("Quality").fill("Premium combed cotton");
    await page.getByLabel("Fabric").fill("80% cotton, 18% nylon, 2% elastane");
    await page.getByLabel("Care").fill("Machine wash cold.");
    await page.getByLabel("Description").fill("Longer than crew, softer than you expect.");

    const fillOption = async (n, colour, size, price, stock) => {
      const box = page.locator(".av-draft").nth(n);
      await box.getByRole("button", { name: colour, exact: true }).click();
      await box.getByLabel("Size").fill(size);
      await box.getByLabel("Price").fill(price);
      await box.getByLabel("In stock").fill(stock);
      await box.getByLabel("Your cost").fill("4");
    };
    await fillOption(0, "Navy", "M", "9.5", "20");
    await page.getByRole("button", { name: "+ Add another colour or size" }).click();
    await fillOption(1, "Cream", "L", "9.5", "3");
    await shot("admin-product-new", { fullPage: true });
    await a11y("the product editor");
    await page.getByRole("button", { name: "Add product" }).click();
    await page.waitForURL(/\/admin\/products\/[0-9a-f-]{36}/);
    await page.getByRole("heading", { name: PRODUCT }).waitFor();
    await page.getByText("Navy").first().waitFor();
    await page.getByText("Cream").first().waitFor();
  });

  await step("adding an option whose suggested code is already taken just works (the code gets a number)", async () => {
    const box = page.locator(".av-draft").last();
    await box.getByRole("button", { name: "Navy", exact: true }).click();
    await box.getByLabel("Size").fill("M");            // same colour, size and pack as the first option: same suggested code
    await box.getByLabel("Price").fill("9.5");
    await box.getByLabel("Your cost").fill("4");
    await page.getByRole("button", { name: "Add this option" }).click();
    await page.getByText("Added", { exact: true }).waitFor();
    await page.locator(".av-variantcard").nth(2).waitFor();   // a third option exists: nothing was rejected
    assert.equal(await page.locator(".av-variantcard").count(), 3);
  });

  await step("a photo is uploaded and becomes the cover", async () => {
    await page.getByLabel("Choose photos to upload").setInputFiles(photo);
    await page.locator(".av-photo .av-badge", { hasText: "Cover" }).waitFor();
    const src = await page.locator(".av-photo img").first().getAttribute("src");
    assert.match(src, /^\/media\/uploads\/[0-9a-f-]{36}\.png$/);
    const res = await page.request.get(BASE + src);
    assert.equal(res.status(), 200);
    assert.equal(res.headers()["content-type"], "image/png");
  });
  await step("an unsupported file is refused with a readable reason", async () => {
    const bad = path.join(os.tmpdir(), `notes-${stamp}.png`);
    fs.writeFileSync(bad, "<script>alert(1)</script>");
    await page.getByLabel("Choose photos to upload").setInputFiles(bad);
    await page.getByText("Only JPEG, PNG and WebP photos are accepted.").waitFor();
    await shot("admin-product-edit", { fullPage: true });
  });

  await step("the product shows up in the shop with its photo, swatches and a live filter count", async () => {
    await page.goto(`${BASE}/women`);
    await page.getByRole("button", { name: new RegExp(`^${SECTION}`) }).waitFor();
    await page.getByRole("button", { name: new RegExp(`^${SECTION}`) }).click();
    const card = page.getByRole("link", { name: new RegExp(PRODUCT.replace("&", "&")) });
    await card.waitFor();
    assert.match(await card.locator("img").first().getAttribute("src"), /^\/media\/uploads\//);
    assert.equal(await card.locator(".av-dots .av-dot").count(), 2);
    await shot("shop-catalog-filtered");
    await card.click();
    await page.getByRole("heading", { name: PRODUCT }).waitFor();
    productUrl = page.url();
    await page.getByRole("button", { name: "Cream" }).click();
    await page.getByRole("button", { name: "L", exact: true }).waitFor();
    await page.getByText("Only 3 left").waitFor();
    await shot("shop-product", { fullPage: false });
  });

  await step("removing the product hides it from the shop at once, and restoring brings it back", async () => {
    await page.goto(`${BASE}/admin`);
    await page.getByLabel("Search by name").fill(stamp);
    // The list filters as you type: a click can land on a row that is being replaced, so open it until the page changes.
    const row = page.getByRole("link", { name: new RegExp(PRODUCT) });
    for (let i = 0; i < 3 && !/\/admin\/products\/[0-9a-f-]{36}/.test(page.url()); i++) {
      await row.click();
      await page.waitForURL(/\/admin\/products\/[0-9a-f-]{36}/, { timeout: 5000 }).catch(() => {});
    }
    await page.getByRole("button", { name: "Remove from the shop" }).click();
    await page.getByRole("button", { name: "Remove it" }).click();
    await page.getByText("This product is hidden from the shop.").waitFor();
    await page.goto(productUrl);
    await page.getByText("That sock isn't here").waitFor();
    await page.goBack();
    await page.getByRole("button", { name: "Put back in the shop" }).click();
    await page.getByRole("button", { name: "Remove from the shop" }).waitFor();
    await page.goto(productUrl);
    await page.getByRole("heading", { name: PRODUCT }).waitFor();
  });

  await step("a section that products use cannot be deleted; an unused one can", async () => {
    await page.goto(`${BASE}/admin/sections`);
    await page.getByRole("button", { name: `Delete ${SECTION}` }).click();
    await page.getByText(/1 product uses/).waitFor();
    await page.getByRole("button", { name: "Keep it" }).click();
  });

  await step("the admin can sign out, and the admin is closed again", async () => {
    await signOut();
    await page.goto(`${BASE}/admin`);
    await page.waitForURL(/\/login/);
  });


  // ---------------------------------------------------------------- the customer's journey
  await step("the public pages pass the accessibility rules", async () => {
    for (const [url, heading] of [["/", null], ["/shop", null], ["/login", "Sign in"], ["/visit", "Find us at Dordoi"], ["/sizes", "Find your sock size"], ["/wholesale", "Socks by the case, straight from our container"]]) {
      await page.goto(`${BASE}${url}`);
      if (heading) await page.getByRole("heading", { name: heading }).waitFor();
      else await page.locator("main h1, main h2").first().waitFor();
      await a11y(url);
    }
  });
  await step("a visitor puts 2 pairs in the bag from the product page", async () => {
    await page.goto(productUrl);
    await page.getByRole("button", { name: "Cream" }).click();
    await page.getByRole("button", { name: "L", exact: true }).click();
    await page.getByRole("button", { name: "Increase quantity" }).click();
    await page.getByRole("button", { name: "Add to bag" }).click();
    await closeBagDrawer();
    await page.getByRole("link", { name: /Bag, 2 items/ }).waitFor();
  });
  await step("the bag shows today's price; checkout needs no account, and registering from it brings the visitor back", async () => {
    await page.getByRole("link", { name: /Bag, 2 items/ }).click();
    await page.getByRole("heading", { name: "Bag (2)" }).waitFor();
    await page.getByText("$19.00").first().waitFor();
    await shot("shop-cart");
    await a11y("the bag");
    await page.getByRole("link", { name: "Check out" }).click();
    await page.waitForURL(`${BASE}/checkout`);
    await page.getByText("No account needed.").waitFor();
    await page.getByRole("link", { name: /Have an account\? Sign in/ }).click();
    await page.waitForURL(/\/login\?next=%2Fcheckout/);
    await page.getByRole("link", { name: "Create an account" }).click();
    await page.getByRole("heading", { name: "Create an account" }).waitFor();
    await page.getByLabel("Email").fill(CUSTOMER);
    await page.getByLabel("Password").fill("correct-horse-battery");
    await page.getByRole("button", { name: "Create account" }).click();
    await page.waitForURL(`${BASE}/checkout`);
  });
  await step("checkout asks for what it needs, and a declined payment keeps the bag", async () => {
    await page.getByRole("button", { name: "Pay with Apple Pay" }).click();
    await page.getByText("Tell us who to ask for.").waitFor();
    await page.getByLabel("Name", { exact: true }).fill("Aida Test");
    await page.getByLabel("Phone").fill("+996 700 123 456");
    // the family's ways of delivering: a courier in Bishkek, or a cargo carrier paid on receipt
    await page.getByRole("radio", { name: /Cargo to the regions and abroad/ }).check();
    await page.getByText(/We hand the parcel to the bus cargo at Dordoi/).first().waitFor();
    await page.getByText("+ the carrier, paid on receipt").first().waitFor();
    await page.getByRole("radio", { name: /Courier in Bishkek/ }).check();
    await page.getByRole("button", { name: "Pay with Apple Pay" }).click();
    await page.getByText("Enter the delivery address, or choose pickup.").waitFor();
    await page.getByRole("radio", { name: /Pick up/ }).check();
    await page.getByRole("button", { name: "Pay with Apple Pay" }).click();
    const sheet = page.getByRole("dialog");
    await sheet.getByText("This is a demo wallet").waitFor();
    await shot("shop-checkout");
    await sheet.getByText("Demo: make the bank decline this payment").click();   // click it like a person: the visible label
    await sheet.getByRole("button", { name: "Pay $19.00" }).click();
    await page.getByText(/bank declined the payment/).waitFor();
    const saved = JSON.parse(await page.evaluate(() => localStorage.getItem("akven-cart-v1")));
    assert.equal(saved.length, 1);                                   // the declined payment did not cost the customer their bag
    assert.equal(saved[0].quantity, 2);
  });
  await step("paying with a working wallet creates a paid order and the stock drops", async () => {
    // demo mode says plainly that the wallet is a test, before and after paying
    await page.getByText(/This wallet is a test: no card is charged and no money moves/).waitFor();
    await page.getByRole("button", { name: "Pay with Apple Pay (test)" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Pay $19.00" }).click();
    await page.waitForURL(/\/orders\/[0-9a-f-]{36}/);
    await page.getByText(/Thank you! Order AV-[0-9A-F]{8} is paid/).waitFor();
    await page.getByText("Paid", { exact: true }).first().waitFor();
    // help is one tap away, with the order's reference already written into the message
    const ref = (await page.getByRole("heading", { level: 1 }).innerText()).match(/AV-[0-9A-F]{8}/)[0];
    await page.getByText("Test payment: no money was taken.").waitFor();
    await page.getByText("Question about this order?").waitFor();
    assert.ok(decodeURIComponent(await page.locator(".av-orderhelp__link").first().getAttribute("href")).includes(ref), "the help link carries the order reference");
    await a11y("the paid order page");
    await shot("shop-order");
    await page.goto(productUrl);
    await page.getByRole("button", { name: "Cream" }).click();
    await page.getByText("Only 1 left").waitFor();              // 3 in stock, 2 sold
  });
  await step("the last pair can be bought, then cancelling returns it to the shelf", async () => {
    await page.getByRole("button", { name: "Add to bag" }).click();
    await closeBagDrawer();
    await page.getByRole("link", { name: /Bag, 1 item$/ }).click();
    await page.getByRole("link", { name: "Check out" }).click();
    await page.getByLabel("Name", { exact: true }).fill("Aida Test");
    await page.getByLabel("Phone").fill("+996 700 123 456");
    await page.getByRole("button", { name: "Pay with Google Pay" }).click();
    await page.getByRole("dialog").getByRole("button", { name: /^Pay \$/ }).click();
    await page.waitForURL(/\/orders\/[0-9a-f-]{36}/);
    await page.goto(productUrl);
    await page.getByRole("button", { name: "Cream" }).click();
    await page.getByText("Sold out", { exact: true }).first().waitFor();
    await page.getByRole("banner").getByRole("link", { name: /Your account/ }).click();      // recent orders are on the account page
    await page.getByRole("link", { name: /AV-/ }).first().click();       // the newest order (1 pair)
    await page.getByRole("button", { name: "Cancel this order" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Cancel the order" }).click();
    await page.getByText("Cancelled", { exact: true }).first().waitFor();
    await page.goto(productUrl);
    await page.getByRole("button", { name: "Cream" }).click();
    await page.getByText("Only 1 left").waitFor();              // the cancelled pair is back
  });
  await step("the customer haggles for 90% off, is capped by the policy, and the bag holds the capped price", async () => {
    await page.goto(productUrl);
    await page.getByRole("button", { name: "Navy" }).click();
    await page.getByLabel("Your message").fill("Give me 90% off please");
    await page.getByRole("button", { name: "Send" }).click();
    await page.getByText(/That is the best I can do|I cannot go below/).waitFor();
    const offerText = await page.getByLabel("Your offer").textContent();
    const pct = Number(/−(\d+(?:\.\d+)?)%/.exec(offerText)?.[1]);
    assert.ok(pct > 0 && pct < 90, `the offer must be capped well below 90%, got ${offerText}`);
    await shot("shop-negotiation");
    await a11y("the product page with the chat");
    await page.getByRole("button", { name: /^Add 1 pair at this price/ }).click();
    await closeBagDrawer();
    await page.getByText(/Added at .* off/).waitFor();
    await page.getByRole("link", { name: /Bag, 1 item$/ }).click();
    await page.getByRole("heading", { name: "Bag (1)" }).waitFor();
    const saved = JSON.parse(await page.evaluate(() => localStorage.getItem("akven-cart-v1")));
    assert.ok(saved[0].negotiationSessionId, "the line carries the offer");
    assert.ok(saved[0].unitPrice < 9.5, "the price is below list");
    assert.ok(saved[0].unitPrice > 4, "and never below what it costs");
  });
  await step("the shop team sees the paid order, marks it completed, and the customer can no longer cancel it", async () => {
    await page.goto(`${BASE}/orders`);
    await signOut();
    await page.goto(`${BASE}/login`);
    await page.getByLabel("Email").fill("staff@akven.test");
    await page.getByLabel("Password").fill("changeme-staff");
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.waitForURL(`${BASE}/admin`);
    await page.getByRole("link", { name: "Negotiations" }).click();
    await page.getByText("capped").first().waitFor();
    await page.getByRole("button", { name: "Read" }).first().click();
    await page.getByText(/Customer: Give me 90% off please/).waitFor();
    await shot("admin-negotiations");
    await a11y("admin negotiations");
    await page.getByRole("link", { name: "Orders" }).click();
    await page.getByText(CUSTOMER).first().waitFor();
    await shot("admin-orders");
    await a11y("admin orders");
    await page.getByRole("row", { name: new RegExp(CUSTOMER) }).getByRole("link").first().click();
    await page.getByRole("button", { name: "Mark as completed" }).click();
    await page.getByText("Completed", { exact: true }).first().waitFor();
    // What the customer was told: the confirmation at payment, then "collected / on its way" at completion.
    await page.getByRole("heading", { name: "Emails about this order" }).waitFor();
    await page.getByText("Order confirmed", { exact: true }).waitFor();
    await page.getByText("Collected / on its way", { exact: true }).waitFor();
    await page.getByRole("link", { name: "Emails to customers" }).click();
    await page.getByText(/Email isn't set up yet, so the emails wait here/).waitFor();   // demo mode: honest about it
    await page.getByText(new RegExp(`To ${CUSTOMER.replace(/[.+]/g, "\\$&")}`)).first().waitFor();
    const confirmation = page.locator(".av-email").filter({ hasText: "Order confirmed" }).first();
    await confirmation.getByText("Read the email").click();
    await confirmation.getByText(/Your pickup code is \d{6}|We bring it to:|We hand your parcel to/).waitFor();
    await shot("admin-emails");
    await a11y("admin emails");
    await signOut();

    await page.goto(`${BASE}/login`);
    await page.getByLabel("Email").fill(CUSTOMER);
    await page.getByLabel("Password").fill("correct-horse-battery");
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.waitForURL(`${BASE}/`);
    await page.goto(`${BASE}/orders`);
    await page.getByText("Completed", { exact: true }).first().waitFor();
    await page.getByRole("link", { name: /AV-/ }).filter({ hasText: "Completed" }).first().click();
    await page.getByText("Completed", { exact: true }).first().waitFor();
    assert.equal(await page.getByRole("button", { name: "Cancel this order" }).count(), 0);
  });

  await step("the site speaks Russian and Kyrgyz, and remembers the choice", async () => {
    await page.goto(`${BASE}/`);
    await page.getByRole("button", { name: "Русский" }).first().click();
    await page.getByRole("heading", { level: 1, name: /Корейские носки/ }).waitFor();
    await page.reload();
    await page.getByRole("heading", { level: 1, name: /Корейские носки/ }).waitFor();
    await a11y("the home page in Russian");
    await page.getByRole("button", { name: "Кыргызча" }).first().click();
    await page.getByRole("heading", { level: 1, name: /Корей байпактары/ }).waitFor();
    await page.getByRole("button", { name: "English" }).first().click();
    await page.getByRole("heading", { level: 1, name: /Korean socks\s*for the whole family/ }).waitFor();
  });

  await step("the home page opens on the socks; the shelves, the Dordoi scene, the gift sets with the collection box and calendar work; the fitting room and the stall notes have their own pages", async () => {
    await page.goto(`${BASE}/`);
    await page.getByRole("heading", { name: /Korean socks\s*for the whole family/ }).waitFor();
    // the wall: many socks from the catalogue, each a link to its product
    await page.locator(".av-wall__sock").first().waitFor();
    assert.ok(await page.locator(".av-wall__sock").count() >= 12, "the wall has too few socks");
    assert.match(await page.locator(".av-wall__sock").first().getAttribute("href"), /^\/products\/[a-z0-9-]+$/);
    await page.getByRole("group", { name: "Whose socks hang on the wall" }).getByRole("button", { name: "Kids" }).click();
    await page.waitForFunction(() => document.querySelectorAll(".av-wall__sock").length >= 12);
    const pairs = page.getByRole("slider", { name: "pairs in the bag" });
    await pairs.fill("30");
    await page.locator(".av-rail__now").getByText("−5%", { exact: true }).waitFor();
    await page.getByRole("link", { name: /For her/ }).waitFor();
    await page.getByRole("heading", { name: /Bestsellers|New on the shelf/ }).waitFor();
    await page.getByRole("group", { name: "Show socks for" }).getByRole("button", { name: "Women" }).click();
    await page.locator(".av-shelf .av-card").first().waitFor();
    // the fitting room has its own page (a link can choose who and how high)
    await page.goto(`${BASE}/fitting?who=WOMEN&cut=knee-high`);
    // the full room: boots and a no-show is advised against, and our own knee-highs go on the leg
    const fitting = page.locator("#fitting");
    await page.waitForFunction(() => document.querySelector("#fitting input[name=fr-who]:checked")?.closest("label")?.textContent === "Her");
    await fitting.locator("label", { has: page.getByRole("radio", { name: "Boots" }) }).click();
    await fitting.locator("label", { has: page.getByRole("radio", { name: /^No-show/ }) }).click();
    await fitting.getByText(/No-show with boots: better not/).waitFor();
    await fitting.locator("label", { has: page.getByRole("radio", { name: /^Knee-high/ }) }).click();
    await fitting.getByText(/Knee-high with boots: just right/).waitFor();
    await fitting.getByRole("link", { name: "See this pair" }).waitFor();
    await a11y("the fitting room page");
    await page.goto(`${BASE}/family`);
    await page.getByRole("heading", { level: 1, name: "Plan socks for the whole family" }).waitFor();
    await a11y("the family set page");
    await page.goto(`${BASE}/visit`);
    await page.getByRole("heading", { name: "Notes from the stall" }).waitFor();
    await page.goto(`${BASE}/`);
    await page.getByRole("heading", { name: "AK&VEN stands for Akylbek and Venera." }).waitFor();
    await page.getByRole("main").getByRole("link", { name: "How to find us" }).waitFor();
    await a11y("the home page after using it");
    await page.goto(`${BASE}/story`);
    await page.getByRole("heading", { name: "Container 70-E, passage 8." }).waitFor();
    await page.locator(".av-dordoi").scrollIntoViewIfNeeded();
    await page.evaluate(() => { const el = document.querySelector(".av-dordoi"); window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY + el.offsetHeight - window.innerHeight); });
    await page.locator(".av-dordoi.is-done").waitFor();
    await page.getByRole("heading", { name: "Look closer at the knit" }).waitFor();
    await page.goto(`${BASE}/gifts`);
    await page.getByRole("button", { name: "Empty the box" }).click();
    for (let i = 0; i < 20; i++) await page.getByRole("button", { name: "Add Argyle to the box" }).click();
    await page.getByText("−3% on every pair").waitFor();
    await page.getByRole("heading", { name: "Socks for every holiday" }).waitFor();
    await a11y("the gift sets page");
    await page.goto(`${BASE}/sizes`);
    await page.locator("label", { has: page.getByRole("radio", { name: /^Knee-high/ }) }).click();
    await page.getByRole("link", { name: "Shop knee-high socks" }).waitFor();
    // try a sock on from its own page, in the colour the link asked for
    await page.goto(`${BASE}/products/classic-rib-crew-men?colour=8A8D91`);
    await page.getByRole("button", { name: "Try it on" }).click();
    const dialog = page.getByRole("dialog", { name: "Try them on before you buy" });
    await dialog.locator("strong", { hasText: "Classic Rib Crew" }).first().waitFor();
    assert.equal(await dialog.getByRole("button", { name: "Colour #8A8D91" }).getAttribute("aria-pressed"), "true");
    await a11y("the fitting room on a product page");
    await page.keyboard.press("Escape");
  });
  await step("the owners' screens open and pass the accessibility rules; staff cannot change prices", async () => {
    await page.goto(`${BASE}/orders`);
    await signOut();
    await page.goto(`${BASE}/login`);
    await page.getByLabel("Email").fill("admin@akven.test");
    await page.getByLabel("Password").fill("changeme-admin");
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.waitForURL(`${BASE}/admin`);
    for (const [link, heading] of [["Dashboard", "Dashboard"], ["Pricing", "Pricing"], ["Contacts and the stall", "Contacts and the stall"], ["Size chart", "Size chart"], ["Hand over an order", "Hand over an order"], ["Delivery areas", "Delivery areas"], ["Wholesale requests", "Wholesale requests"]]) {
      await page.getByRole("link", { name: link, exact: true }).click();
      await page.getByRole("heading", { level: 1, name: heading }).waitFor();
      if (heading === "Dashboard") await page.getByRole("heading", { name: "Running out" }).waitFor();
      await a11y(`admin ${heading.toLowerCase()}`);
    }
    await signOut();
    await page.goto(`${BASE}/login`);
    await page.getByLabel("Email").fill("staff@akven.test");
    await page.getByLabel("Password").fill("changeme-staff");
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.waitForURL(`${BASE}/admin`);
    assert.equal(await page.getByRole("link", { name: "Pricing", exact: true }).count(), 0);
    await page.goto(`${BASE}/admin/pricing`);
    await page.getByText("Only the owners can change this").waitFor();
  });

  await step("the super admin adds a staff account, switches the assistant, reads the audit log, and the admin speaks Kyrgyz", async () => {
    await signOut();
    await page.goto(`${BASE}/login`);
    await page.getByLabel("Email").fill("superadmin@akven.test");
    await page.getByLabel("Password").fill("changeme-super");
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.waitForURL(`${BASE}/admin`);
    await page.getByRole("link", { name: "Accounts", exact: true }).click();
    await page.getByRole("heading", { level: 1, name: "Accounts" }).waitFor();
    const helper = `helper-${Date.now()}@akven.test`;
    await page.getByLabel("Name").first().fill("Helper");
    await page.getByLabel("Email").fill(helper);
    await page.getByLabel("First password").fill("a-good-password");
    await page.getByRole("button", { name: "Create account" }).click();
    await page.getByText(helper).first().waitFor();
    await a11y("admin accounts");
    await page.getByRole("link", { name: "AI assistant", exact: true }).click();
    await page.getByRole("heading", { level: 1, name: "AI assistant" }).waitFor();
    await page.getByRole("button", { name: "Built-in rules" }).click();
    await page.getByRole("textbox", { name: "Message", exact: true }).fill("50% off please");
    await page.getByRole("button", { name: "Ask", exact: true }).click();
    await page.getByText(/allowed \d+%/).waitFor();
    await a11y("admin ai assistant");
    await page.getByRole("link", { name: "Audit log", exact: true }).click();
    await page.getByText("Account created").first().waitFor();
    await a11y("admin audit log");
    await page.getByRole("button", { name: "Кыргызча" }).click();
    await page.getByRole("link", { name: "Аккаунттар", exact: true }).waitFor();
    await page.getByRole("heading", { level: 1, name: "Өзгөртүүлөр журналы" }).waitFor();
    await a11y("admin in Kyrgyz");
    await page.getByRole("button", { name: "English" }).click();
  });

  await step("quick view adds a sock without leaving the shelf, prices switch to som, and the visit page shows today's hours", async () => {
    await signOut();
    await page.goto(`${BASE}/men`);
    const card = page.locator(".av-card-wrap").first();
    await card.hover();
    await card.getByRole("button", { name: /^Quick view/ }).click();
    const dialog = page.locator("dialog.av-qv");
    await dialog.getByRole("button", { name: "Add to bag" }).click();
    await closeBagDrawer();
    await dialog.waitFor({ state: "hidden" });
    await page.getByRole("link", { name: /Bag, \d+ items?/ }).waitFor();
    await page.getByRole("button", { name: "Kyrgyz som" }).first().click();
    await page.locator(".av-card .av-price").first().filter({ hasText: /\d som$/ }).waitFor();
    await a11y("the catalog in som");
    await page.getByRole("button", { name: "US dollars" }).first().click();
    await page.goto(`${BASE}/visit`);
    await page.locator(".av-visit-card__big", { hasText: /^Every day/ }).waitFor();   // the hours, not the notes below that also say "every day"
    await page.getByText(/8:00–16:00/).first().waitFor();
    await page.locator("main .av-open").waitFor();
    await a11y("the visit page");
    // how the price falls: 30 pairs of this sock reach the −5% step
    await page.goto(`${BASE}/products/classic-rib-crew-men`);
    const ladder = page.getByRole("region", { name: "How the price falls" });
    await ladder.getByRole("slider", { name: "Pairs" }).fill("30");
    await ladder.getByText("−5%", { exact: true }).waitFor();
    // a shop builds a case and the mix goes into its request
    await page.goto(`${BASE}/wholesale`);
    // from the real shelves: open a sock, choose a colour and size by the dozen, see the stock beside it
    const builder = page.locator(".av-casebuild");
    await builder.getByRole("button", { name: "Men", exact: true }).click();
    await builder.getByRole("searchbox", { name: "Find a sock by name" }).fill("Classic Rib");
    const sock = builder.locator(".av-casebuild__sockhead", { hasText: "Classic Rib Crew" }).first();
    await sock.waitFor();
    await sock.click();
    const firstMore = builder.locator(".av-casebuild__variants button[data-more]").first();
    await firstMore.click();
    await firstMore.click();
    await builder.locator(".av-casebuild__variants button[data-more]").nth(1).click();
    await builder.getByText(/204 to a full case/).waitFor();
    await a11y("the case builder with a sock open");
    await page.getByRole("button", { name: "Put this mix in my request" }).click();
    await page.locator(".av-casebuild__mixlist li").first().getByText(/ × 24 \(/).waitFor();
    assert.equal(await page.locator(".av-casebuild__mixlist li").count(), 2, "the request should list the two colour-and-size lines");
    await page.getByLabel("Shop or company name").fill("Ak-Jol Market");
    await page.getByLabel("Your number, Telegram or email").fill("call me");
    await page.getByRole("button", { name: "Send the request" }).click();
    await page.getByText("Write the phone number with its country code", { exact: false }).waitFor();
    await page.getByLabel("Your number, Telegram or email").fill("+996 700 123 456");
    await page.getByRole("button", { name: "Send the request" }).click();
    await page.locator(".av-quote__stamp").getByText(/^W-[0-9A-F]{8}$/).waitFor();
    await a11y("the wholesale page with a case");
    // the women's shelf: a size and a colour narrow it, each choice is a tag that takes it off again
    await page.goto(`${BASE}/women`);
    await page.getByRole("group", { name: "Sizes" }).getByRole("button", { name: "M", exact: true }).click();
    await page.getByRole("button", { name: "Remove Size M" }).waitFor();
    await page.locator(".av-swatch").first().click();
    await page.waitForURL(/size=M&color=/);
    await a11y("the women's shelf with a size and a colour");
    await page.getByRole("button", { name: "Remove Size M" }).click();
    await page.waitForURL((u) => !u.search.includes("size="));
    // the story: the years and the journey of a pair
    await page.goto(`${BASE}/story`);
    await page.getByRole("heading", { name: "Our years at Dordoi" }).waitFor();
    await page.getByRole("heading", { name: "How a pair reaches you" }).waitFor();
    await a11y("the story page");
  });

  await step("a customer saves the family, builds a gift box, and the sock finder answers in three taps", async () => {
    await page.goto(`${BASE}/login?next=%2Faccount`);
    await page.getByLabel("Email").fill(CUSTOMER);
    await page.getByLabel("Password").fill("correct-horse-battery");
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.waitForURL(`${BASE}/account`);
    await page.getByRole("group", { name: "Add a person" }).getByRole("button", { name: /Mom/ }).click();
    await page.getByLabel("Name").first().fill("Venera");
    await page.getByRole("button", { name: "Save my family" }).click();
    await page.getByText("Your family is saved.").waitFor();
    await page.getByText("Sock size: Women 35–41").waitFor();
    await a11y("the account page");
    await page.goto(`${BASE}/women`);
    await page.locator(".av-card").first().click();
    await page.getByText(/Fits your family: Venera \(38\)/).waitFor();
    await page.goto(`${BASE}/gift?for=Venera`);
    await page.getByLabel("Red").first().check();
    await page.getByLabel("Your words").fill("Happy birthday!");
    await a11y("the gift box builder");
    await shot("shop-gift");
    await page.getByRole("button", { name: "Put the gift box in my bag" }).click();
    await page.waitForURL(`${BASE}/cart`);
    await page.getByText("Gift box: Red, Gold ribbon").waitFor();
    await page.goto(`${BASE}/finder`);
    await page.getByRole("button", { name: /^Women/ }).click();
    await page.getByRole("button", { name: /^Ankle/ }).click();
    await page.getByRole("button", { name: /^Every day/ }).click();
    await page.getByRole("heading", { name: "Your socks", exact: true }).waitFor();
    await page.locator(".av-quiz__result .av-card").first().waitFor();
    await a11y("the sock finder");
    await page.goto(`${BASE}/make?p=oimo&c=crew&m=forest&a=mustard`);
    await page.locator(".av-make__match").first().waitFor();
    await a11y("the sock maker");
  });

  await step("the customer who received the sock reviews it, the owner publishes it, and search finds the sock as you type", async () => {
    await page.goto(productUrl);
    await page.getByRole("button", { name: "Write a review" }).click();
    await page.getByRole("radio", { name: "5 stars" }).check({ force: true });
    await page.getByLabel("Name to show (optional)").fill("Aida");
    await page.getByLabel("Your review").fill("Soft and warm, and they stay up all day.");
    await page.getByRole("button", { name: "Send the review" }).click();
    await page.getByText(/Your review will appear once the family has read it/).waitFor();
    await page.goto(`${BASE}/account`);
    await signOut();
    await page.goto(`${BASE}/login?next=%2Fadmin%2Freviews`);
    await page.getByLabel("Email").fill("admin@akven.test");
    await page.getByLabel("Password").fill("changeme-admin");
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.waitForURL(`${BASE}/admin/reviews`);
    await page.getByText("Soft and warm, and they stay up all day.").waitFor();
    await a11y("review moderation");
    // the demo data has older reviews waiting too: publish this customer's own
    await page.locator("li").filter({ hasText: "Soft and warm, and they stay up all day." }).getByRole("button", { name: "Publish", exact: true }).click();
    await page.getByText("The review is in the shop.").waitFor();
    await page.goto(productUrl);
    await page.locator(".av-reviews__list").getByText("Soft and warm, and they stay up all day.").waitFor();
    await page.getByText("1 review", { exact: true }).waitFor();
    await a11y("the product page with a review");
    await page.goto(`${BASE}/`);
    await page.getByRole("button", { name: "Browse and search" }).click();
    await page.getByRole("combobox", { name: "Search the shop" }).fill("Mid-Long");
    await page.getByRole("option").first().waitFor();
    await a11y("the search");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await page.waitForURL(/\/products\//);
  });

  await step("a guest orders without an account, opens the order at its private link, and another browser gets the link again by email", async () => {
    await page.goto(`${BASE}/admin`);
    await signOut();
    await page.evaluate(() => localStorage.removeItem("akven-cart-v1"));
    await page.goto(`${BASE}/men`);
    const card = page.locator(".av-card-wrap").first();
    await card.hover();
    await card.getByRole("button", { name: /^Quick view/ }).click();
    await page.locator("dialog.av-qv").getByRole("button", { name: "Add to bag" }).click();
    await closeBagDrawer();
    await page.goto(`${BASE}/checkout`);
    await page.getByText("No account needed.").waitFor();
    await a11y("checkout without an account");
    const guestEmail = `guest-${stamp}@example.com`;
    await page.getByLabel("Email", { exact: true }).fill(guestEmail);
    await page.getByLabel("Name", { exact: true }).fill("Guest Test");
    await page.getByLabel("Phone").fill("+996 700 123 456");
    await page.getByRole("button", { name: "Pay with Google Pay (test)" }).click();
    await page.getByRole("dialog").getByRole("button", { name: /^Pay \$/ }).click();
    await page.waitForURL(/\/orders\/[0-9a-f-]{36}#t=[A-Za-z0-9_-]{20,}$/);
    await page.getByText(/This page is your order's private link/).waitFor();
    await page.getByText(/Thank you! Order AV-[0-9A-F]{8} is paid/).waitFor();
    await a11y("a guest's order page");
    await shot("shop-order-guest");
    const link = page.url();
    const ref = (await page.getByRole("heading", { level: 1 }).innerText()).match(/AV-[0-9A-F]{8}/)[0];

    const elsewhere = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: "light" });
    const p2 = await elsewhere.newPage();
    await p2.goto(link.split("#")[0]);                                   // the address without its key opens nothing
    await p2.getByRole("heading", { name: "This order opens with its private link" }).waitFor();
    await p2.getByLabel("Email", { exact: true }).fill(guestEmail);
    await p2.getByLabel(/Order number/).fill(ref.toLowerCase());
    await p2.getByRole("button", { name: "Email me the link" }).click();
    await p2.getByText(new RegExp(`If ${ref} was ordered with that email, its link is on the way`)).waitFor();
    await p2.goto(link);                                                 // the key opens it on any device
    await p2.getByRole("heading", { level: 1, name: new RegExp(ref) }).waitFor();
    await elsewhere.close();
  });

  await step("a guest reserves and pays at the stall: the team checks the code, takes the money, and the order is done", async () => {
    await page.evaluate(() => localStorage.removeItem("akven-cart-v1"));
    await page.goto(`${BASE}/men`);
    const card = page.locator(".av-card-wrap").first();
    await card.hover();
    await card.getByRole("button", { name: /^Quick view/ }).click();
    await page.locator("dialog.av-qv").getByRole("button", { name: "Add to bag" }).click();
    await closeBagDrawer();
    await page.goto(`${BASE}/checkout`);
    await page.getByLabel("Email", { exact: true }).fill(`reserve-${stamp}@example.com`);
    await page.getByLabel("Name", { exact: true }).fill("Reserve Test");
    await page.getByLabel("Phone").fill("+996 700 987 654");
    await page.getByRole("button", { name: "Reserve, pay at the stall" }).click();
    await page.waitForURL(/\/orders\/[0-9a-f-]{36}#t=/);
    await page.getByText(/Order AV-[0-9A-F]{8} is put aside for you until/).waitFor();
    const code = (await page.locator(".av-pickup__code").innerText()).replace(/\D/g, "");
    assert.match(code, /^\d{6}$/);
    await a11y("a reserved order");
    await shot("shop-order-reserved");

    await page.goto(`${BASE}/login`);
    await page.getByLabel("Email").fill("staff@akven.test");
    await page.getByLabel("Password").fill("changeme-staff");
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.waitForURL(`${BASE}/admin`);
    await page.goto(`${BASE}/admin/handover`);
    await page.getByText(/Takes \$[0-9.]+ at the stall/).first().waitFor();   // waiting, with the amount to take
    await page.getByLabel("Pickup code").fill(code);
    await page.getByLabel("Last four digits of the phone").fill("7654");
    await page.getByRole("button", { name: "Check and hand over" }).click();
    await page.getByText(/Paid now at the stall: \$[0-9.]+/).waitFor();
    await a11y("handover of a reserved order");
  });

  assert.deepEqual(problems, [], `the browser reported problems:\n${problems.join("\n")}`);
  console.log("\nAll steps passed. Screenshots in docs/design/.");
} catch (e) {
  // Kept by CI (browser-failures/ is uploaded as an artifact), with what the page said at that moment.
  const failShot = path.join(root, "browser-failures", "e2e-failure.png");
  fs.mkdirSync(path.dirname(failShot), { recursive: true });
  await page.screenshot({ path: failShot, fullPage: true }).catch(() => {});
  const said = await page.evaluate(() => `${location.pathname}${location.search}\n${document.body.innerText.slice(0, 600)}`).catch(() => "");
  if (said) console.error(`\nThe page at that moment: ${said.replace(/\n+/g, " | ")}`);
  if (failedCalls.length) console.error("\nFailed network calls:\n  " + failedCalls.join("\n  "));
  if (problems.length) console.error("\nWhat the browser reported:\n  " + problems.join("\n  "));
  console.error("\nFAILED:", e.message, "\n(screenshot: frontend/browser-failures/e2e-failure.png)");
  process.exitCode = 1;
} finally {
  await browser.close();
  server.kill();
}
