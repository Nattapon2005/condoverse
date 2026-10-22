"""Refine the saved dcondo demo in an isolated worker; preserve v1 and node IDs."""
import bpy, math, json, shutil, hashlib, importlib.util, contextlib, io, random
from pathlib import Path
from mathutils import Vector

REPO = Path(__file__).resolve().parents[1]
SOURCE = REPO/'artifacts/condo-models/2026-09-30-v1/dcondo-rin'
OUT = REPO/'artifacts/condo-models/2026-10-10-dcondo-v2'
DEST = OUT/'dcondo-rin'
H = 3.05

def log(s): print('DCONDO_V2: '+s, flush=True)
def sha(p): return hashlib.sha256(p.read_bytes()).hexdigest()

def replace(obj, batch):
    temporary = batch.object('Revision_Temporary')
    old = obj.data
    obj.data = temporary.data
    bpy.data.objects.remove(temporary, do_unlink=True)
    if old.users == 0: bpy.data.meshes.remove(old)
    obj.data.name = obj.name+'_Mesh'

def mat(key, color, metal=0, rough=.6):
    m = bpy.data.materials.new('RIN2_'+key)
    m.use_nodes = True
    n = next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
    n.inputs['Base Color'].default_value=(*color,1)
    n.inputs['Metallic'].default_value=metal
    n.inputs['Roughness'].default_value=rough
    m.diffuse_color=(*color,1)
    b.M[key]=m

def facade(room, n):
    width=8.3; depth=6.05
    side=1 if room.location.y>0 else -1
    fy=side*depth/2
    j=int(room.name[-2:])
    a=b.MeshBatch()
    # Neutral room geometry remains selectable and tintable by the viewer.
    a.box((0,fy-side*.22,H-.24),(width,.48,.48),'ivory')
    a.box((0,fy-side*.22,.20),(width,.48,.4),'ivory')
    for x in [-width/2+.19,width/2-.19]:
        a.box((x,fy-side*.22,H/2),(.38,.48,H),'ivory')
    # Two distinct bays: recessed balcony plus a full-height glazed window.
    balcony=2.55
    left=-width/2+.4
    a.box((left+balcony/2,fy-side*.68,H/2),(balcony,.12,H-.5),'shade')
    a.box((left+balcony,fy-side*.3,H/2),(.19,.70,H-.4),'taupe')
    x0=left+balcony+.18; x1=width/2-.4
    for k in range(3):
        span=(x1-x0)/3; x=x0+(k+.5)*span
        a.box((x,fy-side*.20,1.50),(span-.055,.08,2.28),'window'+str((n+j+k)%3))
        a.box((x,fy-side*.30,1.66),(span-.10,.025,1.92),'curtain')
        a.box((x0+k*span,fy-side*.1,1.50),(.055,.14,2.34),'silver')
    a.box((x1,fy-side*.1,1.5),(.055,.14,2.34),'silver')
    for z in [.38,1.05,2.65]:a.box(((x0+x1)/2,fy-side*.1,z),(x1-x0,.15,.055),'silver')
    if (j+n//2)%3==0:
        a.box((width/2-.33,fy-side*.02,H/2),(.36,.25,H-.32),'taupe')
    replace(bpy.data.objects[room.name+'_Windows'],a)
    a=b.MeshBatch()
    a.box((left+balcony/2,fy+side*.4,.11),(balcony,1.06,.22),'ivory')
    for z in [.28,1.17]:a.box((left+balcony/2,fy+side*.90,z),(balcony,.07,.055),'rail')
    for k in range(12):a.box((left+k*balcony/11,fy+side*.90,.72),(.033,.045,.91),'rail')
    for edge in [left,left+balcony]:
        a.box((edge,fy+side*.44,.72),(.04,.96,.91),'rail')
    replace(bpy.data.objects[room.name+'_Balcony'],a)

def canopy(batch,x,y,z,r,seed):
    rng=random.Random(seed)
    batch.beam((x,y,z),(x+.2,y,z+4.5),.13,'bark',7)
    for k in range(9):
        ang=k*math.tau/9; rr=r*rng.uniform(.25,.72)
        cx=x+math.cos(ang)*rr;cy=y+math.sin(ang)*rr;cz=z+4.4+rng.uniform(-.5,1.2)
        batch.beam((x,y,z+2.8),(cx,cy,cz),.06,'bark',5)
        # Intersecting low-poly ellipsoids, shared as one tree mesh.
        start=len(batch.v);rings=5;segments=9;radius=r*rng.uniform(.55,.82)
        for row in range(rings+1):
            phi=math.pi*row/rings
            for col in range(segments):
                theta=math.tau*col/segments
                batch.v.append((cx+radius*math.sin(phi)*math.cos(theta),cy+radius*math.sin(phi)*math.sin(theta),cz+radius*.8*math.cos(phi)))
        for row in range(rings):
            for col in range(segments):
                batch.f.append((start+row*segments+col,start+row*segments+(col+1)%segments,start+(row+1)*segments+(col+1)%segments,start+(row+1)*segments+col))
                batch.m.append('leaf'+str((k+col)%3))

def site(root):
    # Replace only the previous illustrative site, never residential hierarchy.
    for name in ['Site_Context','Lanna_Pavilion_Roof']:
        old=bpy.data.objects.get(name)
        if old:bpy.data.objects.remove(old,do_unlink=True)
    ground=b.MeshBatch();ground.box((0,0,-.55),(99,87,1.0),'paving')
    ground.box((0,0,-.06),(60,29,.18),'limestone')
    ground.box((0,0,.005),(49,16,.16),'water')
    for y in [-8.35,8.35]:ground.box((0,y,.06),(50.2,.7,.18),'sandstone')
    for x in [-24.85,24.85]:ground.box((x,0,.06),(.7,17.4,.18),'sandstone')
    # Pool tiled edging; no procedural texture is required by glTF.
    for x in range(-24,25):
        for y in [-8.02,8.02]:ground.box((x,y,.13),(.025,.06,.20),'waterline')
    for y in [-14.8,14.8]:
        ground.box((0,y,.32),(65,2.7,.58),'planter')
        ground.box((0,y,.64),(64.7,2.4,.12),'soil')
    for x in [-43,43]:ground.box((x,0,.02),(5.5,74,.18),'limestone')
    ground.object('Site_Ground_Pool_Deck',root)
    screens=b.MeshBatch()
    for x in [-29,29]:
        for cy in [-10,10]:
            for row in range(11):
                for col in range(10):
                    yy=cy-2.5+col*.52+(row%2)*.26
                    screens.box((x,yy,.22+row*.25),(.28,.34,.17),'terracotta')
    screens.object('Site_Perforated_Brick_Screens',root)
    furniture=b.MeshBatch()
    for y in [-10.4,10.4]:
        for x in [-21,-14,-7,0,7,14,21]:
            furniture.box((x,y,.4),(1.55,.66,.13),'linen')
            for dx in [-.6,.6]:furniture.box((x+dx,y,.2),(.08,.52,.36),'rail')
            furniture.beam((x+.7,y-.3,.46),(x+1.1,y-.3,.85),.05,'silver',5)
            furniture.box((x+.82,y,.66),(.5,.66,.14),'linen')
    furniture.object('Site_Pool_Loungers',root)
    # Entry clubhouse at the west end of the central garden, inspired by the
    # supplied gabled reception photographs. Placement is illustrative.
    pavilion=b.empty('Lanna_Clubhouse',root)
    p=b.MeshBatch();cx=-37
    p.box((cx,0,.13),(13,14,.26),'limestone')
    for x in [cx-5,cx+5]:
        for y in [-5,5]:p.box((x,y,3.5),(.48,.55,7),'ivory')
    for y in [-5,5]:
        p.box((cx,y,3.3),(10,.12,6.25),'window0')
        for x in range(-4,5):p.box((cx+x,y,3.4),(.13,.23,6.6),'wood')
    for x in [cx-5,cx+5]:
        for y in [-5,5]:p.beam((x,y,7),(x,0,11.2),.17,'wood',6)
        for y in [-3.6,-2.4,-1.2,0,1.2,2.4,3.6]:
            height=10.9-abs(y)*.82
            p.box((x,y,(height+1)/2),(.13,.14,height-1),'wood')
    p.object('Clubhouse_Columns_Glass_Screens',pavilion)
    roof=b.MeshBatch()
    for side in [-1,1]:
        roof.v.extend([(cx-6,0,11.4),(cx+6,0,11.4),(cx+6,side*6.3,6.8),(cx-6,side*6.3,6.8)])
        i=len(roof.v)-4;roof.f.append((i,i+1,i+2,i+3) if side==1 else (i+3,i+2,i+1,i));roof.m.append('roof')
        for j in range(30):
            x=cx-6+j*12/29
            roof.beam((x,0,11.43),(x,side*6.3,6.83),.025,'roofline',4)
    roof.object('Clubhouse_Pitched_Roof',pavilion)
    trees=b.empty('Landscape_Trees',root)
    templates=[]
    for k in range(3):
        tree=b.MeshBatch();canopy(tree,0,0,0,2.1,k+20)
        ob=tree.object('Tree_'+str(k),trees);templates.append(ob)
    positions=[(x,y) for y in [-15,15] for x in range(-27,34,8)]
    positions += [(x,y) for y in [-37,37] for x in range(-32,35,11)]
    for i,(x,y) in enumerate(positions):
        ob=templates[i] if i<3 else bpy.data.objects.new(f'Tree_{i:02d}',templates[i%3].data)
        if i>=3:b.SCENE.collection.objects.link(ob);ob.parent=trees
        ob.location=(x,y,.6 if abs(y)==15 else 0);ob.rotation_euler.z=i*.8
    shrubs=b.MeshBatch()
    for y in [-15,15]:
        for x in range(-31,33,2):
            shrubs.box((x,y,1.1),(1.8,1.9,.9),'leaf1')
            for j in range(4):shrubs.beam((x-.5+j*.32,y,.7),(x-.8+j*.48,y+.3,1.75),.035,'leaf2',4)
    shrubs.object('Site_Low_Planting',root)

def camera(name,target,eye,ortho=None):
    data=bpy.data.cameras.new(name);ob=bpy.data.objects.new(name,data);b.SCENE.collection.objects.link(ob)
    ob.location=eye;ob.rotation_euler=(Vector(target)-ob.location).to_track_quat('-Z','Y').to_euler()
    options=[x.identifier for x in data.bl_rna.properties['type'].enum_items]
    data.type=next(x for x in options if x==('ORTHO' if ortho else 'PERSP'))
    data.lens=30;data.clip_end=1000
    if ortho:data.ortho_scale=ortho
    return ob

def main():
    global b
    assert bpy.app.background, 'Dedicated background Blender required'
    assert not DEST.exists(), 'Preserve existing delivery; choose a new version'
    before=sha(SOURCE/'source/condo.blend')
    bpy.ops.wm.open_mainfile(filepath=str(SOURCE/'source/condo.blend'))
    spec=importlib.util.spec_from_file_location('rin_geometry',REPO/'scripts/build-condo-blender.py')
    b=importlib.util.module_from_spec(spec);spec.loader.exec_module(b)
    b.SCENE=bpy.context.scene;b.OUT=OUT
    b.M={m.name[len('dcondo-rin_'):]:m for m in bpy.data.materials if m.name.startswith('dcondo-rin_')}
    for key,col,metal,rough in [('ivory',(.72,.68,.57),0,.72),('taupe',(.30,.25,.19),0,.65),('shade',(.13,.12,.10),0,.8),('silver',(.52,.51,.46),.55,.36),('rail',(.12,.13,.12),.4,.4),('curtain',(.58,.56,.50),0,.85),('window0',(.25,.32,.33),.4,.22),('window1',(.34,.39,.39),.35,.25),('window2',(.19,.27,.29),.4,.24),('limestone',(.52,.49,.41),0,.8),('sandstone',(.55,.40,.25),0,.7),('waterline',(.045,.15,.17),0,.6),('planter',(.30,.25,.18),0,.8),('soil',(.075,.06,.035),0,1),('terracotta',(.37,.23,.12),0,.8),('bark',(.17,.11,.065),0,.95),('leaf0',(.13,.24,.10),0,.95),('leaf1',(.095,.19,.075),0,.95),('leaf2',(.20,.29,.12),0,.95),('roof',(.24,.15,.085),0,.82),('roofline',(.35,.24,.14),0,.82)]:mat(key,col,metal,rough)
    for name in ['source','models/floors','models/room-types','previews','manifests','references']:(DEST/name).mkdir(parents=True,exist_ok=True)
    shutil.copytree(SOURCE/'images',DEST/'images')
    shutil.copy2(SOURCE/'models/room-types/room_type_a.glb',DEST/'models/room-types/room_type_a.glb')
    for name in ['node_mapping.csv','room_media.json']:shutil.copy2(SOURCE/'manifests'/name,DEST/'manifests'/name)
    for file in ['cover.webp','photo-10.webp','photo-15.webp','photo-16.webp']:
        shutil.copy2(REPO/'public/images/residences/dcondo'/file,DEST/'references'/file)
    root=bpy.data.objects['Project_dcondo-rin']
    floors=[o for o in b.SCENE.objects if o.type=='EMPTY' and '_Floor_' in o.name]
    rooms=[o for o in b.SCENE.objects if o.type=='EMPTY' and '_Room_' in o.name]
    parents={o.name:o.parent.name for o in floors+rooms}
    log('Refining 256 room facades and two roof silhouettes')
    for room in rooms:facade(room,int(room.name.split('_')[-1][:2]))
    for code in ['A','B']:
        roof=b.MeshBatch();z=8*H
        roof.box((0,0,z+.12),(68.4,15.4,.24),'ivory')
        for y in [-7.5,7.5]:roof.box((0,y,z+.55),(68.4,.24,.9),'ivory')
        for x in [-34,34]:roof.box((x,0,z+.55),(.24,15.4,.9),'ivory')
        roof.box((0,0,z+.72),(9,5,1.2),'taupe')
        replace(bpy.data.objects['Roof_'+code],roof)
    # End walls are mostly solid, with narrow vertical windows, unlike v1.
    for floor in floors:
        common=next(o for o in floor.children if o.type=='MESH' and 'Common' in o.name)
        a=b.MeshBatch();a.box((0,0,.14),(67.8,2.3,.28),'stone')
        for x in [-1.6,1.6]:a.box((x,0,H/2),(.18,2.3,H),'wall')
        for x in [-34,34]:
            a.box((x,0,H/2),(.25,15,H),'ivory')
            for y in [-4,0,4]:a.box((x+(.14 if x>0 else -.14),y,1.5),(.06,1.4,2.25),'window1')
        replace(common,a)
    site(root)
    assert len(floors)==16 and len(rooms)==256
    assert all(bpy.data.objects[k].parent.name==v for k,v in parents.items())
    bpy.context.view_layer.update()
    b.SCENE.name='dcondo rin | Exterior v2 DEMO'
    b.SCENE['accuracy']='PHOTO_GUIDED_DEMONSTRATION; unverified layout and room numbers'
    b.SCENE.render.resolution_x=1400;b.SCENE.render.resolution_y=1000
    cams=[camera('Camera_Rin_Overview',(0,0,9),(-98,-105,81),117),camera('Camera_Rin_Courtyard',(12,0,9),(-28,0,3.5)),camera('Camera_Rin_Arrival',(-30,0,6),(-67,-25,15)),camera('Camera_Rin_Front',(0,-25,12),(10,-110,28),80)]
    for label,cam in zip(['building','courtyard','arrival','front'],cams):
        log('Rendering '+label);b.SCENE.camera=cam;b.render(DEST/f'previews/{label}.png')
    # Isolate an open-top floor for the plan preview, then restore all visibility.
    saved={o:o.hide_render for o in b.SCENE.objects}
    sample=bpy.data.objects['A_Floor_05'];visible=set(b.children(sample))
    for o in b.SCENE.objects:
        if o.type=='MESH':o.hide_render=o not in visible
    center=sample.matrix_world.translation
    floorcam=camera('Camera_Rin_Floor',tuple(center),tuple(center+Vector((0,0,80))),78)
    b.SCENE.camera=floorcam;b.render(DEST/'previews/floor.png')
    for o,value in saved.items():o.hide_render=value
    b.SCENE.camera=cams[0]
    log('Exporting project, buildings and 16 floors')
    metrics=[]
    with contextlib.redirect_stdout(io.StringIO()):
        metrics.append(b.export_glb(DEST/'models/project.glb',root))
        for code in ['A','B']:
            metrics.append(b.export_glb(DEST/f'models/building_{code.lower()}.glb',bpy.data.objects['Building_'+code],True))
            for n in range(1,9):metrics.append(b.export_glb(DEST/f'models/floors/{code.lower()}_floor_{n:02d}.glb',bpy.data.objects[f'{code}_Floor_{n:02d}'],True))
    manifest=json.loads((SOURCE/'manifests/model_manifest.json').read_text(encoding='utf8'))
    metrics.extend(e for e in manifest['exports'] if '/room-types/' in e['file'])
    manifest.update(version='2026-10-10-dcondo-v2',exports=metrics,accuracy='PHOTO_GUIDED_DEMONSTRATION',scope='Refined facade, balcony railings, solid ends, roof parapets, gabled clubhouse, brick screens and landscaped pool. Two-building v1 inventory retained; site arrangement approximate.',database_modified=False)
    (DEST/'manifests/model_manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf8')
    bpy.ops.object.select_all(action='DESELECT')
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':area.spaces.active.region_3d.view_perspective='CAMERA'
    bpy.ops.wm.save_as_mainfile(filepath=str(DEST/'source/condo.blend'))
    shutil.copy2(Path(__file__),DEST/'source/refine-dcondo-rin-v2.py')
    shutil.copy2(REPO/'scripts/build-condo-blender.py',DEST/'source/build_condo.py')
    assert sha(SOURCE/'source/condo.blend')==before
    report={'source_sha256_before':before,'source_sha256_after':sha(SOURCE/'source/condo.blend'),'source_unchanged':True,'parents_preserved':True,'floors':16,'demonstration_rooms':256,'geometry_revised':True,'likeness_approved':False,'verified_floor_plans':False,'exports':metrics}
    (DEST/'refinement-report.json').write_text(json.dumps(report,indent=2),encoding='utf8')
    (DEST/'assumptions.md').write_text('# dcondo rin v2 — assumptions\n\nPhoto-guided demonstration, not a surveyed reconstruction. Uses supplied local Sansiri photos (copied in references). Two 8-storey blocks, dimensions 68 x 15 m, floor height 3.05 m and 256 rooms inherited from v1 as illustrative inventory. The overall site arrangement, clubhouse placement, hidden elevations and unit plans are unverified. Room numbers are DEMO identifiers in meaning, not real inventory. The retained type-a interior is the prior generic 80 sqm demonstration, not a verified dcondo room. No new property facts or real room photos were invented. No database changes.\n',encoding='utf8')
    log('COMPLETE: 20 GLBs, editable source, 5 new preview renders; validate next')

if __name__=='__main__':main()
