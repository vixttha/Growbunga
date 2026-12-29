/** A06: original Frank-only pose trajectories. Rest-relative actor-space
 * angles; no damage, translation, scale, physics, or gameplay events. */
import type {MotionSelection} from './motion-foundation.ts'
export type MotionProfile='frank'|'shared'
type D=readonly [number,number,number]
type Clip=readonly (readonly [number,Readonly<Record<string,D>>])[]
const n={} as const
const guard={LeftUpperArm:[-4,0,13],RightUpperArm:[-4,0,-13],LeftForearm:[-43,0,0],RightForearm:[-43,0,0],Chest:[-3,0,0]} as const
export const signatureSources={
 frank_bun_guard:[[0,guard],[.22,{...guard,LeftForearm:[-51,0,0],Chest:[-6,3,0],Head:[0,-5,0]}],[.5,{...guard,RightForearm:[-51,0,0],Chest:[-3,-3,0],Head:[0,5,0]}],[.78,{...guard,LeftForearm:[-40,0,0],RightForearm:[-47,0,0]}],[1,guard]],
 frank_weigh_in:[[0,n],[.25,{LeftUpperLeg:[-12,0,3],LeftLowerLeg:[17,0,0],RightUpperArm:[-22,0,-10],RightForearm:[-38,0,0],Head:[-5,0,0]}],[.48,{RightUpperLeg:[-12,0,-3],RightLowerLeg:[17,0,0],LeftUpperArm:[-22,0,10],LeftForearm:[-38,0,0],Chest:[0,4,0]}],[.72,{LeftUpperArm:[-27,0,17],RightUpperArm:[-27,0,-17],LeftForearm:[-35,0,0],RightForearm:[-35,0,0],Chest:[-6,0,0]}],[1,n]],
 frank_snack_champion:[[0,n],[.2,{LeftUpperArm:[-28,0,28],RightUpperArm:[-38,0,-20],LeftForearm:[-47,0,0],RightForearm:[-53,0,0]}],[.46,{LeftUpperArm:[-59,0,20],RightUpperArm:[-45,0,-29],LeftForearm:[-36,0,0],RightForearm:[-58,0,0],Chest:[-8,4,0],Head:[-8,0,0]}],[.7,{LeftUpperArm:[-48,0,23],RightUpperArm:[-58,0,-18],LeftForearm:[-58,0,0],RightForearm:[-34,0,0],Chest:[-6,-4,0]}],[1,n]],
 frank_toasted_tumble:[[0,n],[.22,{Chest:[-15,0,8],Head:[-10,0,0],LeftUpperArm:[-16,0,23],RightUpperArm:[-22,0,-18]}],[.52,{Chest:[7,0,-10],Head:[8,0,5],LeftForearm:[-33,0,0],RightForearm:[-26,0,0],LeftLowerLeg:[22,0,0],RightLowerLeg:[16,0,0]}],[.78,{Chest:[12,0,-5],Head:[10,0,0],LeftUpperArm:[8,0,20],RightUpperArm:[6,0,-18],LeftLowerLeg:[20,0,0],RightLowerLeg:[24,0,0]}],[1,{Chest:[9,0,-4],Head:[12,0,5],LeftUpperArm:[8,0,15],RightUpperArm:[10,0,-15],LeftForearm:[-15,0,0],RightForearm:[-19,0,0]}]],
 frank_mustard_mix:[[0,n],[.18,{RightUpperArm:[-37,0,-15],RightForearm:[-58,0,0],LeftUpperArm:[-17,0,14],LeftForearm:[-38,0,0],Head:[5,8,0]}],[.36,{RightUpperArm:[-26,10,-18],RightForearm:[-60,0,16],LeftForearm:[-30,0,0]}],[.54,{RightUpperArm:[-24,-8,-18],RightForearm:[-45,0,-10],Head:[6,-8,0]}],[.72,{RightUpperArm:[-26,10,-18],RightForearm:[-62,0,15],LeftForearm:[-39,0,0]}],[1,n]],
 frank_glove_check:[[0,n],[.21,{LeftUpperArm:[-33,-5,13],LeftForearm:[-61,0,0],Head:[8,-10,0]}],[.42,{LeftUpperArm:[-38,-10,14],LeftForearm:[-71,0,8],RightUpperArm:[-25,7,-12],RightForearm:[-39,0,0],Head:[12,-8,0]}],[.61,{RightUpperArm:[-39,5,-13],RightForearm:[-71,0,-8],Head:[12,10,0]}],[.79,{RightUpperArm:[-26,0,-16],RightForearm:[-44,0,0]}],[1,n]],
 frank_bun_hug:[[0,n],[.2,{LeftUpperArm:[-23,-8,22],RightUpperArm:[-23,8,-22],LeftForearm:[-39,0,0],RightForearm:[-39,0,0]}],[.46,{LeftUpperArm:[-34,-19,11],RightUpperArm:[-34,19,-11],LeftForearm:[-56,0,0],RightForearm:[-56,0,0],Chest:[5,0,0],Head:[8,0,0]}],[.65,{LeftUpperArm:[-30,-13,13],RightUpperArm:[-30,13,-13],LeftForearm:[-54,0,0],RightForearm:[-54,0,0],Head:[4,0,5]}],[1,n]],
 frank_sauce_dilemma:[[0,n],[.2,{LeftUpperArm:[-29,0,22],LeftForearm:[-53,0,0],Head:[0,-16,-5]}],[.39,{LeftUpperArm:[-24,0,18],LeftForearm:[-40,0,0],RightUpperArm:[-30,0,-23],RightForearm:[-54,0,0],Head:[0,17,5]}],[.59,{LeftUpperArm:[-34,0,27],RightUpperArm:[-34,0,-27],LeftForearm:[-52,0,0],RightForearm:[-52,0,0],Head:[-8,0,0]}],[.78,{LeftUpperArm:[-13,0,15],RightUpperArm:[-14,0,-15],Head:[6,-5,0]}],[1,n]],
 frank_sneaker_inspection:[[0,n],[.22,{Chest:[13,0,0],Head:[13,0,-4],RightUpperLeg:[-9,0,-4],RightLowerLeg:[14,0,0],RightFoot:[-9,0,0],LeftForearm:[-17,0,0]}],[.46,{Chest:[15,0,0],Head:[16,0,-6],RightUpperLeg:[-14,0,-5],RightLowerLeg:[20,0,0],RightFoot:[-10,0,0],LeftUpperArm:[-12,0,9],LeftForearm:[-24,0,0]}],[.69,{Chest:[9,0,0],Head:[10,0,2],RightUpperLeg:[-6,0,-3],RightLowerLeg:[9,0,0]}],[1,n]],
 frank_grill_sizzle:[[0,n],[.19,{LeftUpperArm:[-16,0,23],RightUpperArm:[-19,0,-21],LeftForearm:[-21,0,0],RightForearm:[-40,0,0],Chest:[0,4,3]}],[.36,{LeftUpperArm:[-22,0,20],RightUpperArm:[-13,0,-25],LeftForearm:[-42,0,0],RightForearm:[-20,0,0],Chest:[0,-5,-3]}],[.53,{LeftUpperArm:[-12,0,25],RightUpperArm:[-22,0,-20],LeftForearm:[-19,0,0],RightForearm:[-43,0,0],Chest:[0,5,3]}],[.7,{LeftUpperArm:[-22,0,20],RightUpperArm:[-13,0,-24],LeftForearm:[-42,0,0],RightForearm:[-20,0,0],Chest:[0,-5,-3]}],[1,n]],
 frank_tiny_trophy:[[0,n],[.22,{LeftUpperArm:[-37,0,15],LeftForearm:[-48,0,0],RightUpperArm:[-10,0,-15],RightForearm:[-20,0,0]}],[.46,{LeftUpperArm:[-61,0,23],LeftForearm:[-67,0,0],RightUpperArm:[-14,0,-25],RightForearm:[-32,0,0],Chest:[-8,6,0],Head:[-5,-8,0]}],[.68,{LeftUpperArm:[-50,0,17],LeftForearm:[-51,0,0],RightUpperArm:[-21,0,-24],RightForearm:[-42,0,0],Head:[0,9,0]}],[1,n]],
 frank_snack_break:[[0,n],[.2,{RightUpperArm:[-34,13,-8],RightForearm:[-62,0,0],LeftUpperArm:[-16,0,12],LeftForearm:[-35,0,0]}],[.38,{RightUpperArm:[-44,26,-5],RightForearm:[-76,0,0],Head:[9,0,0],Chest:[4,0,0]}],[.55,{RightUpperArm:[-31,4,-12],RightForearm:[-47,0,0],Head:[-4,0,0]}],[.75,{RightUpperArm:[-44,25,-5],RightForearm:[-72,0,0],Head:[9,0,0]}],[1,n]],
 // A13: character-specific contextual presentations; no simulation changes.
 frank_grill_captain:[[0,n],[.18,{LeftUpperArm:[-18,0,19],RightUpperArm:[-28,0,-15],LeftForearm:[-27,0,0],RightForearm:[-54,0,0],Chest:[-4,0,0]}],[.43,{RightUpperArm:[-48,0,-20],RightForearm:[-53,0,-8],LeftUpperArm:[-20,0,20],LeftForearm:[-25,0,0],Head:[-8,-4,0],Chest:[-7,-4,0]}],[.7,{RightUpperArm:[-32,0,-21],RightForearm:[-42,0,0],LeftUpperArm:[-22,0,15],LeftForearm:[-38,0,0],Chest:[-3,3,0],Head:[0,5,0]}],[1,guard]],
 frank_training_idle:[[0,guard],[.22,{...guard,LeftUpperArm:[-9,0,16],LeftForearm:[-48,0,0],Chest:[-5,4,0],Head:[4,-7,0]}],[.5,{...guard,RightUpperArm:[-11,0,-17],RightForearm:[-49,0,0],Chest:[-6,-5,0],Head:[-3,6,0]}],[.78,{...guard,LeftForearm:[-39,0,0],RightForearm:[-39,0,0],Head:[2,0,0]}],[1,guard]],
 frank_bun_shield:[[0,{...guard,LeftForearm:[-52,0,0],RightForearm:[-52,0,0],Chest:[5,0,0]}],[.26,{LeftUpperArm:[-28,-4,17],RightUpperArm:[-19,4,-15],LeftForearm:[-60,0,0],RightForearm:[-56,0,0],Chest:[8,3,0],Head:[5,-6,0]}],[.5,{LeftUpperArm:[-19,-4,15],RightUpperArm:[-28,4,-17],LeftForearm:[-56,0,0],RightForearm:[-60,0,0],Chest:[8,-3,0],Head:[5,6,0]}],[.78,{...guard,LeftForearm:[-54,0,0],RightForearm:[-54,0,0],Chest:[6,0,0],Head:[4,0,0]}],[1,{...guard,LeftForearm:[-52,0,0],RightForearm:[-52,0,0],Chest:[5,0,0]}]],
 frank_mustard_medallion:[[0,n],[.19,{LeftUpperArm:[-27,0,22],RightUpperArm:[-36,0,-18],LeftForearm:[-48,0,0],RightForearm:[-49,0,0]}],[.42,{LeftUpperArm:[-42,-9,18],LeftForearm:[-58,0,0],RightUpperArm:[-33,9,-17],RightForearm:[-65,0,0],Chest:[-4,0,0],Head:[7,0,0]}],[.67,{LeftUpperArm:[-31,0,20],RightUpperArm:[-49,0,-23],LeftForearm:[-46,0,0],RightForearm:[-52,0,0],Chest:[-5,-5,0],Head:[-5,-5,0]}],[1,n]],

} as const satisfies Record<string,Clip>
export const signatureRoleSources={
 FRK01:'frank_bun_guard',FRK02:'frank_weigh_in',FRK03:'frank_snack_champion',FRK04:'frank_toasted_tumble',
 FRK05:'frank_mustard_mix',FRK06:'frank_glove_check',FRK07:'frank_bun_hug',FRK08:'frank_sauce_dilemma',
 FRK09:'frank_sneaker_inspection',FRK10:'frank_grill_sizzle',FRK11:'frank_tiny_trophy',FRK12:'frank_snack_break',
 FRK13:'frank_grill_captain',FRK14:'frank_training_idle',FRK15:'frank_bun_shield',FRK16:'frank_mustard_medallion'
} as const
const contextRoles:Readonly<Record<string,string>>=Object.freeze({M01:'FRK01',S01:'FRK02',S03:'FRK03',K05:'FRK04'})
export const isSignatureRole=(id:string|undefined)=>!!id&&Object.hasOwn(signatureRoleSources,id)
export const isSignatureEmote=(id:string)=>isSignatureRole(id)&&!Object.values(contextRoles).includes(id)&&!['FRK13','FRK14','FRK15','FRK16'].includes(id)
export function selectSignatureMotion(s:MotionSelection,profile:MotionProfile|undefined,enabled:boolean):MotionSelection{
 if(profile!=='frank'||!enabled)return s
 if(s.id==='S04'&&s.holdSource==='K05')return {...s,holdSource:'FRK04'}
 return Object.hasOwn(contextRoles,s.id)?{...s,id:contextRoles[s.id]}:s
}
export function requireMotionProfile(s:MotionSelection,profile:MotionProfile|undefined){
 if(profile!=='frank'&&(isSignatureRole(s.id)||isSignatureRole(s.holdSource)||isSignatureRole(s.overlay?.id)))throw new Error('Frank signature role requires qualified Frank motion profile')
}
