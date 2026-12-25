import json

import numpy as np

from outer import DISCY, HERE, LIP, OPEN, PLAN, orient, rad

out = []
for c in PLAN["cymbals"]:
    p = np.array(c["poly"], float)
    if not c.get("open"):
        s, a = (1 if c["x"] > 0 else -1), rad(OPEN)
        half = np.abs(p[:, 1] - PLAN["gate"]["z"]).max()
        deep = np.abs(p[:, 0]).max() - abs(c["x"])
        n, t = np.array([s * np.cos(a), -np.sin(a)]), np.array([np.sin(a), s * np.cos(a)])
        w = np.linspace(-half, half, 25)
        at = np.array([c["x"], PLAN["gate"]["z"]])
        p = np.concatenate([at + w[:, None] * t + (deep * (1 - (w / half) ** 2))[:, None] * n, at + w[::-1, None] * t - .112 * n])
    out.append(dict(id=f"disc-{c['side']}", what="open disc", level="mouth", void="gate", poly=np.round(p, 4).tolist()))
for i, (x, z) in enumerate(PLAN["stalls"]):
    M = orient([[x, LIP, z]], [np.array([x, 0, z]) / np.hypot(x, z)])[0]
    q = np.array([(a, 0, b, 1) for a, b in ((-1.62, -.54), (1.62, -.54), (1.62, .53), (-1.62, .53))]) @ M.T
    out.append(dict(id=f"stall-{i}", what="counter", level="lip", void="lip-west", poly=np.round(q[:, [0, 2]], 4).tolist()))
(HERE / "solid.json").write_text(json.dumps(out), encoding="utf-8")
print(len(out), "outlines in solid.json:", ", ".join(o["id"] for o in out))
