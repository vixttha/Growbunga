"""Generate six editable Blender/GLB preset witnesses from the SAME master.
Usage: blender -b --disable-autoexec --python-exit-code 1 --python build_templates.py -- MASTER.blend OUTPUT_DIR
Never edits the master. Neutral witness meshes are editable geometry, not finished character art.
"""
import bpy,sys,json,hashlib,math,pathlib
from mathutils import Vector,Matrix
here=pathlib.Path(__file__).resolve().parent;sys.path.insert(0,str(here))
from presets import PRESETS,NAMES,points,REQUIRED,OPTIONAL
master,out=map(lambda s:pathlib.Path(s).resolve(),sys.argv[sys.argv.index('--')+1:]);out.mkdir(parents=True,exist_ok=True)
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
master_sha=sha(master);expected_master='1a7175720cbe3816a7a0d16a539d3d4d5209d3837e6d862b225210dc9888e256'
assert master_sha==expected_master,'Unexpected master source; explicit revision required'
# Original design palette: one body color per preset; common dark shoes and light joints.
PALETTE={'GB-T01':(.19,.46,.65),'GB-T02':(.72,.24,.16),'GB-T03':(.83,.56,.14),'GB-T04':(.25,.57,.38),'GB-T05':(.32,.32,.72),'GB-T06':(.24,.62,.60)}

def material(name,rgb):
 m=bpy.data.materials.new(name);m.diffuse_color=(*rgb,1);m.use_nodes=True;b=m.node_tree.nodes.get('Principled BSDF');b.inputs['Base Color'].default_value=(*rgb,1);b.inputs['Roughness'].default_value=.66;return m

def active(o):
 bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o

def make_piece(n,h,t,p,mat,rig):
 h,t=Vector(h),Vector(t);mid=(h+t)*.5;v=t-h;length=v.length
 torso=n in ('Hips','Spine','Chest');head=n=='Head';shoulder=n.endswith('Shoulder');foot=n.endswith(('Foot','Toe'));hand=n.endswith('Hand')
 if torso:
  width=p['torso_radius']*(.82 if n=='Hips' else .92 if n=='Spine' else 1);depth=p['torso_depth']*(.9 if n=='Hips' else 1);half=length*.62
 elif head:width=p['head_radius'];depth=p['head_depth'];half=max(length*.65,p['head_radius']*.70)
 elif n=='Neck':width=p['head_radius']*.60;depth=width;half=length*.62
 elif shoulder:width=p['arm_radius']*.73;depth=width;half=length*.62
 elif foot:width=p['leg_radius']*1.10;depth=max(.045,p['leg_radius']*.80);half=length*.60
 elif hand:width=p['arm_radius']*1.08;depth=width*.9;half=max(length*.65,width)
 elif 'Leg' in n:width=p['leg_radius'];depth=width*.93;half=length*.59
 else:width=p['arm_radius'];depth=width*.90;half=length*.59
 # Distinct cylindrical torso proportions on object hybrids. Rounded bevels
 # prevent sharp mannequin edges while preserving direct positive bone weights.
 if p['form']=='object' and torso:
  bpy.ops.mesh.primitive_cylinder_add(vertices=24,radius=1,depth=2,location=mid)
 else:bpy.ops.mesh.primitive_uv_sphere_add(segments=16,ring_count=10,location=mid)
 ob=bpy.context.object;ob.name=n+'_Guide';ob.rotation_mode='QUATERNION';ob.rotation_quaternion=v.to_track_quat('Z','Y');ob.scale=(width,depth,half)
 bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 if p['form']=='object' and torso:
  bevel=ob.modifiers.new('Rounded guide edge','BEVEL');bevel.width=min(width,depth)*.12;bevel.segments=2;bpy.ops.object.modifier_apply(modifier=bevel.name)
 for poly in ob.data.polygons:poly.use_smooth=True
 ob.data.materials.append(mat);ob.vertex_groups.new(name=n).add(list(range(len(ob.data.vertices))),1,'REPLACE')
 return ob

def build(id,p):
 bpy.ops.wm.open_mainfile(filepath=str(master),use_scripts=False)
 rigs=[o for o in bpy.context.scene.objects if o.type=='ARMATURE'];assert len(rigs)==1;rig=rigs[0]
 assert set(b.name for b in rig.data.bones)==set(REQUIRED)|set(OPTIONAL)
 assert max(abs(a-b) for row,ref in zip(rig.matrix_world,Matrix.Identity(4)) for a,b in zip(row,ref))<1e-7,'Master uses nonidentity transform'
 for b in rig.data.bones:
  expected=OPTIONAL.get(b.name,REQUIRED.get(b.name));
  if b.name.endswith('UpperArm'):expected=b.name.replace('UpperArm','Shoulder')
  assert (b.parent.name if b.parent else None)==expected,b.name
 rig.animation_data_clear()
 for a in list(bpy.data.actions):bpy.data.actions.remove(a)
 for ob in list(bpy.context.scene.objects):
  if ob!=rig:bpy.data.objects.remove(ob,do_unlink=True)
 rig.name='GrowbungaMaster';rig.data.name='GrowbungaMaster';rig.show_in_front=True;rig.data.display_type='OCTAHEDRAL'
 q=points(p);active(rig);bpy.ops.object.mode_set(mode='EDIT')
 for b in rig.data.edit_bones:
  h,t=q[b.name];b.head=Vector(h);b.tail=Vector(t);b.use_deform=True
 bpy.ops.object.mode_set(mode='OBJECT')
 body=material('Body preset '+NAMES[id],PALETTE[id]);joint=material('Joint guide',(.78,.83,.85));shoe=material('Foot and hand guide',(.105,.15,.20));head=material('Head guide',tuple(min(1,x*.8+.20) for x in PALETTE[id]))
 parts=[]
 for n,(h,t) in q.items():
  mat=shoe if n.endswith(('Foot','Toe','Hand')) else joint if n.endswith(('Shoulder','Forearm','LowerLeg')) or n=='Neck' else head if n=='Head' else body
  parts.append(make_piece(n,h,t,p,mat,rig))
 bpy.ops.object.select_all(action='DESELECT')
 for ob in parts:ob.select_set(True)
 bpy.context.view_layer.objects.active=parts[0];bpy.ops.object.join();mesh=bpy.context.object;mesh.name=id+' Editable Body Guide'
 bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
 # Set real mesh floor and normalize rest height without nonuniform object scaling.
 # Apply the SAME uniform transform to rest-bone endpoints and all mesh vertices.
 minimum=min(v.co.z for v in mesh.data.vertices);maximum=max(v.co.z for v in mesh.data.vertices);factor=1.8/(maximum-minimum)
 Z=Vector((0,0,minimum));
 for v in mesh.data.vertices:v.co=(v.co-Z)*factor
 active(rig);bpy.ops.object.mode_set(mode='EDIT')
 for b in rig.data.edit_bones:
  b.head=(b.head-Z)*factor;b.tail=(b.tail-Z)*factor
 bpy.ops.object.mode_set(mode='OBJECT')
 mesh.parent=rig;mesh.matrix_parent_inverse=Matrix.Identity(4);mod=mesh.modifiers.new('Master skin','ARMATURE');mod.object=rig
 rig['growbunga_preset_id']=id;rig['growbunga_rig_profile']='canonical-17-plus-4-v1';rig['source_master_sha256']=master_sha
 mesh['template_only']=True;mesh['qualification']='UNQUALIFIED';rig['preset_parameters_json']=json.dumps(dict(p),sort_keys=True)
 active(rig);bpy.context.scene.frame_start=1;bpy.context.scene.frame_end=121
 target=out/id;target.mkdir(parents=True,exist_ok=True);blend=target/'Template.blend';glb=target/'Template.glb'
 bpy.context.preferences.filepaths.save_version=0
 bpy.ops.wm.save_as_mainfile(filepath=str(blend))
 bpy.ops.export_scene.gltf(filepath=str(glb),export_format='GLB',export_animations=False,export_skins=True)
 preset={'schema':'growbunga-body-preset-v1','presetId':id,'displayName':NAMES[id],'profile':'canonical-17-plus-4-v1','masterSourceSha256':master_sha,'generatorVersion':'1.0.0','parameters':dict(p),'normalizedMeshHeight':1.8,'qualification':'UNQUALIFIED'}
 (target/'preset.json').write_text(json.dumps(preset,sort_keys=True,indent=2)+'\n')
 manifest={'schema':'growbunga-creator-template-v0.1.0','characterId':id.lower(),'displayName':NAMES[id]+' Neutral Template','sourceVersion':'0.0.1','sourceFile':'Template.blend','sourceSha256':sha(blend),'runtimeFile':'Template.glb','runtimeSha256':sha(glb),'rigProfile':'canonical-17-plus-4-v1','provenance':{'creator':'Growbunga template authoring','artRightsReceipt':'Original parametric neutral witness; no external art','referenceReceipt':'Existing Growbunga master '+master_sha},'capabilities':{'sharedRoleTarget':120,'signatureRoleTarget':30,'facialLayer':False,'secondaryLayer':False},'qualification':'UNQUALIFIED','notes':'Editable guide and static rig; full motion qualification separate.'}
 (target/'creator-manifest.json').write_text(json.dumps(manifest,sort_keys=True,indent=2)+'\n')
 summary={'preset':id,'bones':len(rig.data.bones),'vertices':len(mesh.data.vertices),'faces':len(mesh.data.polygons),'sourceSha256':sha(blend),'runtimeSha256':sha(glb),'height':max(v.co.z for v in mesh.data.vertices)-min(v.co.z for v in mesh.data.vertices)};print('PRESET_RECEIPT '+json.dumps(summary,sort_keys=True),flush=True)
 return summary

summaries=[]
for id,p in PRESETS.items():summaries.append(build(id,p))
assert sha(master)==master_sha,'Master source changed'
(out/'generation.json').write_text(json.dumps({'schema':'growbunga-preset-generation-v1','masterSourceSha256':master_sha,'presets':summaries},sort_keys=True,indent=2)+'\n')
