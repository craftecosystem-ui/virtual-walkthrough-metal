import skins
from paint import table

t = table("brass")
for what in skins.ALL:
    skins.petal(t, int(what[-1])) if what.startswith("petal") else getattr(skins, what)(t)

import shapes

shapes.main(True)
