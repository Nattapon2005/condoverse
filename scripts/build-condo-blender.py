"""Photo-guided, editable demonstration architecture for CondoVerse.

Run in a separate factory-startup Blender background process. Never clears a live scene.
All layouts/dimensions not established by the supplied project content are illustrative.
"""
import bpy
import math
import json
import csv
import random
import shutil
import sys
import struct
from pathlib import Path
from mathutils import Vector

REPO = next(p for p in Path(__file__).resolve().parents if (p/'src/content/residence-catalog.json').exists())
OUT = REPO / 'artifacts/condo-models/2026-09-30-v1'
CATALOG = json.loads((REPO / 'src/content/residence-catalog.json').read_text(encoding='utf-8'))
CONFIGS = [
    dict(code='the-room-sukhumvit-38', catalog=0, style='room', towers=[('A',26,0,0)], w=52,d=23,h=3.45, front=(.48,.19,.115), room=(.12,.23,.30)),
    dict(code='dcondo-rin', catalog=1, style='lanna', towers=[('A',8,0,-25),('B',8,0,25)], w=68,d=15,h=3.05,front=(.55,.47,.35),room=(.38,.42,.31)),
    dict(code='reflections-keppel-bay', catalog=2, style='curve', towers=[('A',41,-46,28),('B',24,-51,-7),('C',41,0,33),('D',24,0,-8),('E',41,47,30),('F',24,49,-10)],w=23,d=27,h=3.45,front=(.46,.54,.55),room=(.33,.46,.46)),
    dict(code='toranomon-hills', catalog=3, style='bands', towers=[('A',54,0,0)],w=43,d=36,h=220/54,front=(.63,.68,.66),room=(.48,.39,.28)),
    dict(code='acro-seoul-forest', catalog=4, style='grid', towers=[('A',49,-28,0),('B',49,28,15)],w=28,d=25,h=3.85,front=(.78,.75,.66),room=(.35,.36,.34)),
]
SCENE = None
M = {}
GEOMETRY = {}

def progress(message):
    print('CONDOVERSE: ' + message, flush=True)
    OUT.mkdir(parents=True,exist_ok=True)
    with (OUT/'progress.log').open('a',encoding='utf-8') as f: f.write(message+'\n')

def material(name,color,metal=0,rough=.5,emission=0):
    mat=bpy.data.materials.new(name)
    mat.diffuse_color=(*color,1)
    node=next(n for n in mat.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
    node.inputs['Base Color'].default_value=(*color,1)
    node.inputs['Metallic'].default_value=metal
    node.inputs['Roughness'].default_value=rough
    if emission:
        node.inputs['Emission Color'].default_value=(*color,1)
        node.inputs['Emission Strength'].default_value=emission
    return mat

def setup(cfg):
    global SCENE,M,GEOMETRY
    if not bpy.app.background: raise RuntimeError('Use a dedicated background process; live work must not be cleared.')
    # Only the isolated --factory-startup worker is cleared.
    for obj in list(bpy.data.objects): bpy.data.objects.remove(obj,do_unlink=True)
    for mesh in list(bpy.data.meshes):
        if mesh.users==0: bpy.data.meshes.remove(mesh)
    for mat in list(bpy.data.materials):
        if mat.users==0: bpy.data.materials.remove(mat)
    SCENE=bpy.context.scene
    SCENE.name=cfg['code']
    SCENE.unit_settings.system='METRIC'
    SCENE.unit_settings.scale_length=1
    GEOMETRY={}
    colors={
        'stone':((.63,.62,.57),0,.7),'trim':(cfg['front'],.25,.38),
        'glass':((.065,.13,.16),.6,.22),'glass2':((.12,.22,.26),.5,.22),
        'glass3':((.24,.32,.34),.4,.3),'dark':((.045,.055,.06),.35,.4),
        'wood':((.32,.17,.08),0,.5),'oak':((.52,.36,.20),0,.55),
        'white':((.82,.8,.73),0,.55),'wall':((.68,.65,.59),0,.7),
        'fabric':(cfg['room'],0,.85),'linen':((.71,.65,.52),0,.9),
        'water':((.045,.30,.35),.45,.19),'green':((.10,.22,.095),0,.9),
        'gold':((.55,.35,.12),.65,.3),'paving':((.26,.29,.29),0,.8),
        'warm':((.86,.58,.25),0,.55),'rug':((.42,.4,.34),0,.9),
    }
    M={k:material(cfg['code']+'_'+k,*v) for k,v in colors.items()}
    M['light']=material(cfg['code']+'_light',(.95,.70,.35),emission=1.5)
    SCENE.render.engine='BLENDER_EEVEE'
    SCENE.render.resolution_x=1280; SCENE.render.resolution_y=1024; SCENE.render.resolution_percentage=100
    SCENE.render.image_settings.file_format='PNG'
    world=bpy.data.worlds.new(cfg['code']+'_World'); SCENE.world=world
    node=next(n for n in world.node_tree.nodes if n.type=='BACKGROUND')
    node.inputs['Color'].default_value=(.60,.68,.75,1); node.inputs['Strength'].default_value=.7

def empty(name,parent=None,loc=(0,0,0)):
    o=bpy.data.objects.new(name,None); SCENE.collection.objects.link(o)
    o.parent=parent;o.location=loc
    return o

class MeshBatch:
    def __init__(self): self.v=[];self.f=[];self.m=[]
    def box(self,center,size,mat='stone'):
        x,y,z=center; a,b,c=[s/2 for s in size]; start=len(self.v)
        self.v.extend([(x-a,y-b,z-c),(x+a,y-b,z-c),(x+a,y+b,z-c),(x-a,y+b,z-c),(x-a,y-b,z+c),(x+a,y-b,z+c),(x+a,y+b,z+c),(x-a,y+b,z+c)])
        self.f.extend([tuple(start+i for i in f) for f in [(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]])
        self.m.extend([mat]*6)
    def poly(self,points,z0,z1,mat='stone'):
        n=len(points);start=len(self.v)
        self.v.extend([(x,y,z0) for x,y in points]+[(x,y,z1) for x,y in points])
        self.f.append(tuple(start+i for i in reversed(range(n))))
        self.f.append(tuple(start+n+i for i in range(n)))
        for i in range(n): self.f.append((start+i,start+(i+1)%n,start+(i+1)%n+n,start+i+n))
        self.m.extend([mat]*(n+2))
    def beam(self,a,b,r,mat='trim',sides=6):
        a,b=Vector(a),Vector(b);axis=(b-a).normalized();ref=Vector((0,0,1))
        if abs(axis.dot(ref))>.95: ref=Vector((1,0,0))
        u=axis.cross(ref).normalized()*r;v=axis.cross(u).normalized()*r
        start=len(self.v)
        for p in [a,b]:
            for i in range(sides): self.v.append(tuple(p+u*math.cos(i*2*math.pi/sides)+v*math.sin(i*2*math.pi/sides)))
        self.f.append(tuple(start+i for i in reversed(range(sides))));self.f.append(tuple(start+sides+i for i in range(sides)))
        for i in range(sides): self.f.append((start+i,start+(i+1)%sides,start+(i+1)%sides+sides,start+i+sides))
        self.m.extend([mat]*(sides+2))
    def object(self,name,parent=None):
        mesh=bpy.data.meshes.new(name+'_Mesh');mesh.from_pydata(self.v,[],self.f);mesh.update()
        for mat in M.values(): mesh.materials.append(mat)
        lookup={k:i for i,k in enumerate(M)}
        for p,m in zip(mesh.polygons,self.m):p.material_index=lookup[m]
        ob=bpy.data.objects.new(name,mesh);SCENE.collection.objects.link(ob);ob.parent=parent
        return ob

def box(name,pos,size,mat,parent):
    b=MeshBatch();b.box((0,0,0),size,mat);o=b.object(name,parent);o.location=pos;return o

def round_rect(w,d,r=2,n=4):
    pts=[]
    for cx,cy,start in [(w/2-r,d/2-r,0),(-w/2+r,d/2-r,90),(-w/2+r,-d/2+r,180),(w/2-r,-d/2+r,270)]:
        for i in range(n+1):
            angle=math.radians(start+i*90/n);pts.append((cx+r*math.cos(angle),cy+r*math.sin(angle)))
    return pts

def children(root): return [root]+list(root.children_recursive)

def foliage(batch,x,y,z=0,r=2.2):
    batch.beam((x,y,z),(x,y,z+3.4),.13,'wood')
    for j,(dx,dy,dz,s) in enumerate([(0,0,4.3,1),(-.7,.2,3.8,.7),(.7,-.4,4.0,.75)]):
        pts=[(x+dx+r*s*math.cos(i*math.tau/9),y+dy+r*s*math.sin(i*math.tau/9)) for i in range(9)]
        batch.poly(pts,z+dz-1.1*s,z+dz+1.0*s,'green')

def floor_layout(cfg,n):
    w,d=cfg['w'],cfg['d'];s=cfg['style']
    if s=='room':
        bays=[(-19.5,13,15),(-6.5,13,24),(6.5,13,26),(19.5,13,18)]
        return [(x,side*(d/4+.65),width-.25,d/2-1.45,side) for x,width,top in bays if n<=top for side in [-1,1]]
    if s=='grid':
        return [(x,side*(8.3 if abs(x)>7 else 6.2),6.6,7.9,side) for x in [-10.5,-3.5,3.5,10.5] for side in [-1,1]]
    count=8 if s=='lanna' else 4
    bay=w/count
    return [(-w/2+bay*(j+.5),side*(d/4+.65),bay-.2,d/2-1.45,side) for j in range(count) for side in [-1,1]]

def room_shell(cfg,floor,tag,slot,h,n,unit):
    x,y,w,d,side=slot;s=cfg['style'];room=empty(tag,floor,(x,y,0))
    room['demonstration']=True;room['unit_number']=unit;room['room_type']='type-a'
    slab=MeshBatch();slab.box((0,0,.13),(w,d,.26),'white');slab.object(tag+'_Floor',room)
    walls=MeshBatch()
    walls.box((-w/2,0,h/2),(.14,d,h-.25),'wall');walls.box((w/2,0,h/2),(.14,d,h-.25),'wall')
    # Split corridor wall around an actual doorway.
    for xx in [-1,1]:walls.box((xx*(w/4+.3),-side*d/2,h/2),(w/2-.65,.16,h-.25),'wall')
    walls.box((0,-side*d/2,h-.45),(1.15,.16,.55),'wall')
    walls.object(tag+'_Walls',room)
    facade=MeshBatch();fy=side*d/2
    glassw=w if s in ['bands','curve','room'] else w*.66
    columns=5 if s=='room' else 3
    for j in range(columns):
        pane=glassw/columns
        palette=['glass','glass2','glass3','glass2','glass']
        mat=palette[(n*7+j+int(unit))%5]
        if (n*13+j+int(unit))%31==0:mat='warm'
        facade.box((-glassw/2+pane*(j+.5),fy,h*.49),(pane-.045,.10,h*.79),mat)
    for j in range(columns+1):
        xx=-glassw/2+glassw*j/columns
        facade.box((xx,fy+side*.10,h*.5),(.13,.20,h-.2),'dark' if s=='room' else 'trim')
    facade.box((0,fy+side*.11,h*.23),(glassw,.17,.11),'dark')
    facade.box((0,fy+side*.11,h*.86),(glassw,.17,.10),'dark')
    if s=='lanna':
        for xx in [-1,1]:facade.box((xx*(w+glassw)/4,fy,h/2),((w-glassw)/2,.28,h),'stone')
        facade.box((0,fy,h-.27),(w,.3,.55),'trim')
    if s=='grid':
        for xx in [-1,1]:facade.box((xx*w/2,fy,h/2),(.28,.40,h),'trim')
        facade.box((0,fy,h-.13),(w,.42,.27),'trim')
    facade.object(tag+'_Windows',room)
    door=MeshBatch();door.box((0,-side*d/2,1.16),(1,.1,2.15),'wood');door.object(tag+'_Door',room)
    if s in ['bands','lanna','curve']:
        balcony=MeshBatch();by=fy+side*.55
        balcony.box((0,by,.08),(w,1.1,.16),'stone')
        balcony.box((0,by+side*.52,.65),(w,.075,1.10),'glass2')
        balcony.box((0,by+side*.52,1.2),(w,.12,.07),'trim')
        balcony.object(tag+'_Balcony',room)
    return room

def build_tower(cfg,project_root,code,count,tx,ty):
    tower=empty('Building_'+code,project_root,(tx,ty,0));tower['building_code']=code
    floors=[];mapping=[];s=cfg['style'];w,d,h=cfg['w'],cfg['d'],cfg['h']
    for n in range(1,count+1):
        prefix='' if len(cfg['towers'])==1 else code+'_'
        tag=prefix+f'Floor_{n:02d}'
        offset=math.sin((n/count)**1.5*math.pi/2)*5 if s=='curve' else 0
        floor=empty(tag,tower,(offset,0,(n-1)*h));floor['floor_number']=n;floor['illustrative_layout']=True
        if s=='curve':floor.rotation_euler.z=math.radians((n/count)**2*7*(1 if code in 'ACE' else -1))
        batch=MeshBatch();layout=floor_layout(cfg,n)
        xs=[slot[0] for slot in layout];minx=min(xs)-layout[0][2]/2;maxx=max(xs)+layout[0][2]/2
        batch.box(((minx+maxx)/2,0,.14),(maxx-minx,2.3,.28),'stone')
        if s=='grid':
            batch.box((0,0,.15),(6.0,10,.3),'stone')
            for xx in [-3,3]:batch.box((xx,0,h/2),(.2,6,h),'wall')
        else:
            for xx in [-1,1]:batch.box((xx*1.6,0,h/2),(.18,2.3,h),'wall')
        if s in ['bands','curve']:
            outline=round_rect(w+2,d+2,2.5)
            # Ring with open centre, avoids blocking top-down unit selection.
            for a,b in zip(outline,outline[1:]+outline[:1]):batch.beam((*a,.13),(*b,.13),.23 if s=='bands' else .14,'trim')
        for side in [-1,1]:
            fx=minx if side<0 else maxx
            batch.box((fx,0,h/2),(.14,d,h-.23),'glass2')
            for j in range(9):batch.box((fx+side*.10,-d/2+j*d/8,h/2),(.17,.11,h),'trim')
        if s=='room':
            for xx,width,top in [(-19.5,13,15),(-6.5,13,24),(6.5,13,26),(19.5,13,18)]:
                if n>top:continue
                for side in [-1,1]:
                    yy=side*(d/2+.2)
                    for edge in [-1,1]:batch.box((xx+edge*(width/2-.28),yy,h/2),(.55,.5,h),'trim')
                    if n%4==0 or n==top or n==1:batch.box((xx,yy,h-.25),(width,.5,.5),'trim')
        if s=='grid' and n in [21,22]:
            for yy in [-1,1]:batch.box((0,yy*(d/2+.3),h-.35),(w+1,.75,.7),'trim')
        batch.object(tag+'_Common',floor)
        rooms=[]
        for idx,slot in enumerate(layout,1):
            unit=f'{n:02d}{idx:02d}';rtag=prefix+'Room_'+unit
            room=room_shell(cfg,floor,rtag,slot,h,n,unit);rooms.append(room)
            mapping.append(dict(node_name=rtag,target_type='room',building_code=code,floor_label=f'{n:02d}',room_number=unit))
        mapping.append(dict(node_name=tag,target_type='floor',building_code=code,floor_label=f'{n:02d}',room_number=''))
        floors.append((floor,rooms))
    roof=MeshBatch();top=count*h
    if s=='curve':
        for yy in [-d/2,d/2]:
            left=(-w/2+5,yy,top);right=(w/2+5,yy,top);tip=(-w/2+9,yy,top+18)
            for a,b in [(left,right),(left,tip),(right,tip)]:roof.beam(a,b,.21,'trim')
            for j in range(1,7):
                t=j/7;a=Vector(left).lerp(Vector(tip),t);b=Vector(right).lerp(Vector(tip),t)
                roof.beam(a,b,.12,'trim');roof.beam(a,Vector(right).lerp(Vector(tip),min(1,t+.14)),.1,'trim')
        for j in range(5):roof.beam((-w/2+5+j, -d/2,top+j*4),(-w/2+5+j,d/2,top+j*4),.15,'trim')
    elif s=='room':
        for xx,width,limit in [(-19.5,13,15),(-6.5,13,24),(6.5,13,26),(19.5,13,18)]:
            z=limit*h;roof.box((xx,0,z+.13),(width,d,.26),'stone')
            for k in [-1,1]:foliage(roof,xx+k*3,0,z,1.3)
        roof.box((6.5,-d/2,top+1.2),(12,.3,2.4),'gold')
    elif s=='grid':
        for x,y,rw,rd,side in floor_layout(cfg,count):roof.box((x,y,top+.12),(rw,rd,.24),'stone')
        roof.box((0,0,top+.6),(5,4,1.2),'dark')
    else:
        roof.poly(round_rect(w,d,1),top,top+.3,'stone')
        roof.box((0,0,top+1.1),(w*.36,d*.35,1.8),'dark')
        for yy in [-1,1]:roof.box((0,yy*d/2,top+.65),(w,.2,.8),'trim')
    roof.object('Roof_'+code,tower)
    return tower,floors,mapping

def site(cfg,root):
    s=cfg['style'];batch=MeshBatch()
    extent={'room':(74,48),'lanna':(91,91),'curve':(150,113),'bands':(67,57),'grid':(106,66)}[s]
    batch.box((0,0,-.5),(*extent,1),'paving')
    if s=='lanna':
        batch.box((0,0,-.15),(52,20,.35),'water')
        for yy in [-12,12]:batch.box((0,yy,0),(56,3,.15),'oak')
        for x in [-29,29]:
            for y in [-12,0,12]:foliage(batch,x,y,0,2)
        # Separate Lanna arrival pavilion, with steep gable roof and vertical screens.
        px,py=0,-40
        for x in [-4.5,4.5]:
            for y in [-3,3]:batch.box((px+x,py+y,4.2),(.45,.5,8.4),'stone')
        batch.box((px,py,4.6),(10,7,.4),'stone')
        for x in [-4.5,4.5]:
            batch.beam((px+x,py-4,8.4),(px,py-4,12),.3,'wood')
            batch.beam((px+x,py+4,8.4),(px,py+4,12),.3,'wood')
        for yy in [-4,4]:
            for k in range(-4,5):batch.box((k,py+yy,6.6),(.1,.2,4),'gold')
        roofmesh=MeshBatch()
        roofmesh.v=[(-5.5,py-4.5,8.5),(0,py-4.5,12.6),(5.5,py-4.5,8.5),(-5.5,py+4.5,8.5),(0,py+4.5,12.6),(5.5,py+4.5,8.5)]
        roofmesh.f=[(0,1,4,3),(1,2,5,4)];roofmesh.m=['wood','wood'];roofmesh.object('Lanna_Pavilion_Roof',root)
    if s=='curve':
        # Context villas; these are explicitly marked non-inventory architecture.
        for idx in range(11):
            x=-66+idx*13.2;y=-39+(idx%2)*3
            batch.box((x,y,7),(11,13,14),'white')
            for z in range(2,15,3):
                batch.box((x,y-6.6,z),(11.4,.5,.22),'white')
                for q in [-3.5,0,3.5]:batch.box((x+q,y-6.7,z-1),(2.7,.12,1.65),'glass')
        for a,b in [('A','B'),('C','D'),('E','F')]:
            ta=next(t for t in cfg['towers'] if t[0]==a);tb=next(t for t in cfg['towers'] if t[0]==b)
            for z in [46,69]:batch.box(((ta[2]+tb[2])/2+3,(ta[3]+tb[3])/2,z),(6,abs(ta[3]-tb[3])-cfg['d'],2),'gold')
        batch.box((0,-52,-.28),(145,8,.3),'water')
    if s=='grid':
        batch.box((0,20,15),(16,23,30),'glass2')
        for z in range(3,31,3):batch.box((0,8.4,z),(16,.14,.15),'trim')
    for j in range(12):
        x=-extent[0]/2+5+j*(extent[0]-10)/11;y=extent[1]/2-4
        foliage(batch,x,y,0,1.6)
    batch.object('Site_Context',root)

def select_objects(objects):
    for ob in SCENE.objects:ob.select_set(False)
    for ob in objects:ob.select_set(True)
    bpy.context.view_layer.objects.active=objects[0]

def export_glb(path,root,local=False):
    path.parent.mkdir(parents=True,exist_ok=True);obs=children(root);select_objects(obs)
    parent=root.parent;location=root.location.copy();rotation=root.rotation_euler.copy()
    if local:root.parent=None;root.location=(0,0,0);root.rotation_euler=(0,0,0)
    try:
        bpy.ops.export_scene.gltf(filepath=str(path),export_format='GLB',use_selection=True,export_animations=False,export_cameras=False,export_lights=False,export_extras=True,export_draco_mesh_compression_enable=False,export_meshopt_compression_enable=False)
    finally:
        root.parent=parent;root.location=location;root.rotation_euler=rotation
    data=path.read_bytes();length=struct.unpack_from('<I',data,12)[0];doc=json.loads(data[20:20+length])
    names=[n.get('name') for n in doc.get('nodes',[]) if n.get('name')]
    if len(names)!=len(set(names)):raise RuntimeError('Duplicate exported node names '+str(path))
    if any(a.get('uri') and not a['uri'].startswith('data:') for a in doc.get('buffers',[])+doc.get('images',[])):raise RuntimeError('External resource '+str(path))
    tris=sum(len(p.vertices)-2 for o in obs if o.type=='MESH' for p in o.data.polygons)
    return {'file':str(path.relative_to(OUT)).replace('\\','/'),'bytes':len(data),'triangles':tris,'nodes':len(names),'unique_names':True,'self_contained':True}

def rig(target,distance,angle=(1,-1,.8),ortho=True,scale=None):
    for ob in list(SCENE.objects):
        if ob.get('preview_rig'):bpy.data.objects.remove(ob,do_unlink=True)
    data=bpy.data.cameras.new('Preview_Camera');cam=bpy.data.objects.new('Preview_Camera',data);SCENE.collection.objects.link(cam);cam['preview_rig']=True
    target=Vector(target);cam.location=target+Vector(angle).normalized()*distance;cam.rotation_euler=(target-cam.location).to_track_quat('-Z','Y').to_euler()
    data.type='ORTHO' if ortho else 'PERSP';data.ortho_scale=scale or distance*.8;data.lens=30;data.clip_end=2000;data.clip_start=.03;SCENE.camera=cam
    sun_data=bpy.data.lights.new('Preview_Sun','SUN');sun_data.energy=2.5;sun_data.angle=.3
    sun=bpy.data.objects.new('Preview_Sun',sun_data);SCENE.collection.objects.link(sun);sun.rotation_euler=(.5,-.45,-.45);sun['preview_rig']=True
    for idx,(loc,energy) in enumerate([((distance*.6,-distance*.5,distance),2500),((-distance*.5,distance*.3,distance*.6),1500)]):
        ld=bpy.data.lights.new('Preview_Area_'+str(idx),'AREA');ld.energy=energy;ld.shape='DISK';ld.size=max(8,distance*.35)
        lo=bpy.data.objects.new(ld.name,ld);SCENE.collection.objects.link(lo);lo.location=target+Vector(loc);lo.rotation_euler=(target-lo.location).to_track_quat('-Z','Y').to_euler();lo['preview_rig']=True

def render(path):
    path.parent.mkdir(parents=True,exist_ok=True);SCENE.render.filepath=str(path);bpy.ops.render.render(write_still=True)

def hide_root(root,value):
    for ob in children(root):ob.hide_render=value;ob.hide_set(value)

def build_interior(cfg):
    root=empty('RoomType_A');root['illustrative_layout']=True
    group={k:empty(k,root) for k in ['Architecture','Living','Bedroom','Kitchen','Bathroom','Balcony','Furniture']}
    batch=MeshBatch();batch.box((0,0,-.13),(10,8,.26),'oak')
    # Three perimeter walls; open front and top for the dollhouse viewer.
    batch.box((-5,0,1.45),(.18,8,2.9),'white');batch.box((5,0,1.45),(.18,8,2.9),'white')
    batch.box((0,4,.3),(10,.16,.6),'white')
    for x in [-5,-2.5,0,2.5,5]:batch.box((x,4,1.8),(.12,.18,2.4),'dark')
    batch.box((0,4,2.92),(10,.2,.16),'white')
    # Rear zones have doorway gaps and are visually distinct.
    batch.box((-1,-2.6,1.25),(.14,2.8,2.5),'wall')
    batch.box((-3,-.8,1.25),(4,.14,2.5),'wall')
    batch.box((2,-2.4,1.25),(.14,3.2,2.5),'wall')
    batch.box((3.5,-.8,1.25),(3,.14,2.5),'wall')
    batch.object('RT_Architecture_WallsAndFloor',group['Architecture'])
    living=MeshBatch();living.box((3.5,1.55,.22),(1.65,3.6,.35),'fabric')
    living.box((4.2,1.55,.65),(.28,3.6,.75),'fabric')
    for y in [.4,1.5,2.6]:
        living.box((3.55,y,.48),(1.3,1.03,.28),'linen')
        living.box((4.02,y,.92),(.28,.9,.50),'fabric')
    for y in [-.18,3.25]:living.box((3.55,y,.64),(1.6,.25,.7),'fabric')
    living.box((1.8,1.55,.015),(3.3,4.1,.03),'rug')
    living.box((1.5,1.7,.44),(1.05,1.8,.10),'wood')
    for x in [1.05,1.95]:
        for y in [1,2.4]:living.box((x,y,.22),(.055,.055,.40),'gold')
    living.box((.9,1.2,.54),(.36,.25,.08),'warm');living.box((1.1,1.8,.55),(.45,.32,.10),'white')
    living.box((-4.75,1.2,1.3),(.10,1.7,1),'dark');living.box((-4.55,1.2,.35),(.65,2.5,.5),'wood')
    living.object('RT_Living_SofaTablesMedia',group['Living'])
    bedroom=MeshBatch();bedroom.box((-3,-2.5,.23),(2.2,2.4,.38),'wood');bedroom.box((-3,-2.45,.5),(2.05,2.25,.30),'linen')
    bedroom.box((-3,-3.65,1),(2.3,.18,1.3),'fabric');bedroom.box((-3,-1.9,.70),(2.05,.85,.08),'fabric')
    for x in [-3.53,-2.47]:bedroom.box((x,-3.05,.72),(.75,.48,.18),'white')
    for x in [-4.45,-1.55]:
        bedroom.box((x,-3.1,.37),(.48,.5,.65),'wood');bedroom.beam((x,-3.1,.72),(x,-3.1,1.1),.025,'gold');bedroom.box((x,-3.1,1.16),(.27,.27,.18),'linen')
    bedroom.object('RT_Bedroom_BedAndTables',group['Bedroom'])
    kitchen=MeshBatch()
    for x in [-.6,.25,1.1]:
        kitchen.box((x,-3.55,.48),(.8,.7,.94),'wood');kitchen.box((x,-3.55,.99),(.84,.78,.08),'white')
        kitchen.box((x,-3.87,1.9),(.8,.24,.75),'linen')
        kitchen.box((x,-3.16,.70),(.27,.03,.035),'gold')
    kitchen.box((1.08,-3.55,1.05),(.5,.5,.035),'dark');kitchen.box((-.58,-3.55,1.045),(.55,.44,.04),'glass3')
    kitchen.beam((-.6,-3.75,1.01),(-.6,-3.75,1.35),.035,'trim')
    kitchen.box((.4,-1.75,.55),(2.3,.75,1.1),'wall');kitchen.box((.4,-1.75,1.14),(2.4,.85,.07),'oak')
    for x in [-.3,1.1]:
        kitchen.box((x,-.95,.70),(.45,.45,.12),'fabric');kitchen.beam((x,-.95,0),(x,-.95,.65),.055,'dark')
    kitchen.object('RT_Kitchen_CabinetIsland',group['Kitchen'])
    bathroom=MeshBatch();bathroom.box((3.5,-2.4,.015),(2.8,3,.03),'stone')
    bathroom.box((4.35,-3.15,.45),(.85,1.4,.9),'white');bathroom.box((4.35,-3.15,.91),(.68,1.15,.04),'glass3')
    bathroom.box((2.9,-3.62,.48),(.85,.5,.95),'wood');bathroom.box((2.9,-3.6,1),(.85,.54,.12),'white')
    bathroom.box((2.9,-3.94,1.65),(.8,.025,.85),'glass3')
    bathroom.box((3,-1.6,.28),(.55,.72,.5),'white');bathroom.box((3,-1.87,.65),(.5,.16,.7),'white')
    bathroom.object('RT_Bathroom_Fixtures',group['Bathroom'])
    balcony=MeshBatch();balcony.box((0,4.75,-.13),(10,1.5,.26),'stone');balcony.box((0,5.48,.58),(10,.10,1.1),'glass2');balcony.box((0,5.48,1.15),(10,.1,.07),'trim')
    for x in [-4,4]:
        balcony.box((x,4.8,.35),(.8,.7,.7),'wall');foliage(balcony,x,4.8,.4,.33)
    balcony.object('RT_Balcony_DeckAndPlanters',group['Balcony'])
    detail=MeshBatch();detail.box((-3,1.5,.75),(1.7,1.3,.1),'oak')
    for x in [-3.65,-2.35]:
        for y in [1,2]:detail.beam((x,y,0),(x,y,.72),.045,'dark')
    for x in [-4.1,-1.9]:
        detail.box((x,1.5,.46),(.5,.55,.14),'fabric');detail.box((x,1.76,.8),(.5,.1,.6),'fabric')
        for dx in [-.19,.19]:
            for dy in [-.2,.2]:detail.beam((x+dx,1.5+dy,0),(x+dx,1.5+dy,.4),.025,'dark')
    detail.object('RT_Furniture_Dining',group['Furniture'])
    return root

def validate_hierarchy(towers):
    report=[]
    for tower,floors,mapping in towers:
        for floor,rooms in floors:
            assert all(room.parent==floor for room in rooms)
            assert all(any(o.type=='MESH' for o in room.children_recursive) for room in rooms)
        sample=floors[min(4,len(floors)-1)][0];ob=next(o for o in sample.children_recursive if o.type=='MESH')
        bpy.context.view_layer.update();before=ob.matrix_world.translation.copy();start=sample.location.copy()
        sample.location.x+=50;bpy.context.view_layer.update();after=ob.matrix_world.translation.copy()
        assert abs((after-before).x-50)<.001
        sample.location=start;bpy.context.view_layer.update()
        report.append({'building':tower.name,'floor_count':len(floors),'room_count':sum(len(r) for _,r in floors),'parent_and_move_check':True})
    return report

def build_project(cfg):
    project=CATALOG[cfg['catalog']];folder=OUT/cfg['code']
    if (folder/'COMPLETE.json').exists() and '--rebuild' not in sys.argv:progress('SKIP completed '+cfg['code']);return
    for d in ['source','models/floors','models/room-types','images/room-types/type-a','manifests','previews']:(folder/d).mkdir(parents=True,exist_ok=True)
    setup(cfg);root=empty('Project_'+cfg['code']);root['accuracy']='illustrative photo-guided exterior; unverified room layouts'
    towers=[]
    for code,count,x,y in cfg['towers']:
        progress(cfg['code']+' building '+code+' / '+str(count)+' floors')
        towers.append(build_tower(cfg,root,code,count,x,y))
    site(cfg,root);bpy.context.view_layer.update();hierarchy=validate_hierarchy(towers)
    metrics=[];rows=[]
    metrics.append(export_glb(folder/'models/project.glb',root))
    for tower,floors,mappings in towers:
        code=tower['building_code'];asset=f'models/building_{code.lower()}.glb'
        metrics.append(export_glb(folder/asset,tower,True))
        rows.extend([dict(asset_file=asset,**m) for m in mappings])
        for floor,rooms in floors:
            n=floor['floor_number'];asset=f'models/floors/{code.lower()}_floor_{n:02d}.glb'
            metrics.append(export_glb(folder/asset,floor,True))
            names={r.name for r in rooms}
            rows.extend([dict(asset_file=asset,**m) for m in mappings if m['node_name'] in names])
        progress(cfg['code']+' exported tower '+code+' and '+str(len(floors))+' floor files')
    # Project GLB is an overview; register individual building assets for selection.
    with (folder/'manifests/node_mapping.csv').open('w',newline='',encoding='utf-8') as f:
        writer=csv.DictWriter(f,fieldnames=['asset_file','node_name','target_type','building_code','floor_label','room_number']);writer.writeheader();writer.writerows(rows)
    maxheight=max(t[1] for t in cfg['towers'])*cfg['h']+(18 if cfg['style']=='curve' else 3)
    width=max(t[2] for t in cfg['towers'])-min(t[2] for t in cfg['towers'])+cfg['w']+20
    scale=max(maxheight*1.65,width*1.5,90)
    rig((0,0,maxheight*.45),scale*1.5,(.8,-1.8,.9),scale=scale)
    render(folder/'previews/building.png')
    # Floor preview with one floor isolated from the project.
    hide_root(root,True);sample=towers[0][1][min(4,len(towers[0][1])-1)][0]
    hide_root(sample,False);par=sample.parent;loc=sample.location.copy();rot=sample.rotation_euler.copy()
    sample.parent=None;sample.location=(0,0,0);sample.rotation_euler=(0,0,0)
    rig((0,0,0),70,(.35,-.55,1),scale=max(cfg['w'],cfg['d'])*1.35)
    render(folder/'previews/floor.png')
    hide_root(sample,True);sample.parent=par;sample.location=loc;sample.rotation_euler=rot
    interior=build_interior(cfg);metrics.append(export_glb(folder/'models/room-types/room_type_a.glb',interior))
    images=[]
    views=[('overview',(0,.6,.5),(1,-1,1.15),22,True,18),('floor-plan',(0,.65,0),(0,0,1),20,True,13),('living',(2,1.7,.65),(-1,-1,.9),7,True,8),('bedroom',(-3,-2.5,.5),(1,1,1.5),8,True,6),('kitchen',(.3,-2.5,.7),(1,1,1.2),7,True,6),('bathroom',(3.6,-2.4,.6),(-1,1,1.5),7,True,5.8),('balcony',(0,4.7,.5),(1,-1,1.3),14,True,15)]
    for label,target,angle,dist,ortho,zoom in views:
        rig(target,dist,angle,ortho,zoom);path=folder/f'images/room-types/type-a/{label}.png';render(path)
        images.append({'path':str(path.relative_to(folder)).replace('\\','/'),'type':'floor_plan' if label=='floor-plan' else 'render','caption':label+' — illustrative 3D visualization','room_type':'type-a','room_number':None})
    hide_root(interior,True);hide_root(root,False)
    rig((0,0,maxheight*.45),scale*1.5,(.8,-1.8,.9),scale=scale)
    bpy.ops.wm.save_as_mainfile(filepath=str(folder/'source/condo.blend'))
    shutil.copy2(Path(__file__),folder/'source/build_condo.py')
    manifest={'project':project['name'],'project_slug':project['slug'],'code':cfg['code'],'accuracy':'DEMONSTRATION','units':'metres','reference_images':[project['coverImage']]+project['gallery'],'reference_credit':project['credit'],'reference_page':project['reference'],'assumed_dimensions':{'width':cfg['w'],'depth':cfg['d'],'floor_height':cfg['h']},'buildings':hierarchy,'mapping_csv':'manifests/node_mapping.csv','room_types':[{'code':'type-a','model':'models/room-types/room_type_a.glb','sizeSqm':80,'bedrooms':1,'bathrooms':1,'balconySqm':15,'illustrative':True,'hotspots':[{'label':'Living','position':[2,1, -1.7]},{'label':'Bedroom','position':[-3,1,2.5]},{'label':'Kitchen','position':[.3,1,2.5]}]}],'exports':metrics,'database_modified':False,'integration':'Register individual building_A/B assets. Overview project.glb includes context, not selectable inventory. CSV is for manual mapping, not an automatic import.'}
    (folder/'manifests/model_manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf-8')
    (folder/'manifests/room_media.json').write_text(json.dumps(images,ensure_ascii=False,indent=2),encoding='utf-8')
    assumptions=f'''# {project['name']} — assumptions\n\nThis is a photo-guided demonstration model, not a surveyed BIM reconstruction.\n\n- Exterior silhouettes, facade rhythm and palette were interpreted from the supplied project images. Hidden elevations, dimensions, room boundaries, unit identifiers and site layout are approximate.\n- Floor counts follow repository project facts where present: dcondo 8, Toranomon 54, ACRO 49. Reflections uses representative 24/41-storey towers within the stated range; assignment is assumed. The Room uses an estimated 26-storey stepped silhouette.\n- All generated unit numbers are demonstration identifiers. They must not replace verified property inventory or existing database records without review.\n- All unit layouts are illustrative. Type A is a reusable 80 m² one-bedroom demonstration interior, plus 15 m² balcony, with project-specific material palette; it is not an actual developer floor plan or verified design for any pictured unit.\n- Interior images are rendered 3D visualizations. No project photograph is assigned to a specific unit.\n- Floor slabs, room geometry and facade parts are parented to their floors. Roof/crown, context villas and connecting bridges are overview architecture, not room inventory.\n- Site planting is simplified geometry. No external AI service or third-party model was used.\n- North orientation is unknown. GLB uses standard Y-up conversion.\n- Register files and mappings through the CMS after review; no website inventory has been changed.\n'''
    (folder/'assumptions.md').write_text(assumptions,encoding='utf-8')
    report='# Validation\n\n'+json.dumps(hierarchy,indent=2)+'\n\nAll exports parsed as GLB 2.0; unique node names and self-contained buffers verified. Floor parent translation tested and restored.\n\n'+ '\n'.join(f"- {m['file']}: {m['bytes']} bytes; {m['triangles']} triangles; {m['nodes']} nodes" for m in metrics)+'\n\nFresh Blender re-import and website runtime checks are recorded separately after generation.\n'
    (folder/'validation_report.md').write_text(report,encoding='utf-8')
    (folder/'COMPLETE.json').write_text(json.dumps({'exports':len(metrics),'images':len(images),'buildings':hierarchy}),encoding='utf-8')
    progress('COMPLETE '+cfg['code'])

if __name__=='__main__':
    requested=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    for cfg in CONFIGS:
        if not requested or requested==['--rebuild'] or cfg['code'] in requested:build_project(cfg)
    progress('ALL REQUESTED PROJECTS COMPLETE')
