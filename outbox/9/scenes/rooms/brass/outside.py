"""What one sees between the floor and the rim: clouds to the horizon, the core and the other bells.
Drawn by scenes/bells/make/outside.py with the places of the shared tools."""
import importlib.util
from pathlib import Path

import form
import solid


def draw():
    spec = importlib.util.spec_from_file_location("bells_outside", Path(form.DESIGN).parent / "scenes/bells/make/outside.py")
    o = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(o)
    q = solid.Parts()
    for me in o.CUTS:
        if me != "brass":
            o.neighbour(q, me)
    o.round_(q)
    o.clouds(q)
    q.save(o.OUT)


if __name__ == "__main__":
    draw()
