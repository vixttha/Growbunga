"""Independent continuous-skin template audit, not runtime admission."""
import bpy,bmesh,json,collections,sys,math,numpy as np
m=next(o for o in bpy.context.scene.objects if o.type=='MESH');r=next(o for o in bpy.context.scene.objects if o.type=='ARMATURE')
assert len(r.data.bones)==21 and all(b.use_deform for b in r.data.bones)
bm=bmesh.new();bm.from_mesh(m.data);assert all(e.is_manifold and e.is_contiguous for e in bm.edges),'not watertight oriented surface'
remaining=set(bm.verts);components=0
while remaining:
 components+=1;stack=[remaining.pop()]
 while stack:
  x=stack.pop()
  for e in x.link_edges:
   y=e.other_vert(x)
   if y in remaining:remaining.remove(y);stack.append(y)
bm.free();assert components==1,'continuous mesh must have one component'
names={g.index:g.name for g in m.vertex_groups};direct=collections.Counter();multi=0
for v in m.data.vertices:
 w=[g for g in v.groups if g.weight>1e-6 and names[g.group] in r.data.bones]
 assert 1<=len(w)<=4 and abs(sum(g.weight for g in w)-1)<1e-4,'bad skin weight'
 multi+=len(w)>1;direct.update(names[g.group] for g in w)
assert multi>=len(m.data.vertices)*.1,'no blended deformation'
assert set(direct)==set(b.name for b in r.data.bones),'missing deform weight'
uv=m.data.uv_layers.active;assert uv
m.data.calc_loop_triangles();seen=set();min_area=1.
# Sample triangle interiors on a 512 square raster; do not count shared island edges.
# Raster qualification is an overlap detector, not a proof at infinite resolution.
occ=np.zeros((512,512),dtype=np.int32);overlaps=0
for t in m.data.loop_triangles:
 a=np.array([tuple(uv.data[i].uv) for i in t.loops])
 assert np.isfinite(a).all() and a.min()>=-2e-6 and a.max()<=1+2e-6
 ab=a[1]-a[0];ac=a[2]-a[0];det=ab[0]*ac[1]-ab[1]*ac[0];area=abs(det)/2;min_area=min(min_area,area);assert area>1e-12,'collapsed UV triangle'
 key=tuple(sorted(tuple(round(float(x),7) for x in u) for u in a));assert key not in seen,'duplicate UV triangle';seen.add(key)
 lo=np.maximum(0,np.floor(a.min(0)*512).astype(int));hi=np.minimum(511,np.ceil(a.max(0)*512).astype(int))
 for y in range(lo[1],hi[1]+1):
  xs=np.arange(lo[0],hi[0]+1);p=np.column_stack(((xs+.5)/512,np.full(len(xs),(y+.5)/512)))-a[0]
  u=(p[:,0]*ac[1]-p[:,1]*ac[0])/det;v=(ab[0]*p[:,1]-ab[1]*p[:,0])/det
  ix=xs[(u>.002)&(v>.002)&(u+v<.998)]
  overlaps+=int((occ[y,ix]>0).sum());occ[y,ix]+=1
assert overlaps==0,('UV interior overlap pixels',overlaps)
assert len([x for x in m.modifiers if x.type=='ARMATURE' and x.object==r])==1
print('SKIN_SOURCE_PASS '+json.dumps({'vertices':len(m.data.vertices),'triangles':len(m.data.loop_triangles),'components':components,'multiInfluenceVertices':multi,'uniqueUvTriangles':len(seen),'uvOverlapSamples':overlaps,'minUvArea':min_area,'directRoles':len(direct)}))
