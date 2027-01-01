import json,sys
from pathlib import Path
from mathutils.bvhtree import BVHTree
root=Path(sys.argv[sys.argv.index('--')+1])
regions=json.loads((root/'regions.json').read_text())
results=[]
for path in sorted(root.glob('*.obj')):
 v=[tuple(map(float,l.split()[1:])) for l in path.read_text().splitlines() if l.startswith('v ')]
 trees=[BVHTree.FromPolygons(v,faces,all_triangles=True,epsilon=0.0) for faces in regions]
 counts=[len(trees[h].overlap(trees[k])) for h in range(2) for k in range(2,6)]
 results.append({'pose':path.stem,'pairs':counts})
(root/'baseline-bvh.json').write_text(json.dumps(results,indent=2))
assert len(results)==99 and not any(any(r['pairs']) for r in results),results
