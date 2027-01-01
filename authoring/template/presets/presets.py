"""Deterministic body-shape presets. Same canonical rig semantics, no gameplay stats."""
from types import MappingProxyType
import math
REQUIRED={'Hips':None,'Spine':'Hips','Chest':'Spine','Neck':'Chest','Head':'Neck','LeftUpperArm':'Chest','LeftForearm':'LeftUpperArm','LeftHand':'LeftForearm','RightUpperArm':'Chest','RightForearm':'RightUpperArm','RightHand':'RightForearm','LeftUpperLeg':'Hips','LeftLowerLeg':'LeftUpperLeg','LeftFoot':'LeftLowerLeg','RightUpperLeg':'Hips','RightLowerLeg':'RightUpperLeg','RightFoot':'RightLowerLeg'}
OPTIONAL={'LeftShoulder':'Chest','RightShoulder':'Chest','LeftToe':'LeftFoot','RightToe':'RightFoot'}
_BASE=dict(hip_z=.85,spine_z=1.02,chest_z=1.24,neck_z=1.48,head_z=1.58,top_z=1.8,shoulder_z=1.43,shoulder_x=.23,elbow_x=.36,elbow_z=1.14,wrist_x=.43,wrist_z=.93,hand_z=.81,hip_x=.12,knee_x=.14,knee_z=.48,foot_x=.14,ankle_z=.13,head_forward=.05,torso_radius=.16,torso_depth=.14,head_radius=.13,head_depth=.13,arm_radius=.069,leg_radius=.07,foot_length=.23,form='standard')
def _preset(**values):return MappingProxyType({**_BASE,**values})
PRESETS=MappingProxyType({
 'GB-T01':_preset(),
 'GB-T02':_preset(hip_z=.77,spine_z=.98,chest_z=1.23,neck_z=1.49,head_z=1.59,shoulder_z=1.43,shoulder_x=.34,elbow_x=.48,elbow_z=1.11,wrist_x=.57,wrist_z=.85,hand_z=.71,hip_x=.16,knee_x=.19,knee_z=.43,foot_x=.19,ankle_z=.13,torso_radius=.285,torso_depth=.205,head_radius=.135,head_depth=.13,arm_radius=.115,leg_radius=.112,foot_length=.25,form='heavyweight'),
 'GB-T03':_preset(hip_z=.60,spine_z=.85,chest_z=1.10,neck_z=1.42,head_z=1.54,shoulder_z=1.31,shoulder_x=.34,elbow_x=.46,elbow_z=1.10,wrist_x=.51,wrist_z=.91,hand_z=.80,hip_x=.19,knee_x=.21,knee_z=.35,foot_x=.21,ankle_z=.105,torso_radius=.29,torso_depth=.225,head_radius=.18,head_depth=.16,arm_radius=.082,leg_radius=.10,foot_length=.24,form='compact'),
 'GB-T04':_preset(hip_z=1.02,spine_z=1.16,chest_z=1.34,neck_z=1.55,head_z=1.65,shoulder_z=1.51,shoulder_x=.18,elbow_x=.27,elbow_z=1.15,wrist_x=.33,wrist_z=.86,hand_z=.72,hip_x=.105,knee_x=.115,knee_z=.57,foot_x=.115,ankle_z=.14,head_forward=.025,torso_radius=.13,torso_depth=.105,head_radius=.10,head_depth=.10,arm_radius=.047,leg_radius=.057,foot_length=.22,form='tall'),
 'GB-T05':_preset(hip_z=.64,spine_z=.91,chest_z=1.23,neck_z=1.54,head_z=1.64,shoulder_z=1.36,shoulder_x=.26,elbow_x=.38,elbow_z=1.06,wrist_x=.44,wrist_z=.80,hand_z=.69,hip_x=.13,knee_x=.15,knee_z=.37,foot_x=.15,ankle_z=.115,head_forward=.018,torso_radius=.235,torso_depth=.20,head_radius=.135,head_depth=.14,arm_radius=.06,leg_radius=.063,foot_length=.21,form='object'),
 'GB-T06':_preset(hip_z=.82,spine_z=1.0,chest_z=1.20,neck_z=1.43,head_z=1.55,shoulder_z=1.38,shoulder_x=.28,elbow_x=.40,elbow_z=1.10,wrist_x=.49,wrist_z=.88,hand_z=.75,hip_x=.14,knee_x=.16,knee_z=.44,foot_x=.17,ankle_z=.13,head_forward=.17,torso_radius=.19,torso_depth=.16,head_radius=.17,head_depth=.24,arm_radius=.082,leg_radius=.092,foot_length=.29,form='creature'),
})
NAMES={'GB-T01':'Standard','GB-T02':'Heavyweight','GB-T03':'Compact','GB-T04':'Tall Slender','GB-T05':'Object Hybrid','GB-T06':'Creature Hybrid'}
def validate_preset(p):
 if set(p)!=set(_BASE):raise ValueError('Unknown or missing preset parameter')
 if p['form'] not in {'standard','heavyweight','compact','tall','object','creature'}:raise ValueError('Unknown body form')
 for k,v in p.items():
  if k=='form':continue
  if type(v) not in (int,float) or not math.isfinite(v) or not .01<=v<=2.0:raise ValueError('Invalid '+k)
 if not .09<=p['ankle_z']<p['knee_z']<p['hip_z']<p['spine_z']<p['chest_z']<p['neck_z']<p['head_z']<p['top_z']<=2.0:raise ValueError('Invalid vertical chain')
 if not p['chest_z']<p['shoulder_z']<p['neck_z'] or not p['shoulder_z']>p['elbow_z']>p['wrist_z']>p['hand_z']>p['ankle_z']:raise ValueError('Invalid arm chain')
 if not .12<=p['shoulder_x']<p['elbow_x']<p['wrist_x']<=.8:raise ValueError('Invalid arm width')
 if not .05<=p['hip_x']<=p['knee_x']<=p['foot_x']<=.4:raise ValueError('Invalid leg width')
 for k in ('head_radius','head_depth','torso_radius','torso_depth','arm_radius','leg_radius'):
  if not .025<=p[k]<=.32:raise ValueError('Invalid '+k)
 if p['foot_length']>.35 or p['head_forward']>.25:raise ValueError('Unsupported proportion')
 return True
def points(p):
 validate_preset(p);z=lambda k:p[k];c=lambda v:(0,0,v)
 q={'Hips':(c(z('hip_z')),c(z('spine_z'))),'Spine':(c(z('spine_z')),c(z('chest_z'))),'Chest':(c(z('chest_z')),c(z('neck_z'))),'Neck':(c(z('neck_z')),(0,-p['head_forward']*.25,z('head_z'))),'Head':((0,-p['head_forward']*.25,z('head_z')),(0,-p['head_forward'],z('top_z')))}
 for side,s in [('Left',1),('Right',-1)]:
  v=lambda x,y,zv:(s*x,y,zv)
  shoulder=v(p['shoulder_x'],0,z('shoulder_z'));elbow=v(p['elbow_x'],0,z('elbow_z'));wrist=v(p['wrist_x'],-.09,z('wrist_z'));hand=v(p['wrist_x'],-.10,z('hand_z'))
  hip=v(p['hip_x'],0,z('hip_z'));knee=v(p['knee_x'],0,z('knee_z'));ankle=v(p['foot_x'],0,z('ankle_z'));toe=v(p['foot_x'],-p['foot_length']*.65,max(.045,z('ankle_z')-.05));tip=v(p['foot_x'],-p['foot_length'],toe[2])
  q.update({side+'Shoulder':(c(z('shoulder_z')),shoulder),side+'UpperArm':(shoulder,elbow),side+'Forearm':(elbow,wrist),side+'Hand':(wrist,hand),side+'UpperLeg':(hip,knee),side+'LowerLeg':(knee,ankle),side+'Foot':(ankle,toe),side+'Toe':(toe,tip)})
 assert set(q)==set(REQUIRED)|set(OPTIONAL)
 return q
