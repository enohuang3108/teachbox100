import bpy, sys, os
from math import sin, cos, tau, sqrt
from mathutils import Vector, Matrix

glb, png = map(os.path.abspath, sys.argv[sys.argv.index('--')+1:])
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
palette = dict(eye='1d1520', mask='555c70', glow='ffca29', stone='83899d',
               slate='60677e', moss='9bc539', cream='fff0cd')
groups = {}
sides = [(-1,'_R'),(1,'_L')]

# Coordinates in Blender: right, back, up. Bake rotations into each part.
def group(name, pivot):
    global active
    active = groups[name] = (Vector(pivot), [], [], [])

# Finish the individual surfaces before combining them at the animation pivot.
weighted = {}
def mesh(color, verts, faces, stone=False):
    _, points, polys, colors = active
    data=bpy.data.meshes.new('surface')
    data.from_pydata(verts,[],faces)
    labels=color if isinstance(color,list) else [color]*len(faces)
    keys=list(dict.fromkeys(labels))
    for key in keys:
        data.materials.append(bpy.data.materials.get(key) or bpy.data.materials.new(key))
    for f,key in zip(data.polygons,labels):
        f.material_index=keys.index(key)
        f.use_smooth=True
    data.update()
    part=bpy.data.objects.new('surface',data)
    scene.collection.objects.link(part)
    bpy.context.view_layer.objects.active=part
    part.select_set(True)
    if stone:
        mod=part.modifiers.new('Planar faces','WEIGHTED_NORMAL')
        mod.keep_sharp=True
        mod.weight=75
    else:
        mod=part.modifiers.new('Toy curves','SUBSURF')
        mod.levels=mod.render_levels=2
    bpy.ops.object.modifier_apply(modifier=mod.name)
    data=part.data
    if stone:
        dest=weighted.setdefault(id(points),{})
        start=sum(map(len,polys))
        for i,normal in enumerate(data.corner_normals):
            dest[start+i]=tuple(normal.vector)
    offset=len(points)
    points.extend(v.co.copy() for v in data.vertices)
    for face in data.polygons:
        polys.append(tuple(offset+i for i in face.vertices))
        colors.append(keys[face.material_index])
    bpy.data.objects.remove(part,do_unlink=True)
    bpy.data.meshes.remove(data)

def rings(color,p,r,profile,n=16,tilt=0,yaw=0):
    n=max(n,48)
    rot = Matrix.Rotation(yaw,3,'Z') @ Matrix.Rotation(tilt,3,'Y')
    verts, faces = [], []
    for z,w in profile:
        for i in range(n):
            a = tau*i/n
            verts.append(Vector(p)+rot @ Vector((r[0]*w*cos(a),r[1]*w*sin(a),r[2]*z)))
    for k in range(0,len(verts)-n,n):
        for i in range(n):
            j=(i+1)%n
            faces.append((k+i,k+j,k+j+n,k+i+n))
    faces += [tuple(reversed(range(n))),tuple(range(len(verts)-n,len(verts)))]
    mesh(color,verts,faces)

def ball(c,p,r,n=12,t=0,yaw=0):
    n=max(n,48)
    steps=n//2
    rings(c,p,r,[( -cos(tau*(i+.3)/(2*(steps+.6))),sin(tau*(i+.3)/(2*(steps+.6)))) for i in range(steps+1)],n,t,yaw)

def leaf(c,p,r,t=0,yaw=0):
    rings(c,p,r,[(-1,.09),(-.78,.54),(-.42,.91),(0,1),(.38,.89),(.73,.52),(1,.07)],12,t,yaw)

def box(c,p,r,b=.08,steps=4):
    bpy.ops.mesh.primitive_cube_add(size=2)
    obj=bpy.context.object
    for v in obj.data.vertices:
        v.co = Vector(tuple(x*y for x,y in zip(v.co,r)))
    mod=obj.modifiers.new('round','BEVEL')
    mod.width=b
    mod.segments=max(8,steps)
    bpy.ops.object.modifier_apply(modifier=mod.name)
    mesh(c,[Vector(p)+v.co for v in obj.data.vertices],[list(f.vertices) for f in obj.data.polygons],stone=True)
    bpy.data.objects.remove(obj,do_unlink=True)

def eyes(x,y,z,a):
    for s,_ in sides:
        ball('eye',(s*x,y,z),(a,.78*a,a))

def moss(x,y,z,k):
    for i in (-1,0,1):
        ball('moss',(x+.233*k*i,y+.06*k*i,z+.042*k*(1-abs(i))),
             (.24*k,.293*k,.132*k),48,.23*i)

def visor(y,z,k):
    box('mask',(0,y,z),(.364*k,.105*k,.151*k),.087*k)
    eyes(.119*k,y-.104*k,z,.052*k)

height,hover=1.6,0
palette.update(body='fff3d9',cap='ff6039',spot='ffe6bc',feet='ddaa74',eye='38221c')
group('body',(0,0,.46))
# Fuller lower belly, tapering into the underside of the cap.
rings('body',(0,-.085,0),(.54,.51,1),[
    (.066,.21),(.09,.55),(.15,.79),(.25,.95),(.37,1.02),
    (.49,.985),(.62,.91),(.75,.81),(.84,.63),(.87,.3)],64)
for s,_ in sides:
    ball('feet',(s*.221,-.245,.104),(.122,.157,.105))
    ball('body',(s*.505,-.197,.354),(.096,.106,.139),48,-s*.46)
eyes(.109,-.577,.442,.045)

def canopy():
    # Five side disks and a crown disk share the dome's actual faces.
    n=100
    profile=[(.754,.18),(.744,.46),(.72,.68),(.711,.804),
             (.72,.871),(.755,.914),(.82,.928)]
    for j in range(1,33):
        a=j*tau/132
        profile.append((.82+.765*sin(a),.928*cos(a)))
    verts,faces,colors=[],[],[]
    for row,(z,r) in enumerate(profile):
        for i in range(n):
            angle=i*tau/n-tau/4
            radius,h=r,z
            # Warp the grid around each disk so its perimeter is circular.
            u=i%20-10
            v=row-15
            d=max(abs(u),abs(v))
            if 0<d<8:
                blend=min(1,(8-d)/3)
                ratio=d/sqrt(u*u+v*v)
                angle+=blend*u*(.82*ratio-1)*tau/n
                a=(row-6+blend*v*(1.16*ratio-1))*tau/132
                radius,h=.928*cos(a),.82+.765*sin(a)
            # Lift the front brim to reveal the face from above.
            verts.append((radius*cos(angle),.94*radius*sin(angle)+.055,
                          h-.071*radius*sin(angle)))
            if row:
                k=(row-1)*n
                a,b=k+i,k+(i+1)%n
                faces.append((a,b,b+n,a+n))
                disk=(-5<=u<5 and -5<v<=5)
                colors.append('spot' if disk or row>=34 else 'cap')
    faces.extend([tuple(reversed(range(n))),tuple(range(len(verts)-n,len(verts)))])
    mesh(colors+['cap','spot'],verts,faces)

canopy()

points=[v for _,vs,_,_ in groups.values() for v in vs]
low=min(v.z for v in points)
scale=height/(max(v.z for v in points)-low)
shift=Vector((0,0,hover-low*scale))
materials={}
for name,(pivot,vs,fs,colors) in groups.items():
    data=bpy.data.meshes.new(name)
    data.from_pydata([(v-pivot)*scale for v in vs],[],fs)
    keys=list(dict.fromkeys(colors))
    for key in keys:
        if key not in materials:
            mat=bpy.data.materials[key]
            mat.use_nodes=True
            rgba=tuple((u/255/12.92 if u<=10 else ((u/255+.055)/1.055)**2.4) for u in bytes.fromhex(palette[key]))+(1,)
            mat.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=rgba
            mat.diffuse_color=rgba
            materials[key]=mat
        data.materials.append(materials[key])
    for face,key in zip(data.polygons,colors):
        face.material_index=keys.index(key)
        face.use_smooth=True
    data.update()
    if id(vs) in weighted:
        normals=[(0.,0.,0.)]*len(data.loops)
        for i,normal in weighted[id(vs)].items():
            normals[i]=normal
        data.normals_split_custom_set(normals)
    obj=bpy.data.objects.new(name,data)
    scene.collection.objects.link(obj)
    obj.location=pivot*scale+shift
    if name!='body' and 'body' in groups:
        obj.parent=bpy.data.objects['body']
        obj.location-=obj.parent.location
bpy.context.view_layer.update()
print('Triangles',sum(len(f.vertices)-2 for o in scene.objects for f in o.data.polygons))
bpy.ops.export_scene.gltf(filepath=glb,export_format='GLB',export_yup=True,export_animations=False,export_cameras=False,export_lights=False)

# Add preview camera only after export.
direction=Vector((.46,-1,.57)).normalized()
rotation=(-direction).to_track_quat('-Z','Y')
projected=[rotation.inverted() @ (v*scale+shift) for v in points]
lo=Vector([min(v[i] for v in projected) for i in range(3)])
hi=Vector([max(v[i] for v in projected) for i in range(3)])
bpy.ops.object.camera_add(location=rotation @ ((lo+hi)*.5)+direction*20)
cam=scene.camera=bpy.context.object
cam.rotation_euler=rotation.to_euler()
cam.data.type='ORTHO'
cam.data.ortho_scale=max((hi-lo).x,(hi-lo).y)*1.18
scene.render.engine='BLENDER_WORKBENCH'
shade=scene.display.shading
shade.light='STUDIO'
scene.view_settings.exposure=.55
shade.color_type='MATERIAL'
shade.show_specular_highlight=False
shade.show_object_outline=False
scene.view_settings.view_transform='Standard'
scene.render.film_transparent=True
scene.render.resolution_x=scene.render.resolution_y=900
scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG'
scene.render.image_settings.color_mode='RGBA'
scene.render.filepath=png
bpy.ops.render.render(write_still=True)
