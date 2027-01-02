# The product pictures

The demo catalogue has no photographs yet, so its pictures are 3D renders: every sock is modelled from its own data
(cut, colours, pattern), knitted stitch by stitch and lit like a product on a table. They are renders, not photographs,
and a real photograph replaces any of them in the admin (Products, Pictures).

| Step | File | What it does |
|---|---|---|
| 1 | `../generate-product-art.mjs --jobs jobs.json` | Lists every picture: which sock, and its cloth (colours and pattern) as a flat drawing from `src/brand/sockDrawing.ts` |
| 2 | `render.py` | Models each kind of sock once (25 kinds: five cuts; plain, ribbed or cable knit; brushed yarn; toes, ears, pompoms) and renders it in white yarn with Blender's Cycles, plus a map of which point of the cloth each pixel shows. Three views: the pair, a close-up, and one sock hanging by its cuff |
| 3 | `scenes.py`, `scenes.json` | The gift boxes with their own socks in them, and the large pair on the story page |
| 4 | `dress.py` | Wraps each product's cloth around the rendered sock, one colour per stitch, and writes WebP files with a transparent ground |

The product page shows a sharp copy of each picture, 1200 px wide with every stitch in it, and it can be opened on the
whole screen. Those come from larger templates (about a minute each) and are written as AVIF, smaller than the WebP
files in spite of four times the pixels:

```bash
python scripts/render3d/render.py /tmp/jobs.json /tmp/large 0/1 --large
python scripts/render3d/scenes.py /tmp/jobs.json /tmp/large 0/1 --large
python scripts/render3d/dress.py /tmp/jobs.json /tmp/large public/media/products/large --large
```

`--wall` writes the hanging socks and `wall.json` with each one's size. The repository keeps only the socks that pages use.

Because the light is rendered once per kind and only the cloth changes, 1,332 pictures need about 100 renders.

```bash
python3.13 -m venv venv && ./venv/bin/pip install bpy==5.2.6 numpy scipy pillow resvg-py   # Blender as a Python package
cd frontend && node scripts/generate-product-art.mjs --jobs /tmp/jobs.json
python scripts/render3d/render.py /tmp/jobs.json /tmp/templates 0/1
python scripts/render3d/scenes.py /tmp/jobs.json /tmp/templates 0/1
python scripts/render3d/dress.py /tmp/jobs.json /tmp/templates public/media/products
python scripts/render3d/dress.py --wall /tmp/jobs.json /tmp/templates public/media/wall   # then move wall.json to src/shop/home/
python scripts/render3d/dress.py --live /tmp/templates public/media/make   # the undyed pairs for "Make up a sock"
python scripts/render3d/dress.py --scenes /tmp/jobs.json /tmp/templates public/media/scenes
```

The first screen has a script of its own, `family.py`: a family of four standing in its socks on a shyrdak, with real
stitches, loose fibres and window light, seen through a camera. It takes 5 to 10 minutes for each of the two framings:

```bash
python scripts/render3d/family.py wide.png 2560 72        # computers
python scripts/render3d/family.py tall.png 1200 72 tall   # phones
python scripts/render3d/family.py mask.png 1440 16 wide mask      # who stands where, for the light on one person
python scripts/render3d/family.py --finish wide.png tall.png mask.png public/media/scenes
```

The shelf on the home page and on Our Story, and the socks by the window, come from `shelf.py`, which borrows the yarn,
the wood and the light from `family.py`. `band.png` is the paper band with the logo; keep it next to the output. The two
cloths on Our Story, a bojagi and a shyrdak, come from `crafts.py`; `shyrdak.png` is the pattern of the felt.

```bash
cp scripts/render3d/band.png .
python scripts/render3d/shelf.py close.png 2560 56 close   # the socks by the window
python scripts/render3d/shelf.py wide.png 2560 56 wide     # the shelf, computers
python scripts/render3d/shelf.py tall.png 1200 56 tall     # the shelf, phones
python scripts/render3d/shelf.py --finish close.png wide.png tall.png public/media/scenes
python scripts/render3d/crafts.py scripts/render3d/shyrdak.png public/media/scenes 900 24   # then delete the two .png files
```

The rest takes about half an hour on four cores. `0/1` is the part to render: `0/2` and `1/2` in two terminals share the work.
Finished templates are skipped, so an interrupted run continues. A new product only needs steps 1 and 4.
