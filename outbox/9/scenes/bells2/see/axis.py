from mathutils import Vector
for up in ("X", "Y"):
    q = Vector((.55, 0, 3.2)).to_track_quat("-Z", up)
    print("UP", up, "x", [round(v, 2) for v in q @ Vector((1, 0, 0))], "y", [round(v, 2) for v in q @ Vector((0, 1, 0))], "-z", [round(v, 2) for v in q @ Vector((0, 0, -1))])
