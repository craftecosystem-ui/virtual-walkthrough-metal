import sys

from paint import see

for n in sys.argv[2:]:
    name, *w = n.split(":")
    see("gold", name, 1600, [float(v) for v in w[0].split(",")] if w else None).save(f"{sys.argv[1]}/{name}.jpg", quality=88)
