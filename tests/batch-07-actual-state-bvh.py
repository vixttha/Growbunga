import json,sys
from pathlib import Path
from mathutils.bvhtree import BVHTree

root=Path(sys.argv[sys.argv.index('--')+1])
role=sys.argv[sys.argv.index('--')+2]
regions=json.loads((root/'regions.json').read_text())
states=json.loads((root/'actual-states.json').read_text())
assert 3<=len(states)<=9 and len(states)%3==0 and all(x['role']==role for x in states)
assert len({(x['profile'],x['index']) for x in states})==len(states)
assert all(x['primary']==role or (x['overlay'] or {}).get('id')==role for x in states)
results=[]
for path in sorted(root.glob('*.obj')):
    v=[tuple(map(float,l.split()[1:])) for l in path.read_text().splitlines() if l.startswith('v ')]
    trees=[BVHTree.FromPolygons(v,faces,all_triangles=True,epsilon=0.0) for faces in regions]
    counts=[len(trees[h].overlap(trees[k])) for h in range(2) for k in range(2,4)]
    results.append({'pose':path.stem,'pairs':counts})
assert len(results)==len(states) and {r['pose'] for r in results}=={s['key'] for s in states}
(root/'actual-state-bvh.json').write_text(json.dumps({'role':role,'sampleCount':len(results),'rows':results},indent=2)+'\n')
assert not any(any(r['pairs']) for r in results),results
