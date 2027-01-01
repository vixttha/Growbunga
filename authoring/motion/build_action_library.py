"""Build editable Blender Actions from the original authored canonical keyframes.
Usage: blender -b authoring/template/Growbunga-Master-Rig.blend --python authoring/motion/build_action_library.py -- <source JSON> <output blend>
The static GLB is never modified. The Blender file is an authoring artifact, not an importable game asset.
"""
import bpy, json, math, sys
from mathutils import Quaternion, Euler
from pathlib import Path
source, output = map(Path,sys.argv[sys.argv.index('--')+1:])
doc=json.loads(source.read_text())
rigs=[o for o in bpy.context.scene.objects if o.type=='ARMATURE']
assert len(rigs)==1
rig=rigs[0];rig.animation_data_clear();rig.animation_data_create()
assert len(doc['motionSources']) in (21,40,64,76,88,91,96,100,104,108,115,122)
# glTF Y-up to Blender Z-up: X retained, Y maps +Z, Z maps -Y.
axis=Quaternion((1,0,0),math.pi/2)
for name,keys in doc['motionSources'].items():
    action=bpy.data.actions.new(name=name)
    action.use_fake_user=True
    rig.animation_data.action=action
    names=sorted({n for _,p in keys for n in p})
    for bone in rig.pose.bones:
        bone.rotation_mode='QUATERNION';bone.rotation_quaternion=(1,0,0,0)
    for t,pose in keys:
        frame=1+round(t*120)
        for n in names:
            bone=rig.pose.bones[n]
            a=pose.get(n,[0,0,0]);canonical=Euler(tuple(math.radians(v) for v in a),'ZYX').to_quaternion()
            # Blender's Euler ZYX corresponds to Three.js intrinsic XYZ.
            world=(rig.matrix_world @ bone.bone.matrix_local).to_quaternion().normalized()
            bone.rotation_quaternion=(world.inverted() @ axis @ canonical @ axis.inverted() @ world).normalized()
            bone.keyframe_insert(data_path='rotation_quaternion',frame=frame,group=n)
    for fc in action.fcurves:
        for point in fc.keyframe_points: point.interpolation='LINEAR'
    action['growbunga_source']=name
    action['normalized_duration_frames']=120
rig.animation_data.action=None
for b in rig.pose.bones:b.rotation_quaternion=(1,0,0,0)
bpy.context.scene.frame_start=1;bpy.context.scene.frame_end=121;bpy.context.scene.render.fps=60
assert len([a for a in bpy.data.actions if a.get('growbunga_source')])==len(doc['motionSources'])
bpy.ops.wm.save_as_mainfile(filepath=str(output.resolve()))
print(json.dumps({'authored_actions':len(doc['motionSources']),'output':str(output),'source_groups':sorted(doc['motionSources'])}))
