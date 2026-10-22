"""ACRO Seoul Forest photo-guided demo; isolated background worker only."""
import bpy,json,shutil,hashlib,importlib.util,contextlib,io
from pathlib import Path
from mathutils import Vector
REPO=Path(__file__).resolve().parents[1]
SOURCE=REPO/'artifacts/condo-models/2026-09-30-v1/acro-seoul-forest'
OUT=REPO/'artifacts/condo-models/2026-10-11-acro-v2'
DEST=OUT/'acro-seoul-forest'
H=3.85
def log(s):print('ACRO_V2: '+s,flush=True)
def replace(obj,batch):
    temp=batch.object('Revision_Temporary');old=obj.data;obj.data=temp.data
    bpy.data.objects.remove(temp,do_unlink=True)
    if old.users==0:bpy.data.meshes.remove(old)
    obj.data.name=obj.name+'_Mesh'
def floor_geometry(code,n):
    floor=bpy.data.objects[f'{code}_Floor_{n:02d}'];a=b.MeshBatch()
    a.box((0,0,.14),(27.6,2.3,.28),'stone');a.box((0,0,.15),(6,10,.3),'stone')
    for x in [-3,3]:a.box((x,0,H/2),(.2,6,H),'wall')
    for side in [-1,1]:
        for j in range(10):
            y=-12.25+(j+.5)*2.45
            a.box((side*13.88,y,H/2),(.08,2.25,H-.4),'pane'+str((j+n*3)%4))
            a.box((side*14,y-1.225,H/2),(.27,.30,H),'ivory')
        a.box((side*14,12.25,H/2),(.27,.30,H),'ivory')
        if n<45:a.box((side*14,0,.16),(.3,24.8,.34),'ivory')
        # Recessed vertical slot between the two projecting facade wings.
        a.box((0,side*9.97,H/2),(1.1,.08,H),'pane0')
        for x in [-.58,.58]:a.box((x,side*10.04,H/2),(.13,.2,H),'aluminium')
        if n in [25,26]:
            for x,w,y in [(-10.5,7,12.6),(0,14,10.5),(10.5,7,12.6)]:
                a.box((x,side*y,.17),(w+.3,1.0,.35),'ivory')
                a.box((x,side*y,1.30),(w,.14,1.95),'pane0')
                a.box((x,side*y,2.30),(w+.3,.75,.28),'ivory')
            a.box((side*14.4,0,.18),(1.0,26,.36),'ivory')
            a.box((side*14.75,0,1.3),(.10,25.8,1.95),'pane0')
            a.box((side*14.6,0,2.30),(.7,26,.28),'ivory')
    replace(bpy.data.objects[f'{code}_Floor_{n:02d}_Common'],a)
    for room in [o for o in floor.children if o.type=='EMPTY' and '_Room_' in o.name]:
        side=1 if room.location.y>0 else -1;fy=side*3.95;j=int(room.name[-2:]);a=b.MeshBatch()
        for k in range(3):
            x=-3.3+(k+.5)*2.2
            a.box((x,fy,H/2),(1.94,.08,H-.38),'pane'+str((j+n*2+k)%4))
            a.box((x-1.1,fy+side*.10,H/2),(.28,.3,H),'ivory')
            # Fine operable window frame remains subordinate to the white grid.
            a.box((x+.40,fy+side*.17,H/2),(.045,.06,H-.45),'aluminium')
            if n<45:a.box((x,fy+side*.15,H*.36),(1.9,.055,.045),'aluminium')
        a.box((3.3,fy+side*.10,H/2),(.28,.3,H),'ivory')
        if n<45:a.box((0,fy+side*.1,.16),(6.6,.32,.34),'ivory')
        if abs(room.location.x)>7:
            edge=-1 if room.location.x<0 else 1
            a.box((edge*3.3,fy+side*.12,H/2),(.42,.40,H),'ivory')
        replace(bpy.data.objects[room.name+'_Windows'],a)
def roof(code):
    a=b.MeshBatch();z=49*H;cfg=next(c for c in b.CONFIGS if c['code']=='acro-seoul-forest')
    for x,y,w,d,side in b.floor_layout(cfg,49):
        a.box((x,y,z+.15),(w,d,.3),'stone')
        a.box((x,y+side*d/2,z+.4),(w,.32,.65),'ivory')
    for x in [-13.9,13.9]:a.box((x,0,z+.4),(.32,24.8,.65),'ivory')
    a.box((0,0,z+.7),(6,5,1.1),'dark')
    replace(bpy.data.objects['Roof_'+code],a)
def site():
    a=b.MeshBatch();a.box((0,15,-.55),(115,110,1.1),'paving');a.box((0,-24,-.06),(108,9,.15),'stone')
    # Office/context block is deliberately not part of selectable inventory.
    a.box((0,40,56),(24,22,112),'pane0')
    for n in range(32):
        z=n*3.5+1.75
        for j in range(12):
            x=-12+(j+.5)*2
            for side in [-1,1]:a.box((x,40+side*11.1,z),(1.90,.08,3.35),'office'+str((j*5+n*3)%4))
        for j in range(11):
            y=29+(j+.5)*2
            for side in [-1,1]:a.box((side*12.1,y,z),(.08,1.90,3.35),'office'+str((j*3+n)%4))
    for z in [39,77,111.9]:a.box((0,40,z),(24.4,22.4,.6),'aluminium')
    for x,y in [(-28,0),(28,15)]:
        a.box((x,y-16,3),(21,5,.35),'ivory')
        for dx in [-9,9]:a.box((x+dx,y-17,1.45),(.3,.3,2.9),'aluminium')
    for x in range(-48,49,12):
        for y in [-33,62]:b.foliage(a,x,y,0,2.3)
    for x in [-51,51]:
        for y in [-18,0,18,36,52]:b.foliage(a,x,y,0,2)
    replace(bpy.data.objects['Site_Context'],a)
def cam(name,target,eye,scale):
    data=bpy.data.cameras.new(name);ob=bpy.data.objects.new(name,data);b.SCENE.collection.objects.link(ob)
    ob.location=eye;ob.rotation_euler=(Vector(target)-ob.location).to_track_quat('-Z','Y').to_euler();data.clip_end=1500;data.type='ORTHO';data.ortho_scale=scale;return ob
def main():
    global b
    assert bpy.app.background;assert not DEST.exists(),'Preserve existing delivery'
    before=hashlib.sha256((SOURCE/'source/condo.blend').read_bytes()).hexdigest()
    bpy.ops.wm.open_mainfile(filepath=str(SOURCE/'source/condo.blend'))
    spec=importlib.util.spec_from_file_location('geometry',REPO/'scripts/build-condo-blender.py');b=importlib.util.module_from_spec(spec);spec.loader.exec_module(b)
    b.OUT=OUT;b.SCENE=bpy.context.scene;b.M={m.name[len('acro-seoul-forest_'):]:m for m in bpy.data.materials if m.name.startswith('acro-seoul-forest_')}
    for key,col,metal,rough in [('ivory',(.82,.79,.71),.15,.5),('aluminium',(.23,.28,.30),.55,.35),('pane0',(.055,.095,.13),.5,.23),('pane1',(.10,.17,.22),.5,.23),('pane2',(.16,.24,.28),.4,.25),('pane3',(.085,.13,.18),.5,.24),('office0',(.15,.25,.29),.5,.25),('office1',(.36,.45,.45),.4,.3),('office2',(.55,.60,.57),.3,.35),('office3',(.11,.19,.23),.5,.25)]:b.M[key]=b.material('ACRO2_'+key,col,metal,rough)
    for name in ['source','models/floors','models/room-types','previews','manifests','references']:(DEST/name).mkdir(parents=True,exist_ok=True)
    shutil.copytree(SOURCE/'images',DEST/'images')
    for name in ['node_mapping.csv','room_media.json']:shutil.copy2(SOURCE/'manifests'/name,DEST/'manifests'/name)
    shutil.copy2(SOURCE/'models/room-types/room_type_a.glb',DEST/'models/room-types/room_type_a.glb')
    for name in ['cover.webp','gallery-1.webp','photo-3.webp']:shutil.copy2(REPO/'public/images/residences/acro'/name,DEST/'references'/name)
    root=bpy.data.objects['Project_acro-seoul-forest'];parents={o.name:o.parent.name for o in root.children_recursive if o.parent}
    for code in ['A','B']:
        for n in range(1,50):floor_geometry(code,n)
        roof(code)
    site();bpy.context.view_layer.update();assert all(bpy.data.objects[name].parent.name==parent for name,parent in parents.items())
    b.SCENE.name='ACRO Seoul Forest | v2 DEMO';b.SCENE['accuracy']='PHOTO_GUIDED_DEMONSTRATION; not verified plans'
    b.SCENE.render.resolution_x=1400;b.SCENE.render.resolution_y=1200
    cameras=[cam('Camera_ACRO_Overview',(0,12,89),(170,-310,146),250),cam('Camera_ACRO_Front',(0,10,93),(65,-320,110),248),cam('Camera_ACRO_Facade',(-28,0,100),(65,-140,115),60),cam('Camera_ACRO_Base',(0,5,20),(155,-190,76),130),cam('Camera_ACRO_Rear',(0,12,90),(-220,300,160),265)]
    for label,camera in zip(['building','front','facade','base','rear'],cameras):
        log('Rendering '+label);b.SCENE.camera=camera;b.render(DEST/f'previews/{label}.png')
    saved={o:o.hide_render for o in b.SCENE.objects};sample=bpy.data.objects['A_Floor_05'];visible=set(b.children(sample))
    for ob in b.SCENE.objects:
        if ob.type=='MESH':ob.hide_render=ob not in visible
    center=sample.matrix_world.translation;b.SCENE.camera=cam('Camera_ACRO_Floor',center,center+Vector((0,0,70)),40);b.render(DEST/'previews/floor.png')
    for ob,value in saved.items():ob.hide_render=value
    b.SCENE.camera=cameras[0];log('Exporting 101 exterior GLBs');metrics=[]
    with contextlib.redirect_stdout(io.StringIO()):
        metrics.append(b.export_glb(DEST/'models/project.glb',root))
        for code in ['A','B']:
            metrics.append(b.export_glb(DEST/f'models/building_{code.lower()}.glb',bpy.data.objects['Building_'+code],True))
            for n in range(1,50):metrics.append(b.export_glb(DEST/f'models/floors/{code.lower()}_floor_{n:02d}.glb',bpy.data.objects[f'{code}_Floor_{n:02d}'],True))
    manifest=json.loads((SOURCE/'manifests/model_manifest.json').read_text(encoding='utf8'));metrics.extend(e for e in manifest['exports'] if '/room-types/' in e['file'])
    manifest.update(version='2026-10-11-acro-v2',accuracy='PHOTO_GUIDED_DEMONSTRATION',exports=metrics,database_modified=False,scope='Ivory window grids, recessed vertical glazing, middle terrace bands, vertical crown rhythm, entrance landscaping and non-inventory office context; v1 illustrative inventory retained.')
    (DEST/'manifests/model_manifest.json').write_text(json.dumps(manifest,indent=2),encoding='utf8')
    bpy.ops.object.select_all(action='DESELECT');bpy.ops.wm.save_as_mainfile(filepath=str(DEST/'source/condo.blend'))
    shutil.copy2(Path(__file__),DEST/'source/refine-acro-v2.py');shutil.copy2(REPO/'scripts/build-condo-blender.py',DEST/'source/build_condo.py')
    assert hashlib.sha256((SOURCE/'source/condo.blend').read_bytes()).hexdigest()==before
    (DEST/'refinement-report.json').write_text(json.dumps({'source_unchanged':True,'source_sha256':before,'parents_preserved':True,'floors':98,'demonstration_rooms':784,'exports':metrics},indent=2),encoding='utf8')
    (DEST/'assumptions.md').write_text('# ACRO v2 — demonstration\n\nRetains two representative 49-storey towers and 784 sample rooms from v1. Building letters, unit layouts and room numbers are not verified inventory. Facade grids, middle bands (representative levels 25/26), crown details, dimensions and site placement are approximate interpretations of supplied photos. The office/context block has no sale rooms or floor mappings. Interior and seven renders retain the generic v1 80 sqm demo type, not verified ACRO rooms. No measured plans or north orientation are supplied. Source v1 is preserved.\n',encoding='utf8')
    log('COMPLETE: 102 GLBs, source and six previews')
if __name__=='__main__':main()
