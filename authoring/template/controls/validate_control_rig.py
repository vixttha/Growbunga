"""Read-only artist control rig qualification. Separate from static export validator."""
import bpy,math,json
from mathutils import Vector
r=next(o for o in bpy.context.scene.objects if o.type=='ARMATURE')
required={'Hips','Spine','Chest','Neck','Head'}|{s+x for s in ('Left','Right') for x in ('Shoulder','UpperArm','Forearm','Hand','UpperLeg','LowerLeg','Foot','Toe')}
deform={b.name for b in r.data.bones if b.use_deform};assert deform==required,'deform profile changed'
assert 'CTRL_Root' in r.pose.bones and 'CTRL_Hips' in r.pose.bones,'missing artist controls'
rows=[]
for side in ('Left','Right'):
 for limb,upper,lower,end in [('Arm','UpperArm','Forearm','Hand'),('Leg','UpperLeg','LowerLeg','Foot')]:
  control=r.pose.bones.get('CTRL_'+side+end);pole=r.pose.bones.get('CTRL_'+side+('ElbowPole' if limb=='Arm' else 'KneePole'));assert control and pole,'missing IK target/pole'
  b=r.pose.bones[side+lower];ik=next((c for c in b.constraints if c.type=='IK'),None)
  assert ik and ik.target==r and ik.subtarget==control.name and ik.pole_target==r and ik.pole_subtarget==pole.name and ik.chain_count==2 and not ik.use_stretch
  assert b.use_ik_limit_x and b.use_ik_limit_y and b.use_ik_limit_z
  switch='IK_'+side+limb;assert switch in r
  # Real dependency graph response, not merely named constraints.
  r[switch]=1.0;r.update_tag();bpy.context.view_layer.update()
  initial=(b.tail-control.head).length
  assert initial<.025,(side,limb,'neutral IK endpoint',initial)
  move=Vector((.035 if side=='Left' else -.035,-.06, .06 if limb=='Arm' else .025))
  shift=control.bone.matrix_local.to_3x3().inverted()@move
  control.location+=shift;r.update_tag();bpy.context.view_layer.update()
  error=(b.tail-control.head).length
  assert error<.025,(side,limb,'moved IK endpoint',error)
  assert (control.head-control.bone.head_local).length>.035
  if limb=='Leg':
   foot=r.pose.bones[side+'Foot'];assert any(c.type=='COPY_ROTATION' for c in foot.constraints),'no sole orientation constraint'
   assert (foot.matrix.to_quaternion().rotation_difference(control.matrix.to_quaternion())).angle<.08
  floorError=None
  control.location-=shift;r.update_tag();bpy.context.view_layer.update()
  if limb=='Leg':
   below=control.bone.matrix_local.to_3x3().inverted()@Vector((0,0,-.4))
   control.location+=below;r.update_tag();bpy.context.view_layer.update()
   floorError=(r.matrix_world@control.head).z-(r.matrix_world@control.bone.head_local).z
   assert floorError>=-.002,(side,'floor clamp',floorError)
   assert (b.tail-control.head).length<.025
   control.location-=below
  rows.append({'limb':side+limb,'neutralError':initial,'targetError':error,'floorError':floorError})
  r[switch]=0.0;r.update_tag();bpy.context.view_layer.update()
assert all(not b.use_deform for b in r.data.bones if b.name.startswith('CTRL_'))
print('CONTROL_RIG_PASS '+json.dumps(rows))
