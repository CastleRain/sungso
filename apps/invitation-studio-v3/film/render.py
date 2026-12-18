"""Original envelope model. From the repo root run Blender -b -t 4 -P apps/invitation-studio-v3/film/render.py -- 1 84"""
import bpy as b, os, math, random, sys
from math import pi,cos,sin
from mathutils import Vector
from pathlib import Path
b.ops.wm.read_factory_settings(use_empty=True)
s=b.context.scene
s.render.engine='CYCLES'
prefs=b.context.preferences.addons['cycles'].preferences
try:
    prefs.compute_device_type='OPTIX'
    prefs.get_devices()
    for d in prefs.devices:
        d.use=d.type=='OPTIX'
    if any(d.use for d in prefs.devices):s.cycles.device='GPU'
except TypeError:pass
s.cycles.samples=10
s.render.use_persistent_data=True
s.cycles.max_bounces=3
s.cycles.use_denoising=True
s.cycles.denoiser='OPENIMAGEDENOISE'
s.render.resolution_x,s.render.resolution_y=720,1280
s.render.resolution_percentage=100
s.render.fps=24
s.render.image_settings.file_format='PNG'
s.view_settings.view_transform='AgX'
s.view_settings.look='AgX - Medium High Contrast'
s.world=b.data.worlds.new('Sky')
s.world.use_nodes=True
s.world.node_tree.nodes.get('Background').inputs[0].default_value=(.55,.63,.75,1)
s.world.node_tree.nodes.get('Background').inputs[1].default_value=.52
out=Path('.local/letter-film').resolve()
out.mkdir(parents=True,exist_ok=True)
random.seed(16)
def material(name,rgb,metal=0,r=.6,paper=False):
    m=b.data.materials.new(name)
    m.use_nodes=True
    nt=m.node_tree
    shader=nt.nodes.get('Principled BSDF')
    for k,v in [('Base Color',(*rgb,1)),('Metallic',metal),('Roughness',r)]:shader.inputs[k].default_value=v
    if paper:
        n=nt.nodes.new('ShaderNodeTexNoise')
        n.inputs['Scale'].default_value=75
        n.inputs['Detail'].default_value=2.5
        nt.links.new(nt.nodes.new('ShaderNodeTexCoord').outputs['Object'],n.inputs['Vector'])
        bump=nt.nodes.new('ShaderNodeBump')
        bump.inputs['Strength'].default_value=.34
        bump.inputs['Distance'].default_value=.012
        nt.links.new(n.outputs['Fac'],bump.inputs['Height'])
        nt.links.new(bump.outputs[0],shader.inputs['Normal'])
    return m
def empty(name,parent=None,pos=(0,0,0)):
    obj=b.data.objects.new(name,None)
    s.collection.objects.link(obj)
    obj.parent=parent
    obj.location=pos
    return obj
def panel(name,xy,z,m,parent=None,w=.017):
    mesh=b.data.meshes.new(name)
    mesh.from_pydata([(x,y,z) for x,y in xy],[],[list(range(len(xy)))])
    obj=b.data.objects.new(name,mesh)
    s.collection.objects.link(obj)
    obj.parent=parent
    obj.data.materials.append(m)
    mod=obj.modifiers.new('Thickness','SOLIDIFY')
    mod.thickness=w
    mod.offset=0
    mod=obj.modifiers.new('Edge','BEVEL')
    mod.width=w*.42
    mod.segments=3
    return obj
def rect(x,y):return [(-x,-y),(x,-y),(x,y),(-x,y)]
def line(points,depth,m,parent,loop=True):
    curve=b.data.curves.new('Inlay','CURVE')
    curve.dimensions='3D'
    curve.bevel_depth=depth
    curve.bevel_resolution=2
    seg=curve.splines.new('POLY')
    seg.points.add(len(points)-1)
    for pt,val in zip(seg.points,points):pt.co=(*val,1)
    seg.use_cyclic_u=loop
    obj=b.data.objects.new('Trim',curve)
    s.collection.objects.link(obj)
    curve.materials.append(m)
    obj.parent=parent
    return obj
font=b.data.fonts.load(str(Path('apps/invitation-v6/assets/fonts/PinyonScript-Regular.ttf').resolve()))
def typeface(text,y,z,width,mat,parent,script=False,depth=.002):
    c=b.data.curves.new('Inscription','FONT')
    if script:c.font=font
    else:c.space_character=1.5
    c.body=text
    c.align_x='CENTER'
    c.align_y='CENTER'
    obj=b.data.objects.new('Print',c)
    s.collection.objects.link(obj)
    obj.parent=parent
    obj.location=(0,y,z)
    c.materials.append(mat)
    b.context.view_layer.update()
    c.size=width/obj.dimensions.x
    c.extrude=depth
    return obj
gold=material('Champagne',(.77,.425,.15),.84,.27)
wax=material('Antique wax',(.53,.246,.082),.54,.32)
ink=material('Ink',(.068,.092,.076))
paper=material('Porcelain',(.95,.91,.805),paper=True)
sage=material('Olive silk',(.355,.425,.33),paper=True)
inside=material('Lining',(.225,.258,.19),paper=True)
back=material('Linen',(.66,.609,.514),paper=True)
panel('Linen',rect(30,30),-.06,back)
env=empty('Envelope')
panel('Rear',rect(2,1.34),0,inside,env)
panel('Right',[(2,1.34),(.1,-.1),(2,-1.34)],.095,sage,env)
panel('Left',[(-2,-1.34),(-.1,-.1),(-2,1.34)],.095,sage,env)
panel('Pocket',[(-2,-1.34),(2,-1.34),(.14,.15),(-.14,.15)],.12,sage,env)
lid=empty('Hinge',env,(0,1.34,.16))
panel('Flap',[(-2,0),(-.12,-1.59),(.12,-1.59),(2,0)],0,sage,lid)
line([(-1.9,-.016,.011),(-.10,-1.515,.011),(.1,-1.515,.011),(1.9,-.016,.011)],.006,gold,lid,False)
seal=empty('Seal',lid,(0,-1.38,.02))
def rim(radius,z,distort=0):
    coords=[]
    for i in range(128):
        a=i*2*pi/128
        r=radius*(1+distort*(sin(a*5)+sin(a*9+.4)*.55+cos(a*3)*.73))
        coords.append((cos(a)*r,sin(a)*r,z))
    return coords
panel('Wax',[(x,y) for x,y,z in rim(.35,0,.041)],.041,wax,seal,.082)
line(rim(.324,.074,.038),.046,wax,seal)
line(rim(.258,.085),.011,gold,seal)
mono=typeface('S',0,.085,.265,gold,seal,True,.016)
mono.data.bevel_depth=.005
sheet=empty('Letter')
panel('Cotton stock',rect(1.845,1.203),0,paper,sheet,.03)
for w,th in [(1.71,.008),(1.665,.0035)]:line([(x,y,.017) for x,y in rect(w,w-.64)],th,gold,sheet)
typeface('THE  WEDDING  OF',.735,.017,1.5,ink,sheet)
typeface('Sungwoo',.29,.017,1.72,ink,sheet,True)
typeface('& Sohee',-.295,.017,1.51,ink,sheet,True)
typeface('03   /   06   /   2027',-.736,.017,1.38,ink,sheet)
def look(o,target):o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()
def light(loc,power,size,rgb):
    b.ops.object.light_add(type='AREA',location=loc)
    o=b.context.object
    o.data.shape='DISK'
    o.data.energy=power
    o.data.size=size
    o.data.color=rgb
    look(o,(0,0,0))
light((-4,4.8,8),1370,.64,(1,.92,.78))
light((4,0,5),245,5,(.83,.89,1))
# Out-of-frame foliage breaks up the sunlight falling on the stationery.
for x,y,spread in [(-4,3.8,1.2),(-3.4,.1,1.1),(.35,3.6,.84),(-.2,-.3,.64)]:
    for _ in range(29):
        a=random.random()*pi
        leaf=panel('Gobo',[(.22*cos(i*pi/10),.09*sin(i*pi/10)) for i in range(20)],0,inside)
        leaf.location=(x+random.uniform(-spread,spread),y+random.uniform(-spread,spread),random.uniform(3.55,4.6))
        leaf.rotation_euler.z=a
        leaf.visible_camera=False
        leaf.visible_glossy=False
b.ops.object.camera_add()
cam=s.camera=b.context.object
cam.data.lens=59
cam.data.sensor_fit='HORIZONTAL'
cam.data.dof.use_dof=True
cam.data.dof.aperture_fstop=1.4
def ease(a,bb,f):
    v=min(1,max(0,(f-a)/(bb-a)))
    return v*v*(3-2*v)
def animate(f):
    opening=ease(2,30,f)
    slide=ease(24,60,f)
    exit=ease(45,83,f)
    push=ease(41,79,f)
    straighten=ease(1,69,f)
    z=-.129*(1-straighten)
    env.rotation_euler.z=z
    lift=.26*ease(2,24,f)
    env.location=(0,-.11-2.96*slide-5.58*exit,lift)
    lid.rotation_euler.x=-pi*1.012*opening
    lid.location.z=.16-.16*ease(15,28,f)
    # Sheet slides in its own plane until it clears the pouch completely.
    sheet.rotation_euler.z=z
    dy=3.25*slide
    sheet.location=(-sin(z)*dy,env.location.y+cos(z)*dy+5.40*exit,lift+.05+.22*ease(54,74,f))
    cam.location=(.65*(1-straighten),-3.2*(1-straighten),8.55+.8*ease(1,28,f)-1.04*push)
    look(cam,(0,-.10+.35*ease(8,33,f)-.25*push,0))
    cam.data.dof.focus_distance=(cam.location-(sheet.location if f>=53 else Vector((0,0,.1)))).length
args=sys.argv[sys.argv.index('--')+1:]
for f in (range(int(args[0]),int(args[1])+1) if len(args)==2 else map(int,args)):
    animate(f)
    s.render.filepath=str(out/f'{f:03}.png')
    b.ops.render.render(write_still=True)
