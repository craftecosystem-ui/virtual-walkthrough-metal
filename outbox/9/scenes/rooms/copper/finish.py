import hashlib
import importlib.util
import io
import json
import urllib.request
import zipfile

from form import BELLS, ROOMS, __file__ as form_at
from pathlib import Path

LIVE = ("work", "side", "back", "rake", "sheet", "steps", "crown", "under", "ember", "inside", "making")


KEPT = "https://github.com/craftecosystem-ui/virtual-walkthrough-metal/releases/download/metal-baked/"


def kept(told):
    """Light and shapes of a bake that is kept already, for a job that makes only the panoramas anew. They belong together, so all come from there."""
    a = urllib.request.urlopen(KEPT + told["file"], timeout=300).read()
    assert hashlib.sha256(a).hexdigest() == told["sha256"], "not the bake that was asked for"
    to = BELLS / "shapes/copper/next"
    with zipfile.ZipFile(io.BytesIO(a)) as k:
        for n in ("light.npy", "room.glb", "middle.glb", "far.glb"):
            b = k.read(f"copper/{n}")
            print(n, "from", told["file"], "; built again it is", "the same" if (to / n).exists() and (to / n).read_bytes() == b else "not there" if not (to / n).exists() else "NOT THE SAME")
            (to / n).write_bytes(b)
        return json.loads(k.read("copper/room.json"))


def main():
    job = json.loads(Path(__file__).with_name("job.json").read_text(encoding="utf-8"))
    old = kept(job["kept"]) if "kept" in job else None
    at = importlib.util.spec_from_file_location("bell_finish", Path(form_at).with_name("finish.py"))
    tool = importlib.util.module_from_spec(at)
    at.loader.exec_module(tool)
    tool.main("copper")
    info = json.loads((BELLS / "shapes/copper/info.json").read_text(encoding="utf-8"))
    lights = info["lights"]
    p = ROOMS / "copper/room.json"
    q = json.loads(p.read_text(encoding="utf-8"))
    assert len(lights) == len(q["beams"])
    q["beams"] = [{**b, **({"gleam": False} if l.get("dark") else {})} for b, l in zip(q["beams"], lights) if l["name"] in LIVE]
    for w in info["works"]:                               # each work in its true size, and its enlargement where it has one
        s = q["stands"][f"copper-{w['spot']}"]
        for k in ("scale", "pose", "shift"):
            s.pop(k, None)
        more = {"at": [round(w[k], 4) for k in "xyz"], "turn": round(w["turn"], 2), "pose": w.get("pose"), "shift": w.get("shift")}
        s["large" if w.get("large") else "small"] = {"file": w["id"], **more, **({"scale": w["scale"]} if w.get("large") else {})}
    for s in q["stands"].values():
        s.update({k: s["small"][k] for k in ("pose", "shift") if s.get("small", {}).get(k)})
    p.write_text(json.dumps(q, indent=1), encoding="utf-8")
    if old:
        print("against the kept bake, other in room.json:", ", ".join(k for k in sorted(old | q) if old.get(k) != q.get(k)) or "nothing")
        assert old["skins"] == q["skins"], "the skins are not those of the kept bake"
    print("live lamps", len(q["beams"]), "of", len(lights), "; seen in the panoramas", sum(bool(l.get("seen")) for l in lights), "; the others only in the light picture")


if __name__ == "__main__":
    main()
