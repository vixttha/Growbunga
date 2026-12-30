import json,sys
from pathlib import Path
from mathutils.bvhtree import BVHTree
from mathutils import Vector
base=Path(sys.argv[sys.argv.index('--')+1])
d=json.loads((base/'crossregion-labels.json').read_text())
sets={k:set(v) for k,v in d['labels'].items()}
print({k:len(v) for k,v in sets.items()})
def inspect(path):
 vs=[];fs=[]
 for line in path.open():
  if line.startswith('v '):vs.append(Vector([float(s) for s in line.split()[1:]]))
  elif line.startswith('f '):fs.append(tuple(int(s)-1 for s in line.split()[1:]))
 assert len(vs)==d['count']
 trees={k:BVHTree.FromPolygons(vs,[f for f in fs if all(i in s for i in f)],all_triangles=True) for k,s in sets.items()}
 return {f'{h}-{f}':len(trees[h].overlap(trees[f])) for h in ['LeftHand','RightHand'] for f in ['LeftFoot','RightFoot']}
for profile in ['neutral','grown','mirrored']:
 for frame in [0,26,41,55,68,81,93,106,131,132]:
  a=inspect(base/'native-before'/f'{profile}-{frame}.obj');b=inspect(base/'native-after'/f'{profile}-{frame}.obj')
  if any(a.values()) or any(b.values()): print(profile,frame,a,b,flush=True)
