"""Export a static neutral deform-only GLB from a trusted artist-control source.
Run on a disposable Blender session with --disable-autoexec; never save source.
Explicitly drop nondeform control bones and wire shape objects rather than exporting arbitrary channels.
"""
import bpy,sys,pathlib,hashlib,json
dst=pathlib.Path(sys.argv[sys.argv.index('--')+1]).resolve();src=pathlib.Path(bpy.data.filepath);before=hashlib.sha256(src.read_bytes()).hexdigest();assert dst.suffix=='.glb'
rigs=[o for o in bpy.context.scene.objects if o.type=='ARMATURE'];assert len(rigs)==1;rig=rigs[0]
schema=json.loads((pathlib.Path(__file__).resolve().parent.parent/'rig-schema.json').read_text());required=set(schema['requiredParents']);optional=set(schema['optionalParents'])
deform={b.name for b in rig.data.bones if b.use_deform};assert required<=deform<=required|optional
assert all(b.use_deform or b.name.startswith('CTRL_') for b in rig.data.bones)
for b in rig.pose.bones:
 for c in list(b.constraints):b.constraints.remove(c)
 b.custom_shape=None;b.matrix_basis.identity()
rig.animation_data_clear()
for o in list(bpy.context.scene.objects):
 if o!=rig:
  if o.type!='MESH' or o.name.startswith('CTRL '):bpy.data.objects.remove(o,do_unlink=True)
  else:
   assert len([m for m in o.modifiers if m.type=='ARMATURE' and m.object==rig])==1,'unbound mesh'
   o.animation_data_clear()
bpy.ops.object.select_all(action='DESELECT');rig.select_set(True);bpy.context.view_layer.objects.active=rig
bpy.ops.object.mode_set(mode='EDIT')
for b in list(rig.data.edit_bones):
 if not b.use_deform:rig.data.edit_bones.remove(b)
bpy.ops.object.mode_set(mode='OBJECT');rig.data.pose_position='REST';bpy.context.view_layer.update()
assert set(b.name for b in rig.data.bones)==deform
bpy.ops.export_scene.gltf(filepath=str(dst),export_format='GLB',export_animations=False,export_skins=True)
assert hashlib.sha256(src.read_bytes()).hexdigest()==before
print(json.dumps({'sourceSha256':before,'staticExportSha256':hashlib.sha256(dst.read_bytes()).hexdigest(),'deformRoles':len(deform),'sourceUnchanged':True}))
