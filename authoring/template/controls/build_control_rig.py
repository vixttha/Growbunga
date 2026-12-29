"""Derive one editable FK/IK master control file. Never modify the canonical master.
Blender -b MASTER.blend --disable-autoexec --python-exit-code 1 --python build_control_rig.py -- OUTPUT.blend
Only deform profile goes into static GLB; this authoring project is not an import asset.
"""
import bpy,sys,pathlib,math,json,hashlib
from mathutils import Vector
out=pathlib.Path(sys.argv[sys.argv.index('--')+1]).resolve()
original=pathlib.Path(bpy.data.filepath);original_sha=hashlib.sha256(original.read_bytes()).hexdigest()
rig=next(o for o in bpy.context.scene.objects if o.type=='ARMATURE')
bones=rig.data.bones;old={b.name:(tuple(b.head_local),tuple(b.tail_local),tuple(tuple(x) for x in b.matrix_local),b.parent.name if b.parent else None) for b in bones}
assert len(old)==21
rig.animation_data_clear()
bpy.ops.object.select_all(action='DESELECT');rig.select_set(True);bpy.context.view_layer.objects.active=rig
bpy.ops.object.mode_set(mode='EDIT')
edit=rig.data.edit_bones
def new(name,head,tail,parent=None,roll=0):
 b=edit.new(name);b.head=head;b.tail=tail;b.roll=roll;b.use_deform=False
 if parent:b.parent=edit[parent]
 return b
new('CTRL_Root',(0,0,0),(0,0,.22))
h=edit['Hips'];new('CTRL_Hips',h.head.copy(),h.tail.copy(),'CTRL_Root',h.roll)
control_info=[]
for side in ('Left','Right'):
 for limb,up,lo,end,pn in [('Arm','UpperArm','Forearm','Hand','ElbowPole'),('Leg','UpperLeg','LowerLeg','Foot','KneePole')]:
  u,l,tip=edit[side+up],edit[side+lo],edit[side+end]
  target=new('CTRL_'+side+end,l.tail.copy(),l.tail.copy()+tip.tail-tip.head,'CTRL_Root',tip.roll)
  a,b,c=u.head.copy(),l.head.copy(),l.tail.copy();line=(c-a).normalized()
  bend=(b-a)-line*(b-a).dot(line)
  if bend.length<1e-4:bend=Vector((0,-1,0))-line*Vector((0,-1,0)).dot(line)
  pole_pos=b+bend.normalized()*.38
  pole=new('CTRL_'+side+pn,pole_pos,pole_pos+Vector((0,0,.12)),'CTRL_Root')
  control_info.append((side,limb,up,lo,end,pn))
bpy.ops.object.mode_set(mode='OBJECT')
rig.show_in_front=True
rig.data.display_type='OCTAHEDRAL'
controls=rig.data.collections.new('Artist controls')
deform=rig.data.collections.new('Canonical deform bones')
# Retain original bone collections; control file uses separate visible collections.
for b in rig.data.bones:
 if b.name.startswith('CTRL_'):controls.assign(b);b.color.palette='THEME04' if 'Left' in b.name else 'THEME03' if 'Right' in b.name else 'THEME02'
 else:deform.assign(b)
# Simple wire shapes on a hidden collection, non-exported.
shapes=bpy.data.collections.new('CTRL Shapes - authoring only');bpy.context.scene.collection.children.link(shapes);shapes.hide_render=True
def ring(name,radius=.12):
 verts=[(radius*math.cos(i*2*math.pi/24),0,radius*math.sin(i*2*math.pi/24)) for i in range(24)]
 mesh=bpy.data.meshes.new(name);mesh.from_pydata(verts,[(i,(i+1)%24) for i in range(24)],[]);ob=bpy.data.objects.new(name,mesh);shapes.objects.link(ob);ob.hide_render=True;ob.hide_set(True);return ob
circ=ring('CTRL wire ring',.13);small=ring('CTRL pole ring',.075)
for b in rig.pose.bones:
 if b.name.startswith('CTRL_'):
  b.custom_shape=small if 'Pole' in b.name else circ;b.use_custom_shape_bone_size=False
hip=rig.pose.bones['Hips'];c=hip.constraints.new('COPY_TRANSFORMS');c.name='Artist hip control';c.target=rig;c.subtarget='CTRL_Hips';c.owner_space='POSE';c.target_space='POSE'
def driver(con,prop):
 fc=con.driver_add('influence');d=fc.driver;d.type='SCRIPTED';d.expression='ik';v=d.variables.new();v.name='ik';v.type='SINGLE_PROP';v.targets[0].id=rig;v.targets[0].data_path='["'+prop+'"]'
for side,limb,up,lo,end,pn in control_info:
 prop='IK_'+side+limb;rig[prop]=0.0;rig.id_properties_ui(prop).update(min=0,max=1,soft_min=0,soft_max=1,description='0=FK, 1=IK control target and pole')
 b=rig.pose.bones[side+lo];target=rig.pose.bones['CTRL_'+side+end]
 ik=b.constraints.new('IK');ik.name='Artist '+limb+' IK';ik.target=rig;ik.subtarget=target.name;ik.pole_target=rig;ik.pole_subtarget='CTRL_'+side+pn;ik.chain_count=2;ik.use_stretch=False;ik.iterations=128
 b.use_ik_limit_x=b.use_ik_limit_y=b.use_ik_limit_z=True
 b.ik_min_x=-math.radians(150);b.ik_max_x=math.radians(150);b.ik_min_y=-math.radians(40 if limb=='Arm' else 20);b.ik_max_y=math.radians(40 if limb=='Arm' else 20);b.ik_min_z=-math.radians(150);b.ik_max_z=math.radians(150)
 # Find a pole angle that retains neutral elbow/knee position with exact rest target.
 rig[prop]=1.0
 rest=b.bone.head_local.copy()
 def cost(angle):
  ik.pole_angle=angle;rig.update_tag();bpy.context.view_layer.update()
  return (b.head-rest).length+(b.tail-target.head).length*2
 best=min([(cost(-math.pi+i*math.pi/24),-math.pi+i*math.pi/24) for i in range(48)])
 ang=best[1]
 for scale in [math.pi/96,math.pi/384]:
  _,ang=min((cost(ang+j*scale),ang+j*scale) for j in range(-4,5))
 ik.pole_angle=ang;rig[prop]=0.0;driver(ik,prop)
 foot_or_hand=rig.pose.bones[side+end];copy=foot_or_hand.constraints.new('COPY_ROTATION');copy.name='Artist target orientation';copy.target=rig;copy.subtarget=target.name;copy.owner_space='POSE';copy.target_space='POSE';driver(copy,prop)
 if limb=='Leg':
  lim=target.constraints.new('LIMIT_LOCATION');lim.name='Foot target floor';lim.owner_space='WORLD';lim.use_min_z=True;lim.min_z=(rig.matrix_world@target.bone.head_local).z-.001;lim.use_transform_limit=True
 rig.update_tag();bpy.context.view_layer.update()
assert all((tuple(rig.data.bones[n].head_local),tuple(rig.data.bones[n].tail_local),tuple(tuple(x) for x in rig.data.bones[n].matrix_local),rig.data.bones[n].parent.name if rig.data.bones[n].parent else None)==a for n,a in old.items())
assert {b.name for b in rig.data.bones if b.use_deform}==set(old)
# control rig intended for Pose Mode and authoring only, with FK default.
rig['growbunga_control_rig']='canonical-17-plus-4-v1 / artist controls v1';rig['export_policy']='Use original/static deformation-only rig; do not export control objects or embedded Actions'
rig['master_source_sha256']=original_sha
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(out))
assert hashlib.sha256(original.read_bytes()).hexdigest()==original_sha
print(json.dumps({'canonicalDeformBones':len(old),'controlBones':len(rig.data.bones)-len(old),'sourceSha256':original_sha,'outputSha256':hashlib.sha256(out.read_bytes()).hexdigest()}))
