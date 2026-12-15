import {joinLink} from "./join";
import {expireInvitations} from "./deadline";
import {policy,requireKeys,covers,units as scopeUnits} from "./policy";
import {notify,dispatch} from "./delivery";
import {isMeet,LiveAction,updateLive} from "./live";
import {
  Body,
  Controller,
  Get,
  Post,
  Req,
  Param,
  Injectable,
  BadRequestException,
  ConflictException, ForbiddenException,
} from "@nestjs/common";
import { ApiCookieAuth, ApiTags, ApiProperty } from "@nestjs/swagger";
import {
  ArrayUnique,
  ArrayMaxSize,
  ArrayMinSize,
  IsArray, IsOptional, IsBoolean,
  IsString,
  IsIn,
  MaxLength,
  IsInt,
  Min,
} from "class-validator";
import { Prisma } from "@prisma/client";
import type { Request } from "express";
import { randomUUID } from "node:crypto";
import { AdminService } from "./admin";
import { AuthService } from "./auth";
import { activeUnits } from "./organization";
import { Slot, interval } from "./schedule";
class Registration extends Slot {
  @ApiProperty({required:false}) @IsOptional() @IsBoolean() priority?:boolean;

  @ApiProperty({required:false}) @IsOptional() @IsString() @MaxLength(100) requesterId?:string;
  @ApiProperty({required:false}) @IsOptional() @IsString() hostId?:string;
  @ApiProperty() @IsString() @MaxLength(250) title!: string;
  @ApiProperty() @IsString() @MaxLength(5000) description!: string;
  @ApiProperty() @IsIn(["DIRECT", "ONLINE", "HYBRID"]) kind!:
    "DIRECT" | "ONLINE" | "HYBRID";
  @ApiProperty() @IsString() @MaxLength(2048) link!: string;
  @ApiProperty() @IsString() roomId!: string;
  @ApiProperty() @IsString() sourceId!: string;
  @ApiProperty() @IsString() @MaxLength(500) urgentReason!: string;
  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayUnique()
  @ArrayMinSize(1)
  @ArrayMaxSize(250)
  @IsString({ each: true })
  guests!: string[];
  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(250)
  @IsString({ each: true })
  required!: string[];
}
class ResponseInput {
  @ApiProperty({required:false}) @IsOptional() @IsString() @MaxLength(500) reason?:string;
  @ApiProperty() @IsInt() @Min(0) revision!: number;
  @ApiProperty({enum:["ACCEPTED","DECLINED"]})
  @IsIn(["ACCEPTED","DECLINED"]) reply!:"ACCEPTED"|"DECLINED";
}
class Cancellation {
  @ApiProperty() @IsInt() @Min(0) revision!: number;
  @ApiProperty() @IsString() @MaxLength(500) reason!: string;
}
const kinds = ["DIRECT", "ONLINE", "HYBRID"] as const;
const stale = () =>
  new ConflictException(
    "Cuộc họp đã thay đổi, đã bắt đầu hoặc bạn không có quyền sửa.",
  );
@Injectable()
export class MeetingService {
  constructor(private admin: AdminService) {}
  async chairs(actor:string){
    await policy(this.admin.db,actor,"priority.proxy","coord.queue");
    return this.admin.db.account.findMany({where:{verified:true,locked:false,role:"CHAIRMAN"},select:{id:true,person:{select:{name:true}}}});
  }
  async inbox(actor: string) {
    const p=await policy(this.admin.db,actor);if(!p.rights["meeting.read"]||!p.rights["notice.read"])return [];
    await expireInvitations(this.admin.db,{OR:[{ownerId:actor},{hostId:actor},{invitations:{some:{personId:actor}}}]});
    const rows = await this.admin.db.event.findMany({
      where: {
        kind: { in: [...kinds] }, deletedAt: null, state: "SCHEDULED",
        end: { gt: new Date() },
        invitations: { some: { personId: actor, blocked: false, reply: "PENDING" } }
      },
      orderBy: [{ start: "asc" }, { id: "asc" }],
      select: {
        id: true, title: true, start: true, end: true, revision: true, kind: true,
        link:true,room:{select:{meetLink:true}},state:true,deletedAt:true,
        owner: { select: { name: true } }
      }
    });
    return rows.map(e=>({id:e.id,title:e.title,start:e.start,end:e.end,revision:e.revision,kind:e.kind,organizer:e.owner.name,pending:true,link:joinLink(e,true,p.rights)}));
  }

  async respond(actor: string, id: string, input: ResponseInput) {
    return this.admin.db.$transaction(async tx => {
      await policy(tx,actor,"meeting.read","attendance.reply");
      // Serialize decisions by the same invitee, including different meetings.
      await tx.$queryRaw`SELECT id FROM "Person" WHERE id = ${actor} FOR UPDATE`;
      await tx.$queryRaw`SELECT id FROM "Event" WHERE id = ${id} FOR UPDATE`;
      const event = await tx.event.findFirst({
        where: {
          id, kind:{in:[...kinds]}, state:"SCHEDULED", deletedAt:null,
          invitations:{some:{personId:actor, blocked:false}}
        },
        select:{start:true,end:true,revision:true,priority:true,invitations:{where:{personId:actor},select:{addedAt:true}}}
      });
      if(!event) throw new ForbiddenException("Lời mời không còn khả dụng.");
      if(event.revision!==input.revision || event.end<=new Date())
        throw new ConflictException("Cuộc họp đã thay đổi hoặc kết thúc. Hãy tải lại lời mời.");
      if(!event.invitations[0]?.addedAt && event.start<=new Date())throw new ConflictException("Đã hết hạn phản hồi. Vui lòng liên hệ chủ trì để điểm danh.");
      if(input.reply==="DECLINED"){
        if(!input.reason?.trim())throw new BadRequestException("Vui lòng nhập lý do từ chối.");
        const previous=await tx.invitation.findUnique({where:{personId_eventId:{personId:actor,eventId:id}}});
        if(previous?.reply==="ACCEPTED"&&event.start<=new Date())throw new ConflictException("Chỉ rút xác nhận trước giờ bắt đầu.");
      }
      if(input.reply==="ACCEPTED") {
        const kept=event.priority?(await tx.review.findMany({where:{eventId:id,action:"Cho phép giữ lịch"}})).flatMap(r=>r.related?[r.related]:[]):[];
        const overlap=await tx.invitation.findFirst({
          where:{
            personId:actor, blocked:false, reply:"ACCEPTED", eventId:{notIn:[id,...kept]},
            event:{state:"SCHEDULED",deletedAt:null,start:{lt:event.end},end:{gt:event.start}}
          }
        });
        if(overlap) throw new ConflictException("Bạn đã xác nhận một cuộc họp khác trùng giờ.");
      }
      const updated=await tx.invitation.updateMany({
        where:{eventId:id,personId:actor,blocked:false,reply:{not:input.reply}},
        data:{reply:input.reply,declineReason:input.reply==="DECLINED"?input.reason!.trim():null,respondedAt:new Date()}
      });
      if(updated.count) await tx.adminLog.create({
        data:{actor,target:id,action:"INVITATION_"+input.reply}
      });
      if(updated.count){
        const m=await tx.event.findUniqueOrThrow({where:{id},select:{ownerId:true,hostId:true}});
        await notify(tx,id,[m.ownerId,m.hostId||m.ownerId].filter(p=>p!==actor),"Có phản hồi mới");
      }
      return {id,reply:input.reply};
    });
  }
  async list(actor: string) {
    const p=await policy(this.admin.db,actor,"meeting.read");
    const scope=p.rights["meeting.read"];
    const wider:Prisma.EventWhereInput[]=scope==="A"?[{state:"SCHEDULED"}]:scope==="D"?[{state:"SCHEDULED",owner:{account:{department:{in:await scopeUnits(this.admin.db,p)}}}}]:[];
    await expireInvitations(this.admin.db,{OR:[{ownerId:actor},{hostId:actor},{invitations:{some:{personId:actor}}}]});
    const rows = await this.admin.db.event.findMany({
      where: {
        kind: { in: [...kinds] },
        OR: [
          ...wider,{ ownerId: actor },
          {
            state: { in: ["SCHEDULED", "CANCELLED"] },
            invitations: { some: { personId: actor, blocked: false } },
          },
        ],
      },
      orderBy: { start: "desc" },
      include: {
        owner: {include:{account:{select:{role:true}}}}, requester:{select:{name:true}}, attendance:true,
        room: true,
        invitations: { include: { person: {include:{account:{select:{role:true}}}} } },
      },
    });
    return rows.map((e) => {
      const mine = e.ownerId === actor;
      const related=mine||e.invitations.some(i=>i.personId===actor&&!i.blocked);
      return {
        mine, actor, ownerId:e.ownerId,ownerChair:e.owner.account?.role==="CHAIRMAN",plannedEnd:e.plannedEnd, hostId:e.hostId||e.ownerId,
        phase:e.start>new Date()?"before":e.end>new Date()?"live":"after",
        finalizedAt:e.finalizedAt, finalizedBy:e.finalizedBy,
        attendance:e.attendance.filter(a=>a.personId===actor||actor===(e.hostId||e.ownerId)||mine),
        id: e.id,
        revision: e.revision,
        title: e.title,
        description: related?e.description:"",
        kind: e.kind,
        start: e.start,
        end: e.end,
        roomId: e.roomId || e.requestedRoomId,
        place: e.room?.name || e.place,
        link: joinLink(e,related,p.rights),
        editLink:mine&&!e.deletedAt&&e.state!=="CANCELLED"&&p.rights["meeting.link"]&&p.rights["attendance.join"]?e.link:null,
        owner: e.owner.name,
        requesterId:e.requesterId,requester:e.requester?.name,requestedAt:e.requestedAt,state: e.state, priority:e.priority, occurred:e.occurred, escalated:e.escalated,
        decision:mine?e.decision:null, route:mine?e.route:null,
        cancelReason: e.cancelReason,
        urgentReason: mine ? e.urgentReason : null,
        guests: e.invitations
          .filter((i) => related&&(mine || e.hostId===actor || !i.blocked))
          .map((i) => ({
            id: i.personId,
            name: i.person.name,isChair:i.person.account?.role==="CHAIRMAN",
            required: i.required,
            blocked: i.blocked, addedAt:i.addedAt,supplemental:i.supplemental,
            reply: i.reply, declineReason:mine||e.hostId===actor||i.personId===actor?i.declineReason:null,
          })),
      };
    });
  }
  async save(actor: string, b: Registration) {
    const { start, end } = interval(b);
    if(b.priority&&b.requesterId&&b.requesterId!==actor&&!b.guests.includes(b.requesterId)){
      if(b.guests.length>=250)throw new BadRequestException("Tối đa 250 người mời, bao gồm Chủ tịch.");
      b={...b,guests:[...b.guests,b.requesterId]};
    }
    const roomId=b.kind==="ONLINE"?null:b.roomId;
    let link:string|null=b.kind==="DIRECT"?null:b.link.trim();
    const hostId=b.hostId||actor;
    if(hostId!==actor&&!b.guests.includes(hostId)) throw new BadRequestException("Chủ trì phải thuộc danh sách tham gia.");
    if (
      +start <= Date.now() ||
      !b.title.trim() ||
      !b.description.trim() ||
      (!roomId && b.kind !== "ONLINE") ||
      b.guests.includes(actor) ||
      b.required.some((id) => !b.guests.includes(id))
    )
      throw new BadRequestException(
        "Kiểm tra thời gian tương lai, phòng, nội dung và người tham gia.",
      );
    if((link&&!isMeet(link))||(!link&&b.kind==="ONLINE"))
      throw new BadRequestException("Nhập liên kết Google Meet hợp lệ.");
    try {
      return await this.admin.db.$transaction(
        async (tx) => {
          const rights=await policy(tx,actor,"meeting.read",b.id?"meeting.edit":"meeting.create");
          const old = b.id
            ? await tx.event.findFirst({
                where: {
                  id: b.id,
                  kind: { in: [...kinds] },
                  ownerId: actor,
                  deletedAt: null,
                  revision: b.revision,
                  OR:[{start:{gt:new Date()}},{state:{in:["RETURNED","PENDING"]}}],
                },
                include: { invitations: true },
              })
            : null;
          if (b.id && (!old||old.state==="REJECTED")) throw stale();
          if(b.guests.some(g=>!old?.invitations.some(i=>i.personId===g)))requireKeys(rights,"meeting.invite");
          if(hostId!==(old?.hostId||actor))requireKeys(rights,"meeting.host");
          if(b.required.some(g=>!old?.invitations.some(i=>i.personId===g&&i.required)))requireKeys(rights,"meeting.mandatory");
          if(b.kind!=="DIRECT")requireKeys(rights,"meeting.link");
          if(!old&&b.sourceId)requireKeys(rights,"work.read","work.convert");
          if(roomId)requireKeys(rights,"rooms.read");
          const id = old?.id || randomUUID();
          const sourceId = old ? old.sourceId : b.sourceId || null;
          if (
            !old &&
            sourceId &&
            !(await tx.event.count({
              where: {
                id: sourceId,
                ownerId: actor,
                proposal: true,
                kind: "PERSONAL",
                deletedAt: null,
              },
            }))
          )
            throw stale();
          const users = await tx.account.findMany({
            where: { id: { in: b.guests }, verified: true, locked: false },
            include: { job: true },
          });
          if (users.length !== b.guests.length)
            throw new BadRequestException(
              "Có người tham gia không còn hoạt động.",
            );
          const priority=!!b.priority;
          if(old&&old.priority!==priority)throw new BadRequestException("Không thể đổi loại ưu tiên.");
          let requesterId=actor;
          if(priority){
            requireKeys(rights,"coord.queue","meeting.request");
            if(rights.role==="CHAIRMAN"&&rights.rights["priority.direct"]){
              if(b.requesterId&&b.requesterId!==actor)throw new BadRequestException("Chủ tịch tạo trực tiếp chỉ được đứng tên mình.");
              requesterId=actor;
            }
            else{
              requireKeys(rights,"priority.proxy");
              if(!rights.grants.includes("PROXY")||!b.requesterId)throw new ForbiddenException("Cần chọn Chủ tịch và được ủy quyền.");
              const chair=await tx.account.findFirst({where:{id:b.requesterId,role:"CHAIRMAN",verified:true,locked:false}});
              if(!chair)throw new BadRequestException("Tài khoản Chủ tịch không khả dụng.");
              requesterId=chair.id;
            }
            if(!b.urgentReason.trim())throw new BadRequestException("Nhập chỉ đạo của Chủ tịch.");
          }
          const route=priority?"PRIORITY":null;
          const pending=!!route;
          
          
          const overlap = {
            deletedAt: null,
            id: { not: id },
            start: { lt: end },
            end: { gt: start },
          };
          if (roomId) {
            const room = await tx.room.findUnique({ where: { id: roomId } });
            if(b.kind==="DIRECT"&&room?.meetLink&&isMeet(room.meetLink))link=room.meetLink;
            if(b.kind==="HYBRID"&&!link) {
              if(!room?.meetLink) throw new BadRequestException("Phòng chưa có liên kết Google Meet.");
              link=room.meetLink;
            }
            if (
              !room?.active ||
              !activeUnits(await tx.unit.findMany()).some(
                (u) => u.id === room.siteId,
              )
            )
              throw new ConflictException("Phòng ngừng hoạt động.");
            if (
              !pending &&
              (await tx.event.count({ where: { ...overlap, roomId } }))
            )
              throw new ConflictException(
                "Phòng đã được đặt. Nếu bạn đang giữ phòng, hãy trả phòng trước.",
              );
          }
          const conflicts = await tx.invitation.findMany({
            where: {
              personId: { in: b.guests },
              reply: "ACCEPTED",
              blocked: false,
              event: { ...overlap, state: "SCHEDULED" },
            },
          });
          if(!pending&&conflicts.some(c=>c.personId===hostId)) throw new ConflictException("Chủ trì đã nhận cuộc họp trùng giờ.");
          const state = pending ? "PENDING" : "SCHEDULED";
          const data = {
            state,
            sourceId, hostId, route, priority,requesterId,requestedAt:priority?new Date():null, decision:null, escalated:false,
            start,
            end,
            kind: b.kind,
            title: b.title.trim(),
            description: b.description.trim(),
            link,
            roomId: pending ? null : roomId,
            requestedRoomId: pending ? roomId : null,
            urgentReason: b.urgentReason.trim() || null,
            place: null,
          };
          if (old) {
            await tx.event.update({
              where: { id, revision: b.revision },
              data: { ...data, revision: { increment: 1 } },
            });
            await tx.invitation.deleteMany({ where: { eventId: id } });
          } else
            await tx.event.create({ data: { ...data, id, ownerId: actor } });
          const unchanged =
            old &&
            +old.start === +start &&
            +old.end === +end &&
            old.state === state &&
            old.roomId === data.roomId &&
            old.link === link;
          await tx.invitation.createMany({
            data: b.guests.map((personId) => ({
              eventId: id,
              personId,
              required: (priority&&personId===requesterId)||b.required.includes(personId),
              blocked:
                pending || conflicts.some((c) => c.personId === personId),
              declineReason:unchanged?old.invitations.find(i=>i.personId===personId)?.declineReason:null,
              respondedAt:unchanged?old.invitations.find(i=>i.personId===personId)?.respondedAt:null,
              reply: unchanged
                ? old.invitations.find((i) => i.personId === personId)?.reply ||
                  "PENDING"
                : "PENDING",
            })),
          });
          await tx.adminLog.create({
            data: {
              actor,
              target: id,
              action: old ? "MEETING_UPDATE" : "MEETING_CREATE",
            },
          });
          await dispatch(tx,id,old?"Cập nhật cuộc họp":"Lời mời họp",old?.invitations.filter(i=>!i.blocked).map(i=>i.personId));
          if(pending)await tx.review.create({data:{eventId:id,actor,action:"Yêu cầu ưu tiên",related:requesterId,note:b.urgentReason}});
          const blocked = new Set(conflicts.map(c=>c.personId)).size;
          return {id, state, blocked, sent:pending?0:b.guests.length-blocked};
        },
        { isolationLevel: "Serializable" },
      );
    } catch (e) {
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === "P2002"
      )
        throw new ConflictException(
          "Kế hoạch này đã được chuyển thành cuộc họp.",
        );
      if (
        String(e).includes("room_no_overlap") ||
        (e instanceof Prisma.PrismaClientKnownRequestError &&
          ["P2004", "P2034", "P2025"].includes(e.code))
      )
        throw new ConflictException(
          "Lịch vừa thay đổi. Hãy tải lại và kiểm tra giờ trống.",
        );
      throw e;
    }
  }
  live(actor:string,id:string,input:LiveAction) {
    return this.admin.db.$transaction(tx=>updateLive(tx,actor,id,input));
  }
  cancel(actor: string, id: string, b: Cancellation) {
    return this.admin.db.$transaction(async (tx) => {
      const now = new Date();
      await policy(tx,actor,"meeting.read","meeting.cancel");
      const result = await tx.event.updateMany({
        where: {
          id,
          ownerId: actor,
          kind: { in: [...kinds] },
          revision: b.revision,
          deletedAt: null,
          OR:[{start:{gt:now}},{state:{in:["RETURNED","PENDING"]}}],
        },
        data: {
          state: "CANCELLED",
          deletedAt: now,
          cancelReason: b.reason.trim(),
          revision: { increment: 1 },
        },
      });
      if (!result.count) throw stale();
      await dispatch(tx,id,"Cuộc họp đã hủy");
      return tx.adminLog.create({
        data: { actor, target: id, action: "MEETING_CANCEL" },
        select: { at: true },
      });
    });
  }
}
@ApiTags("Cuộc họp")
@ApiCookieAuth()
@Controller("meetings")
export class MeetingController {
  constructor(
    private auth: AuthService,
    private service: MeetingService,
  ) {}
  @Get("chairs") async chairs(@Req() r:Request){return this.service.chairs(await this.auth.current(r))}
  @Get("inbox") async inbox(@Req() r:Request) {
    return this.service.inbox(await this.auth.current(r));
  }
  @Post(":id/reply") async respond(@Req() r:Request,@Param("id") id:string,@Body() input:ResponseInput) {
    return this.service.respond(await this.auth.current(r),id,input);
  }
  @Get() async list(@Req() r: Request) {
    return this.service.list(await this.auth.current(r));
  }
  @Post() async save(@Req() r: Request, @Body() b: Registration) {
    return this.service.save(await this.auth.current(r), b);
  }
  @Post(":id/live") async live(@Req() r:Request,@Param("id") id:string,@Body() b:LiveAction) {
    return this.service.live(await this.auth.current(r),id,b);
  }
  @Post(":id/cancel") async cancel(
    @Req() r: Request,
    @Param("id") id: string,
    @Body() b: Cancellation,
  ) {
    return this.service.cancel(await this.auth.current(r), id, b);
  }
}
