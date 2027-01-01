"""Native exact local weight delta. Run on retained original Frank derivative.
Blender -b original.blend --disable-autoexec --python-exit-code 1 --python apply_artist_weights.py -- DELTA.json OUTPUT.blend
Never overwrites input. Vertex order, faces, UVs, materials and rest bind preserved."""
import bpy,sys,json,hashlib,pathlib
delta,out=map(pathlib.Path,sys.argv[sys.argv.index('--')+1:]);source=pathlib.Path(bpy.data.filepath);assert source.resolve()!=out.resolve()
r=json.loads(delta.read_text());assert hashlib.sha256(source.read_bytes()).hexdigest()==r['originalSourceSha256']
rig=next(o for o in bpy.context.scene.objects if o.type=='ARMATURE');mesh=next(o for o in bpy.context.scene.objects if o.type=='MESH')
def geom():
 h=hashlib.sha256()
 for v in mesh.data.vertices:h.update(repr(tuple(v.co)).encode())
 for p in mesh.data.polygons:h.update(repr(tuple(p.vertices)).encode())
 for uv in mesh.data.uv_layers:
  for item in uv.data:h.update(repr(tuple(item.uv)).encode())
 for slot in mesh.material_slots:h.update(slot.name.encode())
 for b in rig.data.bones:h.update(repr((b.name,b.parent.name if b.parent else None,tuple(b.head_local),tuple(b.tail_local),tuple(tuple(c) for c in b.matrix_local))).encode())
 return h.hexdigest()
before=geom()
for row in r['rows']:
 i=row['i'];v=mesh.data.vertices[i];assert tuple(row['p'])==(v.co.x,v.co.z,-v.co.y)
 total=sum(x[1] for x in row['w']);assert 1<=len(row['w'])<=4 and abs(total-1)<1e-6
 for g in list(v.groups):mesh.vertex_groups[g.group].remove([i])
 for name,w in row['w']:mesh.vertex_groups[name].add([i],w/total,'REPLACE')
assert geom()==before
rig.data.pose_position='REST';bpy.context.view_layer.update();ev=mesh.evaluated_get(bpy.context.evaluated_depsgraph_get());err=max((a.co-b.co).length for a,b in zip(mesh.data.vertices,ev.data.vertices));assert err<2e-6
rig.data.pose_position='POSE';bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=str(out.resolve()))
print('SKIN_DELTA_APPLIED',len(r['rows']),before,err)
