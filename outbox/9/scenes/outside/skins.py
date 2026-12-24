import json
import math
import sys
from pathlib import Path

import bpy
import numpy as np

HERE = Path(__file__).resolve().parent


def home(rel):
    for q in (HERE, *HERE.parents):
        if (q / rel).exists():
            return q / rel
    raise SystemExit("not found: " + rel)


SK = home("hall/skins")
ARG = json.loads(Path(sys.argv[sys.argv.index("--") + 1]).read_text(encoding="utf-8"))
IMAGES = {}
V = lambda k, d: ARG.get("tune", {}).get(k, d)


def picture(path):
    if path not in IMAGES:
        im = bpy.data.images.load(str(path), check_existing=False)
        im.colorspace_settings.name = "Non-Color"
        IMAGES[path] = im
    return IMAGES[path]


class Nodes:
    def __init__(self, name):
        self.m = bpy.data.materials.new(name)
        self.m.use_nodes = True
        self.t = self.m.node_tree
        self.t.nodes.clear()
        self.out = self.t.nodes.new("ShaderNodeOutputMaterial")

    def new(self, kind):
        return self.t.nodes.new(kind)

    def link(self, a, b):
        self.t.links.new(a, b)

    def put(self, sock, v):
        if v is None:
            return
        if isinstance(v, bpy.types.NodeSocket):
            self.link(v, sock)
        elif hasattr(sock.default_value, "__len__"):
            n = len(sock.default_value)
            v = list(v) if hasattr(v, "__len__") else [v] * 3
            sock.default_value = (v + [1])[:n]
        else:
            sock.default_value = v

    def math(self, op, a, b=None, c=None, clamp=False):
        n = self.new("ShaderNodeMath")
        n.operation, n.use_clamp = op, clamp
        for s, v in zip(n.inputs, (a, b, c)):
            self.put(s, v)
        return n.outputs[0]

    def add(self, *a):
        r = a[0]
        for b in a[1:]:
            r = self.math("ADD", r, b)
        return r

    def mul(self, *a):
        r = a[0]
        for b in a[1:]:
            r = self.math("MULTIPLY", r, b)
        return r

    def sub(self, a, b):
        return self.math("SUBTRACT", a, b)

    def inv(self, a):
        return self.math("SUBTRACT", 1.0, a)

    def vec(self, op, a, b=None, scale=None):
        n = self.new("ShaderNodeVectorMath")
        n.operation = op
        self.put(n.inputs[0], a)
        if b is not None:
            self.put(n.inputs[1], b)
        if scale is not None:
            self.put(n.inputs["Scale"], scale)
        return n.outputs["Value"] if op in ("LENGTH", "DOT_PRODUCT") else n.outputs[0]

    def mix(self, f, a, b, kind="RGBA"):
        n = self.new("ShaderNodeMix")
        n.data_type = kind
        n.clamp_factor = True
        i = {"RGBA": (6, 7, 2), "FLOAT": (2, 3, 0), "VECTOR": (4, 5, 1)}[kind]
        self.put(n.inputs[0], f)
        self.put(n.inputs[i[0]], a)
        self.put(n.inputs[i[1]], b)
        return n.outputs[i[2]]

    def ramp(self, v, a, b, lo=0.0, hi=1.0):
        n = self.new("ShaderNodeMapRange")
        n.interpolation_type = "SMOOTHSTEP"
        for s, q in zip(n.inputs, (v, a, b, lo, hi)):
            self.put(s, q)
        return n.outputs[0]

    def uv(self, name="UVMap"):
        n = self.new("ShaderNodeUVMap")
        n.uv_map = name
        return n.outputs[0]

    def attr(self, name):
        n = self.new("ShaderNodeAttribute")
        n.attribute_name = name
        return n.outputs["Fac"]

    def split(self, v):
        n = self.new("ShaderNodeSeparateXYZ")
        self.put(n.inputs[0], v)
        return n.outputs

    def join(self, x, y, z=0.0):
        n = self.new("ShaderNodeCombineXYZ")
        for s, v in zip(n.inputs, (x, y, z)):
            self.put(s, v)
        return n.outputs[0]

    def tex(self, path, v, interp="Linear", ext="REPEAT"):
        n = self.new("ShaderNodeTexImage")
        n.image = picture(path)
        n.interpolation, n.extension = interp, ext
        self.put(n.inputs[0], v)
        q = self.new("ShaderNodeSeparateColor")
        self.link(n.outputs[0], q.inputs[0])
        return q.outputs

    def place(self, v, sx, sy=None, turn=0.0, move=(0, 0)):
        n = self.new("ShaderNodeMapping")
        self.put(n.inputs[0], v)
        n.inputs["Scale"].default_value = (1 / sx, 1 / (sy or sx), 1)
        n.inputs["Rotation"].default_value = (0, 0, turn)
        n.inputs["Location"].default_value = (*move, 0)
        return n.outputs[0]

    def noise(self, v, size, detail=4, rough=.55, dims="3D"):
        n = self.new("ShaderNodeTexNoise")
        n.noise_dimensions = dims
        self.put(n.inputs["Vector"], v)
        n.inputs["Scale"].default_value = 1 / size
        n.inputs["Detail"].default_value = detail
        n.inputs["Roughness"].default_value = rough
        return n.outputs[0]

    def dice(self, v):
        n = self.new("ShaderNodeTexWhiteNoise")
        n.noise_dimensions = "3D"
        self.put(n.inputs["Vector"], v)
        q = self.new("ShaderNodeSeparateColor")
        self.link(n.outputs["Color"], q.inputs[0])
        return q.outputs

    def bump(self, h, strength=1.0, distance=1.0, normal=None):
        n = self.new("ShaderNodeBump")
        n.inputs["Strength"].default_value = strength
        n.inputs["Distance"].default_value = distance
        self.put(n.inputs["Height"], h)
        self.put(n.inputs["Normal"], normal)
        return n.outputs[0]

    def bsdf(self, base, metal, rough, normal=None, alpha=None, emit=None, power=0, spec=.5):
        n = self.new("ShaderNodeBsdfPrincipled")
        self.put(n.inputs["Base Color"], base)
        self.put(n.inputs["Metallic"], metal)
        self.put(n.inputs["Roughness"], rough)
        self.put(n.inputs["Normal"], normal)
        n.inputs["Specular IOR Level"].default_value = spec
        self.put(n.inputs["Alpha"], alpha)
        if emit is not None:
            self.put(n.inputs["Emission Color"], emit)
            self.put(n.inputs["Emission Strength"], power)
        self.link(n.outputs[0], self.out.inputs[0])
        return n

    def glow(self, colour, power, sample=True):
        e = self.new("ShaderNodeEmission")
        self.put(e.inputs[0], colour)
        self.put(e.inputs[1], power)
        self.link(e.outputs[0], self.out.inputs[0])
        if not sample:
            self.m.cycles.emission_sampling = "NONE"
        return self.m


ALLOY = {
    "bronze": ((.72, .47, .25), (.130, .080, .046)),
    "gilt": ((.93, .67, .33), (.22, .125, .052)),
    "gold": ((1.0, .74, .32), (.34, .19, .07)),
    "copper": ((.95, .47, .31), (.24, .070, .038)),
    "brass": ((.95, .77, .33), (.33, .215, .070)),
    "iron": ((.20, .20, .21), (.030, .029, .030)),
    "steel": ((.62, .66, .70), (.12, .135, .155)),
    "silver": ((.96, .95, .93), (.36, .35, .345)),
    "bidri": ((.045, .044, .046), (.020, .020, .022)),
    "blue": ((.30, .40, .62), (.040, .058, .105)),
    "bell": ((.83, .70, .62), (.27, .195, .165)),
    "verdigris": ((.60, .44, .27), (.10, .12, .085)),
}
GREEN = ((.050, .150, .115), (.145, .300, .235))
FLAME, WARM, AMBER, FIRE = (1, .60, .27), (1, .70, .40), (1, .50, .17), (1, .34, .075)


def metal(n, alloy, green=.5, shine=(.17, .44), wear=1.0, extra=None, scale=1.0, streak=0.0, height=None, tone=None, alpha=None, bump=1.0, lay=None):
    uv = n.uv()
    e, h = n.attr("E"), n.attr("H")
    p = n.new("ShaderNodeTexCoord").outputs["Object"]
    big = n.tex(SK / "stain.png", n.place(uv, 7.1 * scale, None, .4, (.13, .41)))
    mid = n.tex(SK / "stain.png", n.place(uv, 1.27 * scale, None, 1.1, (.53, .07)))
    base, dull = ALLOY[alloy]
    d = n.add(n.mul(big[1], .60), n.mul(mid[0], .40))
    w = n.math("MULTIPLY", n.add(n.mul(e, 1.05), n.mul(n.sub(mid[1], .5), .75), n.mul(h, -.65), n.mul(n.sub(.55, big[1]), .55)), wear, clamp=True)
    c = n.mix(n.ramp(w, .02, .85), dull, base)
    if tone is not None:
        c = n.vec("SCALE", c, scale=tone)
    r = n.add(n.mix(n.ramp(w, .05, .9), shine[1], shine[0], "FLOAT"), n.mul(n.sub(mid[2], .5), .10))
    m = 1.0
    if green:
        q = n.add(n.mul(d, .75), n.mul(h, .42), n.mul(e, -.62))
        if streak:
            run = n.tex(SK / "stain.png", n.place(uv, 2.3, 34.0, 0, (.31, .77)))
            q = n.add(q, n.mul(n.sub(run[1], .45), streak))
        g = n.mul(n.ramp(q, .50, .80), green)
        c = n.mix(g, c, n.mix(mid[0], *GREEN))
        r = n.mix(g, r, .78, "FLOAT")
        m = n.inv(n.mul(g, .96))
    beat = n.tex(SK / "beat.png", n.place(uv, 5.2 * scale, None, .3))
    z = n.add(n.mul(n.sub(beat[2], .5), .010 * bump), n.mul(big[2], .020 * bump))
    if height is not None:
        z = n.add(z, height)
    if lay is not None:
        c, r, m = lay(c, r, m, w)
    if extra is not None:
        c, r, m = extra(c, r, m)
    n.bsdf(c, m, r, n.bump(z), alpha=alpha)
    return n


PLATE = {"bell": ("bell", .30, (.20, .42)), "copper": ("copper", .95, (.20, .46)), "brass": ("brass", .16, (.17, .40)), "iron": ("iron", 0, (.30, .52)), "silver": ("silver", 0, (.18, .40)), "gold": ("gold", 0, (.16, .36))}


def plates(n, kind):
    if kind == "bidri":
        uv = n.uv()
        q = n.tex(HERE / "skins/inlay.png", uv)
        mid = n.tex(SK / "stain.png", n.place(uv, .27, .13))
        on = n.ramp(q[0], .35, .65)
        c = n.mix(on, n.mix(mid[1], (.012, .012, .013), (.040, .039, .042)), n.mix(mid[0], ALLOY["silver"][0], (.60, .58, .54)))
        n.bsdf(c, n.mix(on, .2, 1.0, "FLOAT"), n.mix(on, n.add(.30, n.mul(mid[2], .12)), .16, "FLOAT"), n.bump(n.mul(q[1], .03)))
        return n
    k = n.uv("K")
    kx, ky, _ = n.split(k)
    fx, fy = n.math("FLOOR", kx), n.math("FLOOR", ky)
    cell, f = n.join(n.math("FLOORED_MODULO", fx, n.math("MAXIMUM", n.math("FLOOR", n.mul(fy, .01)), 1.0)), fy), n.vec("FRACTION", k)
    a, b, c = n.dice(cell)[:3]
    x, y, _ = n.split(f)
    X, Y = n.sub(x, .5), n.sub(y, .5)
    tilt = V("tilt", .030)
    z = n.add(n.mul(X, n.sub(a, .5), tilt * 2.0), n.mul(Y, n.sub(b, .5), tilt * 1.7))
    ax, ay = n.math("ABSOLUTE", n.mul(X, 2)), n.math("ABSOLUTE", n.mul(Y, 2))
    z = n.sub(z, n.mul(n.add(n.math("POWER", ax, 5.0), n.math("POWER", ay, 5.0)), .020))
    ex, ey = n.mul(n.inv(ax), 1.85), n.mul(n.inv(ay), 1.45)
    seam = n.inv(n.ramp(n.math("MINIMUM", ex, ey), .012, .055))
    near = lambda d, along, step: n.math("SQRT", n.add(n.math("POWER", n.sub(d, .17), 2.0), n.math("POWER", n.mul(n.sub(n.math("FRACT", n.mul(along, 1 / step)), .5), step), 2.0)))
    rv = n.math("MINIMUM", near(ex, n.mul(Y, 2.9), .29), near(ey, n.mul(X, 3.7), .31))
    z = n.add(z, n.mul(n.ramp(rv, .062, .02), .028), n.mul(seam, -.05))
    tone = n.add(.72, n.mul(c, .62))

    def extra(col, r, m):
        return n.mix(n.mul(seam, .85), col, (.012, .011, .010)), n.add(r, n.mul(n.sub(a, .5), .12)), m
    ore, g, sh = PLATE[kind]
    metal(n, ore, g, sh, 1.0, extra, 1.6, .55 if g > .5 else 0, z, tone, bump=.6)
    return n


def band(n, name):
    alloy, ground = {"signs": ("gilt", "copper"), "creeper": ("silver", "silver")}[name]
    q = n.tex(HERE / f"skins/{name}.png", n.uv())
    k = n.uv("K")
    a, b = ALLOY[alloy], ALLOY[ground]

    def lay(c, r, m, w):
        top = n.mix(n.ramp(n.add(w, .25), .0, .8), a[1], a[0])
        on = n.ramp(q[0], .35, .65)
        side = n.mul(n.sub(q[2], q[0]), 1.4)
        c = n.mix(on, n.mix(n.math("MULTIPLY", side, 1.0, clamp=True), c, (.018, .020, .018)), top)
        return c, n.mix(on, n.add(r, .12), .22, "FLOAT"), n.mix(on, m, 1.0, "FLOAT")
    metal(n, ground, .8 if ground == "copper" else 0, (.30, .55), .45, scale=.13 if name in ("signs", "creeper") else 1, height=n.mul(q[1], .20), lay=lay)
    return n


def pierced(n, id_, alloy):
    uv = n.uv()
    q = n.tex(HERE / f"skins/bell-{id_}.png", uv, "Linear")
    a = ALLOY[alloy]
    k = n.uv("K")
    e, h = n.attr("E"), n.attr("H")
    big = n.tex(SK / "stain.png", n.place(k, 5.3, None, .4, (.13, .41)))
    mid = n.tex(SK / "stain.png", n.place(k, 1.1, None, 1.1, (.53, .07)))
    w = n.math("ADD", n.add(n.mul(e, .7), n.mul(q[1], .85), n.mul(n.sub(mid[1], .5), .6)), n.mul(n.sub(.6, big[1]), .5), clamp=True)
    c = n.mix(n.ramp(w, .0, .8), a[1], a[0])
    r = {"brass": (.30, .08), "silver": (.40, .16), "gold": (.36, .15), "bidri": (.45, .32), "iron": (.55, .33)}.get(alloy, (.42, .18))
    r = n.add(n.mix(w, r[0], r[1], "FLOAT"), n.mul(n.sub(mid[2], .5), .08))
    m = 1.0 if alloy != "bidri" else .25
    if alloy == "bidri":
        on = n.ramp(q[2], .35, .65)
        c, r, m = n.mix(on, c, n.mix(mid[1], ALLOY["silver"][0], (.62, .60, .56))), n.mix(on, r, .17, "FLOAT"), n.mix(on, m, 1.0, "FLOAT")
    if alloy in ("bronze", "bell", "copper"):
        g = n.mul(n.ramp(n.add(n.mul(big[1], .7), n.mul(q[1], -.6), n.mul(h, .5)), .52, .82), {"bronze": .65, "bell": .4, "copper": .25}[alloy])
        c, r, m = n.mix(g, c, n.mix(mid[0], *GREEN)), n.mix(g, r, .8, "FLOAT"), n.inv(n.mul(g, .95))
    beat = n.tex(SK / ("forge.png" if alloy == "iron" else "beat.png"), n.place(k, 4.2 if alloy != "copper" else 6.5))
    z = n.add(n.mul(q[1], .14), n.mul(n.sub(beat[2], .5), {"copper": .05, "iron": .03, "brass": .004}.get(alloy, .014)))
    n.bsdf(c, m, r, n.bump(z), alpha=n.sub(1.0, n.ramp(q[0], .4, .6)))
    return n


def ringsign(n, id_, alloy):
    q = n.tex(HERE / f"skins/ring-{id_}.png", n.uv())

    def lay(c, r, m, w):
        near = n.math("MULTIPLY", n.mul(n.sub(q[2], q[0]), 2.0), 1.0, clamp=True)
        return n.mix(near, c, ALLOY[alloy][0]), n.mix(near, r, .2, "FLOAT"), m
    metal(n, alloy, 0, (.20, .46), .55, alpha=n.inv(n.ramp(q[0], .4, .6)), height=n.mul(n.sub(q[2], q[0]), .05), lay=lay, scale=.12)
    return n


RINGS = {"house": "copper", "market": "brass", "field": "steel", "voice": "bell", "body": "silver", "sky": "blue", "lamp": "gold"}
FOLK = [((.30, .045, .050), (.50, .28, .07)), ((.50, .46, .38), (.44, .41, .35)), ((.050, .075, .13), (.045, .045, .055)), ((.42, .20, .035), (.33, .05, .05)), ((.36, .10, .035), (.07, .08, .11)), ((.10, .13, .10), (.36, .33, .27)), ((.045, .19, .17), (.44, .30, .10)), ((.27, .28, .30), (.05, .05, .06)), ((.26, .13, .10), (.40, .37, .31)), ((.20, .05, .16), (.45, .25, .22))]
POWER = {**{"pane": 2.6, "globe": 8.0, "pin": 2.4, "beacon": 7.0, "gallery": 1.5, "flame": 2.2, "washlight": 5200, "ringlight": .13, "glowsun": .35, "cool": .85, "warmth": .55, "ember": 1.0, "bellamp": 60.0, "crownheart": 9.0, "fire": 1.5, "bell": 30000, "firelight": 24000, "crown": 5200, "stall": 90, "stone": 2.2, "face": 170, "lantern": 130, "cymbal": 200, "hollow": 1700, "sky": 1.0}, **ARG.get("power", {})}


def cloth(n, c):
    uv = n.uv()
    f = n.noise(n.new("ShaderNodeTexCoord").outputs["Object"], .07, 2)
    n.bsdf(n.mix(f, tuple(v * .7 for v in c), tuple(min(1, v * 1.2) for v in c)), 0, .85, spec=.25)


def skin(k):
    n = Nodes(k)
    part = k.split("-")
    if part[0] == "plates":
        plates(n, part[1])
    elif part[0] in ("polish", "aged", "deep"):
        a = part[1]
        gr = {"copper": .85, "bell": .22, "brass": .10}.get(a, 0) * {"polish": .45, "aged": 1, "deep": 1.1}[part[0]]
        sh = {"polish": (.11, .33), "aged": (.17, .44), "deep": (.30, .52)}[part[0]]
        if a == "iron":
            sh = (.24, .46)
        metal(n, a, gr, sh, {"polish": 1.2, "aged": 1.0, "deep": .55}[part[0]], bump=.8, streak=.3 if a == "copper" else 0)
    elif k == "gallery":
        i = n.new("ShaderNodeObjectInfo").outputs["Random"]
        x, y, _ = n.split(n.uv())
        v = n.mul(n.add(.10, n.math("POWER", i, 2.6)), n.ramp(y, 5.0, .2, .30, 1.2), POWER["gallery"])
        return n.glow(n.mix(i, (1, .30, .065), (1, .44, .14)), v, False)
    elif k == "cast":
        metal(n, "bronze", .75, (.27, .52), .9, scale=1.2, streak=.2)
    elif k == "gilt":
        metal(n, "gilt", .42, (.17, .42), 1.05)
    elif k == "gold":
        metal(n, "gold", 0, (.12, .32), 1.2)
    elif k == "inner":
        metal(n, "gilt", .0, (.26, .46), .75, scale=2.2, height=None, bump=2.5)
    elif k in ("signs", "creeper"):
        band(n, k)
    elif k == "deck":
        uv = n.uv()
        x, y, _ = n.split(uv)
        g = n.math("ABSOLUTE", n.sub(n.math("FRACT", n.mul(y, 1 / .5)), .5))
        line = n.ramp(g, .46, .485)
        metal(n, "bronze", .15, (.16, .36), .85, scale=.6, height=n.mul(line, -.012), extra=lambda c, r, m: (n.mix(line, c, (.01, .01, .01)), n.add(r, n.mul(line, .3)), m), bump=.25)
    elif k == "rail":
        metal(n, "brass", 0, (.12, .30), 1.1, scale=.3, bump=.05)
    elif k == "chain":
        metal(n, "bronze", .45, (.20, .42), 1.05, scale=.5, streak=.12, bump=.14)
    elif k == "strap":
        n.bsdf((.22, .035, .03), 0, .8)
    elif k == "cymbal":
        x, y, _ = n.split(n.uv())
        groove = n.noise(n.join(n.mul(y, 1.0), 0, 0), .045, 4, .7)
        blow = n.tex(SK / "plan.png", n.place(n.uv(), 5.5))
        far_ = n.noise(n.new("ShaderNodeTexCoord").outputs["Object"], 1.6, 3)
        w = n.math("ADD", n.mul(n.attr("E"), .5), n.mul(far_, .75), clamp=True)
        n.bsdf(n.mix(w, (.66, .43, .18), (1.0, .78, .42)), 1.0, n.add(n.mix(w, .22, .10, "FLOAT"), n.mul(groove, .06)), n.bump(n.add(n.mul(groove, .0035), n.mul(blow[2], .010))))
    elif k == "drum":
        uv = n.uv()
        q = n.new("ShaderNodeTexVoronoi")
        q.voronoi_dimensions, q.feature = "2D", "F1"
        q.inputs["Randomness"].default_value = .0
        n.put(q.inputs["Vector"], n.place(uv, .74, .74, .785))
        hole = n.ramp(q.outputs["Distance"], .33, .37)
        metal(n, "iron", 0, (.30, .5), .8, alpha=hole)
    elif k == "fire":
        uv = n.uv()
        x, y, _ = n.split(uv)
        f = n.noise(n.place(uv, 1, 2.2), 2.4, 3, .6)
        up = n.ramp(y, 8.4, .0)
        v = n.mul(n.math("POWER", n.add(n.mul(up, .85), n.mul(f, .5)), 2.2), POWER["fire"])
        return n.glow(n.mix(up, FIRE, (1, .52, .16)), v)
    elif k == "ember":
        uv = n.new("ShaderNodeTexCoord").outputs["Object"]
        f = n.noise(uv, 1.1, 6, .65)
        g = n.noise(uv, 5.0, 2, .5)
        v = n.math("POWER", n.ramp(n.add(n.mul(f, .7), n.mul(g, .4)), .44, .74), 2.0)
        return n.glow(n.mix(v, (1, .09, .008), (1, .34, .07)), n.mul(n.add(v, .02), POWER["ember"] * 3), False)
    elif k in ("enamel", "land"):
        uv = n.uv("K")
        q = n.tex(HERE / "gate/west.png", uv, "Cubic")
        up = n.tex(HERE / "gate/west-up.png", uv, "Cubic")[0]
        on = n.ramp(q[2], .3, .7)
        if k == "enamel":
            c = n.mix(n.math("POWER", q[1], 1.6), (.004, .016, .070), (.030, .115, .36))
            b = n.bsdf(n.mix(on, c, ALLOY["gold"][0]), n.mix(on, .45, 1.0, "FLOAT"), n.mix(on, .30, .16, "FLOAT"), n.bump(n.add(n.mul(q[1], .010), n.mul(up, .006))))
            n.put(b.inputs["Coat Weight"], n.mul(n.inv(on), .9))
            b.inputs["Coat Roughness"].default_value = .05
        else:
            ink = lambda c, r, m: (n.mix(on, c, (.006, .008, .022)), n.mix(on, r, .14, "FLOAT"), n.mix(on, m, 0.0, "FLOAT"))
            beat = n.tex(SK / "beat.png", n.place(n.uv(), 1.35, None, .7))
            metal(n, "gold", 0, (.17, .34), 1.1, ink, scale=.33, bump=.10, height=n.add(n.mul(n.sub(beat[2], .5), .0045), n.mul(up, -.004)))
    elif k == "ivory":
        uv = n.uv("K")
        i = n.new("ShaderNodeTexImage")
        i.image = bpy.data.images.load(str(HERE / "gate/east.png"))
        i.interpolation = "Cubic"
        n.put(i.inputs[0], uv)
        up = n.tex(HERE / "gate/east-up.png", uv, "Cubic")
        b = n.bsdf(i.outputs[0], 0, .34, n.bump(n.add(n.mul(up[2], .006), n.mul(n.mul(up[1], n.inv(up[2])), .0045))))
        b.inputs["Coat Weight"].default_value, b.inputs["Coat Roughness"].default_value = .7, .06
    elif k == "stone":
        b = n.bsdf((.55, .012, .010), 0, .08, emit=(1, .10, .022), power=POWER["stone"], spec=.8)
        b.inputs["Coat Weight"].default_value, b.inputs["Coat Roughness"].default_value = 1, .02
    elif part[0] == "leaf":
        a = part[1]
        if a == "bidri":
            q = n.tex(HERE / "skins/creeper.png", n.place(n.uv(), 9.0, 4.4, 1.5708))
            metal(n, "bidri", 0, (.25, .45), .4, lay=lambda c, r, m, w: (n.mix(n.math("MAXIMUM", n.ramp(q[0], .4, .6), n.ramp(n.attr("E"), .45, .7)), c, ALLOY["silver"][0]), .28, 1.0))
        elif a == "lattice":
            q = n.new("ShaderNodeTexVoronoi")
            q.voronoi_dimensions, q.feature = "2D", "DISTANCE_TO_EDGE"
            q.inputs["Randomness"].default_value = .0
            n.put(q.inputs["Vector"], n.place(n.uv(), .95, .95, .785))
            hole = n.math("MAXIMUM", n.inv(n.ramp(q.outputs["Distance"], .13, .16)), n.ramp(n.attr("E"), .25, .32))
            metal(n, "brass", .1, (.18, .4), .9, alpha=hole)
        else:
            metal(n, a, {"verdigris": 1.0, "copper": .35, "iron": 0, "silver": 0}.get(a, .1), (.18, .42) if a != "iron" else (.32, .55), .9, scale=1.3)
    elif part[0] == "bell":
        pierced(n, part[1], {"thread": "bell"}.get(part[1], part[1]))
    elif part[0] == "bellin":
        q = n.tex(HERE / f"skins/bell-{part[1]}.png", n.uv())
        a = ALLOY[{"thread": "bell"}.get(part[1], part[1])]
        n.bsdf(tuple(.6 * u + .4 * v for u, v in zip(*a)), 1.0, .42, alpha=n.sub(1.0, n.ramp(q[0], .4, .6)))
    elif part[0] == "rim":
        a = {"thread": "bell", "bidri": "silver"}.get(part[1], part[1])
        metal(n, a, .0, (.14, .36), 1.0, scale=.5)
    elif part[0] == "ring":
        ringsign(n, part[1], RINGS[part[1]])
    elif part[0] == "frame":
        uv = n.uv()
        x, y, _ = n.split(uv)
        on = n.math("GREATER_THAN", y, -1.5)
        f1 = n.math("ABSOLUTE", n.sub(n.math("FRACT", n.add(x, .5)), .5))
        f5 = n.math("ABSOLUTE", n.sub(n.math("FRACT", n.add(n.mul(x, .2), .5)), .5))
        t1 = n.mul(n.inv(n.ramp(f1, .055, .075)), n.math("LESS_THAN", y, -.02))
        t5 = n.mul(n.inv(n.ramp(f5, .020, .026)), n.math("LESS_THAN", y, .24))
        rim = n.math("GREATER_THAN", n.math("ABSOLUTE", y), .33)
        tick = n.mul(on, n.math("MAXIMUM", n.math("MAXIMUM", t1, t5), rim))
        a = RINGS[part[1]]
        bright = {"sky": ALLOY["silver"][0], "field": ALLOY["brass"][0]}.get(part[1], tuple(min(1, 1.05 * v) for v in ALLOY[a][0]))
        metal(n, a, 0, (.15, .40), .95, scale=.25, height=n.mul(tick, .02), lay=lambda c, r, m, w: (n.mix(n.mul(tick, .9), c, bright), n.mix(tick, r, .16, "FLOAT"), m))
    elif part[0] == "glow":
        uv = n.uv()
        x, _, _ = n.split(uv)
        f = n.noise(n.join(x, 0, 0), 9.0, 2)
        tint = {"field": (1, .66, .36), "body": (1, .60, .32), "sky": (.86, .80, .82), "house": (1, .38, .11)}.get(part[1], (1, .42, .13))
        return n.glow(tint, n.mul(n.add(.45, n.mul(f, 1.1)), POWER["ringlight"]), False)
    elif k == "pane":
        i = n.new("ShaderNodeObjectInfo").outputs["Random"]
        x, y, _ = n.split(n.uv())
        v = n.mul(n.add(.45, n.mul(n.math("POWER", i, 1.6), 1.1)), n.ramp(y, 3.2, -.2, .45, 1.15), POWER["pane"])
        return n.glow(n.mix(i, (1, .33, .075), (1, .46, .15)), v, False)
    elif k in ("globe", "pin", "bellamp", "beacon"):
        i = n.new("ShaderNodeObjectInfo").outputs["Random"]
        if k == "pin":
            i = n.ramp(n.noise(n.new("ShaderNodeTexCoord").outputs["Object"], 2.7, 1), .3, .7)
        v = POWER[k] if k == "bellamp" else n.mul(n.add(.30, n.mul(n.math("POWER", i, 1.5), 1.35)), POWER[k])
        return n.glow({"globe": FLAME, "pin": AMBER, "bellamp": (1, .72, .42), "beacon": FLAME}[k], v, k != "pin")
    elif k == "crownheart":
        return n.glow((1, .55, .20), POWER[k], False)
    elif k.startswith("awning"):
        c = {"0": (.42, .06, .05), "1": (.52, .30, .06), "2": (.06, .13, .24)}[k[-1]]
        x, y, _ = n.split(n.uv())
        s = n.math("GREATER_THAN", n.math("FRACT", n.mul(y, 1.85)), .72)
        q = n.bsdf(n.mix(s, c, (.60, .52, .38)), 0, .85, spec=.2)
        d = n.new("ShaderNodeBsdfTranslucent")
        n.put(d.inputs[0], n.mix(s, c, (.60, .52, .38)))
        a = n.new("ShaderNodeMixShader")
        a.inputs[0].default_value = .45
        n.link(q.outputs[0], a.inputs[1]); n.link(d.outputs[0], a.inputs[2]); n.link(a.outputs[0], n.out.inputs[0])
    elif k.startswith("cloth"):
        cloth(n, FOLK[int(k[5:])][0])
    elif k.startswith("second"):
        cloth(n, FOLK[int(k[6:])][1])
    elif k == "skin":
        n.bsdf((.20, .098, .055), 0, .55, spec=.35)
    elif k == "hair":
        n.bsdf((.010, .008, .007), 0, .45, spec=.4)
    else:
        raise SystemExit("no skin " + k)
    return n.m
