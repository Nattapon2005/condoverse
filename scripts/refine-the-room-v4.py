"""Versioned facade revision from the saved v3 source. Isolated Blender only."""
import bpy, hashlib, importlib.util, json, shutil
from pathlib import Path
from mathutils import Vector

REPO = next(p for p in Path(__file__).resolve().parents if (p/'src/content/residence-catalog.json').exists())
SOURCE = REPO/'artifacts/condo-models/2026-10-03-v3/the-room-sukhumvit-38'
OUT = REPO/'artifacts/condo-models/2026-10-03-v4'
DEST = OUT/'the-room-sukhumvit-38'
H, D = 3.15, 19.5
WINGS = [
    dict(x=-22.75,w=13.5,y=0.,top=14,start=6,frames=[(6,9),(11,14)]),
    dict(x=-8.75,w=10.5,y=.5,top=24,start=6,frames=[(5,7),(9,11),(13,15),(17,19),(21,24)]),
    dict(x=6.,w=15.,y=-1.3,top=26,start=4,frames=[(1,2),(4,6),(8,10),(12,14),(16,18),(20,22),(24,26)]),
    dict(x=22.25,w=12.5,y=.3,top=17,start=4,frames=[(4,7),(9,12),(14,17)]),
]
b = None

def sha(file): return hashlib.sha256(file.read_bytes()).hexdigest()
def log(text): print('ROOM_V4: '+text, flush=True)

def replace_mesh(obj, batch):
    # Retain object identity, its parent, transform and user metadata.
    temporary = batch.object('Revision_Worker_Mesh')
    old = obj.data
    obj.data = temporary.data
    bpy.data.objects.remove(temporary, do_unlink=True)
    if old.users == 0: bpy.data.meshes.remove(old)
    obj.data.name = obj.name+'_Mesh'

def frames(batch, wing, n):
    active = next(((lo,hi) for lo,hi in wing['frames'] if lo<=n<=hi), None)
    if not active: return
    lo,hi = active
    for side in [-1,1]:
        x,w,y = wing['x'],wing['w'],wing['y']+side*(D/2+.47)
        for xx in [x-w/2+.34,x+w/2-.34]:
            batch.box((xx,y,H/2),(.68,.94,H),'copper')
            # Narrow dark inner reveal makes the frame read as a deep surround.
            inner=xx+(.38 if xx<x else -.38)
            batch.box((inner,y-side*.26,H/2),(.10,.24,H),'joint')
        if n==lo: batch.box((x,y,.34),(w,.96,.68),'copper_light')
        if n==hi:
            cap=1.0 if hi==wing['top'] else .68
            batch.box((x,y,H-cap/2),(w,.96,cap),'copper_light')

def cladding(batch, wing, n):
    active = any(lo<=n<=hi for lo,hi in wing['frames'])
    for edge in [-1,1]:
        x=wing['x']+edge*wing['w']/2
        if not active:
            for j in range(8):
                y=wing['y']-D/2+(j+.5)*D/8
                batch.box((x,y,H/2),(.15,D/8-.05,H-.2),'pane2')
                batch.box((x+edge*.1,y-D/16,H/2),(.13,.065,H),'frame')
        else:
            # Continuous vertical metal strips, without the old staggered
            # horizontal marks that produced a zig-zag across the elevation.
            for j in range(24):
                y=wing['y']-D/2+(j+.5)*D/24
                slot=abs(y-wing['y'])<.5 or 1.25<abs(y-wing['y'])<1.85
                batch.box((x,y,H/2),(.23,D/24-.012,H-.02),'pane2' if slot else 'copper')

def common_floor(n):
    batch=b.MeshBatch()
    active=[(i,w) for i,w in enumerate(WINGS) if n<=w['top']]
    if n<=3:
        batch.box((-.7,2,.13),(61,25,.26),'concrete')
        for side,y in [(-1,-10.5),(1,14.5)]:
            # Recessed podium glazing/louvres between solid floor bands.
            batch.box((-.7,y,.44),(61,.4,.62),'concrete')
            batch.box((-.7,y,H-.25),(61,.48,.5),'concrete')
            batch.box((-.7,y-side*.55,1.71),(60,.10,1.94),'recess')
            for x in range(-29,30,3):
                batch.box((x,y,1.72),(.18,.48,1.9),'concrete')
                for dx in [-.75,0,.75]: batch.box((x+dx,y-side*.10,1.72),(.07,.23,1.84),'bronze')
        for x in [-31,30]: batch.box((x,2,H/2),(.4,25,H),'concrete')
        for x in [-28,-5]:
            batch.beam((x+(n-1)*.3,-10.85,0),(x+n*.3,-10.85,H),.30,'concrete',4)
    else:
        lx=min(w['x']-w['w']/2 for _,w in active)
        rx=max(w['x']+w['w']/2 for _,w in active)
        batch.box(((lx+rx)/2,0,.13),(rx-lx,2.1,.26),'stone')
        for x in [-1.4,1.4]: batch.box((x,0,1.55),(.15,2.05,3.1),'concrete')
        batch.box((0,.75,1.3),(2.8,.1,2.6),'frame')
    for wi,w in active:
        if n<w['start']:
            if n>=4 and wi<2: continue
            for side in [-1,1]:
                y=w['y']+side*D/2
                batch.box((w['x'],y,H/2),(w['w']-.5,.12,H-.25),'pane2')
                for j in range(10): batch.box((w['x']-w['w']/2+(j+.5)*w['w']/10,y+side*.1,H/2),(.09,.13,H),'bronze')
        frames(batch,w,n)
        cladding(batch,w,n)
    for wi in range(3):
        a,c=WINGS[wi],WINGS[wi+1]
        if n>min(a['top'],c['top']) or n<4: continue
        x0=a['x']+a['w']/2; x1=c['x']-c['w']/2
        batch.box(((x0+x1)/2,0,.13),(x1-x0,3,.26),'stone')
        for side in [-1,1]:
            y=side*(D/2-1.4)
            batch.box(((x0+x1)/2,y,H/2),(x1-x0,.08,H-.22),'pane2')
            batch.box(((x0+x1)/2,y,H-.13),(x1-x0,.2,.23),'frame')
            batch.box(((x0+x1)/2,y,H/2),(.08,.15,H),'frame')
    return batch

def room_facade(root, n):
    width=bpy.data.objects[root.name+'_Floor'].dimensions.x+.06
    depth=D/2-1.05
    wing=min(WINGS,key=lambda w:abs(w['x']-root.location.x))
    side=1 if root.location.y>wing['y'] else -1
    fy=side*depth/2
    left=-width/2+.1
    balcony=min(2.25,width*.32)
    batch=b.MeshBatch()
    batch.box((left+balcony/2,fy-side*1.25,H/2),(balcony,.09,H-.24),'recess')
    batch.box((left+balcony/2,fy-side*.64,.18),(balcony,1.35,.16),'paver_dark')
    for z in [.25,1.28]: batch.box((left+balcony/2,fy-side*.1,z),(balcony,.08,.075),'frame')
    for j in range(5): batch.box((left+j*balcony/4,fy-side*.1,.76),(.04,.05,1.03),'frame')
    batch.box((left+balcony,fy-side*.65,H/2),(.17,1.4,H),'spandrel')
    replace_mesh(bpy.data.objects[root.name+'_Balcony'],batch)
    batch=b.MeshBatch()
    x0=left+balcony+.1; x1=width/2-.14; span=x1-x0
    count=max(2,round(span/1.12))
    index=int(root.name[-2:])
    for j in range(count):
        x=x0+(j+.5)*span/count
        material='pane'+str((n+index+j)%6)
        batch.box((x,fy-side*.12,H*.49),(span/count-.055,.045,H-.4),material)
        if (n+index+j)%4!=0:
            blind=[1.95,2.3,2.48,.95][(n+index+j)%4]
            batch.box((x,fy-side*.25,H-.24-blind/2),(span/count-.08,.025,blind),'curtain_shade' if j%2 else 'curtain')
        batch.box((x0+j*span/count,fy,H/2),(.06,.17,H-.14),'frame')
    batch.box((x1,fy,H/2),(.06,.17,H-.14),'frame')
    for z,h in [(.16,.13),(1.0,.075),(H-.12,.19)]: batch.box(((x0+x1)/2,fy,z),(span,.18,h),'frame')
    replace_mesh(bpy.data.objects[root.name+'_Windows'],batch)

def main():
    global b
    if not bpy.app.background: raise RuntimeError('Isolated background Blender required')
    if DEST.exists(): raise RuntimeError('v4 already exists; choose a new version to preserve work')
    before_hash=sha(SOURCE/'source/condo.blend')
    bpy.ops.wm.open_mainfile(filepath=str(SOURCE/'source/condo.blend'))
    scene=bpy.context.scene
    spec=importlib.util.spec_from_file_location('geometry',SOURCE/'source/condo_geometry.py')
    b=importlib.util.module_from_spec(spec); spec.loader.exec_module(b)
    b.SCENE=scene; b.OUT=OUT
    b.M={m.name[4:]:m for m in bpy.data.materials if m.name.startswith('R38_')}
    for i in range(6): b.M['pane'+str(i)]=bpy.data.materials['R38_Glass_'+str(i)]
    for key in ['stone','white','wall','wood']: b.M[key]=bpy.data.materials['the-room-sukhumvit-38_'+key]
    for name in ['previews','source','models/floors','models/room-types','manifests']: (DEST/name).mkdir(parents=True,exist_ok=True)
    for name in ['images','references']: shutil.copytree(SOURCE/name,DEST/name)
    for name in ['node_mapping.csv','room_media.json']: shutil.copy2(SOURCE/'manifests'/name,DEST/'manifests'/name)
    shutil.copy2(SOURCE/'models/room-types/room_type_a.glb',DEST/'models/room-types/room_type_a.glb')
    root=bpy.data.objects['Project_TheRoomSukhumvit38']; tower=bpy.data.objects['Building_A']
    parents={o.name:o.parent.name if o.parent else None for o in scene.objects}
    floors=[bpy.data.objects[f'Floor_{n:02d}'] for n in range(1,27)]
    scene.camera=bpy.data.objects['Camera_ReferencePerspective']
    scene.render.resolution_x=1000; scene.render.resolution_y=1200
    scene.eevee.taa_render_samples=48
    log('Rendering comparison before facade revision')
    b.render(DEST/'previews/before-perspective.png')
    count=0
    for n,floor in enumerate(floors,1):
        replace_mesh(bpy.data.objects[floor.name+'_Common_FacadeCore'],common_floor(n))
        for room in [o for o in floor.children if o.type=='EMPTY' and o.name.startswith('Room_')]:
            room_facade(room,n);count+=1
    assert count==241
    assert all((bpy.data.objects[name].parent.name if bpy.data.objects[name].parent else None)==parent for name,parent in parents.items())
    bpy.context.view_layer.update()
    log('Rendering revised facade')
    b.render(DEST/'previews/after-perspective.png')
    scene.render.resolution_x=scene.render.resolution_y=1100
    for name,camera in [('building','Camera_ThreeQuarter'),('front','Camera_Front'),('facade-detail','Camera_FacadeDetail')]:
        scene.camera=bpy.data.objects[camera];b.render(DEST/f'previews/{name}.png')
    scene.camera=bpy.data.objects['Camera_ThreeQuarter']
    scene.name='The Room Sukhumvit 38 | Exterior v4 demo'
    scene['review_status']='Photo-guided demonstration; exterior revision, not verified construction plans'
    log('Exporting 28 exterior GLBs')
    metrics=[b.export_glb(DEST/'models/project.glb',root),b.export_glb(DEST/'models/building_a.glb',tower,True)]
    for n,floor in enumerate(floors,1): metrics.append(b.export_glb(DEST/f'models/floors/a_floor_{n:02d}.glb',floor,True))
    manifest=json.loads((SOURCE/'manifests/model_manifest.json').read_text(encoding='utf8'))
    metrics.extend(m for m in manifest['exports'] if '/room-types/' in m['file'])
    manifest.update(version='2026-10-03-v4',exports=metrics,database_modified=False,scope='Deeper facade frames, wider recessed balconies, coarser window bays, articulated podium; demonstration inventory and interior retained.')
    (DEST/'manifests/model_manifest.json').write_text(json.dumps(manifest,indent=2),encoding='utf8')
    bpy.ops.wm.save_as_mainfile(filepath=str(DEST/'source/condo.blend'))
    shutil.copy2(Path(__file__),DEST/'source/refine-the-room-v4.py')
    shutil.copy2(SOURCE/'source/condo_geometry.py',DEST/'source/condo_geometry.py')
    assert sha(SOURCE/'source/condo.blend')==before_hash
    report={'source_sha256_before':before_hash,'source_sha256_after':sha(SOURCE/'source/condo.blend'),'source_unchanged':True,'parents_preserved':True,'floor_count':26,'room_count':count,'changed_objects':26+count*2,'exports':metrics,'likeness_approved':False,'verified_floor_plans':False,'changes':['Frame width .62 to .68 m, depth .80 to .94 m; 1m top cap on each wing','Recessed balcony depth 1.35m and width up to 2.25m with open railings','Window bay spacing approximately 1.12m instead of .74m','Continuous side cladding without staggered horizontal marks','Podium recessed louvres, floor bands and per-floor inclined supports']}
    (DEST/'refinement-report.json').write_text(json.dumps(report,indent=2),encoding='utf8')
    log('Geometry/render complete; validate before website promotion')

if __name__=='__main__': main()
