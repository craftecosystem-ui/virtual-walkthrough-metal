import sys

import numpy as np

import relief

FINER = {"k": 1.0}
SHEETS, LOG = {}, []
_init = relief.Sheet.__init__


def init(self, w, h, px, fine=None, x0=None, y0=0.0, ring=False):
    _init(self, w, h, px * FINER["k"], fine, x0, y0, ring)


def mesh(self, sd=None, thick=.05, back=False, close=(), edge=.008, E=None):
    LOG.append((self, sd, self.wear() if E is None else E))
    V = np.array([[self.x0, self.y0, 0], [self.x0 + .01, self.y0, 0], [self.x0 + .01, self.y0 + .01, 0], [self.x0, self.y0 + .01, 0]], float)
    return V, V[:, :2], np.full(4, .5), np.array([[0, 1, 2, 3]]), None


relief.Sheet.__init__ = init
relief.Sheet.mesh = mesh
import forms

_put = forms.put


def put(name, skin, M, places=((0, 0, 0, 0, 1),), smooth_=True):
    if LOG:
        SHEETS[name] = LOG[-1]
        LOG.clear()
    _put(name, skin, M, places)


forms.put = put


def take(what, finer=1.0, *args):
    FINER["k"] = finer
    SHEETS.clear()
    LOG.clear()
    forms.PLACE.clear()
    forms.FLAMES.clear()
    {"post": forms.post_, "round": forms.round_}.get(what, getattr(forms, what, None))(*args)
    FINER["k"] = 1.0
    return dict(SHEETS), {k: np.array(v, float).reshape(-1, 5) for k, v in forms.PLACE.items() if v}, {k: np.array(v, float).reshape(-1, 4) for k, v in forms.FLAMES.items() if v}
