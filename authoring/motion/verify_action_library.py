"""Independent check of actual native action curves against canonical source quaternions."""
import bpy,json,sys,math
from pathlib import Path
from mathutils import Quaternion
expected=json.loads(Path(sys.argv[sys.argv.index('--')+1]).read_text())
rig=next(o for o in bpy.context.scene.objects if o.type=='ARMATURE')
axis=Quaternion((1,0,0),math.pi/2)
all_actions={a.name:a for a in bpy.data.actions if a.get('growbunga_source')}
assert set(all_actions)==set(expected)
checks=0;maximum=0
for name,keys in expected.items():
 action=all_actions[name]
 names=set(n for _,p in keys for n in p)
 curves={(fc.data_path,fc.array_index):fc for fc in action.fcurves}
 assert len(curves)==4*len(names),(name,len(curves),len(names))
 for t,pose in keys:
  frame=1+round(t*120)
  for n,q in pose.items():
   b=rig.pose.bones[n]
   basis=(rig.matrix_world@b.bone.matrix_local).to_quaternion().normalized()
   raw=Quaternion(tuple(curves[(f'pose.bones["{n}"].rotation_quaternion',k)].evaluate(frame) for k in range(4))).normalized()
   canonical=(axis.inverted()@basis@raw@basis.inverted()@axis).normalized()
   target=Quaternion((q[3],q[0],q[1],q[2])).normalized()
   # Quaternion q and -q are identical rotations.
   err=min((canonical-target).magnitude,(canonical+target).magnitude)
   maximum=max(maximum,err);checks+=1
   assert err<1e-4,(name,n,t,err)
print(json.dumps({'authored_actions':len(all_actions),'native_keyframe_quaternion_checks':checks,'maximum_error':maximum}))
