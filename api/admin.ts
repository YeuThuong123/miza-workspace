import {policy,roles} from "./policy";
import {
  Controller,
  Get,
  Post,
  Body,
  Req,
  ForbiddenException,
  BadRequestException,
  ConflictException,
  Injectable,
  Param,
  NotFoundException,
} from "@nestjs/common";
import { ApiCookieAuth, ApiProperty, ApiTags } from "@nestjs/swagger";
import {
  IsString,
  IsBoolean,
  IsIn,
  IsInt,
  Min,
  Length,
  IsOptional,
  ArrayUnique,
  IsArray,
  Matches,
} from "class-validator";
import { PrismaClient, Prisma } from "@prisma/client";
import type { Request } from "express";
import { AuthService } from "./auth";
import { parents, activeUnits, validateAssignment } from "./organization";

const permissions = ["DIRECT_CHAIR", "CHAIR", "CEO", "PROXY", "COORDINATE", "PERSONAL"];
class Entry {
  @ApiProperty({ required: false }) @IsOptional() @IsString() id?: string;
  @ApiProperty() @IsInt() @Min(0) revision!: number;
  @ApiProperty() @IsBoolean() active!: boolean;
  @ApiProperty() @IsString() @Length(1, 120) @Matches(/\S/) name!: string;
  @ApiProperty({ enum: Object.keys(parents) })
  @IsIn(Object.keys(parents))
  kind!: string;
  @ApiProperty({ required: false }) @IsOptional() @IsString() parentId?: string;
}
class Change {
  @ApiProperty() @IsInt() @Min(0) revision!: number;
  @ApiProperty() @IsString() company!: string;
  @ApiProperty() @IsString() department!: string;
  @ApiProperty() @IsString() position!: string;
  @ApiProperty({ required: false }) @IsOptional() @IsString() officeId?: string;
  @ApiProperty({ enum: roles })
  @IsIn(roles)
  role!: string;
  @ApiProperty({ enum: permissions, isArray: true })
  @IsArray()
  @ArrayUnique()
  @IsIn(permissions, { each: true })
  permissions!: string[];
}
class Lock {
  @ApiProperty() @IsInt() @Min(0) revision!: number;
  @ApiProperty() @IsBoolean() locked!: boolean;
  @ApiProperty() @IsString() @Length(1, 250) @Matches(/\S/) reason!: string;
}
const select = {
  id: true,
  email: true,
  phone: true,
  company: true,
  department: true,
  position: true,
  officeId: true,
  verified: true,
  role: true,
  locked: true,
  lockReason: true,
  revision: true,
  person: { select: { name: true } },
  grants: { select: { permission: true } },
};
const stale = () =>
  new ConflictException("Dữ liệu đã thay đổi. Hãy tải lại trang.");
@Injectable()
export class AdminService {
  db = new PrismaClient();
  async check(tx: Prisma.TransactionClient, id: string) {
    const admin = await tx.account.findFirst({
      where: { id, role: "ADMIN", verified: true, locked: false },
    });
    if (!admin)
      throw new ForbiddenException("Bạn chưa được cấp quyền quản trị.");
  }
  async write(
    actor: string,
    fn: (
      tx: Prisma.TransactionClient,
    ) => Promise<{ target: string; action: string }>,
  ) {
    try {
      return await this.db.$transaction(
        async (tx) => {
          await this.check(tx, actor);
          const change = await fn(tx);
          await tx.adminLog.create({ data: { actor, ...change } });
          return { ok: true };
        },
        { isolationLevel: "Serializable" },
      );
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError) {
        if (e.code === "P2002")
          throw new ConflictException("Tên đã tồn tại trong danh mục này.");
        if (["P2025", "P2034"].includes(e.code)) throw stale();
      }
      throw e;
    }
  }
  async editUnit(actor: string, input: Entry) {
    return this.write(actor, async (tx) => {
      const { kind, id, active, revision } = input;
      await policy(tx,actor,kind==="POSITION"?"admin.jobs":"admin.units");
      const name = input.name.trim();
      const parentId = input.parentId || null;
      if (id) {
        const old = await tx.unit.findUnique({ where: { id } });
        if (!old || old.kind !== kind || old.parentId !== parentId)
          throw new BadRequestException("Không thể đổi cấp tổ chức.");
      }
      const parent = activeUnits(await tx.unit.findMany()).find(
        (u) => u.id === parentId,
      );
      if (parents[kind] ? parent?.kind !== parents[kind] : !!parentId)
        throw new BadRequestException(
          "Chọn đúng đơn vị cấp trên đang hoạt động.",
        );
      const unit = id
        ? await tx.unit.update({
            where: { id, revision },
            data: { name, active, revision: { increment: 1 } },
          })
        : await tx.unit.create({ data: { kind, parentId, name, active } });
      return {
        target: unit.id,
        action: JSON.stringify({ kind, name, active }),
      };
    });
  }
  async update(actor: string, id: string, input: Change) {
    return this.write(actor, async (tx) => {
      const old = await tx.account.findUnique({ where: { id }, select });
      if (!old) throw new NotFoundException();
      const {
        permissions: grants,
        revision,
        role,
        company,
        department,
        position,
      } = input;
      await policy(tx,actor,"admin.users");
      if(role==="ADMIN"&&actor!==id)await policy(tx,actor,"admin.assign");
      if(role!==old.role||grants.length!==old.grants.length||old.grants.some(g=>!grants.includes(g.permission)))
        throw new ForbiddenException("Chỉ sửa vai trò trong Phân quyền chức năng.");
      const org = {
        company,
        department,
        position,
        officeId: input.officeId || null,
      };
      await validateAssignment(tx, org, old);
      await tx.account.update({
        where: { id, revision },
        data: { ...org, role, revision: { increment: 1 } },
      });
      return { target: id, action: JSON.stringify(input) };
    });
  }
  async lock(actor: string, id: string, input: Lock) {
    if (actor === id)
      throw new ForbiddenException("Không thể tự khóa tài khoản.");
    return this.write(actor, async (tx) => {
      await policy(tx,actor,"admin.lock");
      const { locked, revision, reason } = input;
      if(locked&&(await tx.account.findUnique({where:{id}}))?.role==="ADMIN")
        await policy(tx,actor,"admin.assign");
      await tx.account.update({
        where: { id, revision, locked: !locked },
        data: {
          locked,
          lockReason: locked ? reason : null,
          codeHash: null,
          expires: null,
          revision: { increment: 1 },
        },
      });
      await tx.session.deleteMany({ where: { accountId: id } });
      return { target: id, action: JSON.stringify({ locked, reason }) };
    });
  }
}
@ApiTags("Quản trị")
@ApiCookieAuth("access")
@Controller()
export class AdminController {
  constructor(
    private auth: AuthService,
    private service: AdminService,
  ) {}
  @Get("organization")
  async units() {
    return activeUnits(
      await this.service.db.unit.findMany({ orderBy: { name: "asc" } }),
    ).map(({ id, name, kind, parentId }) => ({ id, name, kind, parentId }));
  }
  @Get("admin")
  async dashboard(@Req() req: Request) {
    const actor = await this.auth.current(req);
    const db = this.service.db;
    await this.service.check(db, actor);
    const [users, units] = await Promise.all([
      db.account.findMany({ select, orderBy: { email: "asc" } }),
      db.unit.findMany({ orderBy: { name: "asc" } }),
    ]);
    const p=await policy(db,actor);
    return {actor,users:users.map(u=>p.rights["admin.users"]?u:{...u,phone:"",lockReason:null}),units,rights:p.rights};
  }
  @Post("admin/units")
  async unit(@Req() req: Request, @Body() body: Entry) {
    return this.service.editUnit(await this.auth.current(req), body);
  }
  @Post("admin/users/:id")
  async update(
    @Req() req: Request,
    @Param("id") id: string,
    @Body() body: Change,
  ) {
    return this.service.update(await this.auth.current(req), id, body);
  }
  @Post("admin/users/:id/reset")
  async reset(@Req() req:Request,@Param("id") id:string){
    const actor=await this.auth.current(req);
    const db=this.service.db;
    await policy(db,actor,"admin.password");
    const user=await db.account.findFirst({where:{id,locked:false,verified:true}});
    if(!user)throw new BadRequestException("Không thể gửi mã cho tài khoản này.");
    if(user.role==="ADMIN")await policy(db,actor,"admin.assign");
    if(await db.adminLog.count({where:{target:id,action:"PASSWORD_CODE",at:{gt:new Date(Date.now()-60000)}}}))
      throw new BadRequestException("Vui lòng đợi một phút trước khi gửi lại.");
    await this.auth.resend(user.email,true);
    await db.adminLog.create({data:{actor,target:id,action:"PASSWORD_CODE"}});
    return {ok:true};
  }
  @Post("admin/users/:id/lock")
  async lock(@Req() req: Request, @Param("id") id: string, @Body() body: Lock) {
    return this.service.lock(await this.auth.current(req), id, body);
  }
}
