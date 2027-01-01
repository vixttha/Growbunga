"""Build six continuous deformable starter meshes from approved rigid body guides.
Keep the original guide variant and master immutable. Native static export, no runtime promotion.
"""
import bpy,bmesh,sys,pathlib,json,hashlib,math,collections
from mathutils import Vector
here=pathlib.Path(__file__).resolve().parent
args=sys.argv[sys.argv.index('--')+1:];source,out=map(pathlib.Path,args[:2]);only=set(args[2:]);out.mkdir(parents=True,exist_ok=True)
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def active(o):
 bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o
def components(m):
 bm=bmesh.new();bm.from_mesh(m);remaining=set(bm.verts);result=[]
 while remaining:
  v=remaining.pop();group=[v];stack=[v]
  while stack:
   x=stack.pop()
   for e in x.link_edges:
    y=e.other_vert(x)
    if y in remaining:remaining.remove(y);stack.append(y);group.append(y)
  result.append(len(group))
 bm.free();return sorted(result,reverse=True)
def make(id):
 guide=source/id/'Template.blend';orig=sha(guide);preset=json.loads((source/id/'preset.json').read_text());p=preset['parameters']
 bpy.ops.wm.open_mainfile(filepath=str(guide),use_scripts=False)
 rig=next(o for o in bpy.context.scene.objects if o.type=='ARMATURE');mesh=next(o for o in bpy.context.scene.objects if o.type=='MESH')
 assert len(rig.data.bones)==21
 active(mesh);mesh.parent=None
 for mod in list(mesh.modifiers):mesh.modifiers.remove(mod)
 mesh.vertex_groups.clear();mesh.data.materials.clear();mesh.name=id+' Continuous Skin'
 # Fill articulating bridges using source joint points and modest joint radius.
 # Body/limb surfaces remain based on the original guides, not a new anatomy.
 pieces=[mesh]
 for b in rig.data.bones:
  if not b.parent:continue
  # Existing shells overlap; bridge thin gaps only at semantic joint centers.
  if b.name.endswith(('UpperArm','Forearm','Hand','Shoulder')):radius=p['arm_radius']*.67
  elif b.name.endswith(('UpperLeg','LowerLeg','Foot','Toe')):radius=p['leg_radius']*.67
  elif b.name in ('Neck','Head'):radius=p['head_radius']*.47
  else:radius=min(p['torso_radius'],p['torso_depth'])*.66
  # For nonconnected skeleton anchors the bridge from attachment to joint
  # follows the local role location (avoid spanning torso to shoulder tail).
  loc=b.head_local
  bpy.ops.mesh.primitive_uv_sphere_add(segments=12,ring_count=8,radius=radius,location=loc)
  pieces.append(bpy.context.object)
 bpy.ops.object.select_all(action='DESELECT')
 for ob in pieces:ob.select_set(True)
 bpy.context.view_layer.objects.active=mesh;bpy.ops.object.join();active(mesh)
 mesh.data.remesh_voxel_size=.021
 bpy.ops.object.voxel_remesh()
 # Remove negligible floating debris only if <1% of total; significant
 # disconnected surfaces fail. A single connected skin is an explicit gate.
 sizes=components(mesh.data)
 if len(sizes)>1:
  assert sum(sizes[1:])<max(5,sizes[0]*.01),(id,'major disconnected surfaces',sizes)
  bm=bmesh.new();bm.from_mesh(mesh.data);remaining=set(bm.verts);groups=[]
  while remaining:
   s=remaining.pop();q=[s];g=[s]
   while q:
    x=q.pop()
    for e in x.link_edges:
     y=e.other_vert(x)
     if y in remaining:remaining.remove(y);q.append(y);g.append(y)
   groups.append(g)
  groups.sort(key=len,reverse=True);bmesh.ops.delete(bm,geom=[v for g in groups[1:] for v in g],context='VERTS');bm.to_mesh(mesh.data);bm.free()
 smooth=mesh.modifiers.new('Surface fairing','SMOOTH');smooth.factor=.38;smooth.iterations=4;bpy.ops.object.modifier_apply(modifier=smooth.name)
 # Maintain a 1.8m neutral model, same transform applied to all bind endpoints.
 lo=min(v.co.z for v in mesh.data.vertices);hi=max(v.co.z for v in mesh.data.vertices);q=1.8/(hi-lo)
 for v in mesh.data.vertices:v.co=(v.co-Vector((0,0,lo)))*q
 active(rig);bpy.ops.object.mode_set(mode='EDIT')
 for b in rig.data.edit_bones:b.head=(b.head-Vector((0,0,lo)))*q;b.tail=(b.tail-Vector((0,0,lo)))*q
 bpy.ops.object.mode_set(mode='OBJECT')
 active(mesh);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.smart_project(angle_limit=math.radians(55 if id in ('GB-T02','GB-T06') else 66),island_margin=.025 if id in ('GB-T02','GB-T06') else .018);bpy.ops.object.mode_set(mode='OBJECT')
 # Give each organically weighted skin a neutral single material and editable UV.
 mat=bpy.data.materials.new(id+' Neutral paintable skin');mat.use_nodes=True;colors={'GB-T01':(.19,.46,.65),'GB-T02':(.72,.24,.16),'GB-T03':(.83,.56,.14),'GB-T04':(.25,.57,.38),'GB-T05':(.32,.32,.72),'GB-T06':(.24,.62,.60)}
 mat.diffuse_color=(*colors[id],1);bs=mat.node_tree.nodes.get('Principled BSDF');bs.inputs['Base Color'].default_value=mat.diffuse_color;bs.inputs['Roughness'].default_value=.62;mesh.data.materials.append(mat)
 for f in mesh.data.polygons:f.use_smooth=True
 # Heat bind native Blender; normalize and prune to the stable four-input contract.
 bpy.ops.object.select_all(action='DESELECT');mesh.select_set(True);rig.select_set(True);bpy.context.view_layer.objects.active=rig;bpy.ops.object.parent_set(type='ARMATURE_AUTO')
 names={g.index:g.name for g in mesh.vertex_groups};assert set(names.values())==set(b.name for b in rig.data.bones)
 total=collections.Counter()
 for v in mesh.data.vertices:
  w=sorted([(g.group,g.weight) for g in v.groups if g.weight>1e-5],key=lambda x:(-x[1],x[0]))[:4]
  assert w,(id,'heat bind unweighted',v.index)
  for g in list(v.groups):mesh.vertex_groups[g.group].remove([v.index])
  s=sum(x[1] for x in w)
  for j,x in w:mesh.vertex_groups[j].add([v.index],x/s,'REPLACE');total[names[j]]+=1
 assert len(total)==21,(id,'heat bind missing role',set(names.values())-set(total))
 mesh['template_only']=True;mesh['qualification']='UNQUALIFIED';mesh['body_template']='continuous_skin_v1';rig['template_variant']='continuous_skin_v1';rig['rigid_guide_source_sha256']=orig
 target=out/id;target.mkdir(parents=True,exist_ok=True);blend=target/'Skin.blend';glb=target/'Skin.glb'
 active(rig);bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=str(blend));bpy.ops.export_scene.gltf(filepath=str(glb),export_format='GLB',export_animations=False,export_skins=True)
 manifest={'schema':'growbunga-creator-template-v0.1.0','characterId':id.lower()+'-skin','displayName':preset['displayName']+' Continuous Skin','sourceVersion':'0.0.2','sourceFile':'Skin.blend','sourceSha256':sha(blend),'runtimeFile':'Skin.glb','runtimeSha256':sha(glb),'rigProfile':'canonical-17-plus-4-v1','provenance':{'creator':'Growbunga template authoring','artRightsReceipt':'Original editable neutral skin, mechanically derived from approved guide','referenceReceipt':orig},'capabilities':{'sharedRoleTarget':120,'signatureRoleTarget':30,'facialLayer':False,'secondaryLayer':False},'qualification':'UNQUALIFIED','notes':'Continuous heat-bound starter. Static preflight and visual checks separate from player admission.'}
 (target/'creator-manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
 assert sha(guide)==orig
 print('SKIN_GENERATED '+json.dumps({'id':id,'vertices':len(mesh.data.vertices),'faces':len(mesh.data.polygons),'sourceSha':sha(blend),'glbSha':sha(glb)}),flush=True)
for id in sorted(x.name for x in source.iterdir() if x.is_dir() and x.name.startswith('GB-T') and (not only or x.name in only)):make(id)
