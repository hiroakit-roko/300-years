import bpy,math,sys,numpy as np
from mathutils import Matrix,Vector,Quaternion
from bl_ext.blender_org.mpfb.services.humanservice import HumanService
from bl_ext.blender_org.mpfb.services.targetservice import TargetService
def clear():
    bpy.ops.wm.read_homefile(use_empty=True) if False else None
    for o in list(bpy.data.objects): bpy.data.objects.remove(o,do_unlink=True)
def human(macro,targets=()):
    m=TargetService.get_default_macro_info_dict(); 
    for k,v in macro.items():
        if isinstance(v,dict): m[k].update(v)
        else: m[k]=v
    b=HumanService.create_human(mask_helpers=True,detailed_helpers=True,extra_vertex_groups=True,feet_on_ground=False,scale=0.1,macro_detail_dict=m)
    for n,w in targets:
        TargetService.load_target(b,TargetService.target_full_path(n),weight=w,name=n)
    TargetService.bake_targets(b); r=HumanService.add_builtin_rig(b,'default')
    return b,r
def shade(o):
    for p in o.data.polygons: p.use_smooth=True
def render(path,cam,look,lens=60,res=(900,900),samples=24,engine='CYCLES'):
    s=bpy.context.scene; s.render.engine=engine; s.cycles.samples=samples; s.cycles.use_denoising=True
    try:
        pr=bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type='METAL'; pr.get_devices(); [setattr(d,'use',True) for d in pr.devices]; s.cycles.device='GPU'
    except Exception as e: print(e)
    c=bpy.data.objects.get('CAM') or bpy.data.objects.new('CAM',bpy.data.cameras.new('CAM'))
    if c.name not in s.collection.objects: s.collection.objects.link(c)
    c.location=cam; c.rotation_euler=(Vector(look)-Vector(cam)).to_track_quat('-Z','Y').to_euler(); c.data.lens=lens; s.camera=c
    if not bpy.data.objects.get('SUN'):
        l=bpy.data.objects.new('SUN',bpy.data.lights.new('SUN','SUN')); l.data.energy=3; l.data.angle=.1; l.rotation_euler=(.9,.1,.7); s.collection.objects.link(l)
        w=bpy.data.worlds.new('W'); s.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.55,.62,.7,1); w.node_tree.nodes['Background'].inputs[1].default_value=.7
    s.render.resolution_x,s.render.resolution_y=res; s.render.filepath=path; s.render.image_settings.file_format='JPEG'; bpy.ops.render.render(write_still=True)
