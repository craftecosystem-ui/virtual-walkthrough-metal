"""Hands shapes and lamps made for a ring (rings/lib.py, `Ring`) to graft.py: the floor lies at 0 there, and in the museum's heights here."""
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[1] / "rings"))
from lib import PLAN, lattice  # noqa: E402
from solid import Parts  # noqa: E402


class Coat:
    def __init__(self, me, stop=1.0):
        self.me, self.Y, self.stop = me, PLAN["floors"][me], stop      # stop: as the ring has it
        self.parts, self.lights, self.more, self.trial = Parts(), [], {}, []

    def add(self, skin, M, name, dens=1.0):
        for P, N, T, I in M if isinstance(M, list) else [M]:
            self.parts.add(name, f"{self.me}-{skin}", P + [0, self.Y, 0], N, T, I)
            self.parts.m[(name, f"{self.me}-{skin}")][-1]["grid"] = lattice(len(P), I) if len(P) > 4 else None  # a single face may tell its corners round about, not row by row; so that the farther steps can be thinned

    def light(self, name, kind, at, power, colour, size, to, **more):
        up = lambda p: [float(p[0]), float(p[1]) + self.Y, float(p[2])]
        self.lights.append(dict(name=name, kind=kind, at=up(at), power=round(power * self.stop, 2), colour=list(colour), size=size, to=up(to), **more))
