import json, math, os
r = json.load(open("public/rooms/index.json")); c = r["rooms"]["crown"]; S = r["skins"]
size = lambda u: os.path.getsize("public" + u)
k = 2 * math.tan(math.radians(58 / 2)) / 1080
own, rows = {}, []
for n, s in c["skins"].items():
    d = c["door"].get(n)
    for kind, v in S[s].get("files", {}).items():
        m = min(S[s]["metres"][0] / v["w"], S[s]["metres"][1] / v["h"])
        need = max(0, math.floor(math.log2(d * k / m) + .2)) if d else 99
        have = sorted(a for a, _ in v["steps"])
        got = [u for a, u in v["steps"] if a >= need] or [v["steps"][0][1]]
        for u in got:
            own.setdefault(u.split(".")[-2], []).append((n, kind, size(u)))
        rows.append((sum(size(u) for u in got), n, kind, need, have))
twice = sum(v[0][2] * (len(v) - 1) for v in own.values())
print("skins", round(sum(x[0] for x in rows) / 1e6, 2), "MB, of it the same bytes again", round(twice / 1e6, 2))
for v in own.values():
    if len(v) > 1: print("   same:", v[0][2] // 1000, "KB", [a[0] + "-" + a[1] for a in v])
for x in sorted(rows, reverse=True)[:32]: print(x[0] // 1000, *x[1:])
print({q: size(c[q]) // 1000 for q in ("glb", "light")}, "panorama", size(c["captures"][0]["file"]) // 1000, "light part", size(c["lightParts"][0]["file"]) // 1000)
