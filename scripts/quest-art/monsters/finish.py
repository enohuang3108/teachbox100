# 匯出前的收尾：焊回接縫、把每隻減到面數預算內、維持平滑（硬邊照角度保留），再匯出給遊戲用的 glb。
# blender -b --factory-startup -P finish.py -- <輸入.glb> <輸出.glb> <三角形上限>
import sys, math, bpy
src, dst, budget = sys.argv[sys.argv.index("--") + 1:][:3]
budget = int(budget)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
tris = lambda o: sum(len(p.vertices) - 2 for p in o.data.polygons)

def only(o):
    for s in bpy.context.selected_objects: s.select_set(False)
    o.select_set(True); bpy.context.view_layer.objects.active = o

# glTF 匯入會把接縫的頂點拆開，減面前先焊回去，不然會裂出一條縫
for o in meshes:
    only(o)
    bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.mesh.remove_doubles(threshold=0.0005); bpy.ops.object.mode_set(mode="OBJECT")
total = sum(tris(o) for o in meshes)
ratio = min(1.0, budget / max(1, total))
for o in meshes:
    only(o)
    if ratio < 1:
        m = o.modifiers.new("decimate", "DECIMATE"); m.ratio = ratio; m.use_collapse_triangulate = True
        bpy.ops.object.modifier_apply(modifier=m.name)
    bpy.ops.object.shade_auto_smooth(angle=math.radians(50))
    for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
print("tris", total, "->", sum(tris(o) for o in meshes))
bpy.ops.export_scene.gltf(filepath=dst, export_format="GLB", export_apply=True, export_yup=True, export_animations=False, export_cameras=False, export_lights=False)
