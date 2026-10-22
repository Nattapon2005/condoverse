"""Photo-guided Reflections demonstration; isolated Blender worker only."""
import bpy, math, json, shutil, hashlib, importlib.util, contextlib, io
from pathlib import Path
from mathutils import Vector
REPO=Path(__file__).resolve().parents[1]
SOURCE=REPO/'artifacts/condo-models/2026-09-30-v1/reflections-keppel-bay'
OUT=REPO/'artifacts/condo-models/2026-10-11-reflections-v2'
DEST=OUT/'reflections-keppel-bay'
COUNTS=dict(A=41,B=24,C=41,D=24,E=41,F=24)
H=3.45
def log(s):print('REFLECTIONS_V2: '+s,flush=True)
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def replace(obj,batch):
    temp=batch.object('Revision_Temporary');old=obj.data;obj.data=temp.data
    bpy.data.objects.remove(temp,do_unlink=True)
    if old.users==0:bpy.data.meshes.remove(old)
    obj.data.name=obj.name+'_Mesh'
def material(key,color,metal=.2,rough=.45):
    mat=bpy.data.materials.new('REF2_'+key)
    node=next(n for n in mat.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
    node.inputs['Base Color'].default_value=(*color,1);node.inputs['Metallic'].default_value=metal;node.inputs['Roughness'].default_value=rough
    mat.diffuse_color=(*color,1);b.M[key]=mat
def bend(point,code):
    x,y,z=point;t=max(0,min(1,z/(COUNTS[code]*H)))
    sign=1 if code in 'ACE' else -1
    offset=sign*(13*t*t-4*math.sin(math.pi*t))
    sx=1-.20*t*t;sy=1-.13*t*t
    xx=x*(1-.10*(min(1,abs(y)/14))**6)*sx
    yy=y*(1-.08*(min(1,abs(x)/12))**6)*sy
    return Vector((xx+offset,yy,z))
def crown(code,tower):
    top=COUNTS[code]*H;sign=1 if code in 'ACE' else -1
    a=b.MeshBatch();outline=b.round_rect(23,27,2.6,5)
    # Capped roof deck below the asymmetrical open lattice crown.
    deck=[bend((x,y,top),code) for x,y in outline]
    a.v=[tuple(v) for v in deck];a.f=[tuple(range(len(deck)))];a.m=['stone']
    height=20 if code in 'ACE' else 16
    for side in [-1,1]:
        low=[];high=[]
        for i in range(11):
            u=i/10;x=-11.5+23*u
            p=bend((x,side*13.5,top),code)
            peak=(1-u if sign>0 else u)**.85*height
            q=p+Vector((sign*peak*.20,0,peak+.9))
            low.append(p);high.append(q);a.beam(p,q,.105,'aluminium',6)
        for p,q in zip(high,high[1:]):a.beam(p,q,.17,'aluminium',6)
        for j in range(1,8):
            s=j/8
            for i in range(10):a.beam(low[i].lerp(high[i],s),low[i+1].lerp(high[i+1],s),.075,'aluminium',5)
        for i in range(10):a.beam(low[i],high[i+1],.045,'aluminium',4)
    for i in [0,3,6,10]:
        u=i/10;peak=(1-u if sign>0 else u)**.85*height+.9
        a.beam(bend((-11.5+23*u,-13.5,top),code)+Vector((sign*peak*.20,0,peak)),bend((-11.5+23*u,13.5,top),code)+Vector((sign*peak*.20,0,peak)),.09,'aluminium',5)
    replace(bpy.data.objects['Roof_'+code],a)
def facade(room,n):
    w=5.55;d=12.05;side=1 if room.location.y>0 else -1;fy=side*d/2
    a=b.MeshBatch();j=int(room.name[-2:])
    for k in range(4):
        span=w/4;x=-w/2+(k+.5)*span
        a.box((x,fy,1.57),(span-.055,.08,2.85),'pane'+str((n*7+j*3+k)%5))
        a.box((-w/2+k*span,fy+side*.08,H/2),(.065,.14,H-.1),'aluminium')
        a.box((x,fy+side*.07,1.05),(span,.12,.065),'aluminium')
        if (n+j+k)%5==0:a.box((x,fy+side*.06,.46),(span-.04,.13,.65),'silver')
    a.box((w/2,fy+side*.08,H/2),(.065,.14,H-.1),'aluminium')
    for z in [.13,H-.1]:a.box((0,fy+side*.07,z),(w,.16,.12),'silver')
    replace(bpy.data.objects[room.name+'_Windows'],a)
    # Narrow recessed loggias alternate with glazed bays, rather than a broad
    # balcony ribbon on every level.
    a=b.MeshBatch();width=2.0 if (n+j)%3==0 else w*.78
    a.box((0,fy+side*.35,.09),(width,.72,.18),'silver')
    a.box((0,fy+side*.66,.63),(width,.045,1.02),'pane2')
    a.box((0,fy+side*.66,1.18),(width,.065,.045),'aluminium')
    replace(bpy.data.objects[room.name+'_Balcony'],a)
def site(root):
    bpy.data.objects.remove(bpy.data.objects['Site_Context'],do_unlink=True)
    a=b.MeshBatch();a.box((0,3,-.6),(170,130,1.2),'paving')
    a.box((0,-73,-.9),(220,42,.4),'water')
    a.box((0,-57,-.05),(174,10,.25),'stone')
    for x in range(-83,84,5):a.box((x,-61,.55),(.10,.1,1.1),'aluminium')
    a.box((0,-61,1.08),(168,.08,.07),'aluminium')
    # Waterfront villa blocks are context only, not additional sale inventory.
    for idx in range(9):
        x=-70+idx*17.3;y=-42+(idx%3)*2
        levels=5+(idx%3);w=15.5;d=15
        a.box((x,y,levels*1.5),(w,d,levels*3),'white')
        for n in range(levels):
            z=n*3
            for k in range(5):
                xx=x-w/2+(k+.5)*w/5
                a.box((xx,y-d/2-.06,z+1.45),(2.65,.08,2.35),'pane'+str((k+n)%5))
                if (k+n)%3!=0:
                    a.box((xx,y-d/2-.65,z+.2),(2.9,1.3,.18),'silver')
                    a.box((xx,y-d/2-1.25,z+.76),(2.9,.06,1.0),'pane1')
            a.box((x,y-d/2-.15,z+.10),(w+.3,.36,.22),'white')
        a.box((x,y,levels*3+.25),(w+.35,d+.35,.5),'white')
    a.object('Site_Waterfront_Villas_Promenade',root)
    bridges=b.MeshBatch()
    for c1,c2 in [('A','B'),('C','D'),('E','F')]:
        t1=bpy.data.objects['Building_'+c1];t2=bpy.data.objects['Building_'+c2]
        for level in [14,20]:
            z=level*H;p1=t1.location+bend((0,-13,z),c1);p2=t2.location+bend((0,13,z),c2)
            mid=(p1+p2)/2;length=(p2-p1).length
            bridges.box(tuple(mid),(5,length,1.2),'silver')
            for side in [-1,1]:bridges.box((mid.x+side*2.45,mid.y,z+1.05),(.10,length,1.8),'pane1')
    bridges.object('Site_Skybridges_Context',root)
    garden=b.MeshBatch()
    for x in range(-76,80,10):
        for y in [-53,58]:b.foliage(garden,x,y,0,1.6)
    garden.box((70,5,.03),(19,25,.25),'water')
    garden.box((70,5,-.08),(23,29,.16),'stone')
    garden.object('Site_Gardens_Pool',root)
def cam(name,target,eye,ortho=None):
    data=bpy.data.cameras.new(name);ob=bpy.data.objects.new(name,data);b.SCENE.collection.objects.link(ob)
    ob.location=eye;ob.rotation_euler=(Vector(target)-ob.location).to_track_quat('-Z','Y').to_euler();data.clip_end=1500;data.lens=42
    if ortho:data.type=next(i.identifier for i in data.bl_rna.properties['type'].enum_items if i.identifier=='ORTHO');data.ortho_scale=ortho
    return ob
def main():
    global b
    assert bpy.app.background,'Background worker required';assert not DEST.exists(),'Preserve existing delivery'
    before=sha(SOURCE/'source/condo.blend');bpy.ops.wm.open_mainfile(filepath=str(SOURCE/'source/condo.blend'))
    spec=importlib.util.spec_from_file_location('geometry',REPO/'scripts/build-condo-blender.py');b=importlib.util.module_from_spec(spec);spec.loader.exec_module(b)
    b.OUT=OUT;b.SCENE=bpy.context.scene;b.M={m.name[len('reflections-keppel-bay_'):]:m for m in bpy.data.materials if m.name.startswith('reflections-keppel-bay_')}
    for key,col,metal,rough in [('aluminium',(.56,.61,.61),.55,.37),('silver',(.65,.67,.64),.3,.5),('pane0',(.28,.37,.40),.48,.23),('pane1',(.40,.47,.47),.40,.25),('pane2',(.23,.31,.34),.5,.22),('pane3',(.50,.54,.51),.35,.27),('pane4',(.34,.42,.44),.45,.25)]:material(key,col,metal,rough)
    for name in ['source','models/floors','models/room-types','previews','manifests','references']:(DEST/name).mkdir(parents=True,exist_ok=True)
    shutil.copytree(SOURCE/'images',DEST/'images')
    for name in ['node_mapping.csv','room_media.json']:shutil.copy2(SOURCE/'manifests'/name,DEST/'manifests'/name)
    shutil.copy2(SOURCE/'models/room-types/room_type_a.glb',DEST/'models/room-types/room_type_a.glb')
    for name in ['cover.webp','photo-extra-0.webp','photo-extra-3.webp','photo-extra-4.webp']:shutil.copy2(REPO/'public/images/residences/reflections'/name,DEST/'references'/name)
    root=bpy.data.objects['Project_reflections-keppel-bay'];parents={o.name:o.parent.name for o in root.children_recursive if o.parent}
    log('Refining 6 towers, 195 floor parents and 1560 rooms')
    for code,count in COUNTS.items():
        tower=bpy.data.objects['Building_'+code]
        for n in range(1,count+1):
            floor=bpy.data.objects[f'{code}_Floor_{n:02d}'];floor.location.x=0;floor.rotation_euler.z=0
            for room in [o for o in floor.children if o.type=='EMPTY' and '_Room_' in o.name]:facade(room,n)
        bpy.context.view_layer.update()
        inv=tower.matrix_world.inverted()
        for ob in tower.children_recursive:
            if ob.type!='MESH' or ob.name=='Roof_'+code:continue
            matrix=inv@ob.matrix_world;back=matrix.inverted()
            if ob.data.users>1:ob.data=ob.data.copy()
            for v in ob.data.vertices:v.co=back@bend(matrix@v.co,code)
            ob.data.update()
        crown(code,tower)
    site(root);bpy.context.view_layer.update()
    assert all(bpy.data.objects[name].parent.name==parent for name,parent in parents.items() if name!='Site_Context')
    b.SCENE.name='Reflections at Keppel Bay | v2 DEMO';b.SCENE['accuracy']='PHOTO_GUIDED_DEMONSTRATION; not verified plans'
    b.SCENE.render.resolution_x=1400;b.SCENE.render.resolution_y=1100
    cameras=[cam('Camera_Reflections_Overview',(0,0,70),(215,-300,185),290),cam('Camera_Reflections_Waterfront',(0,8,72),(65,-290,45)),cam('Camera_Reflections_Crown',(-36,25,139),(-12,-72,155)),cam('Camera_Reflections_Rear',(0,0,67),(-185,250,170),280)]
    for label,camera in zip(['building','waterfront','crown','rear'],cameras):
        log('Rendering '+label);b.SCENE.camera=camera;b.render(DEST/f'previews/{label}.png')
    saved={o:o.hide_render for o in b.SCENE.objects};sample=bpy.data.objects['A_Floor_05'];visible=set(b.children(sample))
    for ob in b.SCENE.objects:
        if ob.type=='MESH':ob.hide_render=ob not in visible
    center=sample.matrix_world.translation;b.SCENE.camera=cam('Camera_Reflections_Floor',center,center+Vector((0,0,65)),40);b.render(DEST/'previews/floor.png')
    for ob,value in saved.items():ob.hide_render=value
    b.SCENE.camera=cameras[0];log('Exporting 202 exterior GLBs')
    metrics=[]
    with contextlib.redirect_stdout(io.StringIO()):
        metrics.append(b.export_glb(DEST/'models/project.glb',root))
        for code,count in COUNTS.items():
            metrics.append(b.export_glb(DEST/f'models/building_{code.lower()}.glb',bpy.data.objects['Building_'+code],True))
            for n in range(1,count+1):metrics.append(b.export_glb(DEST/f'models/floors/{code.lower()}_floor_{n:02d}.glb',bpy.data.objects[f'{code}_Floor_{n:02d}'],True))
    manifest=json.loads((SOURCE/'manifests/model_manifest.json').read_text(encoding='utf8'));metrics.extend(e for e in manifest['exports'] if '/room-types/' in e['file'])
    manifest.update(version='2026-10-11-reflections-v2',accuracy='PHOTO_GUIDED_DEMONSTRATION',exports=metrics,database_modified=False,scope='Continuously bent and tapered facades, rounded corners, asymmetrical lattice crowns, reflective mullions and waterfront context; illustrative v1 inventory retained.')
    (DEST/'manifests/model_manifest.json').write_text(json.dumps(manifest,indent=2),encoding='utf8')
    bpy.ops.object.select_all(action='DESELECT')
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':area.spaces.active.region_3d.view_perspective='CAMERA'
    bpy.ops.wm.save_as_mainfile(filepath=str(DEST/'source/condo.blend'))
    shutil.copy2(Path(__file__),DEST/'source/refine-reflections-v2.py');shutil.copy2(REPO/'scripts/build-condo-blender.py',DEST/'source/build_condo.py')
    assert sha(SOURCE/'source/condo.blend')==before
    (DEST/'refinement-report.json').write_text(json.dumps({'source_unchanged':True,'source_sha256':before,'parents_preserved':True,'floors':195,'demonstration_rooms':1560,'exports':metrics},indent=2),encoding='utf8')
    (DEST/'assumptions.md').write_text('# Reflections v2 — demonstration\n\nSix representative towers use inherited 41/24/41/24/41/24 floor counts and 1560 sample rooms. These are not actual building labels or verified sale inventory. Curvature, dimensions, crown framing, skybridges and site arrangement are approximate interpretations of local reference images. Waterfront villas are context, not selectable inventory. Interior and seven images retain the generic v1 80 sqm demo type. No real room photos, measured plans, orientation or verified unit numbers were supplied. Source v1 was preserved.\n',encoding='utf8')
    log('COMPLETE: 203 GLBs, source and five previews')
if __name__=='__main__':main()
