import bpy, sys, os
from math import sin, cos, tau, sqrt
from mathutils import Vector, Matrix

glb, png = map(os.path.abspath, sys.argv[sys.argv.index('--')+1:])
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
palette = dict(mask='252938', glow='ffd75e', stone='83899d',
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
        mod.levels=mod.render_levels=1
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

def moss(x,y,z,k):
    for i in (-1,0,1):
        ball('moss',(x+.233*k*i,y+.06*k*i,z+.042*k*(1-abs(i))),
             (.24*k,.293*k,.132*k),48,.23*i)

def visor(y,z,k):
    box('mask',(0,y,z),(.364*k,.105*k,.151*k),.087*k)
    for side,_ in sides:
        ball('glow',(side*.151*k,y-.104*k,z),
             (.111*k,.026*k,.064*k),48,-side*.14)

height,hover=6.5,0
group('torso',(0,0,1.26))
box('slate',(0,0,2.54),(1.85,1.12,1.49),.59,7)
box('stone',(0,0,3.027),(2,1.24,1.05),.49,6)
group('core',(0,-1.27,2.88))
rings('glow',(0,-1.27,2.88),(.69,.268,.77),[(-1,.053),(0,1),(1,.053)],8)
group('plate',(0,-1.56,3.83))
box('slate',(0,-1.55,2.88),(1.24,.182,1.01),.171,5)
box('stone',(0,-1.69,2.88),(1.134,.215,.93),.205,6)
group('head',(0,0,4))
box('stone',(0,-.15,4.97),(1.46,1.19,1.016),.416,7)
visor(-1.29,4.977,2.61)
box('stone',(0,-1.16,4.39),(1.356,.353,.315),.21,5)
box('stone',(0,-1.16,5.594),(1.356,.353,.315),.21,5)
moss(.13,-.21,5.968,2.89)
for s,label in sides:
    group('leg'+label,(s*1.087,0,1.55))
    box('slate',(s*1.087,0,1.036),(.636,.749,.81),.266,5)
    box('stone',(s*1.087,-.17,.447),(.73,.93,.447),.21,5)
    group('arm'+label,(s*2.12,0,3.676))
    box('stone',(s*2.49,0,3.79),(.858,.962,.825),.32,6)
    moss(s*2.59,-.139,4.605,1.676)
    box('slate',(s*2.82,-.16,2.658),(.65,.764,.858),.32,5)
    box('stone',(s*2.855,-.83,1.886),(.929,1.045,.939),.39,7)
    box('slate',(s*2.187,-1.43,2.032),(.392,.453,.482),.227,5)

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
