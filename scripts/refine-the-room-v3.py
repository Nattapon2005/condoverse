"""Refine the saved v2 source in an isolated worker; write only a new v3 delivery."""
import bpy, bmesh, hashlib, importlib.util, json, shutil
from pathlib import Path
from mathutils import Vector

REPO = next(p for p in Path(__file__).resolve().parents if (p/'src/content/residence-catalog.json').exists())
VERSION = '2026-10-03-v3'
SOURCE = REPO/'artifacts/condo-models/2026-10-02-v2/the-room-sukhumvit-38'
OUT = REPO/'artifacts/condo-models'/VERSION
DEST = OUT/'the-room-sukhumvit-38'

def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def log(message):
    print('ROOM_V3: '+message, flush=True)

def main():
    if not bpy.app.background:
        raise RuntimeError('Run only with --background --factory-startup')
    if DEST.exists():
        raise RuntimeError('Output already exists; preserve the previous delivery')
    source_hash = digest(SOURCE/'source/condo.blend')
    bpy.ops.wm.open_mainfile(filepath=str(SOURCE/'source/condo.blend'))
    scene = bpy.context.scene
    original_camera = scene.camera
    root = bpy.data.objects['Project_TheRoomSukhumvit38']
    tower = bpy.data.objects['Building_A']
    floors = [bpy.data.objects[f'Floor_{n:02d}'] for n in range(1, 27)]
    original_parents = {o.name: o.parent.name if o.parent else None for o in scene.objects}
    for name in ['source', 'models/floors', 'models/room-types', 'previews', 'manifests']:
        (DEST/name).mkdir(parents=True, exist_ok=True)
    for name in ['references', 'images']:
        shutil.copytree(SOURCE/name, DEST/name)
    for name in ['node_mapping.csv', 'room_media.json']:
        shutil.copy2(SOURCE/'manifests'/name, DEST/'manifests'/name)
    shutil.copy2(SOURCE/'models/room-types/room_type_a.glb', DEST/'models/room-types/room_type_a.glb')
    helper_path = SOURCE/'source/condo_geometry.py'
    spec = importlib.util.spec_from_file_location('geometry', helper_path)
    helper = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(helper)
    helper.SCENE = scene
    helper.OUT = OUT

    # A shared camera/lighting setup makes before/after materials comparable.
    camera_data = bpy.data.cameras.new('Camera_ReferencePerspective')
    camera = bpy.data.objects.new('Camera_ReferencePerspective', camera_data)
    scene.collection.objects.link(camera)
    camera.location = (-87, -157, 29)
    camera.rotation_euler = (Vector((0, 0, 40))-camera.location).to_track_quat('-Z', 'Y').to_euler()
    camera_data.type = 'PERSP'
    camera_data.lens = 49
    camera_data.clip_end = 2000
    scene.camera = camera
    scene.render.resolution_x = 1000
    scene.render.resolution_y = 1200
    scene.render.resolution_percentage = 100
    scene.eevee.taa_render_samples = 48
    log('Rendering v2 from the comparison camera')
    helper.render(DEST/'previews/before-perspective.png')

    # Only isolated decorative leaf quads are thinned. Connected canopy masses
    # and branches remain intact, as do shared mesh instances and parent nodes.
    foliage = []
    seen = set()
    for obj in [root, *root.children_recursive]:
        if obj.type != 'MESH' or obj.data.as_pointer() in seen:
            continue
        seen.add(obj.data.as_pointer())
        leaf_slots = {i for i, m in enumerate(obj.data.materials) if m and m.name.startswith('R38_leaf')}
        if not leaf_slots:
            continue
        mesh = obj.data
        bm = bmesh.new()
        bm.from_mesh(mesh)
        leaves = [f for f in bm.faces if f.material_index in leaf_slots and len(f.verts) == 4 and all(len(v.link_faces) == 1 for v in f.verts)]
        if leaves:
            before = sum(len(f.verts)-2 for f in bm.faces)
            discard = [f for i, f in enumerate(leaves) if i % 6 != 0]
            vertices = [v for f in discard for v in f.verts]
            bmesh.ops.delete(bm, geom=vertices, context='VERTS')
            after = sum(len(f.verts)-2 for f in bm.faces)
            bm.to_mesh(mesh)
            mesh.update()
            foliage.append({'mesh': mesh.name, 'leaf_quads_before': len(leaves), 'leaf_quads_after': len(leaves)-len(discard), 'triangles_before': before, 'triangles_after': after, 'instances': sum(o.type == 'MESH' and o.data == mesh for o in root.children_recursive)})
        bm.free()
    assert foliage, 'Expected decorative leaf geometry in source'

    palette = {
        'R38_copper': ((.235, .091, .048, 1), .52),
        'R38_copper_light': ((.32, .135, .070, 1), .48),
        'R38_curtain': ((.43, .425, .405, 1), .9),
        'R38_curtain_shade': ((.235, .25, .25, 1), .88),
    }
    material_changes = []
    for name, (color, roughness) in palette.items():
        material = bpy.data.materials[name]
        shader = next(n for n in material.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
        material_changes.append({'name': name, 'before_color': list(shader.inputs['Base Color'].default_value), 'after_color': color, 'before_roughness': shader.inputs['Roughness'].default_value, 'after_roughness': roughness})
        shader.inputs['Base Color'].default_value = color
        shader.inputs['Roughness'].default_value = roughness
        material.diffuse_color = color

    # Check all existing hierarchy relations, including the unchanged interior.
    assert all((bpy.data.objects[name].parent.name if bpy.data.objects[name].parent else None) == parent for name, parent in original_parents.items())
    assert sum(o.name.startswith('Room_') and o.type == 'EMPTY' for o in tower.children_recursive) == 241
    bpy.context.view_layer.update()
    log('Rendering v3 comparison')
    helper.render(DEST/'previews/after-perspective.png')
    scene.camera = original_camera
    scene.render.resolution_x = scene.render.resolution_y = 1100
    helper.render(DEST/'previews/building.png')
    scene.camera = bpy.data.objects['Camera_Front']
    helper.render(DEST/'previews/front.png')
    scene.camera = original_camera
    scene.name = 'The Room Sukhumvit 38 | Exterior v3 review'
    scene['review_status'] = 'Photo-guided demonstration; likeness not approved'

    log('Exporting project, building and 26 floors')
    metrics = [helper.export_glb(DEST/'models/project.glb', root), helper.export_glb(DEST/'models/building_a.glb', tower, True)]
    for n, floor in enumerate(floors, 1):
        metrics.append(helper.export_glb(DEST/f'models/floors/a_floor_{n:02d}.glb', floor, True))
    manifest = json.loads((SOURCE/'manifests/model_manifest.json').read_text(encoding='utf8'))
    metrics.extend(m for m in manifest['exports'] if '/room-types/' in m['file'])
    manifest.update(version=VERSION, exports=metrics, database_modified=False, scope='Saved-source material refinement, shared-camera review, decorative leaf reduction. All existing Floor/Room nodes and illustrative interior retained; not yet integrated into website.')
    (DEST/'manifests/model_manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding='utf8')
    bpy.ops.wm.save_as_mainfile(filepath=str(DEST/'source/condo.blend'))
    shutil.copy2(Path(__file__), DEST/'source/refine-the-room-v3.py')
    shutil.copy2(helper_path, DEST/'source/condo_geometry.py')
    assert digest(SOURCE/'source/condo.blend') == source_hash, 'Source must not change'
    report = {'version': VERSION, 'source': str(SOURCE/'source/condo.blend'), 'source_sha256_before': source_hash, 'source_sha256_after': digest(SOURCE/'source/condo.blend'), 'source_unchanged': True, 'existing_parent_relations_preserved': True, 'floor_count': 26, 'demonstration_rooms': 241, 'material_changes': material_changes, 'foliage': foliage, 'exports': metrics, 'website_integrated': False, 'likeness_approved': False}
    (DEST/'refinement-report.json').write_text(json.dumps(report, indent=2), encoding='utf8')
    log('Export/render complete; external validation required: '+str(DEST))

if __name__ == '__main__':
    main()
