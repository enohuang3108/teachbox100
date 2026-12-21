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

height,hover=1.6,.8
palette.update(body='615da5',inner='bb87de',wing='6650a3')
group('body',(0,0,.6))
ball('body',(0,0,.6),(.63,.57,.59),28)
eyes(.112,-.56,.586,.046)
rings('cream',(.062,-.552,.463),(.057,.052,.066),[(-1,.12),(.41,1),(1,.95)],12)
for s,label in sides:
    group('ear'+label,(s*.31,0,1))
    leaf('body',(s*.47,0,1.246),(.268,.16,.478),s*.48)
    leaf('inner',(s*.48,-.08,1.25),(.203,.107,.383),s*.48)
    group('wing'+label,(s*.51,0,.61))
    # Scalloped trailing edge and raised leading spar
    outline=[(.48,.63),(.69,.84),(.8,.91),(.94,.89),(1.1,.78),(1.22,.56),
             (1.11,.585),(1.02,.55),(.95,.426),(.86,.477),(.79,.46),(.695,.34),(.59,.402),(.48,.38)]
    if s>0: outline.reverse()
    n=len(outline)
    verts=[(s*x,y,z) for y in (-.052,.052) for x,z in outline]
    mesh('inner',verts,[tuple(range(n)),tuple(reversed(range(n,2*n)))]+[(i,i+n,(i+1)%n+n,(i+1)%n) for i in range(n)])
    for x,z,l,t in [(.66,.739,.235,.81),(1.008,.739,.279,-.89)]:
        ball('wing',(s*x,0,z),(.091,.092,l),16,s*t)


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
