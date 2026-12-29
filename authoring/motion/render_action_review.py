import bpy,json,sys,math,pathlib
from mathutils import Quaternion,Vector
args=sys.argv[sys.argv.index('--')+1:];data=json.loads(pathlib.Path(args[0]).read_text());out=pathlib.Path(args[1]);out.mkdir(parents=True,exist_ok=True)
scene=bpy.context.scene;rig=next(o for o in scene.objects if o.type=='ARMATURE');mesh=next(o for o in scene.objects if o.type=='MESH');axis=Quaternion((1,0,0),math.pi/2)
rig.animation_data_clear()
for bone in rig.pose.bones:bone.rotation_mode='QUATERNION';bone.rotation_quaternion=(1,0,0,0)
bpy.context.view_layer.update()
points=[mesh.matrix_world@Vector(v) for v in mesh.bound_box];center=sum(points,Vector((0,0,0)))/8;span=max(max(v[i] for v in points)-min(v[i] for v in points) for i in range(3))
cam_data=bpy.data.cameras.new('Motion review camera');cam=bpy.data.objects.new('Motion review camera',cam_data);scene.collection.objects.link(cam);scene.camera=cam;cam.location=center+Vector((span*1.45,-span*2.8,span*.6));cam.rotation_euler=(center-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.type='ORTHO';cam.data.ortho_scale=span*1.8
for name,loc,power,size in [('Key',(2,-3,4),1100,3),('Fill',(-3,-2,2),650,3),('Rim',(0,3,4),850,2)]:
 d=bpy.data.lights.new(name,'AREA');d.energy=power;d.shape='DISK';d.size=size;o=bpy.data.objects.new(name,d);scene.collection.objects.link(o);o.location=center+Vector(loc)*span;o.rotation_euler=(center-o.location).to_track_quat('-Z','Y').to_euler()
scene.world=bpy.data.worlds.new('Motion review world');scene.world.color=(.12,.12,.12);scene.render.engine='CYCLES';scene.cycles.device='CPU';scene.cycles.samples=16;scene.cycles.use_denoising=False;scene.render.resolution_x=300;scene.render.resolution_y=300;scene.render.resolution_percentage=100;scene.render.image_settings.file_format='PNG';scene.render.film_transparent=False;scene.render.threads_mode='FIXED';scene.render.threads=4
for label,pose in data.items():
 for b in rig.pose.bones:b.rotation_quaternion=(1,0,0,0)
 for n,q in pose.items():
  b=rig.pose.bones.get(n)
  if b is None:
   assert n in ('LeftShoulder','RightShoulder','LeftToe','RightToe'),('missing required semantic role',n)
   continue
  basis=(rig.matrix_world@b.bone.matrix_local).to_quaternion().normalized();canonical=Quaternion((q[3],q[0],q[1],q[2]));b.rotation_quaternion=(basis.inverted()@axis@canonical@axis.inverted()@basis).normalized()
 bpy.context.view_layer.update();scene.render.filepath=str(out/(label+'.png'));bpy.ops.render.render(write_still=True)
