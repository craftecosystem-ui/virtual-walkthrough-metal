"""One line of JSON for each bake job of a room: python stages.py <room> <job.json>. With more than four captures each has a job of its own."""
import json
import sys


OUTSIDE = ("body", "crossings", "field", "sky")           # seen from outside or under the open sky


def exposure(room, job):
    """What the camera adds to each shot, by name. The museum shows every room at 0, so a room is drawn at 0 too."""
    all_ = job.get("exposure", .5 if room in OUTSIDE else 0)
    each = {q["name"]: q.get("exposure", 0 if q.get("afar") and "exposure" not in job else all_) for q in job.get("shots", [])}
    wrong = {k: v for k, v in each.items() if v and not next(q for q in job["shots"] if q["name"] == k).get("afar")} or ({"job.json": all_} if all_ else {})
    if room not in OUTSIDE and wrong:
        raise SystemExit(f"{room}: exposure " + ", ".join(f"{v} ({k})" for k, v in wrong.items()) + f" is refused, a room is drawn at 0 as the museum shows it. Raise the lamps by 2^exposure instead (here {2 ** max(wrong.values()):.2f} times). Only a trial picture from afar may keep its own: \"afar\": true at the shot.")
    return each


def test():
    shot = dict(name="door")
    assert exposure("copper", dict(shots=[shot])) == {"door": 0} and exposure("sky", dict(shots=[shot])) == {"door": .5} and exposure("crossings", dict(exposure=.6, shots=[shot])) == {"door": .6}
    assert exposure("copper", dict(shots=[shot, dict(name="far", exposure=.8, afar=True)])) == {"door": 0, "far": .8}
    for job in (dict(exposure=.6, shots=[shot]), dict(shots=[dict(name="door", exposure=.3)]), dict(exposure=.6, shots=[])):
        try:
            exposure("copper", job)
        except SystemExit as e:
            assert "Raise the lamps" in str(e)
        else:
            raise SystemExit(f"stages.py: {job} was not refused")
    print("stages.py: an exposure other than 0 is refused in a room, allowed outside and from afar")


def stages(room, job):
    caps = [c["file"] for c in job.get("captures", [])]
    light = ["light"] if job.get("bake") else []
    lots = [light, *([c] for c in caps)] if len(caps) > 4 else [light + caps]
    return [{"room": room, "do": ",".join(q), "name": str(k + 1)} for k, q in enumerate(q for q in lots if q)]


if __name__ == "__main__":
    if sys.argv[1:] == ["test"]:
        sys.exit(test())
    told = json.load(open(sys.argv[2], encoding="utf-8"))
    exposure(sys.argv[1], told)
    for q in stages(sys.argv[1], told):
        print(json.dumps(q, separators=(",", ":")))
