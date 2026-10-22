"""Check source hierarchy/movement and fresh imports without saving source."""
import bpy,json,sys,math,contextlib,io
from pathlib import Path
from mathutils import Vector
assert bpy.app.background
folder=Path(sys.argv[sys.argv.index('--')+1]).resolve()
m=json.loads((folder/'manifests/model_manifest.json').read_text(encoding='utf8'))
bpy.ops.wm.open_mainfile(filepath=str(folder/'source/condo.blend'))
scene=bpy.context.scene;source_objects=len(scene.objects);floors=rooms=0;files=[]
for building in m['buildings']:
    code=building['building'].split('_')[-1];tower=bpy.data.objects[building['building']]
    for n in range(1,building['floor_count']+1):
        prefix=code+'_' if len(m['buildings'])>1 else ''
        floor=bpy.data.objects[f'{prefix}Floor_{n:02d}'];assert floor.parent==tower
        units=[o for o in floor.children if o.type=='EMPTY' and (o.name.startswith('Room_') or '_Room_' in o.name)]
        assert units;rooms+=len(units);floors+=1
        if n in [1,5,building['floor_count']]:
            meshes=[o for o in floor.children_recursive if o.type=='MESH'];bpy.context.view_layer.update()
            before=[o.matrix_world.translation.copy() for o in meshes];start=floor.location.copy()
            floor.location.x+=50;bpy.context.view_layer.update()
            assert all(abs((o.matrix_world.translation-p).x-50)<.001 for o,p in zip(meshes,before))
            floor.location=start;bpy.context.view_layer.update()
    files.extend([f'models/building_{code.lower()}.glb',f'models/floors/{code.lower()}_floor_05.glb'])
files.append(m['room_types'][0]['model']);checks=[]
for rel in files:
    for ob in list(bpy.data.objects):bpy.data.objects.remove(ob,do_unlink=True)
    with contextlib.redirect_stdout(io.StringIO()):bpy.ops.import_scene.gltf(filepath=str(folder/rel))
    bpy.context.view_layer.update();meshes=[o for o in bpy.context.scene.objects if o.type=='MESH']
    assert meshes and all(o.data.polygons and all(mat for mat in o.data.materials) for o in meshes)
    assert all(math.isfinite(v) for o in meshes for corner in o.bound_box for v in o.matrix_world@Vector(corner))
    checks.append({'file':rel,'meshes':len(meshes),'passed':True})
report={'passed':True,'floors':floors,'demonstration_rooms':rooms,'source_objects':source_objects,'source_saved':False,'sample_floor_movements_per_building':[1,5,'top'],'fresh_imports':checks}
(folder/'blender-reimport-validation.json').write_text(json.dumps(report,indent=2),encoding='utf8');print(json.dumps(report))
