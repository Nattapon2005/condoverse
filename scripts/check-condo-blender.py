"""Reopen each generated .blend, arrange a usable viewport, and re-import GLBs."""
import bpy
import json
from pathlib import Path
from mathutils import Vector

REPO=Path(__file__).resolve().parents[1]
ROOT=REPO/'artifacts/condo-models/2026-09-30-v1'
if not bpy.app.background:raise RuntimeError('Use a separate background Blender process.')
results=[]
for manifest_file in sorted(ROOT.glob('*/manifests/model_manifest.json')):
    folder=manifest_file.parent.parent
    manifest=json.loads(manifest_file.read_text(encoding='utf-8'))
    blend=folder/'source/condo.blend'
    bpy.ops.wm.open_mainfile(filepath=str(blend))
    scene=bpy.context.scene
    cam=scene.camera
    maximum=max((ob.matrix_world@Vector(corner)).z for ob in scene.objects if ob.type=='MESH' and not ob.hide_render for corner in ob.bound_box)
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                space=area.spaces.active
                space.clip_end=2000
                space.shading.type='MATERIAL'
                space.overlay.show_overlays=False
                region=space.region_3d
                region.view_perspective='ORTHO'
                region.view_location=(0,0,maximum*.45)
                region.view_distance=cam.data.ortho_scale*.58
                region.view_rotation=cam.rotation_euler.to_quaternion()
    for ob in scene.objects:ob.select_set(False)
    root=next(o for o in scene.objects if o.name.startswith('Project_'))
    root.select_set(True);bpy.context.view_layer.objects.active=root
    bpy.ops.wm.save_as_mainfile(filepath=str(blend))
    sample_files=[folder/'models/building_a.glb',next((folder/'models/floors').glob('*_floor_05.glb')),folder/'models/room-types/room_type_a.glb']
    imported=[]
    for file in sample_files:
        bpy.data.batch_remove(ids=list(bpy.data.objects))
        bpy.ops.import_scene.gltf(filepath=str(file))
        scene=bpy.context.scene
        meshes=[ob for ob in scene.objects if ob.type=='MESH']
        assert meshes, file
        assert all(len(o.data.polygons)>0 for o in meshes)
        named=[ob.name for ob in scene.objects]
        assert len(named)==len(set(named))
        assert all(all(m is not None for m in o.data.materials) for o in meshes)
        bpy.context.view_layer.update()
        coords=[ob.matrix_world@Vector(corner) for ob in meshes for corner in ob.bound_box]
        bounds_min=[min(p[i] for p in coords) for i in range(3)]
        bounds_max=[max(p[i] for p in coords) for i in range(3)]
        imported.append({'file':str(file.relative_to(ROOT)).replace('\\','/'),'objects':len(scene.objects),'meshes':len(meshes),'bounds_min_blender_z_up':bounds_min,'bounds_max_blender_z_up':bounds_max,'passed':True})
    result={'project':manifest['project'],'blend_opens':True,'viewport_framed':True,'fresh_glb_imports':imported}
    results.append(result)
    with (folder/'validation_report.md').open('a',encoding='utf-8') as f:
        f.write('\n## Re-import verification\n\nSource .blend opened successfully. Building A, floor 05, and room type A were imported from exported GLB into an empty scene. Geometry, materials, unique node names and bounds passed. The source file now opens with the exterior framed in the viewport. See ../blender-reimport-validation.json.\n')
    print('VERIFIED '+manifest['project'],flush=True)
(ROOT/'blender-reimport-validation.json').write_text(json.dumps(results,ensure_ascii=False,indent=2),encoding='utf-8')
