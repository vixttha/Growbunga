"""Rebuild only the semantic rig of the approved Frank derivative in Blender.
Run with the earlier 14-joint rig open. No mesh edits, no animation output.
"""
import bpy, json, sys, pathlib, hashlib
from mathutils import Vector
out=pathlib.Path(sys.argv[sys.argv.index('--')+1]).resolve()
out.mkdir(parents=True, exist_ok=True)
rig=next(o for o in bpy.context.scene.objects if o.type=='ARMATURE')
mesh=next(o for o in bpy.context.scene.objects if o.type=='MESH')
assert len(rig.data.bones)==14 and len(mesh.data.vertices)==8048
def mesh_hash():
 h=hashlib.sha256()
 for v in mesh.data.vertices: h.update(str(tuple(v.co)).encode())
 for p in mesh.data.polygons: h.update(str(tuple(p.vertices)).encode())
 for uv in mesh.data.uv_layers:
  for item in uv.data: h.update(str(tuple(item.uv)).encode())
 for slot in mesh.material_slots: h.update(slot.name.encode())
 return h.hexdigest()
before=mesh_hash()
rig.animation_data_clear()
for p in rig.pose.bones: p.matrix_basis.identity()
rig.data.pose_position='REST'
bpy.context.view_layer.objects.active=rig
bpy.ops.object.select_all(action='DESELECT'); rig.select_set(True)
bpy.ops.object.mode_set(mode='EDIT')
bones=rig.data.edit_bones
body=bones['Body']; old_neck=bones['Neck']
body.name='Hips'; body.tail=(0,.015,-.04)
def bone(name,head,tail,parent):
 b=bones.new(name); b.head=head; b.tail=tail; b.parent=parent
 return b
spine=bone('Spine',(0,.015,-.04),(0,.015,.105),body)
chest=bone('Chest',(0,.015,.105),(0,.015,.249),spine)
old_neck.parent=chest; old_neck.tail=(0,-.016,.32)
head=bone('Head',tuple(old_neck.tail),(0,-.018,.472),old_neck)
for side in ['Left','Right']:
 a=bones[side+'Arm']; a.name=side+'UpperArm'; a.parent=chest
 l=bones[side+'Leg']; l.name=side+'UpperLeg'; l.parent=body
 bones[side+'Shin'].name=side+'LowerLeg'
bpy.ops.object.mode_set(mode='OBJECT')
# Blender updates the renamed groups automatically. Split existing weights on
# only two original regions; the original mesh, UV and material remain intact.
groups=mesh.vertex_groups
assert groups.get('Hips') and groups.get('Neck')
for name in ['Spine','Chest','Head']: groups.new(name=name)
def smooth(x):
 x=max(0,min(1,x)); return x*x*(3-2*x)
for v in mesh.data.vertices:
 old={groups[g.group].name:g.weight for g in v.groups}
 weights={k:w for k,w in old.items() if k not in ('Hips','Neck')}
 z=v.co.z
 w=old.get('Hips',0)
 s=smooth((z+.10)/.12); c=smooth((z-.035)/.14)
 weights.update(Hips=w*(1-s),Spine=w*s*(1-c),Chest=w*s*c)
 w=old.get('Neck',0)
 h=smooth((z-.28)/.08)
 weights.update(Neck=w*(1-h),Head=w*h)
 # Preserve legal GLB four-influence upper bound; deterministic pruning only
 # when necessary, normalize, and account for any discarded weights.
 winners=sorted(((n,w) for n,w in weights.items() if w>0),key=lambda p:(-p[1],p[0]))[:4]
 total=sum(w for n,w in winners); assert total>0
 for g in groups:
  if g.index in [x.group for x in v.groups]: g.remove([v.index])
 for n,w in winners: groups[n].add([v.index],w/total,'REPLACE')
assert before==mesh_hash()
rig.data.pose_position='POSE'
bpy.context.view_layer.update()
# Prove rest vertex positions do not change with the 17-bone bind.
evaluated=mesh.evaluated_get(bpy.context.evaluated_depsgraph_get())
err=max((a.co-b.co).length for a,b in zip(mesh.data.vertices,evaluated.data.vertices))
assert err<2e-6,err
weighted={g.name:0 for g in groups}
for v in mesh.data.vertices:
 assert abs(sum(g.weight for g in v.groups)-1)<1e-6
 assert len(v.groups)<=4
 for g in v.groups:
  if g.weight>0: weighted[groups[g.group].name]+=1
assert len(rig.data.bones)==17 and len(weighted)==17 and min(weighted.values())>0,weighted
# Only the derived rigged asset is saved. Original source remains untouched.
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Frank-v0.1.7-rigged.blend'))
bpy.ops.export_scene.gltf(filepath=str(out/'Frank-v0.1.7-rigged.glb'),export_format='GLB',export_animations=False,export_yup=True,export_skins=True)
(out/'rig-proof.json').write_text(json.dumps(dict(mesh_hash=before,rest_max_error=err,vertices=len(mesh.data.vertices),joint_weights=weighted,parents={b.name:b.parent.name if b.parent else None for b in rig.data.bones},animation=False),indent=2)+'\n')
print('RIG PASS',err,weighted)
