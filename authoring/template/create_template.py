"""Create an editable neutral rig template; run in Blender with --background."""
import bpy, pathlib, sys
from mathutils import Vector
out=pathlib.Path(sys.argv[sys.argv.index('--')+1]).resolve()
out.mkdir(parents=True,exist_ok=True)
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
arm=bpy.data.armatures.new('GrowbungaMaster'); rig=bpy.data.objects.new('GrowbungaMaster',arm)
bpy.context.collection.objects.link(rig);bpy.context.view_layer.objects.active=rig;rig.select_set(True)
bpy.ops.object.mode_set(mode='EDIT')
def make(name,h,t,parent=None):
 b=arm.edit_bones.new(name);b.head=h;b.tail=t
 if parent:b.parent=arm.edit_bones[parent]
 return b
make('Hips',(0,0,.85),(0,0,1.02))
make('Spine',(0,0,1.02),(0,0,1.24),'Hips')
make('Chest',(0,0,1.24),(0,0,1.48),'Spine')
make('Neck',(0,0,1.48),(0,0,1.58),'Chest')
make('Head',(0,0,1.58),(0,0,1.8),'Neck')
for side,s in [('Left',1),('Right',-1)]:
 make(side+'Shoulder',(0,0,1.43),(s*.23,0,1.43),'Chest')
 make(side+'UpperArm',(s*.23,0,1.43),(s*.36,0,1.14),side+'Shoulder')
 make(side+'Forearm',(s*.36,0,1.14),(s*.43,-.09,.93),side+'UpperArm')
 make(side+'Hand',(s*.43,-.09,.93),(s*.43,-.10,.81),side+'Forearm')
 make(side+'UpperLeg',(s*.12,0,.85),(s*.14,0,.48),'Hips')
 make(side+'LowerLeg',(s*.14,0,.48),(s*.14,0,.13),side+'UpperLeg')
 make(side+'Foot',(s*.14,0,.13),(s*.14,-.15,.08),side+'LowerLeg')
 make(side+'Toe',(s*.14,-.15,.08),(s*.14,-.23,.08),side+'Foot')
bpy.ops.object.mode_set(mode='OBJECT')
# Neutral manikin, separated pieces to visibly identify each joint.
# Each piece has one explicitly weighted group. No character or apparel claims.
pieces=[]
for b in arm.bones:
 h,t=b.head_local,b.tail_local
 mid=(h+t)/2; length=(t-h).length
 width=.06
 if b.name in ('Hips','Spine','Chest'):width=.15
 if b.name=='Head':width=.12
 if b.name.endswith('Shoulder'):width=.04
 bpy.ops.mesh.primitive_uv_sphere_add(segments=12,ring_count=8,location=mid)
 ob=bpy.context.object; ob.name=b.name+'Witness';ob.rotation_mode='QUATERNION';ob.rotation_quaternion=(t-h).to_track_quat('Z','Y')
 ob.scale=(width,width,length*.53);bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 ob.vertex_groups.new(name=b.name).add(list(range(len(ob.data.vertices))),1,'REPLACE')
 pieces.append(ob)
bpy.ops.object.select_all(action='DESELECT')
for ob in pieces:ob.select_set(True)
bpy.context.view_layer.objects.active=pieces[0];bpy.ops.object.join();mesh=bpy.context.object;mesh.name='NeutralJointWitness'
mesh.parent=rig;mod=mesh.modifiers.new('Skin','ARMATURE');mod.object=rig
bpy.ops.object.select_all(action='DESELECT');rig.select_set(True);bpy.context.view_layer.objects.active=rig
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Growbunga-Master-Rig.blend'))
bpy.ops.export_scene.gltf(filepath=str(out/'Growbunga-Master-Rig.glb'),export_format='GLB',export_animations=False,export_skins=True)
