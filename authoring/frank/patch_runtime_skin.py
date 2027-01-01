"""Apply the exact reviewed skin-only delta to the retained original runtime GLB.
Usage: python patch_runtime_skin.py BASE.glb artist-weight-delta.json OUT.glb
Only JOINTS_0 / WEIGHTS_0 bytes on exact mapped vertices may change."""
import sys,struct,json,pathlib,hashlib
src,delta,out=map(pathlib.Path,sys.argv[1:4]);assert src.resolve()!=out.resolve()
b=src.read_bytes();data=bytearray(b);r=json.loads(delta.read_text());sha=lambda x:hashlib.sha256(x).hexdigest()
assert sha(b)==r['originalRuntimeSha256']
n=struct.unpack_from('<I',b,12)[0];d=json.loads(b[20:20+n]);start=n+28
locations={tuple(x['p']):x for x in r['rows']};assert len(locations)==r['changedVertexCount']
names=[d['nodes'][i]['name'] for i in d['skins'][0]['joints']]
changed=set()
def info(i):
 a=d['accessors'][i];v=d['bufferViews'][a['bufferView']];size={5126:4,5121:1}[a['componentType']];arity={'VEC3':3,'VEC4':4}[a['type']];offset=start+v.get('byteOffset',0)+a.get('byteOffset',0);return offset,v.get('byteStride',size*arity),a['count'],a
for mesh in d['meshes']:
 for prim in mesh['primitives']:
  attrs=prim['attributes'];po,ps,count,_=info(attrs['POSITION']);jo,js,jcount,jacc=info(attrs['JOINTS_0']);wo,ws,wcount,wacc=info(attrs['WEIGHTS_0'])
  assert count==jcount==wcount and jacc['componentType']==5121 and wacc['componentType']==5126
  for k in range(count):
   p=struct.unpack_from('<3f',data,po+k*ps);row=locations.get(p)
   if row is None:continue
   weights=row['w'];j=[names.index(x[0]) for x in weights];w=[float(x[1]) for x in weights];assert 1<=len(j)<=4 and abs(sum(w)-1)<1e-6
   j+=(4-len(j))*[0];w+=(4-len(w))*[0.]
   struct.pack_into('<4B',data,jo+k*js,*j);struct.pack_into('<4f',data,wo+k*ws,*w)
   changed.add(row['i'])
assert len(changed)==r['changedVertexCount']
assert sha(data)==r['repairedRuntimeSha256'],('runtime digest drift',sha(data))
out.write_bytes(data);print('EXACT SKIN DELTA PASS',len(changed),sha(data))
