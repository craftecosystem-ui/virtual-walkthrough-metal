"""One line of JSON for each bake job of a room: python stages.py <room> <job.json>. With more than four captures each has a job of its own."""
import json
import sys


def stages(room, job):
    caps = [c["file"] for c in job.get("captures", [])]
    light = ["light"] if job.get("bake") else []
    lots = [light, *([c] for c in caps)] if len(caps) > 4 else [light + caps]
    return [{"room": room, "do": ",".join(q), "name": str(k + 1)} for k, q in enumerate(q for q in lots if q)]


if __name__ == "__main__":
    for q in stages(sys.argv[1], json.load(open(sys.argv[2], encoding="utf-8"))):
        print(json.dumps(q, separators=(",", ":")))
