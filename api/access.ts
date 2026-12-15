import {Body,Controller,Get,Post,Param,Req,BadRequestException,ForbiddenException,ConflictException} from "@nestjs/common";
import {ApiCookieAuth,ApiProperty,ApiTags} from "@nestjs/swagger";
import {IsString,Matches,MaxLength,IsIn,IsInt,Min,IsObject,IsArray,ArrayUnique} from "class-validator";
import type {Request} from "express";
import {AdminService} from "./admin";
import {AuthService} from "./auth";
import {catalog} from "./catalog";
import {policy,resolve,roles,accessFields,options,DB} from "./policy";
import {activeUnits} from "./organization";

const routes=["CHAIR","CEO","COORDINATE"];
class Input{
  @ApiProperty({enum:roles}) @IsIn(roles) role!:string;
  @ApiProperty() @IsString() scope!:string;
  @ApiProperty() @IsInt() @Min(0) revision!:number;
  @ApiProperty() @IsString() @Matches(/\S/) @MaxLength(500) reason!:string;
  @ApiProperty({type:[String]}) @IsArray() @ArrayUnique() @IsIn(routes,{each:true}) routes!:string[];
  @ApiProperty({type:Object}) @IsObject() rights!:Record<string,string>;
}
const snapshot=(a:Parameters<typeof resolve>[0])=>({
  fullAdmin:resolve(a).fullAdmin,role:a.role,scope:a.scopeId||"",routes:a.grants.map(g=>g.permission).filter(k=>routes.includes(k)),
  rights:Object.fromEntries(a.overrides.map(o=>[o.code,o.level] as const)),
  grants:resolve(a).grants,effective:resolve(a).rights
});
async function check(db:DB,actor:string){
  const p=await policy(db,actor,"admin.assign");
  if(p.role!=="ADMIN")throw new ForbiddenException();
  return p;
}
@ApiTags("Phân quyền")
@ApiCookieAuth("access")
@Controller("admin/access")
export class AccessController{
 constructor(private auth:AuthService,private admin:AdminService){}
 @Get() async catalog(@Req() r:Request){
   await check(this.admin.db,await this.auth.current(r));
   return {roles,catalog:catalog.map(c=>({...c,levels:roles.map(role=>options(c,role))}))};
 }
 @Get(":id") async profile(@Req() r:Request,@Param("id") id:string){
   const db=this.admin.db;
   const p=await check(db,await this.auth.current(r));
   const a=await db.account.findUniqueOrThrow({where:{id},select:accessFields});
   const logs=p.rights["admin.audit"]?await db.accessChange.findMany({where:{accountId:id},orderBy:{at:"desc"},take:50}):[];
   const names=await db.person.findMany({where:{id:{in:logs.map(l=>l.actorId)}}});
   return {...snapshot(a),revision:a.revision,history:logs.map(l=>({...l,actor:names.find(n=>n.id===l.actorId)?.name||l.actorId}))};
 }
 @Post(":id") async update(@Req() r:Request,@Param("id") id:string,@Body() b:Input){
   const actor=await this.auth.current(r);
   if(actor===id)throw new ForbiddenException("Không thể tự sửa quyền.");
   return this.admin.write(actor,async tx=>{
     await check(tx,actor);
     const old=await tx.account.findUniqueOrThrow({where:{id},select:accessFields});
     if(resolve(old).fullAdmin&&b.role==="ADMIN")throw new ForbiddenException("Quyền toàn hệ thống được áp dụng cố định khi tài khoản giữ vai trò Admin.");
     if(!old.verified)throw new BadRequestException("Tài khoản chưa xác thực.");
     if(old.revision!==b.revision)throw new ConflictException("Dữ liệu đã thay đổi. Tải lại trước khi lưu.");
     const invalid=()=>new BadRequestException("Quyền hoặc phạm vi không phù hợp với vai trò.");
     if(b.scope&&(!["LEADER","ADMIN"].includes(b.role)||!activeUnits(await tx.unit.findMany()).some(u=>u.id===b.scope&&["COMPANY","SITE","TEAM","DEPARTMENT"].includes(u.kind))))throw invalid();
     const entries=Object.entries(b.rights);
     for(const [key,v] of entries){
       const c=catalog.find(x=>x.key===key);
       if(!c||!options(c,b.role).length||!(v==="0"||options(c,b.role).includes(v)))throw invalid();
     }
     const legacy=old.role==="ADMIN"&&b.role==="ADMIN";
     if(b.role!=="COORDINATOR"&&b.routes.length&&!(legacy&&b.routes.every(k=>old.grants.some(g=>g.permission===k))))throw invalid();
     const grants=new Set(b.routes);
     const enabled=(key:string)=>b.rights[key]??catalog.find(x=>x.key===key)!.defaults[roles.indexOf(b.role)];
     if(b.role==="CHAIRMAN"&&enabled("priority.direct")==="Y")grants.add("DIRECT_CHAIR");
     if(b.role==="COORDINATOR"&&enabled("priority.proxy")==="U")grants.add("PROXY");
     if(legacy)for(const g of old.grants)if(["PROXY","DIRECT_CHAIR"].includes(g.permission))grants.add(g.permission);
     if(b.role==="ADMIN"&&enabled("work.detail")==="A")grants.add("PERSONAL");
     await tx.account.update({where:{id,revision:b.revision},data:{role:b.role,scopeId:b.scope||null,revision:{increment:1}}});
     await tx.permissionOverride.deleteMany({where:{accountId:id}});
     if(entries.length)await tx.permissionOverride.createMany({data:entries.map(([code,level])=>({accountId:id,code,level}))});
     await tx.grant.deleteMany({where:{accountId:id}});
     if(grants.size)await tx.grant.createMany({data:[...grants].map(permission=>({accountId:id,permission}))});
     const after=await tx.account.findUniqueOrThrow({where:{id},select:accessFields});
     await tx.accessChange.create({data:{actorId:actor,accountId:id,previous:snapshot(old),updated:snapshot(after),reason:b.reason.trim()}});
     await tx.session.deleteMany({where:{accountId:id}});
     return {target:id,action:"ACCESS_CHANGED"};
   });
 }
}
