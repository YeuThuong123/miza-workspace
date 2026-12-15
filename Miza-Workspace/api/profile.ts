import {BadRequestException,Body,ConflictException,Controller,ForbiddenException,Get,Param,Post,Req} from "@nestjs/common";
import {ApiCookieAuth,ApiProperty,ApiTags} from "@nestjs/swagger";
import {IsIn,IsString,MaxLength} from "class-validator";
import {Prisma} from "@prisma/client";
import type {Request} from "express";
import {AdminService} from "./admin";
import {AuthService,temporaryPassword,passwordHash} from "./auth";
import {policy} from "./policy";

class ThemeInput {
  @ApiProperty({enum:["miza","christmas"]}) @IsIn(["miza","christmas"]) theme!:"miza"|"christmas";
}
class NameInput {
  @ApiProperty() @IsString() @MaxLength(120) name!:string;
}
class ReviewInput {
  @ApiProperty({enum:["APPROVED","REJECTED"]}) @IsIn(["APPROVED","REJECTED"]) status!:"APPROVED"|"REJECTED";
  @ApiProperty() @IsString() @MaxLength(500) note!:string;
}

@ApiTags("Hồ sơ cá nhân")
@ApiCookieAuth("access")
@Controller()
export class ProfileController{
  constructor(private auth:AuthService,private admin:AdminService){}
  @Post("profile/theme")
  async theme(@Req() req:Request,@Body() b:ThemeInput){
    const id=await this.auth.current(req);
    return this.admin.db.account.update({where:{id},data:{theme:b.theme},select:{theme:true}});
  }
  @Get("profile/name")
  async last(@Req() req:Request){
    const applicantId=await this.auth.current(req);
    return {latest:await this.admin.db.nameRequest.findFirst({where:{applicantId},orderBy:{createdAt:"desc"}})};
  }
  @Post("profile/name")
  async submit(@Req() req:Request,@Body() b:NameInput){
    const applicantId=await this.auth.current(req);
    const newName=b.name.normalize("NFC").trim().replace(/\s+/gu," ");
    const {name:oldName}=await this.admin.db.person.findUniqueOrThrow({where:{id:applicantId}});
    if(!newName||newName===oldName||!/[\p{L}]/u.test(newName)||/\p{C}/u.test(newName))
      throw new BadRequestException("Vui lòng nhập tên hiển thị mới hợp lệ.");
    try{
      await this.admin.db.nameRequest.create({data:{applicantId,oldName,newName}});
    }catch(err){
      if(err instanceof Prisma.PrismaClientKnownRequestError&&err.code==="P2002")
        throw new ConflictException("Bạn đã có yêu cầu đang chờ duyệt.");
      throw err;
    }
    return {ok:true};
  }
  @Get("admin/names")
  async pending(@Req() req:Request){
    const actor=await this.auth.current(req);
    await policy(this.admin.db,actor,"admin.users");
    return this.admin.db.nameRequest.findMany({where:{status:"PENDING"},orderBy:{createdAt:"asc"},include:{applicant:{select:{email:true}}}});
  }
  @Post("admin/names/:id")
  async review(@Req() req:Request,@Param("id") id:string,@Body() b:ReviewInput){
    const actor=await this.auth.current(req);
    return this.admin.write(actor,async tx=>{
      await policy(tx,actor,"admin.users");
      const r=await tx.nameRequest.findUnique({where:{id}});
      if(!r||r.status!=="PENDING")throw new ConflictException("Yêu cầu đã được xử lý.");
      if(actor===r.applicantId)throw new ForbiddenException("Cần quản trị viên khác duyệt tên của bạn.");
      if(b.status==="REJECTED"&&!b.note.trim())throw new BadRequestException("Nhập lý do từ chối.");
      if(b.status==="APPROVED"){
        const updated=await tx.person.updateMany({where:{id:r.applicantId,name:r.oldName},data:{name:r.newName}});
        if(!updated.count)throw new ConflictException("Tên gốc đã thay đổi. Hãy từ chối yêu cầu cũ.");
      }
      await tx.nameRequest.update({where:{id,status:"PENDING"},data:{status:b.status,note:b.note.trim(),reviewerId:actor,reviewedAt:new Date()}});
      return {target:r.applicantId,action:"NAME_"+b.status+" "+id};
    });
  }
  @Post("admin/users/:id/default-password")
  async reset(@Req() req:Request,@Param("id") id:string){
    const actor=await this.auth.current(req);
    if(actor===id)throw new ForbiddenException("Hãy đổi mật khẩu trong Tài khoản.");
    await policy(this.admin.db,actor,"admin.password");
    const hashed=await passwordHash(temporaryPassword);
    return this.admin.write(actor,async tx=>{
      await policy(tx,actor,"admin.password");
      const a=await tx.account.findFirst({where:{id,verified:true,locked:false}});
      if(!a)throw new BadRequestException("Tài khoản chưa xác thực hoặc đang khóa.");
      if(a.role==="ADMIN")await policy(tx,actor,"admin.assign");
      await tx.account.update({where:{id},data:{passwordHash:hashed,mustChangePassword:true,codeHash:null,expires:null,attempts:0,revision:{increment:1}}});
      await tx.session.deleteMany({where:{accountId:id}});
      return {target:id,action:"PASSWORD_DEFAULT_RESET"};
    });
  }
}
