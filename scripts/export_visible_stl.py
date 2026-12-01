"""Runs inside Blender. Writes the objects that are visible in a .blend to one STL.

    blender -b scene.blend --python scripts/export_visible_stl.py -- out.stl

Objects hidden in the outliner (boolean cutters, older versions of a shape) are
left out, so the result is the model as its author sees it. Modifiers are applied.
"""
import struct
import sys

import bpy

out = sys.argv[sys.argv.index("--") + 1]
depsgraph = bpy.context.evaluated_depsgraph_get()
triangles = []

for obj in bpy.context.view_layer.objects:
    if obj.type not in {"MESH", "FONT", "CURVE"} or obj.hide_get() or obj.hide_viewport:
        continue
    evaluated = obj.evaluated_get(depsgraph)
    mesh = evaluated.to_mesh()
    mesh.calc_loop_triangles()
    world = evaluated.matrix_world
    for tri in mesh.loop_triangles:
        triangles.append([tuple(world @ mesh.vertices[i].co) for i in tri.vertices])
    evaluated.to_mesh_clear()

with open(out, "wb") as f:
    f.write(b"\0" * 80)
    f.write(struct.pack("<I", len(triangles)))
    for a, b, c in triangles:
        f.write(struct.pack("<12fH", 0, 0, 0, *a, *b, *c, 0))

print(f"wrote {out} ({len(triangles)} triangles)")
