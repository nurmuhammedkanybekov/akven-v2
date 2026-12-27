# AK&VEN brand and design system

A sock shop, not a brochure. The page is white, the text is dark, there is one typeface, and the socks bring all the
colour. Navy is the brand's dark (buttons, the top bar, the footer, the night at Dordoi) and gold belongs to the logo.
There are no props: no paper, tape, stamps or handwriting. What makes the site ours is the shop itself: the wall of
socks on the first screen, hung by colour as at the stall, and the real address, hours and people behind it.
The living reference is the style-guide page of the frontend (`/styleguide` with `npm run dev`);
screenshots are in [`docs/design/`](design/) and double as thesis figures.

## The mark

**AK&VEN** is Akylbek and Venera's names on one label: **AK** from Akylbek, **VEN** from Venera, and between them a
gold ampersand drawn as a heart, for what they built together. The mark is the family's final choice (the "print-safe joint"
concept, [`design/logo-reference.png`](design/logo-reference.png)): a Roman A whose swept crossbar runs out of the left
foot, arches over the A and becomes the stroke of the V, the two initials joined in one line. A thin gap where the swoop
passes the A's right leg shows which is in front.

The concept came as an AI-generated image with a pixel-traced vector package, whose outlines were stepped like pixels
when enlarged. The mark used here was traced again from the reference image, upscaled eightfold, into smooth curves
(potrace), and lives in `frontend/src/brand/mark.ts` as one even-odd path: crisp from a favicon to a sign, in any single
colour, for labels and stamps. The name AK&VEN is set in Cinzel SemiBold capitals, heavy enough to stand beside the
mark's thick strokes. The ampersand is not a letter from a font but an ornament: **кочкор мүйүз**, the ram's horn of
Kyrgyz felt carpets (shyrdak), the oldest pattern in the country's crafts. Two horns grow from one root and meet below
as a heart, with a small diamond between them and a bud where they join: Akylbek and Venera, one family. One horn is
stroked by a simulated broad-nib pen held at 45 degrees (`scripts/calligraphy.mjs`), thick where the stroke crosses the
nib and a hairline where it runs along it, like the swoop of the mark; the other is its mirror image, so the ornament
is exactly symmetric, and the result is a plain filled shape. The family found the earlier heart ampersand (a heart
whose stroke ran on as the leg of the &) read as two hearts; it, Cinzel's own "&" (too heavy) and the italic "Et" of
Cormorant Garamond stay one switch away in the generator (`AMP_STYLE`). The ornament is gold on the ink and white logos (and
wherever the page sets `--logo-amp`, such as the header), the same gold on the gold logos. The generator also exports
the pen's centreline, so the shop can let the heart **write itself**: in the header on arrival, in the footer, on the
sign-in page and in "Two names" (a mask along the pen's path, still under reduced motion). In the one-line
logo the mark stands on the same baseline as the letters. The tagline "PREMIUM SOCKS" is in Onest. Both are converted
to outlines, so **the logo needs no font anywhere**. To change the mark, edit `mark.ts`
and run `npm run logo`, `npm run icons` and `npm run art`. Before printing labels or registering the mark, a designer
should check the joins at real size, and the mark should be searched in Kyrgyzpatent and WIPO's Global Brand Database.

## Colour

| Token | Light | Dark | Used for |
|---|---|---|---|
| `--paper` / `--surface` / `--surface-2` | white, white, light grey `#F4F4F2` | deep navy family | page, cards, tinted blocks |
| `--text` | near black `#1F2126` | warm cream | running text |
| `--ink`, `--ink-2`, `--ink-3` | navy ink `#121A2C`, slate greys | cream, warm greys | primary buttons, selected states, secondary text |
| `--pic` | light grey `#F1F1EF` | light grey | the ground under product pictures, the same in both themes so the socks keep their colours |
| `--accent` | gold `#CBA862` | `#D4B373` | the logo's heart, small accents on navy |
| `--accent-ink` | slate `#4A4E58` | warm grey | small labels |
| `--black`, `--black-deep`, `--on-black` | navy `#16223D`, `#0F1930`, cream | same | the top bar, hero, wholesale and route panels and footer, navy in both themes |
| `--warning` | amber | light amber | "only a few left" |
| `--ai` | lilac-purple | light lilac | the negotiator's proposal |
| `--validated` | green | light green | the policy-checked price, the only one that counts |

Every text and background pair is checked against WCAG AA by `frontend/src/test/contrast.test.ts` in both themes.
Changing a colour is done in `src/styles/tokens.css` only.

## Type

One face for everything: **Onest**, with Latin, Cyrillic and Cyrillic Extended, so Russian and Kyrgyz (ң ө ү) look the
same as English. Headings are bold and close-set, text is regular, prices use tabular figures. It is self-hosted, and
the family is a token (`--font-display`, `--font-sans`), so it can change in one place. Earlier versions had a serif for
headings and a handwriting face for labels; together with a small gold label over every heading they made the shop look
like a template, so they are gone. A label stays only where it says something ("Men · Classic · Crew").

## The product pictures

Until real photographs exist, 3D renders stand in for them. Every sock is modelled from its own data and lit like a
product on a table (`frontend/scripts/render3d`, with its own README). The pattern is wrapped around the model one
stitch at a time, from the same drawing (`src/brand/sockDrawing.ts`) that the fitting room uses to put a sock on the
leg: five cuts, forty-one patterns, and extras such as toes, a grip sole, brushed yarn, ears and pompoms. Every product
has two pictures: the pair (or the open gift box) and a close-up, which shows when a card is hovered. The 196 socks also
have a third one, hanging by the cuff, for the wall (`public/media/wall`). Picture addresses
are data in the database, so photographs replace the renders one by one.

## The home page

Products first, then who is behind them and where (`src/styles/front.css`).

| Section | What it shows |
|---|---|
| The first screen | The stall's wall: two rows of socks from the live catalogue, hanging from the header and sorted by colour. Each sock is a link to its product, and the line below names the one you point at. In stock only, taken in turn from men, women and kids, each design once, at most a third of them white, grey or black (`SockWall.tsx`). On a phone the wall slides under the finger. Below it the headline, two sentences and one button. The socks swing when the pointer brushes past them, and the wall can be hung again with only men's, women's or kids' socks |
| Make up a sock | A search done by hand (`src/shop/make`, also on its own page `/make`). The visitor picks one of 20 patterns, two of 16 yarns and a height; the sock is knitted again in front of them, row by row, and the shop answers with the four closest socks in stock. The section takes a breath of the chosen colour. It is not an order form, and the text says that the shop does not knit to order. The colours are put on in WebGL over an undyed 3D render; without WebGL the drawn sock is shown |
| Who are they for? | Four pictures: men, women, kids, gift sets, with nothing on them |
| Bestsellers | Ranked by pairs in paid orders (`/api/catalog/bestsellers`). Until four socks have really sold, the section is called "New on the shelf" and shows the newest, so nothing is called a bestseller that is not one |
| The more pairs | A slider fills a rail with socks while the price of every pair falls at the shop's own steps (`PairRail.tsx`) |
| What families say | Three approved reviews; in demo mode a line says they are examples |
| The family and the stall | Two sentences about the family; the container, whether it is open now, and the way there |
| Shops and companies | Wholesale by the case, and gift boxes for teams |

**Gift sets** (`/gifts`) gathers the ready-made boxes, the gift box builder, the holiday calendar and the collection
box (tap socks in and watch the price step). **The fitting room** (`/fitting`) draws the shop's own socks on a leg with the
chosen shoes, rates each height for them and gives the sock size. **Our story** (`/story`) has the two names, the Dordoi scene and the
family's facts. The fitting room is also on the size guide and on every product page, the way to the stall on the visit page.

## Motion

Little, and only where it says something: the socks on the wall swing when you brush past them and settle again; a made-up sock is knitted from cuff to toe; a card shows its close-up; a
picture flies into the bag when a sock is added; in the fitting room the sock is pulled up the leg; on the story page AK
and VEN meet, a sock walks the route of a pair, and the Dordoi scene plays with the scroll; the gift box opens. Motion
never fades text, so it keeps full contrast at every moment, and all of it stops for visitors who ask for less motion.

## Regenerating assets (from `frontend/`)

| Command | Produces |
|---|---|
| `npm run logo` | `public/brand/*.svg` and `src/brand/logo.generated.ts` from `src/brand/mark.ts`, Cinzel and Onest outlines and the pen-drawn heart (`scripts/calligraphy.mjs`) |
| `npm run art` | `public/media/products/specs.json`, the drawing behind each sock, which the fitting room uses to put it on the leg; with `--jobs`, the list for the 3D renderer |
| `npm run seed` | the demo seed of the second collection, `backend/.../db/seed/V25__seed_collection_2.sql`, from the same list as its images |
| `npm run icons` | PWA and favicon PNGs in `public/icons/` |
| `npm run screenshots` | the style guide at phone, tablet and laptop widths, light and dark, into `docs/design/` |

## Open questions

- Currency: prices are stored in US dollars and shown in dollars, som or roubles at the owners' exchange rates.
- Real product photography and the photo of the certificate replace the 3D renders when available.
