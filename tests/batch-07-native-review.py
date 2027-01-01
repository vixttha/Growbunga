import bpy,sys,json
from pathlib import Path
from mathutils import Vector
from mathutils.bvhtree import BVHTree
root=Path(sys.argv[sys.argv.index('--')+1]);role=sys.argv[sys.argv.index('--')+2];out=root/'png';out.mkdir(exist_ok=True)
versions=['baseline','candidate'];phases=['0.25','0.5','0.75']
regions=json.loads((root/'baseline'/'regions.json').read_text())
assert regions==json.loads((root/'candidate'/'regions.json').read_text()) and all(len(x)>100 for x in regions)
intersections=[]

def load(path):
 v=[];f=[]
 for l in path.read_text().splitlines():
  if l.startswith('v '):v.append(tuple(map(float,l.split()[1:])))
  elif l.startswith('f '):f.append(tuple(int(x)-1 for x in l.split()[1:]))
 return v,f
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene;s.render.engine='BLENDER_WORKBENCH';s.render.resolution_x=256;s.render.resolution_y=256;s.render.resolution_percentage=100;s.render.threads_mode='FIXED';s.render.threads=1
s.display.shading.light='STUDIO';s.display.shading.color_type='SINGLE';s.display.shading.single_color=(.78,.66,.50);s.display.shading.show_shadows=True;s.display.shading.show_cavity=True;s.display.shading.cavity_type='BOTH';s.display.shading.background_type='WORLD';s.world=bpy.data.worlds.new('Studio');s.world.color=(.12,.15,.20)
cam=bpy.data.cameras.new('Fixed');co=bpy.data.objects.new('Fixed',cam);s.collection.objects.link(co);s.camera=co;cam.type='ORTHO'
for profile in ['neutral','asymmetric']:
 data={(version,phase):load(root/version/f'{role}-{profile}-{phase}.obj') for version in versions for phase in phases};allv=[v for vertices,_ in data.values() for v in vertices];lo=[min(v[i] for v in allv) for i in range(3)];hi=[max(v[i] for v in allv) for i in range(3)];center=Vector([(lo[i]+hi[i])/2 for i in range(3)]);span=max(hi[i]-lo[i] for i in range(3));cam.ortho_scale=span*1.35
 for version in versions:
  for phase in phases:
   v,f=data[(version,phase)]
   trees=[BVHTree.FromPolygons(v,faces,all_triangles=True,epsilon=0.0) for faces in regions]
   pairs=[len(trees[h].overlap(trees[k])) for h in range(2) for k in range(2,4)]
   intersections.append({'role':role,'profile':profile,'version':version,'phase':phase,'handShoeTrianglePairs':pairs})
   mesh=bpy.data.meshes.new('Actual posed mesh');mesh.from_pydata(v,[],f);mesh.update();o=bpy.data.objects.new('Actual posed mesh',mesh);s.collection.objects.link(o)
   for p in mesh.polygons:p.use_smooth=True
   for view,direction in [('front',(0,-1,.12)),('side',(1,0,.12)),('back',(0,1,.12)),('threequarter',(.75,-1,.24))]:
    co.location=center+Vector(direction)*span*3;co.rotation_euler=(center-co.location).to_track_quat('-Z','Y').to_euler();s.render.filepath=str(out/f'{role}-{profile}-{version}-{phase}-{view}.png');bpy.ops.render.render(write_still=True)
   bpy.data.objects.remove(o,do_unlink=True);bpy.data.meshes.remove(mesh)

(root/f'{role}-native-receipt.json').write_text(json.dumps({'role':role,'blender':bpy.app.version_string,'rows':intersections,'pngCount':48},indent=2))
