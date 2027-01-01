import sys,json,array
from pathlib import Path
from mathutils.bvhtree import BVHTree
root=Path(sys.argv[sys.argv.index('--')+1]);regions=json.loads((root/'regions.json').read_text());rows=json.loads((root/'rows.json').read_text());results=[]
role=sys.argv[sys.argv.index('--')+2]
assert len(rows)==51 and len({r['key'] for r in rows})==51 and all(r['role']==role for r in rows)
for row in rows:
 data=array.array('d');data.frombytes((root/(row['key']+'.f64')).read_bytes())
 if sys.byteorder!='little':data.byteswap()
 v=list(zip(data[::3],data[1::3],data[2::3]))
 trees=[BVHTree.FromPolygons(v,faces,all_triangles=True,epsilon=0.0) for faces in regions]
 r={**row,'pairs':[len(trees[h].overlap(trees[k])) for h in range(2) for k in range(2,4)]};results.append(r)
(root/'dense-role-bvh.json').write_text(json.dumps(results))
print('dense role ' + role,len(results),sum(any(r['pairs']) for r in results),sum(sum(r['pairs']) for r in results))

assert not any(any(r['pairs']) for r in results),results
