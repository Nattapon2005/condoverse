"""The Room Sukhumvit 38: separately versioned photo-guided exterior.

Run only in an isolated Blender --background --factory-startup worker.
Dimensions, unseen elevations and apartment layouts are interpretations, not BIM.
"""
import bpy, math, random, json, csv, shutil, importlib.util, sys
from pathlib import Path
from mathutils import Vector

REPO = next(p for p in Path(__file__).resolve().parents if (p/'src/content/residence-catalog.json').exists())
OUT = REPO/'artifacts/condo-models/2026-10-02-v2'
FOLDER = OUT/'the-room-sukhumvit-38'
OLD = REPO/'artifacts/condo-models/2026-09-30-v1/the-room-sukhumvit-38'
helper = Path(__file__).with_name('condo_geometry.py')
if not helper.exists(): helper = REPO/'scripts/build-condo-blender.py'
spec = importlib.util.spec_from_file_location('base', helper)
b = importlib.util.module_from_spec(spec); spec.loader.exec_module(b)
b.OUT = OUT
H = 3.15
WINGS = [
    dict(x=-22.75,w=13.5,y=0.,top=14,start=6,frames=[(6,9),(11,14)]),
    dict(x=-8.75,w=10.5,y=.5,top=24,start=6,frames=[(5,7),(9,11),(13,15),(17,19),(21,24)]),
    dict(x=6.,w=15.,y=-1.3,top=26,start=4,frames=[(1,2),(4,6),(8,10),(12,14),(16,18),(20,22),(24,26)]),
    dict(x=22.25,w=12.5,y=.3,top=17,start=4,frames=[(4,7),(9,12),(14,17)]),
]
D=19.5
M=None
TREES=[]

def log(s): print('ROOM_V2: '+s,flush=True)
def enum_set(owner, prop, value):
    valid=[i.identifier for i in owner.bl_rna.properties[prop].enum_items]
    if valid and value not in valid: raise ValueError((prop,value,valid))
    setattr(owner,prop,value)

def setup():
    global M
    cfg=dict(b.CONFIGS[0]); cfg.update(w=58,d=D,h=H)
    b.setup(cfg)
    sc=b.SCENE;sc.name='The Room Sukhumvit 38 | Exterior v2'
    palette={
        'copper':((.34,.135,.075),.48,.38), 'copper_light':((.44,.20,.115),.4,.4),
        'joint':((.095,.053,.036),.2,.6), 'frame':((.075,.085,.085),.65,.32),
        'spandrel':((.13,.14,.135),.45,.4), 'concrete':((.34,.35,.335),.0,.78),
        'paver':((.34,.36,.35),.0,.82), 'paver_dark':((.13,.16,.16),.0,.8),
        'curtain':((.58,.565,.52),.0,.9), 'curtain_shade':((.30,.32,.31),.0,.88),
        'recess':((.025,.035,.035),.0,.7), 'bronze':((.38,.265,.12),.67,.33),
        'grass':((.075,.16,.035),.0,.98), 'soil':((.043,.038,.023),.0,1),
        'bark':((.16,.12,.072),.0,.95), 'leaf0':((.036,.09,.014),.0,.84),
        'leaf1':((.085,.19,.028),.0,.81), 'leaf2':((.14,.24,.044),.0,.8),
        'leaf3':((.026,.105,.045),.0,.87), 'linen_gray':((.32,.34,.32),.0,.96),
        'water_detail':((.015,.15,.19),.5,.12), 'railing':((.24,.31,.32),.45,.19),
    }
    for k,args in palette.items(): b.M[k]=b.material('R38_'+k,*args)
    for i,c in enumerate([(.18,.23,.25),(.25,.29,.30),(.12,.17,.20),(.30,.33,.33),(.16,.20,.22),(.22,.26,.28)]):
        b.M['pane'+str(i)]=b.material('R38_Glass_'+str(i),c,.26,.17)
        shader=next(n for n in b.M['pane'+str(i)].node_tree.nodes if n.type=='BSDF_PRINCIPLED')
        shader.inputs['Transmission Weight'].default_value=.26
        shader.inputs['Coat Weight'].default_value=.3
    b.M['lamp']=b.material('R38_Warm_LED',(.98,.53,.19),rough=.35,emission=3.5)
    b.M['occupied']=b.material('R38_Occupied_Window',(.55,.38,.20),rough=.4,emission=.25)
    M=b.M
    original_object=b.MeshBatch.object
    def smooth_foliage(batch,name,parent=None):
        ob=original_object(batch,name,parent)
        for poly in ob.data.polygons:
            if ob.data.materials[poly.material_index].name.startswith('R38_leaf'):poly.use_smooth=True
        return ob
    b.MeshBatch.object=smooth_foliage
    sc.render.resolution_x=1500;sc.render.resolution_y=1500
    sc.render.resolution_percentage=100
    sc.eevee.use_raytracing=True
    sc.eevee.use_fast_gi=True
    sc.eevee.taa_render_samples=96
    sc.render.image_settings.file_format='PNG'
    sc.render.film_transparent=False
    sc.world.color=(.24,.3,.4)
    bg=next(n for n in sc.world.node_tree.nodes if n.type=='BACKGROUND')
    bg.inputs['Color'].default_value=(.42,.52,.66,1)
    bg.inputs['Strength'].default_value=.5
    return cfg

def obatch(name,parent,fn):
    batch=b.MeshBatch();fn(batch);return batch.object(name,parent)

def room(floor,n,wi,side,index,x,width,y):
    tag=f'Room_{n:02d}{index:02d}'
    root=b.empty(tag,floor,(x,y,0));root['illustrative_layout']=True
    root['unit_number']=f'DEMO-{n:02d}-{index:02d}'
    root['room_type']='illustrative-type-a';root['verified_unit_number']=False
    depth=D/2-1.05
    batch=b.MeshBatch();batch.box((0,0,.105),(width-.06,depth,.21),'white')
    batch.object(tag+'_Floor',root)
    batch=b.MeshBatch()
    for xx in [-width/2,width/2]: batch.box((xx,0,(H-.1)/2),(.11,depth,H-.1),'wall')
    for xx in [-1,1]:batch.box((xx*(width/4+.26),-side*depth/2,1.48),(width/2-.58,.13,2.96),'wall')
    batch.box((0,-side*depth/2,H-.25),(1.05,.13,.5),'wall')
    batch.object(tag+'_Walls',root)
    b.box(tag+'_Door',(0,-side*depth/2,1.1),(.96,.07,2.2),'wood',root)
    batch=b.MeshBatch();fy=side*depth/2
    # Recessed balcony at one side of each unit, with a visible soffit and rail.
    balcony_w=min(1.65,width*.26);left=-width/2+.1
    batch.box((left+balcony_w/2,fy-side*.85,H/2),(balcony_w,.07,H-.24),'recess')
    batch.box((left+balcony_w/2,fy-side*.43,.18),(balcony_w,.95,.16),'paver_dark')
    batch.box((left+balcony_w/2,fy-side*.1,.78),(balcony_w,.035,1.12),'railing')
    batch.box((left+balcony_w/2,fy-side*.1,1.35),(balcony_w,.06,.055),'frame')
    batch.box((left+balcony_w,fy-side*.45,H/2),(.17,1.02,H),'spandrel')
    batch.object(tag+'_Balcony',root)
    batch=b.MeshBatch();gx0=left+balcony_w+.1;gx1=width/2-.14
    gw=gx1-gx0;cnt=max(3,round(gw/.74))
    for j in range(cnt):
        px=gx0+(j+.5)*gw/cnt
        k=(n*3+wi*5+j+index)%6
        mat='occupied' if (n*13+index*7)%37==0 else 'pane'+str(k)
        batch.box((px,fy-side*.12,H*.49),(gw/cnt-.045,.045,H-.4),mat)
        # Pale roller blinds vary in drop without turning the facade into colored stripes.
        if (n+index+j)%4!=0:
            blind_h=[1.95,2.3,2.48,.95][(n+index+j)%4]
            batch.box((px,fy-side*.25,H-.24-blind_h/2),(gw/cnt-.075,.025,blind_h),'curtain_shade' if k%2 else 'curtain')
        batch.box((gx0+j*gw/cnt,fy,H/2),(.05,.17,H-.14),'frame')
    batch.box((gx1,fy,H/2),(.055,.17,H-.14),'frame')
    for zz,th in [(.16,.13),(1.0,.055),(H-.12,.19)]:batch.box(((gx0+gx1)/2,fy,zz),(gw,.18,th),'frame')
    batch.object(tag+'_Windows',root)
    return root

def frame_piece(batch,wing,n,side):
    x,w,y=wing['x'],wing['w'],wing['y']+side*(D/2+.42)
    active=next(((a,z) for a,z in wing['frames'] if a<=n<=z),None)
    if not active:return
    low,high=active
    for xx in [x-w/2+.30,x+w/2-.30]:batch.box((xx,y,H/2),(.62,.8,H),'copper')
    if n==low:batch.box((x,y,.25),(w,.82,.5),'copper_light')
    if n==high:batch.box((x,y,H-.25),(w,.82,.5),'copper_light')
    # Small vertical seams split the cladding into narrow metal panels.
    if n in [low,high]:
        zz=.25 if n==low else H-.25
        for j in range(int(w/.4)):
            batch.box((x-w/2+(j+.5)*.4,y+side*.413,zz),(.016,.012,.48),'joint')

def side_cladding(batch,wing,n,wi):
    # Exterior end elevations use solid copper panels, narrow slit windows and glazed reveals.
    active=any(a<=n<=z for a,z in wing['frames'])
    for edge in [-1,1]:
        x=wing['x']+edge*wing['w']/2
        if not active:
            for j in range(14):
                yy=wing['y']-D/2+(j+.5)*D/14
                batch.box((x,yy,H/2),(.15,D/14-.05,H-.2),'pane'+str((j+n)%6))
                batch.box((x+edge*.1,yy-D/28,H/2),(.13,.065,H),'frame')
            continue
        # Two thin service slots; all strips remain under this floor's parent.
        for j in range(40):
            yy=wing['y']-D/2+(j+.5)*D/40
            slot=abs(yy-wing['y'])<.55 or 1.3<abs(yy-wing['y'])<1.85
            batch.box((x,yy,H/2),(.23,D/40-.018,H-.02),('pane2' if slot else ('copper_light' if (j+n)%9==0 else 'copper')))
            if not slot:
                zoff=.75 if j%2 else 1.8
                batch.box((x+edge*.12,yy,zoff),(.012,D/40-.025,.016),'joint')

def floors_and_tower(root):
    tower=b.empty('Building_A',root);tower['building_code']='A';tower['verified_storeys']=26
    floors=[];mapping=[]
    for n in range(1,27):
        f=b.empty(f'Floor_{n:02d}',tower,(0,0,(n-1)*H));f['floor_number']=n;f['illustrative_layout']=True
        rooms=[];common=b.MeshBatch()
        active=[(i,w) for i,w in enumerate(WINGS) if n<=w['top']]
        # Parking/lobby podium. Upper left wings start at the sky garden level.
        if n<=3:
            common.box((-.7,2,.13),(61,25,.26),'concrete')
            for yy in [-10.5,14.5]:
                common.box((-.7,yy,H/2),(61,.35,H),'concrete')
                for xx in range(-29,30,3):
                    common.box((xx,yy-.22,1.8),(.65,.04,1.65),'recess')
                    for dx in [-.22,0,.22]:common.box((xx+dx,yy-.25,1.8),(.09,.09,1.7),'bronze')
            for xx in [-31,30]:common.box((xx,2,H/2),(.4,25,H),'concrete')
        else:
            lx=min(w['x']-w['w']/2 for _,w in active);rx=max(w['x']+w['w']/2 for _,w in active)
            common.box(((lx+rx)/2,0,.13),(rx-lx,2.1,.26),'stone')
            for xx in [-1.4,1.4]:common.box((xx,0,1.55),(.15,2.05,3.1),'concrete')
            common.box((0,.75,1.3),(2.8,.1,2.6),'frame')
        unit=0
        for wi,w in active:
            if n>=w['start']:
                for side in [-1,1]:
                    halves=1 if (wi==1 and side==1) else 2
                    # Below level six only the two right volumes contain demonstration units.
                    for j in range(halves):
                        unit+=1;width=(w['w']-.8)/halves
                        xx=w['x']-w['w']/2+.4+(j+.5)*width
                        yy=w['y']+side*(D/4+.525)
                        r=room(f,n,wi,side,unit,xx,width,yy);rooms.append(r)
                        mapping.append(dict(node_name=r.name,target_type='room',building_code='A',floor_label=f'{n:02d}',room_number=r['unit_number']))
            else:
                if n>=4 and wi<2:continue
                for side in [-1,1]:
                    fy=w['y']+side*D/2
                    common.box((w['x'],fy,H/2),(w['w']-.5,.12,H-.25),'pane2')
                    for j in range(18):common.box((w['x']-w['w']/2+(j+.5)*w['w']/18,fy+side*.1,H/2),(.09,.13,H),'bronze')
            for side in [-1,1]:frame_piece(common,w,n,side)
            side_cladding(common,w,n,wi)
        # Glazed vertical connector strips between the four distinct volumes.
        for wi in range(3):
            a,c=WINGS[wi],WINGS[wi+1]
            if n>min(a['top'],c['top']) or n<4:continue
            x0=a['x']+a['w']/2;x1=c['x']-c['w']/2
            common.box(((x0+x1)/2,0,.13),(x1-x0,3,.26),'stone')
            for side in [-1,1]:
                y=side*(D/2-1.4)
                common.box(((x0+x1)/2,y,H/2),(x1-x0,.08,H-.22),'pane2')
                common.box(((x0+x1)/2,y,H-.13),(x1-x0,.2,.23),'frame')
                common.box(((x0+x1)/2,y,H/2),(.08,.15,H),'frame')
        common.object(f.name+'_Common_FacadeCore',f)
        mapping.append(dict(node_name=f.name,target_type='floor',building_code='A',floor_label=f'{n:02d}',room_number=''))
        floors.append((f,rooms))
    return tower,floors,mapping

def ellipsoid(batch,center,scale,mat,rng):
    x,y,z=center;sx,sy,sz=scale;start=len(batch.v)
    # Small irregular leafy masses with individual leaves around their perimeter.
    rings=4;segs=7
    for r in range(rings+1):
        a=math.pi*r/rings
        for j in range(segs):
            th=math.tau*j/segs;f=rng.uniform(.83,1.15)
            batch.v.append((x+sx*math.sin(a)*math.cos(th)*f,y+sy*math.sin(a)*math.sin(th)*f,z+sz*math.cos(a)*f))
    for r in range(rings):
        for j in range(segs):
            batch.f.append((start+r*segs+j,start+r*segs+(j+1)%segs,start+(r+1)*segs+(j+1)%segs,start+(r+1)*segs+j));batch.m.append(mat)

def tree_mesh(seed):
    rng=random.Random(seed);batch=b.MeshBatch()
    batch.beam((0,0,0),(.12,.08,4.5),.14,'bark',8)
    for j in range(14):
        angle=j*2.399;z=rng.uniform(2.6,5.3);radius=rng.uniform(1.2,2.2)
        tip=Vector((radius*math.cos(angle),radius*math.sin(angle),z))
        batch.beam((.08,.04,z*.53),tip,.045,'bark',5)
        for k in range(6):
            c=tip+Vector((rng.uniform(-.9,.9),rng.uniform(-.9,.9),rng.uniform(-.35,.6)))
            ellipsoid(batch,c,(.28,.24,.2),'leaf'+str(rng.randrange(4)),rng)
            for _ in range(48):
                q=c+Vector((rng.uniform(-.65,.65),rng.uniform(-.65,.65),rng.uniform(-.45,.45)))
                start=len(batch.v);a=rng.random()*math.tau;l=rng.uniform(.09,.19)
                v=Vector((math.cos(a)*l,math.sin(a)*l,.035));u=Vector((-math.sin(a)*l*.35,math.cos(a)*l*.35,.03))
                batch.v.extend([tuple(q-v),tuple(q+u),tuple(q+v),tuple(q-u)])
                batch.f.append(tuple(start+i for i in range(4)));batch.m.append('leaf'+str(rng.randrange(4)))
    obj=batch.object('TemporaryTree');mesh=obj.data;bpy.data.objects.remove(obj,do_unlink=True)
    return mesh

def plant(name,parent,loc,scale=1,seed=0):
    mesh=TREES[seed%len(TREES)];o=bpy.data.objects.new(name,mesh);b.SCENE.collection.objects.link(o)
    o.parent=parent;o.location=loc;o.scale=(scale,scale,scale);o.rotation_euler.z=seed*2.399
    return o

def hedge(batch,x,y,z,w,d):
    batch.box((x,y,z+.28),(w,d,.56),'soil')
    rng=random.Random(int((x+100)*18+(y+100)*8+z))
    for j in range(max(4,int(w*d*4))):
        ellipsoid(batch,(x+rng.uniform(-w/2,w/2),y+rng.uniform(-d/2,d/2),z+.6),(.4,.35,.35),'leaf'+str(rng.randrange(4)),rng)

def terrace(parent,name,x,y,z,w,d,trees=2):
    batch=b.MeshBatch();batch.box((x,y,z+.12),(w,d,.24),'paver_dark')
    batch.box((x,y,z+.26),(w*.62,d*.64,.06),'grass')
    for side in [-1,1]:
        yy=y+side*(d/2-.1)
        batch.box((x,yy,z+.86),(w,.04,1.2),'railing')
        batch.box((x,yy,z+1.48),(w,.045,.055),'frame')
        for j in range(max(2,int(w/1.4))):batch.box((x-w/2+j*1.4,yy,z+.85),(.038,.05,1.23),'frame')
        hedge(batch,x,yy-side*.65,z+.25,w-.8,.75)
    for side in [-1,1]:
        xx=x+side*(w/2-.12)
        batch.box((xx,y,z+.86),(.04,d,1.2),'railing')
        batch.box((xx,y,z+1.48),(.045,d,.055),'frame')
    for j in range(int(d/.42)):
        batch.box((x-w*.4,y-d/2+(j+.5)*.42,z+.255),(w*.15,.4,.025),'paver')
    for j in range(trees):
        xx=x-w*.25+j*w*.5/max(1,trees-1);yy=y+2
        batch.box((xx,yy,z+.62),(2.4,2.4,.8),'paver_dark')
        hedge(batch,xx,yy,z+.85,2.2,2.2)
        plant(name+f'_Tree_{j}',parent,(xx,yy,z+1.05),.85,j+int(z))
    batch.object(name+'_Deck_Rails_Planting',parent)

def sign_text(name,text,pos,size,parent,mat='bronze'):
    curve=bpy.data.curves.new(name+'_Font','FONT');curve.body=text;curve.size=size;curve.extrude=.008
    curve.align_x='CENTER';curve.materials.append(M[mat])
    ob=bpy.data.objects.new(name,curve);b.SCENE.collection.objects.link(ob);ob.parent=parent;ob.location=pos;ob.rotation_euler.x=math.pi/2
    for o in b.SCENE.objects:o.select_set(False)
    ob.select_set(True);bpy.context.view_layer.objects.active=ob
    bpy.ops.object.convert(target='MESH')
    return bpy.context.object

def landscape(root,tower,floors):
    global TREES
    TREES=[tree_mesh(s) for s in [14,59,72]]
    # All podium and terrace details follow the floor from which they are selected.
    terrace(floors[3][0],'F04_Garden',-17,-1,0,29,21,4)
    pool=b.MeshBatch();pool.box((-17,-4,.30),(18,9,.12),'water_detail')
    pool.box((-17,-8.7,.36),(20,.4,.35),'concrete');pool.object('F04_Pool',floors[3][0])
    lounge=b.MeshBatch()
    lounge.box((-17,5,3.05),(25,7,.28),'concrete')
    for xx in [-28,-6]:lounge.box((xx,5,1.5),(.6,7,3),'concrete')
    for xx in range(-27,-5,2):
        lounge.box((xx,1.45,1.6),(1.94,.055,2.65),'pane1')
        lounge.box((xx-1,1.37,1.6),(.055,.1,2.95),'frame')
    lounge.object('F04_Glazed_Pool_Lounge',floors[3][0])
    for wi,w in enumerate(WINGS):
        level=w['top']
        if level<26:
            par=floors[level][0];terrace(par,f'F{level+1:02d}_SkyGarden_{wi}',w['x'],w['y'],0,w['w'],D,2)
        else:
            roof=b.empty('Roof',tower,(0,0,26*H));terrace(roof,'RoofGarden',w['x'],w['y'],0,w['w'],D,2)
            sign=b.MeshBatch();sign.box((w['x'],w['y']-D/2+.1,1.65),(w['w'],.8,3.3),'copper')
            sign.box((w['x'],w['y']-D/2-.32,1.75),(w['w']-1,.05,2.5),'bronze')
            for j in range(55):sign.box((w['x']-6.5+j*.24,w['y']-D/2-.38,1.75),(.045,.08,2.45),'copper_light')
            sign.object('Roof_Sign_Panel',roof)
            sign_text('Roof_Project_Name','THE ROOM',(w['x'],w['y']-D/2-.45,1.8),1.28,roof,'lamp')
            sign_text('Roof_Location','SUKHUMVIT 38',(w['x'],w['y']-D/2-.45,.88),.55,roof,'lamp')
        if wi==3:
            par=floors[level][0];batch=b.MeshBatch();z=0
            for xx in [w['x']-3,w['x']+3]:
                for yy in [w['y']-2,w['y']+2]:batch.box((xx,yy,z+1.5),(.14,.14,3),'bronze')
            for j in range(15):batch.box((w['x']-3+j*.43,w['y'],3.05),(.11,4.4,.15),'bronze')
            batch.object('F18_Pergola',par)
    site=b.empty('Site_Ground',root)
    batch=b.MeshBatch();batch.box((0,2,-.42),(74,48,.8),'paver')
    batch.box((-36,2,-.03),(6,48,.07),'paver_dark')
    batch.box((1,-20,-.03),(69,7,.07),'paver_dark')
    for x in range(-32,34,2):batch.box((x,-16.3,.035),(1.97,1.8,.05),'paver')
    for x in [-29,-23,-17,-11,-5,1,7,13,19,27]:
        plant('Site_Tree_'+str(x),site,(x,-13.8,.1),1.35,abs(x))
        hedge(batch,x,-14.3,.1,3.8,1.8)
    for j in range(7):plant('Rear_Tree_'+str(j),site,(-26+j*8,18,.1),1.15,j)
    # Arrival portal and individual bronze gate blades.
    for xx in [19,28]:batch.box((xx,-19.2,3.2),(.4,.8,6.4),'bronze')
    batch.box((23.5,-19.2,6.3),(9.4,.8,.35),'bronze')
    for j in range(25):batch.box((19.3+j*.35,-19.0,2.4),(.13,.2,4.8),'bronze')
    batch.box((11,-19,1.5),(9,.6,3),'concrete')
    batch.box((11,-19.33,1.8),(5,.08,.9),'recess')
    sign_text('Entrance_Name','THE ROOM',(11,-19.4,1.5),.55,site)
    for x in [-29,-23,-17,-11,-5,1,7]:
        batch.box((x,-14.0,.4),(.15,.18,.8),'frame');batch.box((x,-14.11,.65),(.1,.05,.3),'lamp')
    batch.object('Site_Paving_Gate_Planters',site)

def camera(name,pos,target,ortho=105):
    data=bpy.data.cameras.new(name);ob=bpy.data.objects.new(name,data);b.SCENE.collection.objects.link(ob)
    ob.location=pos;ob.rotation_euler=(Vector(target)-ob.location).to_track_quat('-Z','Y').to_euler()
    enum_set(data,'type','ORTHO');data.ortho_scale=ortho;data.clip_end=2000
    return ob

def lighting():
    sc=b.SCENE
    bg=next(n for n in sc.world.node_tree.nodes if n.type=='BACKGROUND')
    sky=sc.world.node_tree.nodes.new('ShaderNodeTexSky')
    enum_set(sky,'sky_type','MULTIPLE_SCATTERING')
    sky.sun_elevation=math.radians(32);sky.sun_rotation=math.radians(215)
    sky.sun_disc=False;sky.altitude=30;sky.air_density=1.1;sky.aerosol_density=1.5
    sc.world.node_tree.links.new(sky.outputs['Color'],bg.inputs['Color']);bg.inputs['Strength'].default_value=.28
    sun=bpy.data.lights.new('Daylight','SUN');sun.energy=2.6;sun.angle=.12
    ob=bpy.data.objects.new('Daylight',sun);b.SCENE.collection.objects.link(ob);ob.rotation_euler=(.62,-.56,-.5)
    for name,pos,power,color,size in [('Sky_Fill',(-50,-40,90),18000,(.68,.79,1),65),('Facade_Softbox',(45,-55,70),24000,(1,.82,.65),50)]:
        data=bpy.data.lights.new(name,'AREA');data.energy=power;data.color=color;data.size=size
        ob=bpy.data.objects.new(name,data);b.SCENE.collection.objects.link(ob);ob.location=pos
        ob.rotation_euler=(Vector((0,0,35))-ob.location).to_track_quat('-Z','Y').to_euler()
    ground=b.box('Presentation_Ground',(0,0,-.92),(1500,1500,.2),'paver',None)
    ground['presentation_only']=True

def import_interior():
    names={'RoomType_A','Architecture','Living','Bedroom','Kitchen','Bathroom','Balcony','Furniture'}
    with bpy.data.libraries.load(str(OLD/'source/condo.blend'),link=False) as (src,dst):
        dst.objects=[name for name in src.objects if name in names or name.startswith('RT_')]
    for o in dst.objects:
        if o:b.SCENE.collection.objects.link(o);o.hide_render=True;o.hide_set(True)
    interior=next(o for o in dst.objects if o and o.name=='RoomType_A')
    interior['accuracy']='Inherited illustrative interior; not a verified project apartment'
    return interior

def main():
    if not bpy.app.background:raise RuntimeError('Isolated background process required')
    if (FOLDER/'source/condo.blend').exists() and '--rebuild-v2' not in sys.argv:
        raise RuntimeError('Existing v2 found; use --rebuild-v2 only for this generated draft')
    for d in ['source','models/floors','models/room-types','images/room-types/type-a','manifests','previews','references']:(FOLDER/d).mkdir(parents=True,exist_ok=True)
    cfg=setup();root=b.empty('Project_TheRoomSukhumvit38');root['accuracy']='PHOTO_GUIDED_DEMONSTRATION'
    tower,floors,mapping=floors_and_tower(root);landscape(root,tower,floors)
    bpy.context.view_layer.update();log('Geometry built')
    hierarchy=b.validate_hierarchy([(tower,floors,mapping)])
    # Verify every descendant follows its floor and other floors stay fixed.
    sample=floors[9][0];original=sample.location.copy()
    before={o.name:o.matrix_world.copy() for o in sample.children_recursive}
    neighbor=floors[8][0];neighbor_before=neighbor.matrix_world.copy()
    sample.location.x+=50;bpy.context.view_layer.update()
    assert all(abs((o.matrix_world.translation-before[o.name].translation).x-50)<.001 for o in sample.children_recursive)
    assert (neighbor.matrix_world.translation-neighbor_before.translation).length<.001
    sample.location=original;bpy.context.view_layer.update()
    metrics=[b.export_glb(FOLDER/'models/project.glb',root),b.export_glb(FOLDER/'models/building_a.glb',tower,True)]
    rows=[dict(asset_file='models/building_a.glb',**m) for m in mapping]
    for f,rooms in floors:
        asset=f"models/floors/a_floor_{f['floor_number']:02d}.glb"
        metrics.append(b.export_glb(FOLDER/asset,f,True))
        selected={r.name for r in rooms};rows.extend(dict(asset_file=asset,**m) for m in mapping if m['node_name'] in selected)
    with (FOLDER/'manifests/node_mapping.csv').open('w',newline='',encoding='utf8') as stream:
        writer=csv.DictWriter(stream,fieldnames=['asset_file','node_name','target_type','building_code','floor_label','room_number']);writer.writeheader();writer.writerows(rows)
    # Keep the previous interior as an explicitly labelled demonstration, separate from exterior fidelity.
    shutil.copy2(OLD/'models/room-types/room_type_a.glb',FOLDER/'models/room-types/room_type_a.glb')
    for p in (OLD/'images/room-types/type-a').glob('*.png'):shutil.copy2(p,FOLDER/'images/room-types/type-a'/p.name)
    shutil.copy2(OLD/'manifests/room_media.json',FOLDER/'manifests/room_media.json')
    old_manifest=json.loads((OLD/'manifests/model_manifest.json').read_text(encoding='utf8'))
    metrics.extend(m for m in old_manifest['exports'] if '/room-types/' in m['file'])
    import_interior();lighting()
    cameras={
        'front':camera('Camera_Front',(0,-170,53),(0,0,42),102),
        'building':camera('Camera_ThreeQuarter',(-100,-190,105),(0,0,39),111),
        'rear':camera('Camera_Rear',(100,170,102),(0,0,39),111),
        'facade-detail':camera('Camera_FacadeDetail',(-70,-115,65),(-11,-4,45),47),
    }
    for name,cam in cameras.items():
        b.SCENE.camera=cam
        log('Rendering '+name);b.render(FOLDER/f'previews/{name}.png')
    # An isolated open-top floor for visual review and picking checks.
    b.hide_root(root,True);f=floors[9][0];b.hide_root(f,False)
    b.SCENE.camera=camera('Camera_Floor',(0,-.01,130),(0,0,9*H),69)
    b.render(FOLDER/'previews/floor.png');b.hide_root(root,False)
    b.SCENE.camera=cameras['building']
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                space=area.spaces.active;space.clip_end=2000
                enum_set(space.shading,'type','MATERIAL');space.overlay.show_overlays=False
                space.region_3d.view_location=(0,0,39);space.region_3d.view_distance=105
                space.region_3d.view_rotation=cameras['building'].rotation_euler.to_quaternion()
    for o in b.SCENE.objects:o.select_set(False)
    tower.select_set(True);bpy.context.view_layer.objects.active=tower
    bpy.ops.wm.save_as_mainfile(filepath=str(FOLDER/'source/condo.blend'))
    shutil.copy2(Path(__file__),FOLDER/'source/build_condo.py')
    shutil.copy2(helper,FOLDER/'source/condo_geometry.py')
    refs=json.loads((REPO/'.cache/lh-images/urls.json').read_text(encoding='utf8'))
    used=[0,3,8,14,17,18,19]
    reference_manifest=[{'file':f'.cache/lh-images/{n}.jpg','source_url':refs[n],'credit':'Land & Houses','usage':'modelling reference'} for n in used]
    (FOLDER/'references/sources.json').write_text(json.dumps(reference_manifest,ensure_ascii=False,indent=2),encoding='utf8')
    manifest={'project':'The Room Sukhumvit 38','code':'the-room-sukhumvit-38','version':'2026-10-02-v2','accuracy':'PHOTO_GUIDED_DEMONSTRATION',
        'units':'metres','verified_storeys':26,'verified_project_units':229,'model_unit_numbers_are_illustrative':True,
        'reference_page':'https://www.lh.co.th/landing/theroomsukhumvit38/?website=FBAds','assumed_dimensions':{'facade_width':57.75,'depth':D,'floor_height':H},
        'buildings':hierarchy,'exports':metrics,'room_types':old_manifest['room_types'],'database_modified':False,
        'references':'references/sources.json','floors':[{'node':f.name,'label':f'{i:02d}','rooms':[r.name for r in rooms],'illustrative':True} for i,(f,rooms) in enumerate(floors,1)],
        'scope':'Exterior refinement, separate floor hierarchy and exports. Interior retained from v1 as an unverified example.'}
    (FOLDER/'manifests/model_manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf8')
    (FOLDER/'validation_report.md').write_text('# Geometry and export validation\n\n'+json.dumps(hierarchy,indent=2)+'\n\nAll descendants of Floor_10 moved by 50 m and were restored; adjacent floor unchanged.\nAll generated GLBs have unique node names and embedded resources.\n\n'+ '\n'.join(f"- {m['file']}: {m['bytes']:,} bytes; {m['triangles']:,} triangles; {m['nodes']} nodes" for m in metrics)+'\n\nThree.js picking and fresh Blender re-import results are recorded separately.\n',encoding='utf8')
    (FOLDER/'COMPLETE.json').write_text(json.dumps({'stage':'geometry_export_render_complete','buildings':hierarchy,'files':len(metrics)},indent=2),encoding='utf8')
    log('COMPLETE '+str(FOLDER))

if __name__=='__main__':main()
