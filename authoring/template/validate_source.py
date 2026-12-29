"""Read-only Blender source preflight. Start Blender with --disable-autoexec
and --python-exit-code 1. Never save a source file from this validator.
This is NOT a motion or visual-appearance certification.
"""
import bpy, json, hashlib, math, pathlib, sys
here=pathlib.Path(__file__).resolve().parent
schema=json.loads((here/'rig-schema.json').read_text())
req=schema['requiredParents']; opt=schema['optionalParents']
errors=set()
def need(ok,msg):
    if not ok: errors.add(msg)
scene=bpy.context.scene
rigs=[o for o in scene.objects if o.type=='ARMATURE']
meshes=[o for o in scene.objects if o.type=='MESH']
need(len(rigs)==1,'expected exactly one armature')
need(bool(meshes),'expected at least one mesh')
out={'schema':'growbunga-blender-source-preflight-v0.1.0','source':pathlib.Path(bpy.data.filepath).name,'source_sha256':hashlib.sha256(pathlib.Path(bpy.data.filepath).read_bytes()).hexdigest(),'blender_version':bpy.app.version_string,'limits':'source rig/weights/geometry/rest only; actual visual and runtime role qualification remains separate'}
if len(rigs)==1:
    rig=rigs[0]; bones=rig.data.bones; names=set(b.name for b in bones)
    need(set(req).issubset(names),'missing required roles: '+str(sorted(set(req)-names)))
    need(names.issubset(set(req)|set(opt)),'unknown deform roles: '+str(sorted(names-set(req)-set(opt))))
    for b in bones:
        actual=b.parent.name if b.parent else None
        expected=req.get(b.name,opt.get(b.name))
        shoulder=b.name.replace('UpperArm','Shoulder') if b.name.endswith('UpperArm') else None
        if shoulder in names: expected=shoulder
        need(actual==expected,'wrong parent for '+b.name)
        need(b.use_deform,'required deform role disabled: '+b.name)
        need(math.isfinite(b.length) and b.length>1e-7,'zero/invalid rest bone length: '+b.name)
    if 'Hips' in names and 'Head' in names:
        need(bones['Head'].head_local.z>bones['Hips'].head_local.z,'head not above hips in Blender Z-up source')
        for side,sign in [('Left',1),('Right',-1)]:
            for role in ('UpperArm','UpperLeg','Foot'):
                if side+role in names:
                    need(sign*(bones[side+role].head_local.x-bones['Hips'].head_local.x)>1e-6,'invalid anatomical side: '+side+role)
    total={n:0 for n in names}; vertex_count=0; triangle_count=0; degenerates=0; uv_count=0
    for mesh in meshes:
        mods=[m for m in mesh.modifiers if m.type=='ARMATURE' and m.object==rig]
        need(len(mods)==1,'mesh missing unique matching armature modifier: '+mesh.name)
        need(len(mesh.data.vertices)>0,'empty mesh: '+mesh.name)
        need(len(mesh.data.polygons)>0,'mesh has no faces: '+mesh.name)
        groups=mesh.vertex_groups
        for v in mesh.data.vertices:
            vertex_count+=1
            need(all(math.isfinite(x) for x in v.co),'nonfinite vertex')
            positive=[g for g in v.groups if g.weight>0 and groups[g.group].name in names]
            need(1<=len(positive)<=4,'vertex must have 1–4 positive deform influences')
            need(abs(sum(g.weight for g in positive)-1)<1e-4,'vertex deform weights not normalized')
            for g in positive:total[groups[g.group].name]+=1
        mesh.data.calc_loop_triangles()
        triangle_count+=len(mesh.data.loop_triangles)
        degenerates+=sum(1 for p in mesh.data.polygons if not math.isfinite(p.area) or p.area<=1e-14)
        uv_count+=len(mesh.data.uv_layers)
        for uv in mesh.data.uv_layers:
            for item in uv.data:need(all(math.isfinite(x) for x in item.uv),'nonfinite UV')
    for n,v in sorted(total.items()):need(v>0,'role has no direct positive weight: '+n)
    need(degenerates==0,'degenerate source faces: '+str(degenerates))
    # Neutral evaluated rest pose; no saved file changes or automatic repair.
    rig.data.pose_position='REST';bpy.context.view_layer.update()
    deps=bpy.context.evaluated_depsgraph_get();max_error=0.
    for mesh in meshes:
        actual=mesh.evaluated_get(deps)
        need(len(actual.data.vertices)==len(mesh.data.vertices),'rest modifier changes topology: '+mesh.name)
        if len(actual.data.vertices)==len(mesh.data.vertices):
            max_error=max(max_error,max(((a.co-b.co).length for a,b in zip(mesh.data.vertices,actual.data.vertices)),default=0))
    need(max_error<=2e-6,'evaluated neutral rest displacement exceeds 2e-6 source units')
    out.update(role_count=len(names),required_roles=len(req),optional_roles=len(names&set(opt)),mesh_count=len(meshes),vertices=vertex_count,triangles=triangle_count,degenerate_faces=degenerates,uv_layers=uv_count,direct_positive_weights=total,rest_max_error=max_error)
out.update(structure_status='FAIL' if errors else 'PASS',motion_qualification='UNQUALIFIED',errors=sorted(set(errors)))
print('TEMPLATE_SOURCE_RECEIPT '+json.dumps(out,sort_keys=True))
if errors: raise RuntimeError('Source preflight rejected: '+str(sorted(set(errors))[:10]))
