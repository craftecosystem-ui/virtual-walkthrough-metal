import runpy, sys, bpy
sys.argv = ["x", "--", "jobs/dry.json"]
g = runpy.run_path("scene.py", run_name="dry")
m = bpy.data.materials["flame"]
print("DRY flame nodes", len(m.node_tree.nodes), "surface", m.node_tree.nodes["Material Output"].inputs[0].links[0].from_node.bl_idname)
bad = [i.filepath for i in bpy.data.images if not __import__("os").path.exists(bpy.path.abspath(i.filepath))]
print("DRY images", len(bpy.data.images), "missing", bad)
print("DRY lights", [(o.data.type, round(o.data.energy, 1), tuple(round(v, 2) for v in o.data.color)) for o in bpy.data.objects if o.type == "LIGHT"][:3])
print("DRY", g["peak"](), "GB")
