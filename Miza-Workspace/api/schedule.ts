import {policy,requireKeys,covers,units as scopeUnits} from "./policy";
import {isMeet} from "./live";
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
  Query,
} from "@nestjs/common";
import {
  ApiCookieAuth,
  ApiProperty,
  ApiTags,
  ApiOperation,
} from "@nestjs/swagger";
import {
  IsString,
  IsBoolean,
  IsInt,
  Min,
  Length,
  IsOptional,
  ArrayUnique,
  IsArray,
  Matches,
  ArrayMaxSize,
  MaxLength,
} from "class-validator";
import { PrismaClient, Prisma } from "@prisma/client";
import { randomUUID } from "node:crypto";
import type { Request } from "express";
import { AuthService } from "./auth";
import { AdminService } from "./admin";
import { activeUnits } from "./organization";

class Version {
  @ApiProperty() @IsInt() @Min(0) revision!: number;
}
export class Slot extends Version {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @Length(1, 100)
  id?: string;
  @ApiProperty({ example: "2026-12-14" })
  @Matches(/^\d{4}-\d\d-\d\d$/)
  day!: string;
  @ApiProperty({ example: "09:00" }) @IsString() start!: string;
  @ApiProperty({ example: "10:00" }) @IsString() end!: string;
}
class Personal extends Slot {
  @ApiProperty() @IsString() @Length(1, 500) @Matches(/\S/) title!: string;
  @ApiProperty() @IsString() @Length(1, 250) @Matches(/\S/) place!: string;
  @ApiProperty() @IsString() @MaxLength(250) organization!: string;
  @ApiProperty() @IsBoolean() completed!: boolean;
  @ApiProperty() @IsBoolean() proposal!: boolean;
  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  people!: string[];
  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  @Length(1, 120, { each: true })
  guests!: string[];
}
class RoomInput extends Version {
  @ApiProperty({required:false}) @IsOptional() @IsString() @MaxLength(2048) meetLink?:string;
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @Length(1, 100)
  id?: string;
  @ApiProperty() @IsString() @Length(1, 100) @Matches(/\S/) name!: string;
  @ApiProperty() @IsString() @Length(1, 250) @Matches(/\S/) location!: string;
  @ApiProperty() @IsString() siteId!: string;
  @ApiProperty() @IsBoolean() active!: boolean;
}
function instant(day: string, time: string) {
  if (
    !/^20\d\d-\d\d-\d\d$/.test(day) ||
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(time) ||
    Number.isNaN(Date.parse(day)) ||
    new Date(day).toISOString().slice(0, 10) !== day
  )
    throw new BadRequestException("Ngày hoặc giờ không hợp lệ.");
  return new Date(day + "T" + time + ":00+07:00");
}
export function interval(input: Slot) {
  const start = instant(input.day, input.start),
    end = instant(input.day, input.end);
  if (start >= end)
    throw new BadRequestException("Giờ kết thúc phải sau giờ bắt đầu.");
  return { start, end };
}
const stale = () =>
  new ConflictException("Dữ liệu vừa thay đổi. Hãy tải lại trang.");
@Injectable()
export class ScheduleService {
  constructor(private admin: AdminService) {}
  private get db() {
    return this.admin.db;
  }
  private async write<T>(fn: (tx: Prisma.TransactionClient) => Promise<T>) {
    try {
      return await this.db.$transaction(fn, { isolationLevel: "Serializable" });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError) {
        if (e.code === "P2002")
          throw new ConflictException("Tên phòng đã tồn tại tại cơ sở này.");
        if (["P2025", "P2034", "P2004"].includes(e.code)) throw stale();
      }
      if (String(e).includes("room_no_overlap"))
        throw new ConflictException("Phòng vừa được đặt. Hãy chọn giờ khác.");
      throw e;
    }
  }
  async directory(actor: string) {
    const [users, units] = await Promise.all([
      this.db.account.findMany({
        where: { verified: true, locked: false },
        select: {
          id: true,
          person: { select: { name: true } },
          division: { select: { name: true } },
          employer:{select:{name:true}},
          officeId: true,
          job: { select: { name: true } },
        },
      }),
      this.db.unit.findMany(),
    ]);
    const self = users.find((u) => u.id === actor);
    const office = activeUnits(units).find((u) => u.id === self?.officeId);
    return {
      actor,
      office: office?.name || "Văn phòng Miza",
      people: users.map((u) => ({
        id: u.id,
        name: u.person.name,
        department: u.division.name, company:u.employer.name,
        job: u.job.name,
        driver: /lái xe|tài xế/i.test(u.job.name),
      })),
    };
  }
  async personal(actor: string, input: Personal) {
    const { people, guests, id, revision, proposal, completed } = input;
    const data = {
      ...interval(input),
      title: input.title.trim(),
      place: input.place.trim(),
      organization: input.organization.trim(),
      proposal,
      completed,
    };
    return this.write(async (tx) => {
      const rights=await policy(tx,actor,"work.read",id?"work.edit":"work.create");
      const prior=id?await tx.event.findFirst({where:{id,ownerId:actor,kind:"PERSONAL"}}):null;
      if(completed!==(prior?.completed??false))requireKeys(rights,"work.complete");
      if(proposal&&!prior?.proposal)requireKeys(rights,"work.convert");
      const selected = await tx.account.findMany({
        where: { id: { in: people }, verified: true, locked: false },
        select: {
          id: true,
          person: { select: { name: true } },
          job: { select: { name: true } },
        },
      });
      if (
        selected.length !== people.length ||
        people.includes(actor) ||
        selected.some((x) => /lái xe|tài xế/i.test(x.job.name))
      )
        throw new BadRequestException(
          "Kiểm tra người đi cùng. Không chọn chính mình hoặc lái xe.",
        );
      const names = guests.map((n) => n.trim());
      if (
        names.some((n) => !n) ||
        new Set(names.map((n) => n.toLowerCase())).size !== names.length
      )
        throw new BadRequestException("Tên người ngoài bị trống hoặc trùng.");
      const create = [
        ...selected.map((x) => ({ personId: x.id, name: x.person.name })),
        ...names.map((name) => ({ name })),
      ];
      if (!id)
        return tx.event.create({
          data: {
            ...data,
            id: randomUUID(),
            kind: "PERSONAL",
            ownerId: actor,
            companions: { create },
          },
        });
      return tx.event.update({
        where: {
          id,
          ownerId: actor,
          kind: "PERSONAL",
          revision,
          deletedAt: null,
        },
        data: {
          ...data,
          revision: { increment: 1 },
          companions: { deleteMany: {}, create },
        },
      });
    });
  }
  async busy(actor:string,id:string,day:string){
    await policy(this.db,actor,"work.read","work.busy");
    const start=instant(day,"00:00"),end=new Date(+start+86400000);
    return this.db.event.findMany({
      where:{deletedAt:null,state:"SCHEDULED",start:{lt:end},end:{gt:start},
        OR:[{ownerId:id},{invitations:{some:{personId:id,blocked:false,reply:{not:"DECLINED"}}}}]},
      select:{start:true,end:true},orderBy:{start:"asc"}
    });
  }
  async privateWeek(actor: string, ownerId: string, day: string) {
    const p=await policy(this.db,actor,"work.read");
    if(actor!==ownerId&&!await covers(this.db,p,"work.detail",ownerId))throw new ForbiddenException("Ngoài phạm vi lịch được giao.");
    const start = instant(day, "00:00");
    return this.db.event.findMany({
      where: {
        kind: "PERSONAL",
        ownerId,
        deletedAt: null,
        start: { gte: start, lt: new Date(+start + 7 * 86400000) },
      },
      include: { companions: true },
      orderBy: { start: "asc" },
    });
  }
  async remove(actor: string, id: string, revision: number) {
    const event=await this.db.event.findFirst({where:{id,ownerId:actor}});
    await policy(this.db,actor,...(event?.kind==="HOLD"?["rooms.read","rooms.book"]:["work.read","work.remove"]));
    const changed = await this.db.event.updateMany({
      where: {
        id,
        revision,
        deletedAt: null,
        ownerId: actor,
        OR: [{ kind: "PERSONAL" }, { kind: "HOLD", end: { gt: new Date() } }],
      },
      data: { deletedAt: new Date(), revision: { increment: 1 } },
    });
    if (!changed.count) throw stale();
    return { ok: true };
  }
  async rooms(actor: string, day: string) {
    const start = instant(day, "00:00");
    const rights=await policy(this.db,actor,"rooms.read");
    const now=new Date();
    const [rooms, units, current] = await Promise.all([
      this.db.room.findMany({
        orderBy: { name: "asc" },
        include: {
          events: {
            where: {
              deletedAt: null,
              state:"SCHEDULED",start: { lt: new Date(+start + 86400000) },
              end: { gt: start },
            },
            orderBy: { start: "asc" },
          },
        },
      }),
      this.db.unit.findMany(),
      this.db.event.findMany({where:{roomId:{not:null},deletedAt:null,state:"SCHEDULED",start:{lte:now},end:{gt:now}},
        select:{roomId:true,end:true,kind:true}}),
    ]);
    const sites = units
      .filter((u) => u.kind === "SITE")
      .map((u) => ({
        id: u.id,
        name: units.find((c) => c.id === u.parentId)?.name + " / " + u.name,
        active: activeUnits(units).some((a) => a.id === u.id),
      }));
    return {
      sites,now,
      rooms: rooms.map(({ events, meetLink, ...room }) => ({
        current:current.find(e=>e.roomId===room.id)??null,
        hasMeet:!!meetLink, meetLink:rights.rights["rooms.link"]?meetLink:undefined,
        ...room,
        slots: events.map((e) => ({
          start: e.start,
          end: e.end,
          ...(e.kind === "HOLD" && e.ownerId === actor
            ? { id: e.id, revision: e.revision }
            : {}),
        })),
      })),
    };
  }
  async saveRoom(actor: string, input: RoomInput) {
    return this.write(async (tx) => {
      const p=await policy(tx,actor,"rooms.read","rooms.manage");
      if(input.meetLink!==undefined)requireKeys(p,"rooms.link");
      const { id, revision, siteId, active } = input;
      const meetLink=input.meetLink?.trim();
      if(meetLink&&!isMeet(meetLink)) throw new BadRequestException("Liên kết Google Meet không hợp lệ.");
      const data = {
        name: input.name.trim(),
        location: input.location.trim(),
        meetLink:meetLink===undefined?undefined:meetLink||null,
        siteId,
        active,
      };
      const units = activeUnits(await tx.unit.findMany());
      if (!units.some((u) => u.id === siteId && u.kind === "SITE"))
        throw new BadRequestException("Cơ sở đã ngừng sử dụng.");
      if (!id) return tx.room.create({ data: { id: randomUUID(), ...data },select:{id:true,revision:true} });
      const old = await tx.room.findUnique({ where: { id } });
      if (!old) throw new NotFoundException();
      if (
        (!active || old.siteId !== siteId) &&
        (await tx.event.count({
          where: { roomId: id, deletedAt: null, end: { gt: new Date() } },
        }))
      )
        throw new ConflictException(
          "Phòng còn lịch sử dụng. Hãy xử lý lịch trước khi ngừng hoặc chuyển cơ sở.",
        );
      return tx.room.update({select:{id:true,revision:true},
        where: { id, revision },
        data: { ...data, revision: { increment: 1 } },
      });
    });
  }
  async hold(actor: string, roomId: string, input: Slot) {
    const { start, end } = interval(input);
    if (+start < Date.now())
      throw new BadRequestException("Chọn giờ bắt đầu trong tương lai.");
    return this.write(async (tx) => {
      await policy(tx,actor,"rooms.read","rooms.book");
      const room = await tx.room.findUnique({ where: { id: roomId } });
      if (
        !room?.active ||
        !activeUnits(await tx.unit.findMany()).some((u) => u.id === room.siteId)
      )
        throw new ConflictException("Phòng hoặc cơ sở đang ngừng sử dụng.");
      const { id, revision } = input;
      const conflict = await tx.event.findFirst({
        where: {
          roomId,
          deletedAt: null,
          start: { lt: end },
          end: { gt: start },
          ...(id ? { id: { not: id } } : {}),
        },
      });
      if (conflict)
        throw new ConflictException("Phòng đã được đặt trong khung giờ này.");
      const data = { roomId, start, end, title: "Giữ phòng" };
      if (!id)
        return tx.event.create({
          data: { ...data, id: randomUUID(), ownerId: actor, kind: "HOLD" },
        });
      return tx.event.update({
        where: {
          id,
          revision,
          kind: "HOLD",
          ownerId: actor,
          deletedAt: null,
          start: { gt: new Date() },
        },
        data: { ...data, revision: { increment: 1 } },
      });
    });
  }
}
@ApiCookieAuth("access")
@ApiTags("Lịch và phòng họp")
@Controller()
export class ScheduleController {
  constructor(
    private auth: AuthService,
    private service: ScheduleService,
  ) {}
  @Get("directory")
  @ApiOperation({ summary: "Văn phòng mặc định và danh sách nhân sự" })
  async directory(@Req() req: Request) {
    return this.service.directory(await this.auth.current(req));
  }
  @Post("personal")
  @ApiOperation({ summary: "Thêm hoặc cập nhật lịch cá nhân của tôi" })
  async save(@Req() req: Request, @Body() input: Personal) {
    return this.service.personal(await this.auth.current(req), input);
  }
  @Get("busy/:id")
  async busy(@Req() req:Request,@Param("id") id:string,@Query("day") day:string){
    return this.service.busy(await this.auth.current(req),id,day);
  }
  @Get("personal/:ownerId")
  @ApiOperation({ summary: "Đọc 7 ngày theo quyền xem lịch riêng" })
  async read(
    @Req() req: Request,
    @Param("ownerId") id: string,
    @Query("day") day: string,
  ) {
    return this.service.privateWeek(await this.auth.current(req), id, day);
  }
  @Post("schedule/:id/remove")
  @ApiOperation({ summary: "Xóa mục cá nhân hoặc trả phòng của tôi" })
  async remove(
    @Req() req: Request,
    @Param("id") id: string,
    @Body() input: Version,
  ) {
    return this.service.remove(
      await this.auth.current(req),
      id,
      input.revision,
    );
  }
  @Get("rooms")
  @ApiOperation({ summary: "Tra cứu lịch phòng theo ngày tại Việt Nam" })
  async rooms(@Req() req: Request, @Query("day") day: string) {
    return this.service.rooms(await this.auth.current(req), day);
  }
  @Post("rooms")
  @ApiOperation({ summary: "Quản trị thêm hoặc sửa phòng" })
  async room(@Req() req: Request, @Body() input: RoomInput) {
    return this.service.saveRoom(await this.auth.current(req), input);
  }
  @Post("rooms/:id/hold")
  @ApiOperation({ summary: "Giữ hoặc đổi giờ phòng" })
  async hold(
    @Req() req: Request,
    @Param("id") id: string,
    @Body() input: Slot,
  ) {
    return this.service.hold(await this.auth.current(req), id, input);
  }
}
