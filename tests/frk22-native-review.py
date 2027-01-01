import bpy,sys,json,math
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from pathlib import Path
root=Path(sys.argv[sys.argv.index('--')+1]);out=root/'native-png';out.mkdir(exist_ok=True)
regions=json.loads((root/'regions.json').read_text());groups=[set(x) for x in regions['groups']]
profiles=['neutral','grown','mirrored'];frames=[0,22,33,49,73,88,101,110,125,126];versions=['baseline-obj','v1-native-obj']
def load(path):
 v=[];f=[]
 for l in path.read_text().splitlines():
  if l.startswith('v '):v.append(tuple(map(float,l.split()[1:])))
  elif l.startswith('f '):f.append(tuple(int(x)-1 for x in l.split()[1:]))
 assert len(v)==regions['count'];return v,f
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene;scene.render.engine='BLENDER_WORKBENCH';scene.render.resolution_x=256;scene.render.resolution_y=256;scene.render.resolution_percentage=100
scene.display.shading.light='STUDIO';scene.display.shading.studiolight_rotate_z=.3;scene.display.shading.color_type='SINGLE';scene.display.shading.single_color=(.78,.66,.50);scene.display.shading.show_shadows=True;scene.display.shading.show_cavity=True;scene.display.shading.cavity_type='BOTH';scene.display.shading.background_type='WORLD';scene.world=bpy.data.worlds.new('Studio');scene.world.color=(.12,.15,.20)
cam=bpy.data.cameras.new('Fixed');co=bpy.data.objects.new('Fixed',cam);scene.collection.objects.link(co);scene.camera=co;cam.type='ORTHO';cam.lens=50
records=[]
for profile in profiles:
 # The same per-profile camera fits BOTH versions and all 10 poses.
 allv=[v for ver in versions for frame in frames for v in load(root/ver/f'{profile}-{frame}.obj')[0]]
 lo=[min(v[i] for v in allv) for i in range(3)];hi=[max(v[i] for v in allv) for i in range(3)]
 center=Vector(((lo[0]+hi[0])/2,(lo[1]+hi[1])/2,(lo[2]+hi[2])/2));span=max(hi[i]-lo[i] for i in range(3))
 cam.ortho_scale=span*1.35
 co.location=center+Vector((.28,-1.0,.17))*span*3
 co.rotation_euler=(center-co.location).to_track_quat('-Z','Y').to_euler()
 for ver in versions:
  for frame in frames:
   v,f=load(root/ver/f'{profile}-{frame}.obj')
   trees=[BVHTree.FromPolygons(v,[tri for tri in f if all(i in group for i in tri)],all_triangles=True) for group in groups]
   counts=[len(trees[a].overlap(trees[b])) for a in range(2) for b in range(2,4)]
   records.append({'profile':profile,'frame':frame,'version':ver,'counts':counts})
   mesh=bpy.data.meshes.new('Actual posed mesh');mesh.from_pydata(v,[],f);mesh.update()
   o=bpy.data.objects.new('Actual posed mesh',mesh);scene.collection.objects.link(o)
   for p in mesh.polygons:p.use_smooth=True
   scene.render.filepath=str(out/f'{profile}-{ver}-{frame}.png')
   bpy.ops.render.render(write_still=True);bpy.data.objects.remove(o,do_unlink=True);bpy.data.meshes.remove(mesh)
   print('POSE',profile,ver,frame,counts,flush=True)
(root/'native-bvh.json').write_text(json.dumps(records,indent=2))
