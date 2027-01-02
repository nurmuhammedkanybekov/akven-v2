"""
Composed pictures: every gift box with its own socks in it, and the shop's scenes (the first screen, the shelves).
    python scenes.py jobs.json templates <part>/<parts> [name,name]
Writes the same two passes as render.py; dress.py colours the boxes, scenes() below colours the scenes.
"""
import json, math, os, sys
import numpy as np
import render as R

H = {"no-show": 1.0, "ankle": 1.75, "crew": 2.7, "mid-long": 3.4, "knee-high": 4.75}


def slab(s, w, h, z0, z1, oid, at=(0, 0, 0), rot=0, r=.08, puff=0, seed=3):
    """A flat piece with rounded corners; puff crumples its top like tissue paper."""
    n = 90 if puff else 2
    if puff:
        xs, ys = np.linspace(-w / 2, w / 2, n), np.linspace(-h / 2, h / 2, n); X, Y = np.meshgrid(xs, ys)
        g = R.noise(X.shape, (9, 6), seed); z = z1 + puff * np.abs(g) + puff * .5 * np.abs(R.noise(X.shape, (2.2, 2.2), seed + 1))
        i = np.arange(n * n).reshape(n, n); F = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
        return R.solid(s, np.stack([X, Y, z], -1).reshape(-1, 3), F, oid, (at, (0, 0, math.radians(rot)), (1, 1, 1)), False)
    k = 8; pts = []
    for cx, cy, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        for a in np.radians(np.linspace(a0, a0 + 90, k)): pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    m = len(pts); b = .012; V = [(x, y, z0) for x, y in pts] + [(x, y, z1 - b) for x, y in pts] + [(x * (1 - b / w * 2), y * (1 - b / h * 2), z1) for x, y in pts]
    me = [[i, (i + 1) % m, m + (i + 1) % m, m + i] for i in range(m)] + [[m + i, m + (i + 1) % m, 2 * m + (i + 1) % m, 2 * m + i] for i in range(m)]
    import bpy
    o = R.solid(s, V, me, oid, (at, (0, 0, math.radians(rot)), (1, 1, 1)), False)
    top = bpy.data.meshes.new("t"); top.from_pydata(V, [], me + [list(range(2 * m, 3 * m))]); top.materials.append(o.data.materials[0]); o.data = top
    return o


def box(s, w, h, oid, at=(0, 0), rot=0, depth=.3, t=.07):
    """An open box seen from above: four walls, tissue paper on the floor."""
    a = math.radians(rot); c, d = math.cos(a), math.sin(a); objs = []
    for x, y, ww, hh in ((0, h / 2, w + t, t), (0, -h / 2, w + t, t), (w / 2, 0, t, h), (-w / 2, 0, t, h)):
        objs.append(slab(s, ww, hh, 0, depth, oid, (at[0] + x * c - y * d, at[1] + x * d + y * c, 0), rot, r=.02))
    objs.append(slab(s, w, h, 0, .03, oid + .25, (*at, 0), rot, puff=.014)); return objs


def lay(s, x, i, cx, cy, z, rot, sc):
    """Puts a sock down with the middle of its leg and foot at (cx, cy)."""
    top = R.TOP[x["cut"]]; mx, my = 1.05, -(200 - (200 - top) * 1.14 + 302) / 200
    a = math.radians(rot); ox, oy = mx * sc, my * sc
    return R.add(s, x["cut"], x["relief"], i, i, (cx - (ox * math.cos(a) - oy * math.sin(a)), cy - (ox * math.sin(a) + oy * math.cos(a)), z), rot, sc, x["fluffy"], x["toes"], x["add"])


def gift(j, out, res=(800, 1000), samples=20):
    n = len(j["socks"]); W, HH = 3.35, 3.1
    for v in (1, 2):
        if os.path.exists(f"{out}/box-{j['name']}@{v}.npz"): continue
        s, cam = R.scene(res, samples); step = .5 if n == 3 else .36; socks = []
        for i, x in enumerate(j["socks"]):
            sc = min(1.0, 2.75 / H[x["cut"]]) * (.92 if n == 3 else .88)
            socks += lay(s, x, i + 1, (i - (n - 1) / 2) * step + .04, .06 - (i - (n - 1) / 2) * .1, .1 + i * .1, 3 - i * 2.5, sc)
        objs = box(s, W, HH, n + 1, rot=-4); R.frame(cam, objs, res, .22, None if v == 1 else (.52, .56, .62))
        R.shoot(f"box-{j['name']}@{v}", s, cam, objs + socks, out, samples)


def compose(name, res, width, centre, items, out, extra=None, samples=24):
    if os.path.exists(f"{out}/scene-{name}.npz"): return
    s, cam = R.scene(res, samples); objs = []
    for i, it in enumerate(items, 1): objs += lay(s, it["sock"], i, *it["at"], it.get("z", .02 * i), it["rot"], it.get("scale", 1))
    if extra: objs += extra(s, len(items) + 1)
    import bpy
    cam.ortho_scale = max(width, width * res[1] / res[0]); bpy.context.scene.camera.location = (*centre, 10)
    R.shoot(f"scene-{name}", s, cam, objs, out, samples)


def scenes(jobs):
    """What lies where. Names are products of the shop, so everything on these pictures can be bought."""
    J = {j["name"]: j["socks"][0] for j in jobs if not j["box"]}
    row = lambda names, step, rot, z=.05, scale=1, dy=0: [dict(sock=J[n], at=((i - (len(names) - 1) / 2) * step, dy * (i - (len(names) - 1) / 2)), rot=rot, z=i * z, scale=scale) for i, n in enumerate(names)]
    return J, row


if __name__ == "__main__":
    large = R.LARGE if "--large" in sys.argv else {}; sys.argv = [a for a in sys.argv if a != "--large"]
    jobs, out = json.load(open(sys.argv[1])), sys.argv[2]; part, parts = (int(v) for v in sys.argv[3].split("/")); only = sys.argv[4].split(",") if len(sys.argv) > 4 else None
    todo = [("box", j) for j in jobs if j["box"]]
    J, row = scenes(jobs)
    S = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "scenes.json")))
    todo = ([] if large else [("scene", x) for x in S]) + todo
    for i, (kind, x) in enumerate(todo):
        if i % parts != part or (only and x["name"] not in only): continue
        if kind == "box": gift(x, out, **large)
        else: compose(x["name"], tuple(x["res"]), x["width"], x["centre"], [dict(sock=J[a["product"]], at=a["at"], rot=a["rot"], z=a["z"], scale=a.get("scale", 1)) for a in x["items"]], out)
