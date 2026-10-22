"""Toranomon photo-guided demo; run only in an isolated Blender worker."""
import bpy,json,shutil,hashlib,importlib.util,contextlib,io
from pathlib import Path
from mathutils import Vector
REPO=Path(__file__).resolve().parents[1]
SOURCE=REPO/'artifacts/condo-models/2026-09-30-v1/toranomon-hills'
OUT=REPO/'artifacts/condo-models/2026-10-11-toranomon-v2'
DEST=OUT/'toranomon-hills'
H=220/54
def log(s):print('TORANOMON_V2: '+s,flush=True)
def replace(obj,batch):
    temp=batch.object('Revision_Temporary');old=obj.data;obj.data=temp.data
    bpy.data.objects.remove(temp,do_unlink=True)
    if old.users==0:bpy.data.meshes.remove(old)
    obj.data.name=obj.name+'_Mesh'
def material(key,color,metal=.2,rough=.45):
    b.M[key]=b.material('TOR2_'+key,color,metal,rough)
def ring(batch,w,d,z,width,thick,mat):
    # Rectangular perimeter; the centre stays open for floor selection.
    for side in [-1,1]:
        batch.box((0,side*(d-width)/2,z),(w,width,thick),mat)
        batch.box((side*(w-width)/2,0,z),(width,d-2*width,thick),mat)
def floor_geometry(n):
    floor=bpy.data.objects[f'Floor_{n:02d}'];a=b.MeshBatch()
    a.box((0,0,.14),(42.8,2.3,.28),'stone')
    for x in [-1.6,1.6]:a.box((x,0,H/2),(.18,2.3,H),'wall')
    # Projecting white horizontal slab edges, deep balconies and side glazing.
    extra=max(0,7-n)*.75 if n<=6 else 0
    w=46+extra*2;d=40+extra*2
    ring(a,w,d,.13,1.55+extra,.26,'silver')
    ring(a,w+.18,d+.18,.10,.16,.24,'edge')
    for side in [-1,1]:
        for j in range(12):
            y=-17.8+(j+.5)*35.6/12
            a.box((side*21.5,y,H*.51),(.08,35.6/12-.05,H-.36),'pane'+str((n*3+j)%5))
            a.box((side*21.65,y-35.6/24,H*.51),(.12,.065,H-.28),'aluminium')
        a.box((side*(w/2-.2),0,.85),(.055,d-.5,1.36),'railglass')
        a.box((side*(w/2-.2),0,1.54),(.065,d-.5,.055),'aluminium')
    if n<=6:
        for side in [-1,1]:
            a.box((0,side*(d/2-.7),.55),(w-2,.65,.7),'stone')
            a.box((0,side*(d/2-.7),1.03),(w-2,.62,.32),'green')
            a.box((side*(w/2-.7),0,.55),(.65,d-3,.7),'stone')
            a.box((side*(w/2-.7),0,1.03),(.62,d-3,.32),'green')
    replace(bpy.data.objects[f'Floor_{n:02d}_Common'],a)
    for room in [o for o in floor.children if o.type=='EMPTY' and o.name.startswith('Room_')]:
        side=1 if room.location.y>0 else -1;wroom=10.55;fy=side*16.55/2;j=int(room.name[-2:])
        a=b.MeshBatch()
        for k in range(5):
            span=wroom/5;x=-wroom/2+(k+.5)*span
            a.box((x,fy,H*.51),(span-.055,.08,H-.36),'pane'+str((n+j*3+k)%5))
            a.box((x-span/2,fy+side*.055,H*.51),(.06,.14,H-.28),'aluminium')
        a.box((wroom/2,fy+side*.055,H*.51),(.06,.14,H-.28),'aluminium')
        replace(bpy.data.objects[room.name+'_Windows'],a)
        a=b.MeshBatch();depth=1.85+extra
        a.box((0,fy+side*depth/2,.13),(wroom,depth,.26),'silver')
        a.box((0,fy+side*(depth-.12),.87),(wroom,.055,1.32),'railglass')
        a.box((0,fy+side*(depth-.12),1.55),(wroom,.065,.055),'aluminium')
        # Recessed balcony dividers articulate the dark horizontal loggias.
        a.box((-wroom/2,fy+side*.65,1.55),(.12,1.2,2.9),'dark')
        replace(bpy.data.objects[room.name+'_Balcony'],a)
def roof():
    a=b.MeshBatch();z=220
    a.box((0,0,z+.15),(46,40,.3),'silver')
    a.box((0,2,z+1.25),(25,20,2.2),'dark')
    for side in [-1,1]:
        for k in range(25):a.box((-12+k,2+side*10.1,z+1.25),(.1,.12,2.2),'aluminium')
        a.box((side*12.55,2,z+1.25),(.12,20,2.2),'aluminium')
    for y in [-17,17]:
        for x in [-20,-10,0,10,20]:a.box((x,y,z+1.1),(.18,.18,2),'aluminium')
        a.box((0,y,z+2.15),(44,2,.22),'silver')
    replace(bpy.data.objects['Roof_A'],a)
def site(root):
    a=b.MeshBatch();a.box((0,0,-.5),(78,70,1),'paving')
    a.box((0,-30,-.05),(72,7,.18),'stone')
    a.box((0,-24,3.7),(29,7,.35),'silver')
    for x in [-13,13]:a.box((x,-25,1.8),(.35,.35,3.6),'aluminium')
    for x in [-33,33]:
        for y in [-25,-14,0,14,27]:b.foliage(a,x,y,0,2.3)
    for x in range(-24,25,8):b.foliage(a,x,29,0,2)
    replace(bpy.data.objects['Site_Context'],a)
def cam(name,target,eye,scale):
    data=bpy.data.cameras.new(name);ob=bpy.data.objects.new(name,data);b.SCENE.collection.objects.link(ob)
    ob.location=eye;ob.rotation_euler=(Vector(target)-ob.location).to_track_quat('-Z','Y').to_euler();data.clip_end=1500
    data.type='ORTHO';data.ortho_scale=scale;return ob
def main():
    global b
    assert bpy.app.background,'Background worker required';assert not DEST.exists(),'Preserve existing delivery'
    before=hashlib.sha256((SOURCE/'source/condo.blend').read_bytes()).hexdigest()
    bpy.ops.wm.open_mainfile(filepath=str(SOURCE/'source/condo.blend'))
    spec=importlib.util.spec_from_file_location('geometry',REPO/'scripts/build-condo-blender.py');b=importlib.util.module_from_spec(spec);spec.loader.exec_module(b)
    b.OUT=OUT;b.SCENE=bpy.context.scene;b.M={m.name[len('toranomon-hills_'):]:m for m in bpy.data.materials if m.name.startswith('toranomon-hills_')}
    for key,col,metal,rough in [('silver',(.67,.70,.68),.25,.4),('edge',(.82,.84,.81),.3,.35),('aluminium',(.33,.40,.39),.55,.32),('railglass',(.095,.17,.18),.5,.22),('pane0',(.14,.30,.32),.5,.23),('pane1',(.22,.40,.41),.45,.23),('pane2',(.10,.22,.25),.5,.24),('pane3',(.31,.45,.44),.4,.25),('pane4',(.18,.34,.36),.5,.23)]:material(key,col,metal,rough)
    for name in ['source','models/floors','models/room-types','previews','manifests','references']:(DEST/name).mkdir(parents=True,exist_ok=True)
    shutil.copytree(SOURCE/'images',DEST/'images')
    for name in ['node_mapping.csv','room_media.json']:shutil.copy2(SOURCE/'manifests'/name,DEST/'manifests'/name)
    shutil.copy2(SOURCE/'models/room-types/room_type_a.glb',DEST/'models/room-types/room_type_a.glb')
    for name in ['cover.webp','photo-5.webp']:shutil.copy2(REPO/'public/images/residences/toranomon'/name,DEST/'references'/name)
    root=bpy.data.objects['Project_toranomon-hills'];parents={o.name:o.parent.name for o in root.children_recursive if o.parent}
    for n in range(1,55):floor_geometry(n)
    roof();site(root);bpy.context.view_layer.update()
    assert all(bpy.data.objects[name].parent.name==parent for name,parent in parents.items())
    b.SCENE.name='Toranomon Hills Residential Tower | v2 DEMO';b.SCENE['accuracy']='PHOTO_GUIDED_DEMONSTRATION; not verified plans'
    b.SCENE.render.resolution_x=1200;b.SCENE.render.resolution_y=1400
    cameras=[cam('Camera_Toranomon_Overview',(0,0,108),(210,-300,175),260),cam('Camera_Toranomon_Facade',(0,0,114),(175,-270,138),88),cam('Camera_Toranomon_Base',(0,0,18),(115,-145,65),94),cam('Camera_Toranomon_Crown',(0,0,207),(95,-135,260),76),cam('Camera_Toranomon_Rear',(0,0,108),(-210,280,174),260)]
    for label,camera in zip(['building','facade','base','crown','rear'],cameras):
        log('Rendering '+label);b.SCENE.camera=camera;b.render(DEST/f'previews/{label}.png')
    saved={o:o.hide_render for o in b.SCENE.objects};sample=bpy.data.objects['Floor_05'];visible=set(b.children(sample))
    for ob in b.SCENE.objects:
        if ob.type=='MESH':ob.hide_render=ob not in visible
    center=sample.matrix_world.translation;b.SCENE.camera=cam('Camera_Toranomon_Floor',center,center+Vector((0,0,80)),66);b.render(DEST/'previews/floor.png')
    for ob,value in saved.items():ob.hide_render=value
    b.SCENE.camera=cameras[0];log('Exporting 56 exterior GLBs');metrics=[]
    with contextlib.redirect_stdout(io.StringIO()):
        metrics.append(b.export_glb(DEST/'models/project.glb',root))
        metrics.append(b.export_glb(DEST/'models/building_a.glb',bpy.data.objects['Building_A'],True))
        for n in range(1,55):metrics.append(b.export_glb(DEST/f'models/floors/a_floor_{n:02d}.glb',bpy.data.objects[f'Floor_{n:02d}'],True))
    manifest=json.loads((SOURCE/'manifests/model_manifest.json').read_text(encoding='utf8'));metrics.extend(e for e in manifest['exports'] if '/room-types/' in e['file'])
    manifest.update(version='2026-10-11-toranomon-v2',accuracy='PHOTO_GUIDED_DEMONSTRATION',exports=metrics,database_modified=False,scope='Continuous projecting bands, recessed balconies, side glazing, planted lower terraces and screened roof; illustrative v1 inventory retained.')
    (DEST/'manifests/model_manifest.json').write_text(json.dumps(manifest,indent=2),encoding='utf8')
    bpy.ops.object.select_all(action='DESELECT');bpy.ops.wm.save_as_mainfile(filepath=str(DEST/'source/condo.blend'))
    shutil.copy2(Path(__file__),DEST/'source/refine-toranomon-v2.py');shutil.copy2(REPO/'scripts/build-condo-blender.py',DEST/'source/build_condo.py')
    assert hashlib.sha256((SOURCE/'source/condo.blend').read_bytes()).hexdigest()==before
    (DEST/'refinement-report.json').write_text(json.dumps({'source_unchanged':True,'source_sha256':before,'parents_preserved':True,'floors':54,'demonstration_rooms':432,'exports':metrics},indent=2),encoding='utf8')
    (DEST/'assumptions.md').write_text('# Toranomon v2 — demonstration\n\nRetains 54 representative levels, 220 m model height and 432 sample rooms from v1. These are not verified unit layouts or actual sale inventory. Exterior bands, balconies, glazing, planted lower terraces, roof screens and entrance are approximate interpretations of supplied photos. Basement, exact amenity floors, north orientation and measured plans remain unknown. Interior and seven images retain the generic v1 80 sqm demo type, not the photographed actual rooms. Source v1 is preserved.\n',encoding='utf8')
    log('COMPLETE: 57 GLBs, source and six previews')
if __name__=='__main__':main()
