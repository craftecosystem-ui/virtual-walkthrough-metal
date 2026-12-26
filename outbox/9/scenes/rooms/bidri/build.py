import skins
from paint import table

t = table("bidri")
for k in skins.ALL:
    skins.ALL[k](t)

import shapes

shapes.main(True)
