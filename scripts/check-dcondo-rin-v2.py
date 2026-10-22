"""Read-only source check and isolated GLB imports for the dcondo v2 delivery."""
import bpy, json, math, contextlib, io
from pathlib import Path
from mathutils import Vector

assert bpy.app.background, 'Use an isolated background worker'
ROOT=Path(__file__).resolve().parents[1]/'artifacts/condo-models/2026-10-10-dcondo-v2/dcondo-rin'
bpy.ops.wm.open_mainfile(filepath=str(ROOT/'source/condo.blend'))
scene=bpy.context.scene
floors=[o for o in scene.objects if o.type=='EMPTY' and '_Floor_' in o.name]
rooms=[o for o in scene.objects if o.type=='EMPTY' and '_Room_' in o.name]
assert len(floors)==16 and len(rooms)==256
assert all(r.parent in floors for r in rooms)
assert all(len([r for r in f.children if r in rooms])==16 for f in floors)
assert scene.camera.name=='Camera_Rin_Overview'
for floor in floors:
    bpy.context.view_layer.update()
    meshes=[o for o in floor.children_recursive if o.type=='MESH']
    before=[o.matrix_world.translation.copy() for o in meshes]
    fixed=bpy.data.objects['Building_B' if floor.name.startswith('A_') else 'Building_A']
    fixed_pos=fixed.matrix_world.translation.copy()
    start=floor.location.copy()
    floor.location.x+=50;bpy.context.view_layer.update()
    assert all(abs((o.matrix_world.translation-p).x-50)<.001 for o,p in zip(meshes,before))
    assert (fixed.matrix_world.translation-fixed_pos).length<.001
    floor.location=start;bpy.context.view_layer.update()
source_objects=len(scene.objects)
checks=[]
for rel in ['models/project.glb','models/building_a.glb','models/building_b.glb','models/floors/a_floor_05.glb','models/floors/b_floor_08.glb','models/room-types/room_type_a.glb']:
    for ob in list(bpy.data.objects):bpy.data.objects.remove(ob,do_unlink=True)
    with contextlib.redirect_stdout(io.StringIO()):bpy.ops.import_scene.gltf(filepath=str(ROOT/rel))
    bpy.context.view_layer.update()
    meshes=[o for o in bpy.context.scene.objects if o.type=='MESH']
    assert meshes and all(o.data.polygons and all(m for m in o.data.materials) for o in meshes)
    coords=[o.matrix_world@Vector(c) for o in meshes for c in o.bound_box]
    assert all(math.isfinite(v) for p in coords for v in p)
    checks.append({'file':rel,'meshes':len(meshes),'passed':True})
report={'passed':True,'source_objects':source_objects,'floors':16,'demonstration_rooms':256,'all_floor_movement_checks':True,'source_saved':False,'fresh_imports':checks}
(ROOT/'blender-reimport-validation.json').write_text(json.dumps(report,indent=2),encoding='utf8')
print(json.dumps(report))
