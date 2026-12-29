import unittest,math
from presets import PRESETS,points,validate_preset,REQUIRED,OPTIONAL
class Presets(unittest.TestCase):
 def test_six_distinct_anatomical_presets_same_roles(self):
  self.assertEqual(list(PRESETS),['GB-T01','GB-T02','GB-T03','GB-T04','GB-T05','GB-T06'])
  result=[]
  for p in PRESETS.values():
   q=points(p);self.assertEqual(set(q),set(REQUIRED)|set(OPTIONAL));self.assertEqual(len(q),21)
   for n,(h,t) in q.items():self.assertTrue(all(math.isfinite(v) for v in (*h,*t)));self.assertGreater(math.dist(h,t),.01,n)
   for region in ['UpperArm','Forearm','Hand','UpperLeg','LowerLeg','Foot','Toe','Shoulder']:
    a,b=q['Left'+region],q['Right'+region];self.assertEqual(a,tuple((-x,y,z) for x,y,z in b))
   result.append(q)
  self.assertEqual(len({str(x) for x in result}),6)
 def test_invalid_proportions_rejected(self):
  p=PRESETS['GB-T01']
  for bad in [{**p,'hip_z':float('nan')},{**p,'hip_z':1.7},{**p,'shoulder_x':0},{**p,'head_radius':-1},{**p,'unknown':2}]:
   with self.assertRaises(ValueError):validate_preset(bad)
 def test_height_and_side_coordinates(self):
  for p in PRESETS.values():
   q=points(p);self.assertGreater(q['Head'][0][2],q['Hips'][0][2]);self.assertGreater(q['LeftFoot'][0][0],0);self.assertLess(q['RightFoot'][0][0],0);self.assertLess(q['LeftFoot'][0][2],q['Hips'][0][2])
if __name__=='__main__':unittest.main()
