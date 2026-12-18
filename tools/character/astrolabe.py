"""Blender accessory workshop. Run in an empty studio scene, in metres."""
import bpy
from math import tau, pi, sin, cos
from mathutils import Vector, Matrix
from pathlib import Path

folder = Path(__file__).resolve().parent
scene = bpy.context.scene
if not bpy.data.filepath and set(bpy.data.objects.keys()) == {'Cube','Camera','Light'}:
    for o in list(scene.objects):
        bpy.data.objects.remove(o,do_unlink=True)
if len(scene.objects):
    raise ValueError("Use a new empty scene for the accessory workshop")
scene.name='Sapphire • Celestial atelier'
scene.unit_settings.scale_length=1
gold,blue,sapphire,ivory,veil=range(5)
materials=[]
def surface(name,kind,col,roughness,metal=0,alpha=1):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    m['sanctuarySurface']=kind
    m.diffuse_color=(*col,alpha)
    shader=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
    shader.inputs['Base Color'].default_value=(*col,1)
    shader.inputs['Roughness'].default_value=roughness
    shader.inputs['Metallic'].default_value=metal
    shader.inputs['Alpha'].default_value=alpha
    if kind=='emitter':
        shader.inputs['Emission Color'].default_value=(.012,.22,.65,1)
        shader.inputs['Emission Strength'].default_value=1.6
    if alpha<1:
        m.surface_render_method=next(i.identifier for i in m.bl_rna.properties['surface_render_method'].enum_items if i.identifier=='BLENDED')
        m.use_backface_culling=False
    materials.append(m)
surface('Helios • milled gold','brass',(.96,.54,.145),.24,1)
surface('Dark indigo • wrapped grip','leather',(.019,.037,.116),.48)
surface('Polaris • luminous sapphire','emitter',(.008,.166,.632),.08)
surface('Moonstone • pale gold','brass',(.98,.839,.491),.24,1)
surface('Starlight chiffon','cloth',(.295,.592,.91),.28,0,.51)
V=Vector
verts=[];faces=[];ids=[];smooth=[]
def face(poly,mat,soft=True):
    faces.append(poly);ids.append(mat);smooth.append(soft)
def finish(name,loc,marker):
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(verts,[],faces)
    if mesh.validate():raise ValueError(name)
    mesh.update()
    mats=sorted(set(ids))
    for i in mats: mesh.materials.append(materials[i])
    for poly,i,flag in zip(mesh.polygons,ids,smooth):
        poly.material_index=mats.index(i)
        poly.use_smooth=flag
    ob=bpy.data.objects.new(name,mesh)
    scene.collection.objects.link(ob)
    ob.location=loc
    ob['mount']=marker
    verts.clear();faces.clear();ids.clear();smooth.clear()
    return ob
def tube(path,r,mat=gold,n=6,loop=False,soft=True):
    path=list(map(V,path));base=len(verts);count=len(path)
    for i,p in enumerate(path):
        tangent=(path[(i+1)%count if loop else min(i+1,count-1)]-path[i-1 if i or loop else 0]).normalized()
        if i==0:axis=tangent.orthogonal().normalized()
        else:axis=(axis-tangent*axis.dot(tangent)).normalized()
        b=tangent.cross(axis)
        size=r if isinstance(r,(float,int)) else r[i]
        for j in range(n):
            a=tau*j/n
            verts.append(p+size*(cos(a)*axis+sin(a)*b))
    for i in range(count if loop else count-1):
        for j in range(n):
            a=base+i*n; b=base+((i+1)%count)*n
            k=(j+1)%n
            face((a+j,a+k,b+k,b+j),mat,soft)
    if not loop:
        face(tuple(reversed(range(base,base+n))),mat,False)
        face(tuple(range(base+n*(count-1),base+n*count)),mat,False)
def orbital(p,r,w,m=gold,tilt=0,spin=0,n=48):
    rot=Matrix.Rotation(spin,3,'Y') @ Matrix.Rotation(tilt,3,'X')
    tube([V(p)+rot@V((r*cos(tau*i/n),0,r*sin(tau*i/n))) for i in range(n)],w,m,6,True)
def gem(x,y,z,w,h,m=sapphire):
    tube([(x,y,z+t*h) for t in [-1,-.16,.16,1]],[w*.045,w,w,w*.045],m,8,False,False)
def leaf(p,end,span,w,m=gold):
    p=V(p);d=V(end)-p; t=V(span).normalized()
    norm=d.cross(t).normalized()
    a=len(verts)
    for i in range(7):
        u=i/6
        q=p+d*u+t*w*.38*sin(u*pi)
        b=w*(.04+sin(u*pi)**.85)
        verts.extend([q-t*b,q+norm*b*.47,q+t*b,q-norm*b*.32])
        if i:
            k=a+(i-1)*4
            for j in range(4):face((k+j,k+(j+1)%4,k+4+(j+1)%4,k+4+j),m,False)
    face((a+3,a+2,a+1,a),m,False);face((a+24,a+25,a+26,a+27),m,False)
def post(z1,z2,r1,r2,m,n=12):
    tube([(0,0,z1),(0,0,z2)],[r1,r2],m,n)
def star(x,y,z,r):
    for dx,dz in [(0,1),(0,-.94),(.74,0),(-.74,0)]:
        leaf((x,y,z),(x+dx*r,y,z+dz*r),(-dz,0,dx),r*.16,ivory)
    gem(x,y-.003,z,r*.2,r*.28)
post(-.817,.765,.010,.013,blue,16)
for a,b,r in [(-.842,-.785,.016),(-.55,-.49,.012),(-.154,-.131,.017),(.135,.164,.017),(.467,.531,.015),(.65,.719,.018),(.73,.798,.024)]:
    post(a,b,r*.7,r,gold)
    post(b,b+.007,r*1.18,r*.97,ivory)
for side in [-1,1]:
    tube([(.013*cos(i*.49+side*pi/2),.013*sin(i*.49+side*pi/2),-.132+.265*i/78) for i in range(79)],.0012,gold,4)
    leaf((0,0,.677),(.057*side,0,.804),(1,0,0),.014)
    leaf((0,0,.708),(.037*side,0,.834),(1,0,0),.009,ivory)
    leaf((.019*side,0,.986),(.002*side,0,1.16),(1,0,0),.018)
    leaf((0,0,.993),(.074*side,0,1.092),(1,0,0),.011,ivory)
    leaf((0,0,-.809),(.029*side,0,-.857),(1,0,0),.006)
    tube([(side*.128*sin(u*pi*.87),-.008,-.139*cos(u*pi*.87)+.90) for u in [i/24 for i in range(25)]],[.011*(1-(i/24)**2)+.001 for i in range(25)],gold,8)
post(-.956,-.828,.0004,.013,gold)
star(0,0,-.869,.052)
for radius,angle,spin,thick,m in [(.115,.1,0,.005,gold),(.13,1.12,.56,.0035,ivory),(.103,-1.05,-.58,.004,gold),(.079,.05,0,.002,gold)]:
    orbital((0,0,.909),radius,thick,m,angle,spin)
for i in range(20):
    a=i*tau/20
    tube([(r*cos(a),-.002,.909+r*sin(a)) for r in [.095 if i%5 else .086,.113]],.0019,ivory,4)
for side in [-1,1]:
    gem(side*.119,-.004,.909,.012,.023)
    leaf((0,0,.909),(.06*side,0,.909),(0,0,1),.011)
gem(0,0,.909,.036,.067)
gem(0,-.006,1.064,.012,.069)
spear=finish('Astrolabe',(-.34,0,.99),'grip')
def brow(a):return V((.132*sin(a),-.131*cos(a),.031-.027*cos(a)))
tube([brow(tau*i/56) for i in range(56)],.0036,gold,6,True)
for s in [1,-1]:
    for i in range(10):
        a=.32+i*.255
        p=brow(s*a)
        t=V((s*cos(a),sin(a),0))
        length=.031+.017*sin(pi*i/10)
        leaf(p,p+length*t+V((0,0,length*.78)),t-V((0,0,1)),.0105)
        if i%2==1:leaf(p,p+t*.035-V((0,0,.009)),(0,0,1),.006,ivory)
    star(.074*s,-.116,.002,.013)
tube([(.029*sin(a),-.136,.041-.029*cos(a)) for a in [(i-12)*.182 for i in range(25)]],[.001+.006*cos((i-12)*pi/24) for i in range(25)],gold,9)
gem(0,-.137,-.005,.006,.012)
crown=finish('Lunette',(.069,0,1.51),'head')
star(0,0,0,.022);gem(0,0,-.042,.007,.018)
tube([(0,0,-.02),(0,0,-.032)],.0015,ivory)
pin=finish('Evenstar',(.277,0,1.53),'head')
for s in [-1,1]:
    for i in range(4):
        t=i*.26+.24
        leaf((.006*s,0,0),(s*(.104-.014*i)*cos(t),.02,(.076+.015*i)*sin(t)),(sin(t),0,-s*cos(t)),.0105, gold if i%2 else ivory)
    orbital((0,0,0),.018,.003,gold,0,0,20)
    gem(0,-.003,0,.011,.018)
    finish('Talon_'+('L' if s==1 else 'R'),(.082+s*.055,0,.467),'ankle')
for s in [-1,1]:
    for i in range(21):
        t=i/20
        for j in range(6):
            u=j/5
            verts.append(V((s*(.126+.073*t+.039*sin(pi*t)+(.06+.096*sin(t*pi*.76))*(u-.5)),.012+.13*t+.015*cos(u*8+4*t),-.68*t+.089*u*t)))
            if i and j:
                k=i*6+j;face((k-7,k-1,k,k-6) if s>0 else (k-7,k-6,k,k-1),veil)
    for j in [0,5]:tube([verts[i*6+j] for i in range(21)],.00165,gold,4)
    finish('Chiffon_'+('L' if s==1 else 'R'),(.078,0,1.245),'hips')
bpy.context.view_layer.update()
print([(o.name,len(o.data.polygons)) for o in scene.objects])
for o in scene.objects:o.select_set(True)
bpy.context.view_layer.objects.active=spear
bpy.ops.export_scene.gltf(filepath=str(folder.parents[1]/'src/hub/kit/Astrolabe.glb'),use_selection=True,export_extras=True,export_animations=False,export_yup=True)
def aim(o,p):
    o.rotation_euler=(V(p)-o.location).to_track_quat('-Z','Y').to_euler()
def lamp(name,loc,energy,size,col):
    d=bpy.data.lights.new(name,next(i.identifier for i in bpy.types.Light.bl_rna.properties['type'].enum_items if i.identifier=='AREA'))
    d.energy=energy;d.color=col;d.size=size
    node=bpy.data.objects.new(name,d);scene.collection.objects.link(node)
    node.location=loc;aim(node,(-.06,0,1.26))
lamp('Key',(-1.7,-1.8,2.65),180,1.65,(1,.907,.764))
lamp('Rim',(.97,.46,2.15),240,.9,(.45,.712,1))
lamp('Fill',(1,-1.75,.74),90,.82,(.735,.839,1))
camera=bpy.data.cameras.new('Orthographic')
camera.type=next(i.identifier for i in bpy.types.Camera.bl_rna.properties['type'].enum_items if i.identifier=='ORTHO')
camera.ortho_scale=2.34
o=bpy.data.objects.new('Atelier Camera',camera)
scene.collection.objects.link(o);scene.camera=o
o.location=(-.016,-4,1.16);aim(o,(-.016,0,1.16))
scene.world.use_nodes=True
world=next(n for n in scene.world.node_tree.nodes if n.type=='BACKGROUND')
world.inputs[0].default_value=(.011,.019,.047,1)
scene.render.engine='CYCLES'
scene.cycles.samples=10
scene.cycles.use_denoising=True
scene.render.resolution_x=720
scene.render.resolution_y=1296
scene.render.resolution_percentage=100
scene.render.filepath=str(folder/'atelier.png')
bpy.context.view_layer.update()
for a in bpy.context.screen.areas:
    if a.type=='VIEW_3D':
        a.spaces.active.region_3d.view_perspective='CAMERA'
        a.spaces.active.overlay.show_overlays=False
        a.spaces.active.shading.color_type='MATERIAL'
bpy.ops.wm.save_as_mainfile(filepath=str(folder/'Sapphire.blend'),compress=True)
