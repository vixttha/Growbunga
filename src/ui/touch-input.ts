type Role = 'move' | 'aim' | number
const limb = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n < 5
const pointer = (n: unknown): n is number => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0
const MAX_TOUCH = 16
const physical = new Map([['key:KeyJ',0],['key:KeyK',1],['key:KeyQ',2],['key:KeyE',3],['key:Space',4],['mouse:0',0],['mouse:2',1]])
export class TouchInput {
  private pointers = new Map<number, Role>()
  private _vector: [number,number] = [0,0]
  get vector() { return this._vector }
  get attacks() { return new Set([...this.pointers.values()].filter((r):r is number=>typeof r==='number')) }
  ids() { return this.pointers.keys() }
  role(id: number) { return this.pointers.get(id) }
  start(id: number, role: Role) {
    if (!pointer(id) || this.pointers.size >= MAX_TOUCH || (role !== 'move' && role !== 'aim' && !limb(role))) return false
    if (this.pointers.has(id) || (typeof role==='string' && [...this.pointers.values()].includes(role))) return false
    if (typeof role==='number' && (!Number.isInteger(role)||role<0||role>4)) return false
    this.pointers.set(id,role);return true
  }
  move(id: number,x: number,z: number) {
    if (this.role(id)!=='move' || !Number.isFinite(x) || !Number.isFinite(z)) return
    const n=Math.max(1,Math.hypot(x,z))
    this._vector=Math.hypot(x,z)<.12?[0,0]:[x/n,z/n]
  }
  release(id: number) {
    if(this.role(id)==='move')this._vector=[0,0]
    this.pointers.delete(id)
  }
  clear() { this.pointers.clear(); this._vector=[0,0] }
}

/** A move remains held until its last physical source releases; preserve input activation order. */
export class AttackInputs {
  private owners = new Map<string, number>()
  private order = new Map<number,number>()
  press(source:string, part:number) {
    if(typeof source !== 'string' || this.owners.has(source) || !limb(part)) return false
    if(source.startsWith('touch:')) {
      const id = Number(source.slice(6))
      if (!pointer(id) || source !== `touch:${id}` || [...this.owners.keys()].filter(x=>x.startsWith('touch:')).length >= MAX_TOUCH) return false
    } else if(physical.get(source) !== part) return false
    this.owners.set(source,part)
    const count = this.order.get(part)??0
    this.order.set(part,count+1)
    return count===0
  }
  release(source:string) {
    const part=this.owners.get(source)
    if(part===undefined)return
    this.owners.delete(source)
    const count=this.order.get(part)??0
    if(count<=1)this.order.delete(part)
    else this.order.set(part,count-1)
  }
  parts(){return this.order.keys()}
  clear(){this.owners.clear();this.order.clear()}
}
