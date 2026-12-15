import { ForbiddenException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { catalog } from "./catalog";
export const roles=["ADMIN","EMPLOYEE","COORDINATOR","LEADER","CHAIRMAN","CHAIR_ASSISTANT"];
export type DB=Prisma.TransactionClient;
export const accessFields={email:true,id:true,role:true,department:true,scopeId:true,revision:true,verified:true,locked:true,grants:true,overrides:true} as const;
type Profile=Prisma.AccountGetPayload<{select:typeof accessFields}>;
export const options=(r:typeof catalog[number],role:string)=>{
  const i=roles.indexOf(role);
  if(i<0||!r.only.includes(String(i)))return [];
  if(role==="ADMIN"&&r.key.startsWith("coord."))return ["L"];
  return [...r.choices].filter(c=>{
    if(c==="L"||c==="U")return role==="COORDINATOR"||role==="CHAIR_ASSISTANT";
    if(c==="D")return i===3||i===0||i===4;
    if(c==="A")return i===0||i===4||i===2&&r.key.startsWith("rooms.");
    return true;
  });
};
export const fullAdminEmail="admin@miza.vn";
// Explicit list so new functions require separate review.
const fullAdminRights:Record<string,string>={
  "admin.users": "Y",
  "admin.assign": "Y",
  "admin.lock": "Y",
  "admin.password": "Y",
  "admin.units": "Y",
  "admin.jobs": "Y",
  "admin.audit": "Y",
  "work.read": "P",
  "work.create": "P",
  "work.edit": "P",
  "work.remove": "P",
  "work.complete": "P",
  "work.convert": "P",
  "work.busy": "B",
  "work.detail": "A",
  "rooms.read": "Y",
  "rooms.book": "P",
  "rooms.manage": "A",
  "rooms.link": "A",
  "meeting.read": "A",
  "meeting.create": "Y",
  "meeting.request": "Y",
  "meeting.edit": "O",
  "meeting.cancel": "O",
  "meeting.host": "O",
  "meeting.invite": "O",
  "meeting.link": "O",
  "meeting.resend": "O",
  "meeting.mandatory": "Y",
  "coord.queue": "A",
  "coord.approve": "A",
  "coord.reject": "A",
  "coord.return": "A",
  "coord.move": "A",
  "coord.conflict": "A",
  "coord.log": "A",
  "priority.proxy": "U",
  "priority.keep": "A",
  "priority.cancel": "A",
  "attendance.reply": "I",
  "attendance.join": "I",
  "attendance.self": "I",
  "attendance.invite": "H",
  "attendance.mark": "H",
  "attendance.add": "H",
  "attendance.close": "H",
  "attendance.correct": "H",
  "attendance.occurred": "H",
  "notice.read": "P",
  "notice.history": "R",
  "notice.retry": "O",
  "report.work": "A",
  "report.meet": "A",
  "report.attend": "A",
  "report.csv": "F",
  "report.print": "F"
};
export function resolve(a:Profile){
  const fullAdmin=a.email?.toLowerCase()===fullAdminEmail&&a.role==="ADMIN"&&a.verified&&!a.locked;
  if(fullAdmin)return {fullAdmin,role:a.role,id:a.id,scope:a.department,
    grants:["PERSONAL","PROXY"],
    rights:{...fullAdminRights}};
  const index=roles.indexOf(a.role);
  const grants=a.grants.map(g=>g.permission);
  const rights:Record<string,string>={};
  for(const r of catalog){
    const val=a.overrides.find(x=>x.code===r.key)?.level??r.defaults[index];
    if(options(r,a.role).includes(val))rights[r.key]=val;
  }
  // Keep access for accounts with more than one legacy operational assignment.
  if(a.role==="ADMIN"&&grants.some(g=>["PROXY","DIRECT_CHAIR"].includes(g))){

    if(grants.includes("DIRECT_CHAIR"))rights["priority.direct"]="Y";
    if(grants.includes("PROXY"))rights["priority.proxy"]="U";
    if(grants.includes("PROXY")||grants.includes("DIRECT_CHAIR"))for(const key of ["priority.keep","priority.cancel"])rights[key]="U";
  }
  if(!rights["work.read"])for(const k of Object.keys(rights))if(k.startsWith("work."))delete rights[k];
  if(!rights["rooms.read"])for(const k of Object.keys(rights))if(k.startsWith("rooms."))delete rights[k];
  if(!rights["meeting.read"])for(const k of Object.keys(rights))if(k.startsWith("meeting.")||k.startsWith("attendance."))delete rights[k];
  if(a.role==="ADMIN"&&!grants.some(k=>["PROXY","DIRECT_CHAIR"].includes(k)))delete rights["coord.queue"];
  if(!rights["coord.queue"])for(const k of Object.keys(rights))if(k.startsWith("coord."))delete rights[k];
  return {fullAdmin,role:a.role,rights,grants,scope:a.scopeId||a.department,id:a.id};
}
export type Policy=ReturnType<typeof resolve>;
export async function policy(db:DB,id:string,...keys:string[]){
  const a=await db.account.findFirst({where:{id,locked:false,verified:true},select:accessFields});
  if(!a)throw new ForbiddenException("Tài khoản không khả dụng.");
  const p=resolve(a);requireKeys(p,...keys);return p;
}
export function requireKeys(p:Policy,...keys:string[]){
  for(const k of keys)if(!p.rights[k])throw new ForbiddenException("Không được cấp quyền · "+(catalog.find(r=>r.key===k)?.label||k));
}
export async function units(db:DB,p:Policy){
  const rows=await db.unit.findMany({where:{active:true},select:{id:true,parentId:true}});
  if(!rows.some(u=>u.id===p.scope))return [];
  const ids=new Set([p.scope]);
  for(let n=0;n<5;n++)for(const u of rows)if(u.parentId&&ids.has(u.parentId))ids.add(u.id);
  return [...ids];
}
export async function covers(db:DB,p:Policy,key:string,target:string){
  const level=p.rights[key];
  if(!level)return false;
  if(target===p.id||level==="A")return true;
  if(level!=="D")return false;
  return !!await db.account.count({where:{id:target,department:{in:await units(db,p)}}});
}
