"""Compare mechanical GLB content across two native Blender generations.
Exporter triangle order and tiny floating normal variation may differ. Never
claim identical file bytes when they aren't. A changed SHA needs revalidation.
"""
import json,pathlib,hashlib,struct,math,sys
from collections import Counter
def load(p):
 b=p.read_bytes();magic,version,total=struct.unpack_from('<III',b);assert (magic,version,total)==(0x46546c67,2,len(b));n,t=struct.unpack_from('<II',b,12);assert t==0x4e4f534a;j=json.loads(b[20:20+n]);bn,bt=struct.unpack_from('<II',b,20+n);assert bt==0x004e4942;return b,j,b[28+n:28+n+bn]
def semantic(a,b):
 ab,aj,abin=load(a);bb,bj,bbin=load(b);assert aj==bj,'JSON/rig/material contract differs'
 indices={p['indices'] for m in aj['meshes'] for p in m['primitives']};normals={p['attributes']['NORMAL'] for m in aj['meshes'] for p in m['primitives']};tchanged=0;max_normal=0.;
 for i,v in enumerate(aj['accessors']):
  bv=aj['bufferViews'][v['bufferView']];off=bv.get('byteOffset',0)+v.get('byteOffset',0);size=bv['byteLength'];x=abin[off:off+size];y=bbin[off:off+size]
  if x==y:continue
  if i in indices:
   assert v['componentType'] in (5123,5125);fmt='H' if v['componentType']==5123 else 'I';w=2 if fmt=='H' else 4
   def tri(data):
    z=struct.unpack('<'+fmt*(len(data)//w),data);assert len(z)%3==0
    def cycle(t):return min(t,t[1:]+t[:1],t[2:]+t[:2])
    return Counter(cycle(z[k:k+3]) for k in range(0,len(z),3))
   assert tri(x)==tri(y),'Triangle winding or topology changed';tchanged+=1
  elif i in normals:
   assert v['componentType']==5126;u=struct.unpack('<'+'f'*(len(x)//4),x);z=struct.unpack('<'+'f'*(len(y)//4),y);assert all(math.isfinite(k) for k in (*u,*z));delta=max(abs(p-q) for p,q in zip(u,z));assert delta<=1e-4,'Normal variation exceeds tolerance';max_normal=max(max_normal,delta)
  else:raise AssertionError(f'Unexpected changed geometry, joint, weight or bind accessor {i}')
 return {'glb_bytes_identical':ab==bb,'json_exact':True,'positions_uv_skin_weights_binds_exact':True,'triangle_winding_multisets_exact':True,'reordered_index_accessors':tchanged,'maximum_normal_component_delta':max_normal,'semantic_rebuild':'PASS'}
if __name__=='__main__':
 root=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else 'templates');other=pathlib.Path(sys.argv[2] if len(sys.argv)>2 else 'regeneration');rows=[]
 for p in sorted(root.glob('GB-T*')):
  q=other/p.name;v=semantic(p/'Template.glb',q/'Template.glb');v.update(preset=p.name,blend_bytes_identical=(p/'Template.blend').read_bytes()==(q/'Template.blend').read_bytes());rows.append(v)
 assert len(rows)==6;pathlib.Path('regeneration-receipt.json').write_text(json.dumps(rows,indent=2)+'\n');print(json.dumps(rows,indent=2))
