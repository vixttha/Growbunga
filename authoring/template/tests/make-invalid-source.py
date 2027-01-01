import bpy,sys,pathlib
out=pathlib.Path(sys.argv[sys.argv.index('--')+1]).resolve()
rig=next(o for o in bpy.context.scene.objects if o.type=='ARMATURE')
rig.data.bones['LeftFoot'].name='MissingRoleFixture'
bpy.ops.wm.save_as_mainfile(filepath=str(out))
