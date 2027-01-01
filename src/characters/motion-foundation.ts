import { Euler, Quaternion } from 'three'
import {emoteSources,emoteRoleSources} from './emote-sources.ts'
import {signatureSources,signatureRoleSources} from './signature-sources.ts'

// Original authored choreography, in actor-relative glTF axes (+X left,
// +Y up, +Z forward). Each key is an absolute rest-relative angle in degrees.
// No root translation, scaling, combat events or arbitrary imported channels.
type Angles = readonly [number,number,number]
type Key = readonly [number, Readonly<Record<string,Angles>>]
type Source = readonly Key[]
const freezeSource = (keys:Source):Source => Object.freeze(keys.map(([t,pose])=>Object.freeze([t,Object.freeze(Object.fromEntries(Object.entries(pose).map(([n,a])=>[n,Object.freeze([a[0],a[1],a[2]] as const)])))] as Key)))
const guard = {LeftUpperArm:[12,0,9],RightUpperArm:[12,0,-9],LeftForearm:[-46,0,0],RightForearm:[-46,0,0],Chest:[-3,0,0]} as const
const rest = {} as const
const motionData = {
 guard:[[0,guard],[.25,{...guard,Chest:[-5,2,0],LeftForearm:[-49,0,0]}],[.5,{...guard,Chest:[-3,0,0]}],[.75,{...guard,Chest:[-1,-2,0],RightForearm:[-43,0,0]}],[1,guard]],
 walk_start:[[0,rest],[.35,{LeftUpperLeg:[-12,0,0],LeftLowerLeg:[19,0,0],RightUpperArm:[12,0,0],Chest:[-3,0,0]}],[.7,{LeftUpperLeg:[-18,0,0],LeftLowerLeg:[7,0,0],RightUpperLeg:[9,0,0],LeftUpperArm:[-8,0,0],RightUpperArm:[17,0,0]}],[1,{LeftUpperLeg:[-13,0,0],RightUpperLeg:[13,0,0],LeftUpperArm:[-7,0,0],RightUpperArm:[7,0,0]}]],
 walk_fwd:[[0,{LeftUpperLeg:[-13,0,0],RightUpperLeg:[13,0,0],LeftUpperArm:[-7,0,0],RightUpperArm:[7,0,0]}],[.25,{LeftLowerLeg:[23,0,0],RightUpperLeg:[-3,0,0],Chest:[0,3,0],LeftUpperArm:[0,0,0]}],[.5,{LeftUpperLeg:[13,0,0],RightUpperLeg:[-13,0,0],LeftUpperArm:[7,0,0],RightUpperArm:[-7,0,0]}],[.75,{RightLowerLeg:[23,0,0],LeftUpperLeg:[-3,0,0],Chest:[0,-3,0],RightUpperArm:[0,0,0]}],[1,{LeftUpperLeg:[-13,0,0],RightUpperLeg:[13,0,0],LeftUpperArm:[-7,0,0],RightUpperArm:[7,0,0]}]],
 walk_back:[[0,{LeftUpperLeg:[9,0,0],RightUpperLeg:[-9,0,0],Chest:[5,0,0]}],[.25,{LeftLowerLeg:[17,0,0],RightUpperLeg:[-5,0,0],RightForearm:[-10,0,0],Chest:[5,2,0]}],[.5,{LeftUpperLeg:[-9,0,0],RightUpperLeg:[9,0,0],Chest:[5,0,0]}],[.75,{RightLowerLeg:[17,0,0],LeftUpperLeg:[-5,0,0],LeftForearm:[-10,0,0],Chest:[5,-2,0]}],[1,{LeftUpperLeg:[9,0,0],RightUpperLeg:[-9,0,0],Chest:[5,0,0]}]],
 strafe_l:[[0,{LeftUpperLeg:[0,0,8],RightUpperLeg:[0,0,-4],Chest:[0,0,-4]}],[.25,{LeftUpperLeg:[-5,0,16],LeftLowerLeg:[16,0,0],RightUpperLeg:[0,0,-8],Chest:[0,-3,-6]}],[.5,{LeftUpperLeg:[0,0,5],RightUpperLeg:[0,0,-12],RightLowerLeg:[10,0,0],Chest:[0,0,-3]}],[.75,{LeftUpperLeg:[0,0,12],RightUpperLeg:[-5,0,-4],Chest:[0,3,-5]}],[1,{LeftUpperLeg:[0,0,8],RightUpperLeg:[0,0,-4],Chest:[0,0,-4]}]],
 turn_l:[[0,rest],[.25,{LeftUpperLeg:[-4,0,8],LeftLowerLeg:[12,0,0],Chest:[0,12,-3],Head:[0,8,0]}],[.6,{RightUpperLeg:[-4,0,-4],RightLowerLeg:[8,0,0],Chest:[0,7,0],Head:[0,4,0]}],[1,rest]],
 walk_stop:[[0,{LeftUpperLeg:[-13,0,0],RightUpperLeg:[13,0,0],Chest:[-4,0,0]}],[.3,{LeftUpperLeg:[-7,0,0],RightUpperLeg:[7,0,0],LeftLowerLeg:[12,0,0],Chest:[-2,0,0]}],[.65,{LeftUpperLeg:[3,0,0],RightUpperLeg:[-3,0,0],Chest:[2,0,0]}],[1,rest]],
 punch_l:[[0,rest],[.25,{LeftUpperArm:[15,-10,8],LeftForearm:[-42,0,0],Chest:[0,-10,3],RightForearm:[-10,0,0]}],[.5,{LeftUpperArm:[-70,8,0],LeftForearm:[-6,0,0],Chest:[-5,12,-4],Head:[0,-5,0]}],[.7,{LeftUpperArm:[-38,4,4],LeftForearm:[-24,0,0],Chest:[-3,6,-2]}],[1,rest]],
 kick_l:[[0,rest],[.28,{LeftUpperLeg:[-38,0,0],LeftLowerLeg:[48,0,0],Chest:[8,0,-5],RightUpperArm:[-10,0,-6]}],[.5,{LeftUpperLeg:[-67,0,0],LeftLowerLeg:[9,0,0],LeftFoot:[-12,0,0],Chest:[12,0,-7]}],[.72,{LeftUpperLeg:[-34,0,0],LeftLowerLeg:[35,0,0],Chest:[8,0,-3]}],[1,rest]],
 headbutt:[[0,rest],[.28,{Neck:[-14,0,0],Head:[-6,0,0],Chest:[-6,0,0],LeftForearm:[-15,0,0],RightForearm:[-15,0,0]}],[.5,{Neck:[22,0,0],Head:[8,0,0],Chest:[7,0,0]}],[.75,{Neck:[12,0,0],Chest:[5,0,0]}],[1,rest]],
 stomp_l:[[0,rest],[.26,{LeftUpperLeg:[-30,0,5],LeftLowerLeg:[58,0,0],LeftFoot:[-15,0,0],Chest:[-8,0,-3]}],[.5,{LeftUpperLeg:[0,0,4],LeftLowerLeg:[5,0,0],Chest:[12,0,-4],LeftUpperArm:[-10,0,7],RightUpperArm:[-10,0,-7]}],[.73,{LeftUpperLeg:[-5,0,0],LeftLowerLeg:[11,0,0],Chest:[-3,0,0]}],[1,rest]],
 hit_punch_l:[[0,rest],[.23,{Chest:[-9,-18,8],Head:[-8,-12,4],LeftForearm:[-17,0,0]}],[.52,{Chest:[2,7,-2],Head:[3,4,0]}],[1,rest]],
 hit_kick_l:[[0,rest],[.25,{Spine:[10,8,-7],Chest:[10,0,-7],RightUpperArm:[0,0,-13],Head:[-3,0,0]}],[.65,{Spine:[-3,-2,3],Chest:[-4,0,3]}],[1,rest]],
 hit_headbutt:[[0,rest],[.2,{Chest:[-15,0,0],Neck:[-19,0,0],Head:[-10,0,0],LeftUpperArm:[8,0,5],RightUpperArm:[8,0,-5]}],[.57,{Chest:[5,0,0],Neck:[7,0,0]}],[1,rest]],
 hit_stomp_l:[[0,rest],[.2,{Spine:[13,0,-5],Chest:[10,0,5],LeftForearm:[-22,0,0],RightForearm:[-22,0,0]}],[.4,{Chest:[-7,0,-3],Head:[-5,0,3]}],[.7,{Spine:[3,0,1]}],[1,rest]],
 ko_punch_l:[[0,rest],[.23,{Chest:[-10,-20,10],Head:[-10,-8,6],LeftUpperArm:[-18,0,20],RightUpperArm:[-15,0,-11]}],[.57,{Chest:[8,20,-12],LeftUpperArm:[-28,0,30],RightUpperArm:[-8,0,-24],LeftLowerLeg:[21,0,0],RightLowerLeg:[9,0,0]}],[1,{Chest:[12,5,-12],Head:[8,0,-4],LeftForearm:[-26,0,0],RightForearm:[-18,0,0],LeftLowerLeg:[26,0,0],RightLowerLeg:[18,0,0]}]],
 ko_kick_l:[[0,rest],[.2,{Chest:[-20,0,9],LeftUpperLeg:[-22,0,0],RightUpperArm:[-25,0,-20],LeftUpperArm:[-19,0,21]}],[.55,{Chest:[22,0,-8],LeftLowerLeg:[48,0,0],RightLowerLeg:[31,0,0],LeftForearm:[-44,0,0],RightForearm:[-30,0,0]}],[1,{Chest:[15,0,-6],LeftUpperLeg:[-9,0,0],RightUpperLeg:[7,0,0],LeftLowerLeg:[22,0,0],RightLowerLeg:[32,0,0]}]],
 ko_headbutt:[[0,rest],[.22,{Chest:[-17,0,0],Neck:[-14,0,0],LeftUpperArm:[-20,0,16],RightUpperArm:[-20,0,-16]}],[.67,{Chest:[-9,0,0],Head:[11,0,0],LeftForearm:[-20,0,0],RightForearm:[-20,0,0]}],[1,{Chest:[-5,0,0],Head:[8,0,0],LeftUpperArm:[10,0,12],RightUpperArm:[10,0,-12]}]],
 ko_stomp:[[0,rest],[.2,{Chest:[21,0,0],Head:[12,0,0],LeftForearm:[-35,0,0],RightForearm:[-35,0,0],LeftUpperArm:[0,0,14],RightUpperArm:[0,0,-14]}],[.5,{Chest:[-8,0,0],Head:[-6,0,0],LeftLowerLeg:[21,0,0],RightLowerLeg:[21,0,0]}],[1,{Chest:[16,0,0],Head:[10,0,0],LeftUpperArm:[15,0,22],RightUpperArm:[15,0,-22]}]],
 spawn:[[0,{Chest:[13,0,0],Head:[10,0,0],LeftForearm:[-16,0,0],RightForearm:[-16,0,0]}],[.38,{Chest:[-6,0,0],Head:[-5,0,0],LeftUpperArm:[-11,0,10],RightUpperArm:[-11,0,-10]}],[.75,{Chest:[2,0,0],Head:[2,0,0]}],[1,rest]],
 victory:[[0,rest],[.22,{LeftUpperArm:[-45,0,15],RightUpperArm:[-45,0,-15],LeftForearm:[-32,0,0],RightForearm:[-32,0,0],Chest:[-5,0,0]}],[.52,{LeftUpperArm:[-60,0,20],RightUpperArm:[-60,0,-20],LeftForearm:[-54,0,0],RightForearm:[-54,0,0],Chest:[-6,0,0],Head:[-7,0,0]}],[.75,{LeftUpperArm:[-48,0,12],RightUpperArm:[-58,0,-12],LeftForearm:[-33,0,0],RightForearm:[-38,0,0],Chest:[0,5,0]}],[1,rest]],

 diagonal_fwd_l:[[0,{LeftUpperLeg:[-12,0,9],RightUpperLeg:[11,0,-6],Chest:[0,0,-3]}],[.25,{LeftUpperLeg:[-14,0,13],LeftLowerLeg:[20,0,0],RightUpperArm:[8,0,-3],Chest:[0,4,-5]}],[.5,{LeftUpperLeg:[10,0,8],RightUpperLeg:[-11,0,-6],RightLowerLeg:[14,0,0]}],[.75,{RightUpperLeg:[-12,0,-6],RightLowerLeg:[22,0,0],LeftUpperArm:[8,0,4],Chest:[0,-4,-3]}],[1,{LeftUpperLeg:[-12,0,9],RightUpperLeg:[11,0,-6],Chest:[0,0,-3]}]],
 diagonal_back_l:[[0,{LeftUpperLeg:[8,0,8],RightUpperLeg:[-7,0,-4],Chest:[5,0,-3]}],[.25,{LeftUpperLeg:[7,0,14],LeftLowerLeg:[18,0,0],RightForearm:[-11,0,0],Chest:[4,3,-6]}],[.5,{LeftUpperLeg:[-8,0,8],RightUpperLeg:[8,0,-8],Chest:[5,0,-3]}],[.75,{RightUpperLeg:[6,0,-4],RightLowerLeg:[20,0,0],LeftForearm:[-11,0,0],Chest:[4,-3,-5]}],[1,{LeftUpperLeg:[8,0,8],RightUpperLeg:[-7,0,-4],Chest:[5,0,-3]}]],
 lobby_relax:[[0,{Chest:[2,0,0],LeftForearm:[-8,0,0],RightForearm:[-8,0,0]}],[.25,{Chest:[3,2,-2],Head:[0,3,0],LeftForearm:[-10,0,0]}],[.5,{Chest:[0,0,0],LeftForearm:[-5,0,0],RightForearm:[-5,0,0]}],[.75,{Chest:[3,-2,2],Head:[0,-3,0],RightForearm:[-10,0,0]}],[1,{Chest:[2,0,0],LeftForearm:[-8,0,0],RightForearm:[-8,0,0]}]],
 curious_glance:[[0,rest],[.22,{Neck:[-4,-13,0],Head:[-5,-9,3],Chest:[0,-3,0]}],[.52,{Neck:[-3,16,0],Head:[-3,11,-4]}],[.83,{Head:[4,2,0]}],[1,rest]],
 link_arm_l_r:[[0,rest],[.26,{LeftForearm:[-25,0,0],LeftUpperArm:[-14,0,8],Head:[0,-5,0]}],[.58,{LeftForearm:[-46,0,0],LeftUpperArm:[6,0,9],Neck:[0,3,0]}],[1,rest]],
 link_arm_foot_l:[[0,rest],[.25,{LeftForearm:[-27,0,0],RightUpperArm:[-13,0,-8],RightForearm:[-24,0,0]}],[.6,{LeftUpperArm:[9,0,6],RightForearm:[-40,0,0],Head:[0,-5,1]}],[1,rest]],
 link_foot_arm_l:[[0,rest],[.25,{RightForearm:[-24,0,0],RightUpperArm:[-9,0,-10],LeftLowerLeg:[13,0,0]}],[.55,{RightForearm:[-43,0,0],RightUpperArm:[7,0,-9],Head:[0,7,0]}],[1,rest]],
 link_foot_l_r:[[0,rest],[.24,{LeftLowerLeg:[32,0,0],LeftUpperLeg:[-14,0,0],RightForearm:[-16,0,0]}],[.61,{LeftUpperLeg:[3,0,0],LeftLowerLeg:[13,0,0],LeftForearm:[-23,0,0]}],[1,rest]],
 link_into_head:[[0,rest],[.25,{LeftForearm:[-28,0,0],RightForearm:[-28,0,0],LeftUpperArm:[-6,0,6],RightUpperArm:[-6,0,-6]}],[.6,{LeftForearm:[-42,0,0],RightForearm:[-42,0,0],LeftUpperArm:[5,0,9],RightUpperArm:[5,0,-9]}],[1,rest]],
 link_from_head:[[0,rest],[.21,{Head:[12,0,0],Neck:[8,0,0],LeftForearm:[-12,0,0],RightForearm:[-12,0,0]}],[.53,{Head:[-6,0,0],Neck:[-5,0,0],RightForearm:[-20,0,0]}],[1,rest]],
 ability_momentum:[[0,rest],[.16,{LeftForearm:[-18,0,7],RightForearm:[-18,0,-7],Head:[-6,0,0]}],[.4,{LeftUpperArm:[-16,0,9],RightUpperArm:[-16,0,-9],LeftForearm:[-34,0,0],RightForearm:[-34,0,0]}],[.68,{LeftForearm:[-8,0,0],RightForearm:[-8,0,0],Head:[3,0,0]}],[1,rest]],
 ability_crowd_breaker:[[0,rest],[.24,{LeftUpperArm:[-20,0,25],RightUpperArm:[-20,0,-25],LeftForearm:[-10,0,0],RightForearm:[-10,0,0]}],[.5,{LeftUpperArm:[-32,0,32],RightUpperArm:[-32,0,-32],LeftForearm:[-25,0,0],RightForearm:[-25,0,0],Head:[-5,0,0]}],[.78,{LeftUpperArm:[-9,0,8],RightUpperArm:[-9,0,-8]}],[1,rest]],
 ability_big_finale:[[0,rest],[.18,{LeftForearm:[-42,0,0],RightForearm:[-42,0,0],Head:[-8,0,0]}],[.5,{LeftUpperArm:[-45,0,16],RightUpperArm:[-45,0,-16],LeftForearm:[-12,0,0],RightForearm:[-12,0,0],Head:[-12,0,0]}],[.8,{LeftUpperArm:[-10,0,8],RightUpperArm:[-10,0,-8],Head:[2,0,0]}],[1,rest]],
 combo_two:[[0,rest],[.28,{Head:[-7,0,0],LeftForearm:[-12,0,0],RightForearm:[-12,0,0],LeftUpperArm:[-9,0,5],RightUpperArm:[-9,0,-5]}],[.62,{Head:[4,0,0],LeftUpperArm:[5,0,3],RightUpperArm:[5,0,-3]}],[1,rest]],
 combo_three:[[0,rest],[.23,{Head:[-7,7,0],LeftForearm:[-22,0,0],LeftUpperArm:[-12,0,7],RightUpperArm:[-7,0,-5]}],[.5,{Head:[-4,-7,0],RightForearm:[-22,0,0],LeftUpperArm:[-7,0,5],RightUpperArm:[-12,0,-7]}],[.78,{Head:[3,0,0],LeftUpperArm:[3,0,3],RightUpperArm:[3,0,-3]}],[1,rest]],
 combo_four:[[0,rest],[.2,{LeftUpperArm:[-18,0,12],RightUpperArm:[-18,0,-12],Head:[-8,0,0]}],[.48,{LeftForearm:[-40,0,0],RightForearm:[-40,0,0],Head:[-5,0,0],LeftUpperArm:[-12,0,8],RightUpperArm:[-12,0,-8]}],[.73,{LeftUpperArm:[-8,0,6],RightUpperArm:[-8,0,-6],Head:[4,0,0]}],[1,rest]],
 boss_entrance:[[0,{Head:[8,0,0],Chest:[7,0,0],LeftForearm:[-20,0,0],RightForearm:[-20,0,0]}],[.25,{Chest:[-7,0,0],Head:[-5,0,0],LeftUpperArm:[-35,0,16],RightUpperArm:[-35,0,-16]}],[.7,{LeftUpperArm:[8,0,13],RightUpperArm:[8,0,-13],LeftForearm:[-30,0,0],RightForearm:[-30,0,0]}],[1,rest]],
 wave_ready:[[0,rest],[.25,{Chest:[-4,0,0],LeftForearm:[-35,0,0],RightForearm:[-35,0,0],Head:[-6,0,0]}],[.6,{LeftUpperArm:[6,0,9],RightUpperArm:[6,0,-9],LeftForearm:[-22,0,0],RightForearm:[-22,0,0],Head:[2,0,0]}],[1,rest]],
 practice_reset:[[0,rest],[.25,{Head:[0,12,0],RightUpperArm:[-26,0,-8],RightForearm:[-28,0,0]}],[.54,{Head:[0,-5,0],RightUpperArm:[-10,0,-4],RightForearm:[-15,0,0],LeftForearm:[-8,0,0]}],[1,rest]],
 // Bounded visual recovery and direction changes. Root motion stays authoritative.
 guard_switch_l:[[0,guard],[.25,{...guard,LeftUpperArm:[4,0,12],RightUpperArm:[18,0,-9],LeftForearm:[-28,0,0],RightForearm:[-51,0,0],Chest:[-3,-7,2]}],[.62,{...guard,LeftForearm:[-55,0,0],RightForearm:[-39,0,0],Chest:[-3,6,-2],LeftUpperLeg:[-5,0,0]}],[1,guard]],
 forward_to_l:[[0,{LeftUpperLeg:[-9,0,0],RightUpperLeg:[9,0,0],Chest:[-3,0,0]}],[.3,{LeftUpperLeg:[-7,0,12],LeftLowerLeg:[19,0,0],RightUpperLeg:[5,0,-5],Chest:[-2,4,-5],RightUpperArm:[5,0,-4]}],[.65,{LeftUpperLeg:[0,0,15],RightUpperLeg:[-3,0,-9],RightLowerLeg:[9,0,0],Chest:[0,-2,-6]}],[1,{LeftUpperLeg:[0,0,8],RightUpperLeg:[0,0,-4],Chest:[0,0,-4]}]],
 backward_to_l:[[0,{LeftUpperLeg:[8,0,0],RightUpperLeg:[-8,0,0],Chest:[5,0,0]}],[.3,{LeftUpperLeg:[5,0,14],LeftLowerLeg:[17,0,0],RightUpperLeg:[-4,0,-6],Chest:[4,-4,-6],LeftForearm:[-12,0,0]}],[.65,{LeftUpperLeg:[0,0,12],RightUpperLeg:[2,0,-10],RightLowerLeg:[8,0,0],Chest:[2,2,-5]}],[1,{LeftUpperLeg:[0,0,8],RightUpperLeg:[0,0,-4],Chest:[0,0,-4]}]],
 // Directional supplementary bracing: restrained, independent joint tracks.
 brace_front:[[0,rest],[.22,{LeftUpperArm:[10,0,8],RightUpperArm:[10,0,-8],LeftForearm:[-36,0,0],RightForearm:[-36,0,0],LeftLowerLeg:[13,0,0],RightLowerLeg:[13,0,0]}],[.56,{LeftForearm:[-24,0,0],RightForearm:[-24,0,0],LeftLowerLeg:[6,0,0],RightLowerLeg:[6,0,0]}],[1,rest]],
 brace_back:[[0,rest],[.24,{LeftUpperArm:[-13,0,11],RightUpperArm:[-13,0,-11],LeftForearm:[-17,0,0],RightForearm:[-17,0,0],LeftUpperLeg:[-7,0,0],RightLowerLeg:[17,0,0]}],[.57,{LeftUpperArm:[-5,0,5],RightUpperArm:[-5,0,-5],LeftUpperLeg:[-3,0,0],RightLowerLeg:[8,0,0]}],[1,rest]],
 brace_side_l:[[0,rest],[.23,{LeftUpperArm:[9,0,14],LeftForearm:[-39,0,0],RightUpperArm:[-6,0,-9],RightLowerLeg:[14,0,0],LeftUpperLeg:[0,0,7]}],[.61,{LeftForearm:[-19,0,0],RightUpperArm:[-3,0,-5],RightLowerLeg:[7,0,0],LeftUpperLeg:[0,0,3]}],[1,rest]],
 stun_settle:[[0,{Chest:[5,0,0],LeftForearm:[-20,0,0],RightForearm:[-20,0,0]}],[.26,{Chest:[3,0,2],Head:[3,5,0],LeftLowerLeg:[11,0,0],LeftForearm:[-28,0,0],RightForearm:[-32,0,0]}],[.65,{Chest:[-2,0,-1],Head:[0,-3,0],LeftForearm:[-40,0,0],RightForearm:[-40,0,0]}],[1,guard]],
 low_health_guard:[[0,{...guard,Chest:[7,0,0],Head:[5,0,0],LeftForearm:[-37,0,0],RightForearm:[-37,0,0]}],[.25,{...guard,Chest:[10,0,1],Head:[6,0,0],LeftForearm:[-33,0,0],RightForearm:[-39,0,0]}],[.5,{...guard,Chest:[7,0,0],Head:[5,0,0],LeftForearm:[-37,0,0],RightForearm:[-37,0,0]}],[.75,{...guard,Chest:[3,0,-1],Head:[3,0,0],LeftForearm:[-41,0,0],RightForearm:[-33,0,0]}],[1,{...guard,Chest:[7,0,0],Head:[5,0,0],LeftForearm:[-37,0,0],RightForearm:[-37,0,0]}]],

 boss_salute:[[0,rest],[.24,{RightUpperArm:[-35,0,-14],RightForearm:[-36,0,0],Head:[-4,-6,0]}],[.52,{RightUpperArm:[-54,0,-18],RightForearm:[-55,0,0],Chest:[-4,5,0],Head:[-7,0,0]}],[.78,{RightUpperArm:[-22,0,-10],RightForearm:[-22,0,0],Chest:[-2,0,0]}],[1,rest]],
 race_finale:[[0,rest],[.22,{LeftUpperArm:[-28,0,18],RightUpperArm:[-28,0,-18],LeftForearm:[-18,0,0],RightForearm:[-18,0,0],Chest:[-3,0,0]}],[.5,{LeftUpperArm:[-43,0,25],RightUpperArm:[-35,0,-24],LeftForearm:[-35,0,0],RightForearm:[-25,0,0],Head:[-8,4,0]}],[.76,{LeftUpperArm:[-16,0,8],RightUpperArm:[-23,0,-12],Head:[0,-4,0]}],[1,rest]],
 survival_nod:[[0,rest],[.23,{Neck:[-5,0,0],Head:[-6,0,0]}],[.5,{Neck:[6,0,0],Head:[9,0,0]}],[.78,{Neck:[-3,0,0],Head:[-4,0,0]}],[1,rest]],
 retry_ready:[[0,rest],[.28,{LeftUpperArm:[-25,0,9],LeftForearm:[-32,0,0],Head:[0,5,0]}],[.55,{LeftUpperArm:[-13,0,10],LeftForearm:[-43,0,0],Head:[-5,0,0]}],[.8,{LeftUpperArm:[-8,0,3],LeftForearm:[-14,0,0],Head:[2,0,0]}],[1,rest]],
 unlock_momentum:[[0,rest],[.2,{Head:[-4,0,-5],Neck:[-4,0,0]}],[.5,{Head:[7,0,4],Neck:[5,0,0]}],[.75,{Head:[-4,0,-3]}],[1,rest]],
 unlock_crowd:[[0,rest],[.23,{Head:[0,-14,0],Neck:[0,-5,0]}],[.5,{Head:[0,15,0],Neck:[0,5,0]}],[.76,{Head:[0,-6,0]}],[1,rest]],
 unlock_finale:[[0,rest],[.2,{Head:[-10,0,0],Neck:[-6,0,0]}],[.48,{Head:[-16,4,0],Neck:[-8,0,0]}],[.78,{Head:[6,0,0],Neck:[3,0,0]}],[1,rest]],
 unlock_stomp:[[0,rest],[.23,{LeftUpperLeg:[-5,0,0],RightUpperLeg:[-5,0,0],LeftLowerLeg:[10,0,0],RightLowerLeg:[10,0,0],Head:[4,0,0]}],[.5,{LeftLowerLeg:[5,0,0],RightLowerLeg:[5,0,0],Head:[9,0,0]}],[.75,{Head:[-3,0,0]}],[1,rest]],
} satisfies Record<string,Source>
export const motionSources = Object.freeze(Object.fromEntries(Object.entries({...motionData,...emoteSources,...signatureSources}).map(([id,keys])=>[id,freezeSource(keys)])))
type Method='authored'|'mirror'|'shared'|'procedural'
type Mode='L'|'O'|'H'|'P'
type Role={readonly source:string;readonly method:Method;readonly mode:Mode}
const role=(source:string,method:Method='authored',mode:Mode='O'):Role=>Object.freeze({source,method,mode})
export const motionRoles:Readonly<Record<string,Role>>=Object.freeze({
 M01:role('guard','authored','L'),M02:role('walk_start'),M03:role('walk_fwd','authored','L'),M04:role('walk_back','authored','L'),M05:role('strafe_l','authored','L'),M06:role('strafe_l','mirror','L'),M07:role('turn_l'),M08:role('turn_l','mirror'),M09:role('walk_stop'),
 A01:role('punch_l'),A02:role('punch_l','mirror'),A03:role('kick_l'),A04:role('kick_l','mirror'),A05:role('headbutt'),A06:role('stomp_l'),A07:role('stomp_l','mirror'),
 H01:role('hit_punch_l'),H02:role('hit_punch_l','mirror'),H03:role('hit_kick_l'),H04:role('hit_kick_l','mirror'),H05:role('hit_headbutt'),H06:role('hit_stomp_l'),H07:role('hit_stomp_l','mirror'),
 K01:role('ko_punch_l'),K02:role('ko_punch_l','mirror'),K03:role('ko_kick_l'),K04:role('ko_kick_l','mirror'),K05:role('ko_headbutt'),K06:role('ko_stomp'),K07:role('ko_stomp','shared'),
 G01:role('grow_arm','procedural','P'),G02:role('grow_arm','procedural','P'),G03:role('grow_leg','procedural','P'),G04:role('grow_leg','procedural','P'),G05:role('grow_neck','procedural','P'),
 S01:role('spawn'),S02:role('guard','shared','H'),S03:role('victory'),S04:role('ko_terminal_hold','procedural','H'),
 M10:role('diagonal_fwd_l','authored','L'),M11:role('diagonal_fwd_l','mirror','L'),M12:role('diagonal_back_l','authored','L'),M13:role('diagonal_back_l','mirror','L'),M14:role('lobby_relax','authored','L'),M15:role('curious_glance'),
 T01:role('link_arm_l_r'),T02:role('link_arm_l_r','mirror'),T03:role('link_arm_foot_l'),T04:role('link_arm_foot_l','mirror'),T05:role('link_foot_arm_l'),T06:role('link_foot_arm_l','mirror'),T07:role('link_foot_l_r'),T08:role('link_foot_l_r','mirror'),T09:role('link_into_head'),T10:role('link_from_head'),
 B01:role('ability_momentum'),B02:role('ability_crowd_breaker'),B03:role('ability_big_finale'),C01:role('combo_two'),C02:role('combo_three'),C03:role('combo_four'),S05:role('boss_entrance'),S06:role('wave_ready'),S07:role('practice_reset'),
 ...Object.fromEntries(Object.entries(emoteRoleSources).map(([id,source])=>[id,role(source)])),
 ...Object.fromEntries(Object.entries(signatureRoleSources).map(([id,source])=>[id,role(source,'authored',['FRK01','FRK14','FRK15'].includes(id)?'L':'O')])),
 M16:role('guard_switch_l'),M17:role('guard_switch_l','mirror'),M18:role('forward_to_l'),M19:role('forward_to_l','mirror'),M20:role('backward_to_l'),M21:role('backward_to_l','mirror'),
 H08:role('brace_front'),H09:role('brace_back'),H10:role('brace_side_l'),H11:role('brace_side_l','mirror'),H12:role('stun_settle'),H13:role('low_health_guard','authored','L'),
 S08:role('boss_salute'),S09:role('race_finale'),S10:role('survival_nod'),S11:role('retry_ready'),
 U01:role('unlock_momentum'),U02:role('unlock_crowd'),U03:role('unlock_finale'),U04:role('unlock_stomp')
})
// The original registry and source archive are immutable historical evidence.
// Approved one-role revisions are explicit active choreography overlays, not
// edits to old source payloads or changes to the role registry.
// Local shoulder-pitch correction for the five reproduced celebration seam failures.
// Preserve timing, elbow articulation, torso, yaw and the archived source keys.
const shoulderPitch = (keys:Source,factor:number):Source => freezeSource(keys.map(([t,pose]):Key=>[t,Object.fromEntries(Object.entries(pose).map(([joint,a])=>[joint,/^(?:Left|Right)UpperArm$/.test(joint)?[a[0]*factor,a[1],a[2]] as const:a]))]))
// Role-specific secondary performance. The existing timing, primary joint
// choreography and frozen authored source remain unchanged.
const withAccents=(keys:Source,accents:Readonly<Record<number,Readonly<Record<string,Angles>>>>):Source=>freezeSource(keys.map(([t,pose]):Key=>[t,{...pose,...accents[t]}]))
export const motionRevisions:Readonly<Record<string,Readonly<{version:string;originalSource:string;keys:Source}>>>=Object.freeze({
 FRK01:Object.freeze({version:'0.0.2.73',originalSource:'frank_bun_guard',keys:withAccents(motionSources.frank_bun_guard,{.22:{LeftHand:[0,0,8],Head:[-3,-9,0]},.5:{RightHand:[0,0,-8],Head:[-3,9,0]},.78:{Head:[1,0,0]}})}),
 FRK14:Object.freeze({version:'0.0.2.74',originalSource:'frank_training_idle',keys:withAccents(motionSources.frank_training_idle,{.22:{LeftHand:[10,0,0],Head:[3,-10,-4]},.5:{RightHand:[10,0,0],Head:[-4,10,4]},.78:{Head:[1,0,0],Chest:[-2,0,0]}})}),
 FRK15:Object.freeze({version:'0.0.2.75',originalSource:'frank_bun_shield',keys:withAccents(motionSources.frank_bun_shield,{.26:{LeftHand:[0,0,9],RightHand:[0,0,-3],Head:[9,-7,0]},.5:{RightHand:[0,0,-9],LeftHand:[0,0,3],Head:[9,7,0]},.78:{Head:[5,0,0]}})}),
 E36:Object.freeze({version:'0.0.2.76',originalSource:'emote_meditation',keys:withAccents(motionSources.emote_meditation,{.22:{LeftHand:[0,-7,0],RightHand:[0,7,0],Head:[-3,0,0]},.45:{LeftHand:[0,-11,0],RightHand:[0,11,0],Head:[9,0,0]},.67:{LeftHand:[0,-11,0],RightHand:[0,11,0],Head:[6,0,0]},.82:{Head:[2,0,0]}})}),
 S09:Object.freeze({version:'0.0.2.52',originalSource:'race_finale',keys:withAccents(motionSources.race_finale,{.22:{LeftHand:[0,0,5]},.5:{LeftHand:[0,0,16],Head:[-8,12,0]},.76:{LeftHand:[0,0,4]}})}),
 S05:Object.freeze({version:'0.0.2.53',originalSource:'boss_entrance',keys:withAccents(motionSources.boss_entrance,{.25:{Head:[-5,-12,0]},.7:{Head:[0,12,0]}})}),
 B03:Object.freeze({version:'0.0.2.54',originalSource:'ability_big_finale',keys:withAccents(motionSources.ability_big_finale,{.18:{LeftHand:[0,0,-12],RightHand:[0,0,12]},.5:{LeftHand:[0,0,15],RightHand:[0,0,-15]},.8:{LeftHand:[0,0,3],RightHand:[0,0,-3]}})}),
 FRK26:Object.freeze({version:'0.0.2.55',originalSource:'frank_overcooked_surprise',keys:withAccents(motionSources.frank_overcooked_surprise,{.16:{LeftHand:[8,0,0],RightHand:[-8,0,0]},.34:{LeftHand:[14,0,0],RightHand:[-14,0,0]},.56:{LeftHand:[-12,0,0],RightHand:[12,0,0]}})}),
 FRK13:Object.freeze({version:'0.0.2.56',originalSource:'frank_grill_captain',keys:withAccents(motionSources.frank_grill_captain,{.18:{RightHand:[0,0,4]},.43:{RightHand:[0,0,16]},.7:{RightHand:[0,0,2]}})}),
 FRK29:Object.freeze({version:'0.0.2.57',originalSource:'frank_picnic_parade',keys:withAccents(motionSources.frank_picnic_parade,{.18:{LeftHand:[0,0,15]},.39:{LeftHand:[0,0,1],RightHand:[0,0,-16]},.59:{LeftHand:[0,0,13],RightHand:[0,0,-1]},.8:{LeftHand:[0,0,2],RightHand:[0,0,-2]}})}),
 FRK30:Object.freeze({version:'0.0.2.58',originalSource:'frank_champion_reflection',keys:withAccents(motionSources.frank_champion_reflection,{.2:{LeftHand:[0,8,0],RightHand:[0,-8,0]},.43:{LeftHand:[0,16,0],RightHand:[0,-16,0]},.68:{LeftHand:[0,-9,0],RightHand:[0,9,0]}})}),
 FRK10:Object.freeze({version:'0.0.2.59',originalSource:'frank_grill_sizzle',keys:withAccents(motionSources.frank_grill_sizzle,{.19:{LeftHand:[-13,0,0],RightHand:[13,0,0]},.36:{LeftHand:[13,0,0],RightHand:[-13,0,0]},.53:{LeftHand:[-13,0,0],RightHand:[13,0,0]},.7:{LeftHand:[13,0,0],RightHand:[-13,0,0]}})}),
 FRK06:Object.freeze({version:'0.0.2.60',originalSource:'frank_glove_check',keys:withAccents(motionSources.frank_glove_check,{.21:{LeftHand:[0,8,0]},.42:{LeftHand:[0,18,0],RightHand:[0,-5,0]},.61:{RightHand:[0,-18,0]},.79:{RightHand:[0,-5,0]}})}),
 E13:Object.freeze({version:'0.0.2.61',originalSource:'emote_robot',keys:withAccents(motionSources.emote_robot,{.22:{LeftHand:[0,0,18]},.38:{LeftHand:[0,0,18]},.52:{RightHand:[0,0,-18]},.7:{RightHand:[0,0,-18]}})}),
 E21:Object.freeze({version:'0.0.2.62',originalSource:'emote_windmill',keys:withAccents(motionSources.emote_windmill,{.2:{LeftHand:[12,0,0],RightHand:[-12,0,0]},.4:{LeftHand:[4,0,0],RightHand:[11,0,0]},.6:{LeftHand:[-12,0,0],RightHand:[12,0,0]},.8:{LeftHand:[10,0,0],RightHand:[-10,0,0]}})}),
 FRK21:Object.freeze({version:'0.0.2.63',originalSource:'frank_condiment_conveyor',keys:withAccents(motionSources.frank_condiment_conveyor,{.2:{LeftHand:[0,-18,0]},.4:{LeftHand:[0,-7,0],RightHand:[0,7,0]},.62:{RightHand:[0,18,0]},.81:{RightHand:[0,4,0]}})}),
 E05:Object.freeze({version:'0.0.2.64',originalSource:'emote_shrug',keys:withAccents(motionSources.emote_shrug,{.26:{LeftHand:[0,-12,0],RightHand:[0,12,0]},.55:{LeftHand:[0,-19,0],RightHand:[0,19,0]},.75:{LeftHand:[0,-5,0],RightHand:[0,5,0]}})}),
 E28:Object.freeze({version:'0.0.2.65',originalSource:'emote_air_highfive',keys:withAccents(motionSources.emote_air_highfive,{.25:{RightHand:[0,0,-7]},.5:{RightHand:[0,0,-18]},.75:{RightHand:[0,0,-6]}})}),
 E06:Object.freeze({version:'0.0.2.66',originalSource:'emote_facepalm',keys:withAccents(motionSources.emote_facepalm,{.23:{RightUpperArm:[-46,20,0],RightForearm:[-55,3,0]},.43:{RightUpperArm:[-78.29946,38.38363,3.76710],RightForearm:[-70.43112,11.37457,2.59221],RightHand:[-.40061,10.04833,-9.60864]},.66:{RightUpperArm:[-57,32,-2],RightForearm:[-67,5,0],RightHand:[0,7,-5]}})}),
 FRK07:Object.freeze({version:'0.0.2.46',originalSource:'frank_bun_hug',keys:withAccents(motionSources.frank_bun_hug,{.65:{Head:[4,0,12],Chest:[-4,0,0]}})}),
 E10:Object.freeze({version:'0.0.2.34',originalSource:'emote_flex',keys:withAccents(motionSources.emote_flex,{.25:{Head:[0,-4,-4]},.47:{Head:[0,8,9]},.67:{Head:[0,-7,-9]}})}),
 E20:Object.freeze({version:'0.0.2.35',originalSource:'emote_drumroll',keys:withAccents(motionSources.emote_drumroll,{.18:{LeftHand:[-12,0,0],RightHand:[12,0,0],Head:[3,0,0]},.32:{LeftHand:[12,0,0],RightHand:[-12,0,0],Head:[-3,0,0]},.46:{LeftHand:[-12,0,0],RightHand:[12,0,0],Head:[3,0,0]},.6:{LeftHand:[12,0,0],RightHand:[-12,0,0],Head:[-3,0,0]},.76:{LeftHand:[-5,0,0],RightHand:[-5,0,0],Head:[5,0,0]}})}),
 E22:Object.freeze({version:'0.0.2.36',originalSource:'emote_box_mime',keys:withAccents(motionSources.emote_box_mime,{.22:{LeftHand:[0,-10,0],RightHand:[0,10,0]},.44:{LeftHand:[0,-16,0],RightHand:[0,16,0],Chest:[-3,0,0]},.66:{LeftHand:[0,-12,0],RightHand:[0,12,0]}})}),
 E30:Object.freeze({version:'0.0.2.37',originalSource:'emote_umbrella',keys:withAccents(motionSources.emote_umbrella,{.21:{LeftHand:[0,0,8]},.45:{LeftHand:[0,0,14],RightForearm:[-18,0,0]},.68:{LeftHand:[0,0,13],RightForearm:[-32,0,0],RightHand:[13,0,0]}})}),
 E33:Object.freeze({version:'0.0.2.38',originalSource:'emote_disco_point',keys:withAccents(motionSources.emote_disco_point,{.18:{Head:[0,-5,-4]},.38:{Head:[-5,-12,-10]},.58:{Head:[-5,12,10]},.76:{Head:[0,-6,-5]}})}),
 E34:Object.freeze({version:'0.0.2.39',originalSource:'emote_air_guitar',keys:withAccents(motionSources.emote_air_guitar,{.2:{LeftHand:[0,0,10],RightHand:[-12,0,0]},.36:{LeftHand:[0,0,12],RightHand:[12,0,0]},.52:{LeftHand:[0,0,10],RightHand:[-12,0,0]},.68:{LeftHand:[0,0,12],RightHand:[12,0,0]}})}),
 FRK08:Object.freeze({version:'0.0.2.40',originalSource:'frank_sauce_dilemma',keys:withAccents(motionSources.frank_sauce_dilemma,{.2:{LeftHand:[0,-16,0]},.39:{LeftHand:[0,-5,0],RightHand:[0,16,0]},.59:{LeftHand:[0,-10,0],RightHand:[0,10,0]},.78:{LeftHand:[0,0,0],RightHand:[0,0,0]}})}),
 FRK11:Object.freeze({version:'0.0.2.41',originalSource:'frank_tiny_trophy',keys:withAccents(motionSources.frank_tiny_trophy,{.22:{LeftHand:[0,0,7]},.46:{LeftHand:[0,0,16]},.68:{LeftHand:[0,0,12],RightHand:[11,0,0]}})}),
 FRK16:Object.freeze({version:'0.0.2.42',originalSource:'frank_mustard_medallion',keys:withAccents(motionSources.frank_mustard_medallion,{.19:{LeftHand:[0,-7,0]},.42:{LeftHand:[0,-15,0],Head:[10,0,0]},.67:{RightHand:[0,0,-13],LeftHand:[0,-4,0]}})}),
 FRK20:Object.freeze({version:'0.0.2.43',originalSource:'frank_hotdog_stretch',keys:withAccents(motionSources.frank_hotdog_stretch,{.22:{LeftHand:[0,0,8],RightHand:[0,0,-8]},.46:{LeftHand:[0,0,13],RightHand:[0,0,-13]},.67:{LeftHand:[0,0,10],RightHand:[0,0,-10]},.83:{LeftHand:[0,0,2],RightHand:[0,0,-2]}})}),
 FRK28:Object.freeze({version:'0.0.2.44',originalSource:'frank_perfect_toast_pose',keys:withAccents(motionSources.frank_perfect_toast_pose,{.2:{LeftHand:[0,0,7]},.47:{LeftHand:[0,0,16]},.68:{LeftHand:[0,0,16]},.84:{LeftHand:[0,0,3],Head:[4,0,0]}})}),
 B02:Object.freeze({version:'0.0.2.45',originalSource:'ability_crowd_breaker',keys:withAccents(motionSources.ability_crowd_breaker,{.24:{LeftHand:[0,0,8],RightHand:[0,0,-8]},.5:{LeftHand:[0,0,16],RightHand:[0,0,-16]},.78:{LeftHand:[0,0,4],RightHand:[0,0,-4]}})}),
 S03:Object.freeze({version:'0.0.2.27',originalSource:'victory',keys:shoulderPitch(motionSources.victory,.69)}),
 E09:Object.freeze({version:'0.0.2.28',originalSource:'emote_cheer',keys:shoulderPitch(motionSources.emote_cheer,.72)}),
 E16:Object.freeze({version:'0.0.2.29',originalSource:'emote_surprise',keys:shoulderPitch(motionSources.emote_surprise,.82)}),
 E24:Object.freeze({version:'0.0.2.30',originalSource:'emote_flourish',keys:shoulderPitch(motionSources.emote_flourish,.9)}),
 FRK03:Object.freeze({version:'0.0.2.31',originalSource:'frank_snack_champion',keys:shoulderPitch(motionSources.frank_snack_champion,.85)}),
 E11:Object.freeze({version:'0.0.2.20',originalSource:'emote_shuffle',keys:freezeSource(motionSources.emote_shuffle.map(([t,pose]):Key=>t===.53?[t,{...pose,LeftUpperLeg:[-14,0,4],LeftLowerLeg:[19,0,0],LeftFoot:[8,0,0]}]:t===.72?[t,{...pose,RightUpperLeg:[-12,0,-4],RightLowerLeg:[17,0,0],RightFoot:[8,0,0]}]:[t,pose]))}),
 E15:Object.freeze({version:'0.0.2.21',originalSource:'emote_toe_tap',keys:freezeSource(motionSources.emote_toe_tap.map(([t,pose]):Key=>[t,Object.fromEntries(Object.entries(pose).filter(([joint])=>!/^Right(?:UpperLeg|LowerLeg|Foot|Toe)$/.test(joint)))]))}),
 E23:Object.freeze({version:'0.0.2.22',originalSource:'emote_march',keys:freezeSource(motionSources.emote_march.map(([t,pose]):Key=>[t,Object.fromEntries(Object.entries(pose).filter(([joint])=>!/^(?:Left|Right)(?:UpperLeg|LowerLeg|Foot|Toe)$/.test(joint)))]))}),
 E27:Object.freeze({version:'0.0.2.23',originalSource:'emote_balance',keys:freezeSource(motionSources.emote_balance.map(([t,pose]):Key=>[t,Object.fromEntries(Object.entries(pose).filter(([joint])=>!/^Left(?:UpperLeg|LowerLeg|Foot|Toe)$/.test(joint)))]))}),
 E32:Object.freeze({version:'0.0.2.24',originalSource:'emote_parade_turn',keys:freezeSource(motionSources.emote_parade_turn.map(([t,pose]):Key=>[t,Object.fromEntries(Object.entries(pose).filter(([joint])=>!/^(?:Left|Right)(?:UpperLeg|LowerLeg|Foot|Toe)$/.test(joint)))]))}),
 FRK22:Object.freeze({version:'0.0.2.25',originalSource:'frank_bun_side_shuffle',keys:freezeSource(motionSources.frank_bun_side_shuffle.map(([t,pose]):Key=>[t,Object.fromEntries(Object.entries(pose).filter(([joint])=>!/^(?:Left|Right)(?:UpperLeg|LowerLeg|Foot|Toe)$/.test(joint)))]))}),
 FRK27:Object.freeze({version:'0.0.2.26',originalSource:'frank_festival_footwork',keys:freezeSource(motionSources.frank_festival_footwork.map(([t,pose]):Key=>[t,Object.fromEntries(Object.entries(pose).filter(([joint])=>!/^(?:Left|Right)(?:UpperLeg|LowerLeg|Foot|Toe)$/.test(joint)))]))})
})
export function motionSourceForRole(id:string):Source{
 const r=Object.hasOwn(motionRoles,id)?motionRoles[id]:undefined
 if(!r)throw new Error('Invalid authored motion request')
 const revised=Object.hasOwn(motionRevisions,id)?motionRevisions[id]:undefined
 if(revised&&revised.originalSource!==r.source)throw new Error('Motion revision source mismatch')
 return revised?.keys??motionSources[r.source]
}
const rad=Math.PI/180
const toQuat=(a:Angles|undefined)=>a?new Quaternion().setFromEuler(new Euler(a[0]*rad,a[1]*rad,a[2]*rad,'XYZ')):new Quaternion()
function mirrored(n:string){return n.startsWith('Left')?'Right'+n.slice(4):n.startsWith('Right')?'Left'+n.slice(5):n}
export type MotionPose=Readonly<Record<string,readonly [number,number,number,number]>>
export function sampleMotion(id:string,phase:number):MotionPose{
 const r=Object.hasOwn(motionRoles,id)?motionRoles[id]:undefined
 if(!r||r.method==='procedural'||!Number.isFinite(phase))throw new Error('Invalid authored motion request')
 const keys=motionSourceForRole(id), t=r.mode==='H'?0:r.mode==='L'?((phase%1)+1)%1:Math.min(1,Math.max(0,phase))
 let index=0
 while(index<keys.length-2&&t>keys[index+1][0])index++
 const [a,p]=keys[index], [b,q]=keys[index+1],u=(t-a)/(b-a)
 // Linear quaternion interpolation in the shortest arc; no dynamic state.
 const out:Record<string,[number,number,number,number]>={}
 const names=new Set(keys.flatMap(k=>Object.keys(k[1])))
 for(const name of names){const v=toQuat(p[name]).slerp(toQuat(q[name]),u).normalize();if(r.method==='mirror'){v.y=-v.y;v.z=-v.z}out[r.method==='mirror'?mirrored(name):name]=[v.x,v.y,v.z,v.w]}
 return out
}

// M18 presentation clock and shoe anchor share the same lateral travel.
export const FORWARD_LEFT_TURN_DISTANCE=.36
// Asymmetric grown legs have a shorter safe cross-step. The timeline and
// actual shoe-anchor solver consume the same travel budget, rather than
// letting a visually shortened step skate across a full-length root path.
export function forwardLeftTurnDistance(levels:readonly number[]){
 const l=Number.isFinite(levels[2])?Math.min(12,Math.max(0,levels[2])):0
 const r=Number.isFinite(levels[3])?Math.min(12,Math.max(0,levels[3])):0
 return FORWARD_LEFT_TURN_DISTANCE*(1-.68*Math.min(1,Math.max(l,r)/2)*Math.min(1,Math.abs(l-r)/2))
}
export type TurnExit=Readonly<{phase:number;weight:number;from?:GaitSource;right?:true;back?:true}>
export type GaitSource=Readonly<{priorTurnExit?:TurnExit;id:string;phase:number;amount:number;pose:MotionPose;startDirection?:NonNullable<MotionSnapshot['direction']>;startExit?:Readonly<{phase:number;weight:number;direction:NonNullable<MotionSnapshot['direction']>}>;walkExit?:Readonly<{phase:number;weight:number;lateral?:true;diagonal?:true;diagonalRight?:true;diagonalBackLeft?:true;diagonalBackRight?:true}>}>
export type StopSource=GaitSource & Readonly<{turnFrom?:GaitSource}>
// Presentation-only seam calibration follows the same fixed-time blend
// as the authored pose. This prevents an interrupted gesture from snapping
// back to its unprotected shoulder angle.
export const batch02ClearanceRole=(id:string)=>['A01','A02','B03','E05','E06','E13','E21','E28','FRK04','FRK06','FRK10','FRK26','K01','K05','S05','S09'].includes(id)
export const batch03ClearanceRole=(id:string)=>['G01','G02','G03','G04','G05','M01','FRK18','K02','K03','K04','K06','K07','S04','A03','A04','A05'].includes(id)
export const batch04ClearanceRole=(id:string)=>['A06', 'A07', 'H01', 'H02', 'H03', 'H04', 'H05', 'H06', 'H07', 'H08', 'H09', 'H10', 'H11', 'H12', 'H13', 'M16', 'M17', 'S01'].includes(id)
export const batch05ClearanceRole=(id:string)=>['T01', 'T02', 'T03', 'T04', 'T05', 'T06', 'T07', 'T08', 'T09', 'T10', 'B01', 'C01', 'C02', 'C03', 'S06', 'S07', 'S08', 'S10', 'S11', 'U01'].includes(id)
export const batch06ClearanceRole=(id:string)=>['U02', 'U03', 'U04', 'M14', 'M15', 'E01', 'E02', 'E03', 'E07', 'E12', 'E14', 'E17', 'E18', 'E19', 'E25', 'E26', 'E31', 'E35', 'FRK05', 'FRK09'].includes(id)
export const batch07ClearanceRole=(id:string)=>['FRK12', 'FRK23', 'FRK24', 'FRK25'].includes(id)
export const clearanceRole=(id:string)=>batch02ClearanceRole(id)||batch03ClearanceRole(id)||batch04ClearanceRole(id)||batch05ClearanceRole(id)||batch06ClearanceRole(id)||batch07ClearanceRole(id)
export type ClearanceExit=Readonly<{id:string;phase:number;weight:number}>
export type ShoulderGuard=Readonly<{growth:number;neck:number;left:number}>
export function motionShoulderGuard(s:MotionSelection):ShoulderGuard {
 const target=s.id==='E06'?{growth:.62,neck:.07,left:0}:s.id==='A02'?{growth:.70,neck:0,left:0}:s.id==='E28'?{growth:.62,neck:0,left:0}:s.id==='FRK06'?{growth:.35,neck:0,left:.55}:s.id==='FRK13'?{growth:.35,neck:0,left:0}:['S08','E01','E02','FRK12','FRK23','FRK24'].includes(s.id)?{growth:.68,neck:0,left:0}:{growth:0,neck:0,left:0}
 if(!s.blend||s.blend.weight>=1||(/^A0[1-7]$/.test(s.id)&&s.phase>=.5))return target
 const w=Math.max(0,Math.min(1,s.blend.weight)),from=s.blend.shoulderGuard??{growth:0,neck:0,left:0}
 return {growth:from.growth*(1-w)+target.growth*w,neck:from.neck*(1-w)+target.neck*w,left:from.left*(1-w)+target.left*w}
}
export type GrowthCue=Readonly<{id:'G01'|'G02'|'G03'|'G04'|'G05';part:number;from:number;to:number;phase:number}>
export const growthRoleIds=['G01','G02','G03','G04','G05'] as const
export const growthPart=(id:string)=>growthRoleIds.findIndex(x=>x===id)
export type MotionSelection=Readonly<{id:string;phase:number;growth?:GrowthCue;holdSource?:string;turnFrom?:GaitSource;turnExit?:TurnExit;stationaryExit?:Readonly<{phase:number;weight:number;right?:true}>;weighInExit?:Readonly<{phase:number;weight:number}>;marchExit?:Readonly<{phase:number;weight:number}>;balanceExit?:Readonly<{phase:number;weight:number}>;paradeExit?:Readonly<{phase:number;weight:number}>;shuffleExit?:Readonly<{phase:number;weight:number}>;festivalExit?:Readonly<{phase:number;weight:number}>;walkAmount?:number;stopDirection?:NonNullable<MotionSnapshot['direction']>;stopFrom?:StopSource;stopExit?:Readonly<{phase:number;weight:number;direction:NonNullable<MotionSnapshot['direction']>;from?:StopSource}>;startDirection?:NonNullable<MotionSnapshot['direction']>;startExit?:Readonly<{phase:number;weight:number;direction:NonNullable<MotionSnapshot['direction']>}>;walkExit?:Readonly<{phase:number;weight:number;lateral?:true;diagonal?:true;diagonalRight?:true;diagonalBackLeft?:true;diagonalBackRight?:true}>;clapExit?:Readonly<{phase:number;weight:number}>;applauseExit?:Readonly<{phase:number;weight:number}>;gestureExit?:Readonly<{id:'E04'|'FRK19'|'FRK07'|'FRK17'|'FRK09'|'FRK12';phase:number;weight:number}>;clearanceExit?:ClearanceExit;overlay?:Readonly<{id:string;phase:number}>;blend?:Readonly<{from:MotionPose;weight:number;shoulderGuard?:ShoulderGuard}>}>
export type MotionSnapshot=Readonly<{
 facing:number;walk:number;moving:boolean;time:number;ready?:boolean;win?:boolean;
 direction?:'left'|'right'|'forward'|'back'|'forwardLeft'|'forwardRight'|'backLeft'|'backRight';
 lobby?:boolean;curiousPhase?:number;
 attacks:readonly {part:number;stomp:boolean;windup:number;elapsed:number;landed:boolean}[];
 death:null|{part:number;stomp:boolean;age:number;duration:number};
 hit?:{part:number;stomp:boolean;phase:number};
 transition?:{kind:'start'|'stop'|'turnLeft'|'turnRight'|'spawn'|'boss'|'wave'|'practice'|'guardLeft'|'guardRight'|'forwardToLeft'|'forwardToRight'|'backToLeft'|'backToRight'|'settled';phase:number}
}>
const unit=(n:number)=>Number.isFinite(n)?Math.max(0,Math.min(1,n)):0
const partRole=(prefix:string,part:number,stomp:boolean)=>{
 if(!Number.isInteger(part)||part<0||part>4)throw new Error('Invalid motion limb')
 return prefix+'0'+(stomp&&part===2?6:stomp&&part===3?7:part+1)
}
/** No game writes, timer creation, event emission or hit authority. The caller
 * supplies fixed simulation observations; render cadence cannot select an attack. */
export function selectMotion(s:MotionSnapshot):MotionSelection{
 if(s.death){const id=partRole('K',s.death.part,s.death.stomp),phase=unit(s.death.age/Math.max(.01,s.death.duration));return phase>=1?{id:'S04',phase:1,holdSource:id}:{id,phase}}
 const a=s.attacks[0]
 if(a){const phase=a.landed?.5+.5*unit((a.elapsed-a.windup)/(a.part<2?14/60:23/60)):.5*unit(a.elapsed/Math.max(.01,a.windup));return {id:partRole('A',a.part,a.stomp),phase}}
 if(s.hit&&s.hit.phase>=0&&s.hit.phase<1)return {id:partRole('H',s.hit.part,s.hit.stomp),phase:unit(s.hit.phase)}
 if(s.win)return {id:'S03',phase:unit(s.time/1.2)}
 if(s.ready)return {id:'S02',phase:0}
 if(s.lobby)return {id:'M14',phase:Number.isFinite(s.time)?s.time/2:0}
 if(s.transition&&s.transition.kind!=='settled'&&s.transition.phase>=0&&s.transition.phase<1){const id={start:'M02',stop:'M09',turnLeft:'M07',turnRight:'M08',spawn:'S01',boss:'S05',wave:'S06',practice:'S07',guardLeft:'M16',guardRight:'M17',forwardToLeft:'M18',forwardToRight:'M19',backToLeft:'M20',backToRight:'M21'}[s.transition.kind];return {id,phase:unit(s.transition.phase)}}
 if(s.moving){const id={forward:'M03',back:'M04',left:'M05',right:'M06',forwardLeft:'M10',forwardRight:'M11',backLeft:'M12',backRight:'M13'}[s.direction??'forward'];return {id,phase:Number.isFinite(s.walk)?s.walk/(2*Math.PI):0}}
 if(s.curiousPhase!==undefined&&s.curiousPhase>=0&&s.curiousPhase<1)return {id:'M15',phase:s.curiousPhase}
 return {id:'M01',phase:Number.isFinite(s.time)?s.time/1.5:0}
}
