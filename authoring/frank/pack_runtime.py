"""Deterministic, texture-only runtime derivative; never overwrite source."""
import struct, json, io, pathlib, sys, hashlib
from PIL import Image
source,target=map(pathlib.Path,sys.argv[1:3])
data=source.read_bytes(); size=struct.unpack_from('<I',data,12)[0]
g=json.loads(data[20:20+size]); bin=data[28+size:]
images={x['bufferView']:x for x in g['images']}
parts=[]; offset=0; receipt=[]
for idx,v in enumerate(g['bufferViews']):
 start=v.get('byteOffset',0); payload=bin[start:start+v['byteLength']]
 if idx in images:
  im=Image.open(io.BytesIO(payload)); old=im.size
  if max(old)>1024:
   im.thumbnail((1024,1024),Image.Resampling.LANCZOS)
   stream=io.BytesIO(); im.save(stream,format='PNG',compress_level=9)
   payload=stream.getvalue()
  receipt.append({'name':images[idx].get('name'), 'original':old,'runtime':im.size,'bytes':len(payload)})
 v['byteOffset']=offset; v['byteLength']=len(payload)
 padded=payload+b'\0'*((-len(payload))%4); parts.append(padded); offset+=len(padded)
g['buffers'][0]['byteLength']=offset; block=b''.join(parts)
j=json.dumps(g,separators=(',',':'),ensure_ascii=True).encode(); j+=b' '*((-len(j))%4)
out=struct.pack('<4sII',b'glTF',2,28+len(j)+len(block))+struct.pack('<I4s',len(j),b'JSON')+j+struct.pack('<I4s',len(block),b'BIN\0')+block
target.write_bytes(out)
print(json.dumps({'sha256':hashlib.sha256(out).hexdigest(),'source':hashlib.sha256(data).hexdigest(),'bytes':len(out),'textures':receipt},indent=2))
