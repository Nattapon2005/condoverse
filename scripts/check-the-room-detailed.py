"""Read-only source verification and isolated fresh GLB imports; never saves the source."""
import bpy, json, math, sys
from pathlib import Path
from mathutils import Vector
if not bpy.app.background:raise RuntimeError('Dedicated background worker required')
repo=Path(__file__).resolve().parents[1]
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
folder=(Path(args[0]).resolve() if args else repo/'artifacts/condo-models/2026-10-02-v2')/'the-room-sukhumvit-38'
bpy.ops.wm.open_mainfile(filepath=str(folder/'source/condo.blend'))
scene=bpy.context.scene
assert len([o for o in scene.objects if o.name.startswith('Floor_') and o.type=='EMPTY'])==26
assert bpy.data.objects['RoomType_A'].hide_render
assert scene.camera.name=='Camera_ThreeQuarter'
source_objects=len(scene.objects)
results=[]
for rel in ['models/building_a.glb','models/floors/a_floor_10.glb','models/floors/a_floor_15.glb','models/room-types/room_type_a.glb']:
    for ob in list(bpy.data.objects):bpy.data.objects.remove(ob,do_unlink=True)
    bpy.ops.import_scene.gltf(filepath=str(folder/rel))
    bpy.context.view_layer.update()
    meshes=[o for o in bpy.context.scene.objects if o.type=='MESH']
    assert meshes
    assert all(o.data.polygons and all(m for m in o.data.materials) for o in meshes)
    coords=[o.matrix_world@Vector(c) for o in meshes for c in o.bound_box]
    assert all(math.isfinite(v) for p in coords for v in p)
    results.append({'file':rel,'meshes':len(meshes),'bounds_min':[min(p[i] for p in coords) for i in range(3)],'bounds_max':[max(p[i] for p in coords) for i in range(3)],'passed':True})
report={'source_opens':True,'source_objects':source_objects,'source_saved_during_check':False,'floors':26,'fresh_imports':results,'passed':True}
(folder/'blender-reimport-validation.json').write_text(json.dumps(report,indent=2),encoding='utf8')
print('ROOM_CHECK: '+json.dumps(report))
