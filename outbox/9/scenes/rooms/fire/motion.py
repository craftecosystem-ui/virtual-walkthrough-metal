"""motion.json: where sparks rise and how the two big bellows breathe. One small file for the engine."""
import json
import math

from layout import *

P = lambda az, r, y: [round(r * math.sin(math.radians(az)), 3), round(F + y, 3), round(-r * math.cos(math.radians(az)), 3)]


def main(out, moves=()):
    s = [dict(name="pit", at=P(0, 0, BED + .2), wide=9.6, count=90, up=.9, spread=.35, fall=-.05, life=5.5, size=.004)]
    s.append(dict(name="tap", at=P(RUN["start"], FURNACE["face"] - .3, .25), wide=.18, count=46, up=1.7, spread=.9, fall=3.2, life=1.1, size=.0035))
    # the pour: sparks and drops where the metal strikes the cup, only while it runs (`during`: period in seconds, from, to as the ease `stream` has them)
    moves = [dict(p) for p in moves]
    for p in (p for p in moves if "cup" in p):
        cup = p.pop("cup")
        during = [p["period"], .197, .565]
        s.append(dict(name="pour", at=cup, wide=.07, count=70, up=1.5, spread=.85, fall=9.8, life=.55, size=.0032, during=during))
        s.append(dict(name="drops", at=cup, wide=.07, count=9, up=1.1, spread=.45, fall=9.8, life=.45, size=.0085, during=during))
    for w in PLAY:
        if w["name"] in ("strike", "raise"):
            s.append(dict(name=w["name"], at=P(w["az"], w["r"] + 2.6, 1.0), wide=.22, count=14, up=.8, spread=.18, fall=.1, life=2.0, size=.003))
    for m in MACHINES:
        if m["id"] == "Lancashire hearth":
            s.append(dict(name="Lancashire hearth", at=P(bearing(m["x"], m["z"]), math.hypot(m["x"], m["z"]) - .8, 1.0), wide=.25, count=16, up=1.0, spread=.3, fall=.8, life=1.5, size=.0035))
    out.write_text(json.dumps({"parts": list(moves), "sparks": s, "embers": {"skin": "bed", "patch": 2.4, "speed": .05, "low": .55, "high": 1.45}}, indent=1), encoding="utf-8")
    return sum(q["count"] for q in s)


if __name__ == "__main__":
    print(main(HERE / "motion-check.json"), "sparks, two triangles each, one draw")
