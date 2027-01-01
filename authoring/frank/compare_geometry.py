"""Compare actual triangle corner geometry and UVs, not exported vertex count."""
import struct,json,hashlib,collections,sys,pathlib
def load(path):
 b=pathlib.Path(path).read_bytes();n=struct.unpack_from('<I',b,12)[0]
 return json.loads(b[20:20+n]), b[28+n:]
def read(g,d,i):
 a=g['accessors'][i];v=g['bufferViews'][a['bufferView']]
 fmt={5121:'B',5123:'H',5125:'I',5126:'f'}[a['componentType']]
 k={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']]
 f='<'+fmt*k; size=struct.calcsize(f);start=v.get('byteOffset',0)+a.get('byteOffset',0)
 return [struct.unpack_from(f,d,start+i*v.get('byteStride',size)) for i in range(a['count'])]
def faces(g,d):
 result=collections.Counter()
 for mesh in g['meshes']:
  for p in mesh['primitives']:
   pos=read(g,d,p['attributes']['POSITION']);uv=read(g,d,p['attributes']['TEXCOORD_0']);ix=read(g,d,p['indices'])
   name=p['material']
   for i in range(0,len(ix),3):
    corner=[tuple(round(x,4) for x in (*pos[ix[k][0]],*uv[ix[k][0]])) for k in range(i,i+3)]
    result[name,min(tuple(corner[k:]+corner[:k]) for k in range(3))]+=1
 return result
a,ad=load(sys.argv[1]);b,bd=load(sys.argv[2]);af,bf=faces(a,ad),faces(b,bd)
print(json.dumps({'decimal_quantization':4,'original_triangles':sum(af.values()),'candidate_triangles':sum(bf.values()),'original_unmatched':sum((af-bf).values()),'candidate_unmatched':sum((bf-af).values())},indent=2))
assert af==bf,'triangle position or UV mismatch'
