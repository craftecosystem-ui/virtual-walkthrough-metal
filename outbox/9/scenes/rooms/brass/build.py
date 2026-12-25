import skins
from paint import table

t = table("brass")
for what in ["petal0", "petal1", "petal2", "petal3", "cap", "stone", "bands", "degrees", "ticks", "discs", "tiles", "fence"]:
    skins.petal(t, int(what[-1])) if what.startswith("petal") else getattr(skins, what)(t)

import shapes

shapes.main(True)
