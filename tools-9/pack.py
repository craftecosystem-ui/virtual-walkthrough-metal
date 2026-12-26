import datetime, hashlib, json, os, re, struct, subprocess, sys, zipfile
from pathlib import Path
sys.dont_write_bytecode = True; H = Path(__file__).resolve().parent; WORKS, P, LIST = (Path(x).resolve() for x in sys.argv[1:4]); A = LIST.name.removesuffix(".archive.json"); TO = LIST.parent; OUT = TO / f"{A}.zip"
J = lambda f: json.loads(Path(f).read_text("utf-8")); h = lambda d: hashlib.sha256(d).hexdigest(); X = J(LIST); NEW = J(WORKS)["works"]; HALL = X["hall"]
LINK = {"CC0 1.0": "https://creativecommons.org/publicdomain/zero/1.0/", "CC BY 4.0": "https://creativecommons.org/licenses/by/4.0/"}
bad, F, works = [], {}, []; STEPS = (("far", ".far"), ("near", ""), ("full", ".full")); W = X["works"]; PART = X.get("parts", []); FAR = X.get("far", [])
names = [f"{w['id']}{k}.glb" for w in [*W, *PART] for _, k in STEPS] + [f"{f['id']}{k}.glb" for f in FAR for k in (".far", "")]; miss = [n for n in names if not (P / n).exists()]; assert not miss, miss
say = TO / f"{A}.decoded.json"; subprocess.run(["node", str(H / "tools/decode.mjs"), str(say), *(str(P / n) for n in names)], check=True); D = {Path(k).name: v for k, v in J(say).items()}; say.unlink()
BELOW = {w["id"]: w.get("below", 0) for w in W}
def card(d):
    import io; from PIL import Image
    n = struct.unpack("<I", d[12:16])[0]; g = json.loads(d[20:20 + n]); V = g["bufferViews"]; s = 0
    for q in g.get("images", []): v = V[q["bufferView"]]; w, h_ = Image.open(io.BytesIO(d[28 + n + v.get("byteOffset", 0):][:v["byteLength"]])).size; s += w * h_ * 4 * 4 / 3
    return round(s / 1e6)
def files(i, steps=STEPS):
    near = D[f"{i}.glb"]; size = [b - a for a, b in zip(near["lo"], near["hi"])]; out = {}
    for step, k in steps:
        f = f"{i}{k}.glb"; d = (P / f).read_bytes(); o = D[f]
        if "error" in o: bad.append(f"{f}: {o['error']}"); continue
        s = [b - a for a, b in zip(o["lo"], o["hi"])]; off = max(abs(a - b) for a, b in zip(s, size)) / max(size); mv = P / f"made/{i}{k}.moved.json"; m = J(mv) if mv.exists() else {}
        if m.get("near") != h(d): bad.append(f"{f}: not measured as it is now")
        elif not m["good"] and k == ".far" and m["worstMm"] <= X.get("far_exceptions", {}).get(i, {}).get("mm", 0): print(f"{f}: named exception, {m['worstMm']} mm at one spot, {m['limitMm']} allowed")
        elif not m["good"] and k != ".far" and m["worstMm"] <= X.get("full_exceptions" if ".full" in f else "near_exceptions", {}).get(i, {}).get("mm", 0): print(f"{f}: named exception, {m['worstMm']} mm at one spot, {m['limitMm']} allowed")
        elif not m["good"]: bad.append(f"{f}: {m['worstMm']} mm from the original, {m['limitMm']} allowed")
        if off > .01: bad.append(f"{f}: box {off * 100:.2f} % of the length off")
        if abs(o["lo"][1] + BELOW.get(i, 0)) > max(.0003, .004 * max(size)): bad.append(f"{f}: lowest point {o['lo'][1]:.5f}")
        if o["outside"]: bad.append(f"{f}: needs {o['outside']}")
        if re.search(rb"[A-Za-z]:[\\/]{1,2}[A-Za-z]|/(?:home|Users)/|file://", d[20:20 + struct.unpack("<I", d[12:16])[0]]): bad.append(f"{f}: holds a path")
        F[f"works/{f}"] = d; out[step] = {"file": f"works/{f}", "bytes": len(d), "triangles": int(o["triangles"]), "box": [round(x, 6) for x in s], "lowest": round(o["lo"][1], 4), "sha256": h(d), "needs": o["needs"], "card_mb": card(d)}
    pair = P / f"seen/{i}.pair.jpg.sha"
    if "near" in out and (not pair.exists() or pair.read_text().strip() != out["near"]["sha256"]): bad.append(f"{i}: no pair picture of the near file as it is now")
    return out, dict(zip(("width_x", "height_y", "depth_z"), (round(x, 6) for x in size)))
for w in W:
    d = (P / f"{w['id']}.glb").read_bytes(); m = json.loads(d[20:20 + struct.unpack("<I", d[12:16])[0]])["materials"]; e = [q.get("extensions", {}).get("KHR_materials_specular", {}) for q in m]
    if any("specularColorTexture" in q or "specularTexture" in q for q in e) and w.get("needs") != "shine-3.patch": bad.append(f"{w['id']}: must say needs shine-3.patch")
for w in W:
    i = w["id"]; g = w.get; lab = {k: w[k] for k in ("credit",) if w.get(k)}; lic = w["licence"] if w["licence"] in LINK else None; page = w["page"]
    if not lic: bad.append(f"{i}: licence not clear")
    if not lab.get("credit") or (lic or "?") not in lab["credit"]: bad.append(f"{i}: credit of the label: {lab.get('credit')}")
    f, size = files(i); works.append({"id": i, "title": w["title"], "maker": g("maker"), "date": g("date"), "place": g("place"), "material": g("material"), "holder": w["holder"], "owner": g("owner") or w["holder"], "number": g("number"), "credit_line": g("credit_line"), "model_by": w["model_by"], "licence": lic, "licence_link": LINK.get(lic), "licence_read": {"where": g("licence_where", "the model's own record"), "when": w["licence_read"]},
     "page": page, "museum_page": g("museum_page"), "credit": lab.get("credit"), "changes": w["changes"], "size_m": size, "size_stated": g("size_stated"), "size_from": w["size_from"], "size_note": g("size_note"), "front": None if g("front_known") == "front not known" else "+z", "front_known": g("front_known", "seen"), "front_note": w["front_note"], "sacred": g("sacred", False), "game": g("game", True), "rests": w["rests"], "hold": g("hold"), "below_m": g("below", 0), "hall": HALL, "stand": f"{HALL}-{w['stand']}", "stand_sure": g("stand_sure", True),
     "surface_note": g("surface_note"), "faults": g("faults"), "weight_g": g("weight_g"), "find_place": g("find_place"), "enlarged": g("enlarged"), "turn": NEW[i].get("turn") or [], **({"needs": g("needs")} if g("needs") else {}), "files": f})
parts = []
for q in PART: f, size = files(q["id"]); parts.append({"id": q["id"], "of": q["of"], "hall": HALL, "size_m": size, "note": q["note"], "files": f})
far = []
for q in FAR: f, size = files(q["id"], (("far", ".far"),)); far.append({"id": q["id"], "stand": f"{HALL}-{q['stand']}", "size_m": size, "note": q["note"], "files": f})
if bad: print(*bad, sep="\n")
S = {"hall": HALL, "made": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%MZ"), "units": "metres; x to the right, y up, z towards the visitor", "full_step": "in the archive", "works": works, **({"parts": parts} if parts else {}), **({"far_only": far} if far else {})}
r = (H / "archive-readme.md").read_text("utf-8").replace("{hall}", HALL).rstrip() + "\n" + "".join(f"- {x}\n" for x in X.get("readme", []))
q = r.index("\n") + 1; r = r[:q] + "".join(f"\n**{x}**\n" for x in X.get("first", [])) + r[q:]
if X.get("say_card"): r += "- `card_mb` = what the pictures of a file take on the graphics card once unpacked, in millions of bytes, if the engine does not pack them itself. Full files: " + ", ".join(f"{v['id']} {v['files']['full']['card_mb']}" for v in works) + ".\n"
r = "For drawing; engine proof to come.\n\n" + r if A.endswith("-draw") else r
T = json.dumps(S, ensure_ascii=False, indent=1); PRIVATE = re.compile(r"(?<![A-Za-z])[A-Za-z]:[\\/]{1,2}[A-Za-z]|/(?:home|Users|mnt|tmp)/|[\w.+-]+@[\w-]+\.\w{2,}|file://", re.I); assert not PRIVATE.search(T) and not PRIVATE.search(r)
(TO / f"{A}.sources.json").write_text(T, "utf-8", newline="\n"); (TO / f"{A}.README.md").write_text(r, "utf-8", newline="\n")
print(*(f"{v['id']} {v.get('stand', v.get('of'))} {list(v['size_m'].values())} {[q['triangles'] for q in v['files'].values()]} {v.get('changes', '')}" for v in [*works, *parts, *far]), sep="\n"); print(len(F), "files", sum(map(len, F.values())) / 1e6, "MB")
if bad: raise SystemExit(f"{len(bad)} faults, nothing packed")
if sys.argv[4:] == ["check"]: raise SystemExit(0)
assert not OUT.exists(), f"{A}.zip is there already"; part = OUT.with_suffix(".part")
with zipfile.ZipFile(part, "w", zipfile.ZIP_STORED) as o:
    for n, d in (("README.md", r.encode()), ("sources.json", T.encode()), *sorted(F.items())): e = zipfile.ZipInfo(n, (2026, 12, 26, 0, 0, 0)); e.external_attr = 0o644 << 16; o.writestr(e, d)
with zipfile.ZipFile(part) as o: assert o.testzip() is None and all(h(o.read(q["file"])) == q["sha256"] for v in [*works, *parts, *far] for q in v["files"].values()) and len(o.namelist()) == len(F) + 2
os.replace(part, OUT); k = h(OUT.read_bytes()); Path(str(OUT) + ".sha256").write_text(f"{k}  {A}.zip\n", newline="\n"); print(A, k, OUT.stat().st_size)
