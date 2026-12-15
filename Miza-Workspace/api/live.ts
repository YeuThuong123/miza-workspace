import {policy,requireKeys,covers,units as scopeUnits} from "./policy";
import {notify} from "./delivery";
import { BadRequestException, ConflictException, ForbiddenException } from "@nestjs/common";
import { ApiProperty } from "@nestjs/swagger";
import { Prisma } from "@prisma/client";
import { IsIn, IsString, MaxLength } from "class-validator";

export class LiveAction {
  @ApiProperty({enum:["invite","supplement","present","absent","close","explain","finish"]})
  @IsIn(["invite","supplement","present","absent","close","explain","finish"])
  action!: "invite"|"supplement"|"present"|"absent"|"close"|"explain"|"finish";
  @ApiProperty() @IsString() @MaxLength(100) personId!:string;
  @ApiProperty() @IsString() @MaxLength(500) reason!:string;
}

export {isMeet} from "./join";
export function leader(job:string) {
  return /chủ tịch (hđqt|hội đồng quản trị)|tổng giám đốc/i.test(job) && !/phó/i.test(job);
}

export async function updateLive(tx: Prisma.TransactionClient, actor:string, id:string, b:LiveAction) {
  await tx.$queryRaw`SELECT id FROM "Event" WHERE id = ${id} FOR UPDATE`;
  const e=await tx.event.findFirst({
    where:{id,state:"SCHEDULED",deletedAt:null,kind:{in:["ONLINE","DIRECT","HYBRID"]}},
    include:{invitations:true,attendance:true}
  });
  const denied=()=>new ForbiddenException("Bạn không có quyền thực hiện thao tác này.");
  if(!e) throw denied();
  if(b.action==="explain"){
    await policy(tx,actor,"meeting.read");
    const a=e.attendance.find(row=>row.personId===actor);
    if(actor!==b.personId||!a||a.present||e.start>new Date()||
      (actor!==e.ownerId&&!e.invitations.some(i=>i.personId===actor&&!i.blocked)))throw denied();
    const absenceReason=b.reason.trim();
    if(!absenceReason)throw new BadRequestException("Hãy nhập lý do vắng mặt.");
    if(a.absenceReason===absenceReason)return {ok:true};
    await tx.attendance.update({where:{eventId_personId:{eventId:id,personId:actor}},data:{absenceReason}});
    await tx.adminLog.create({data:{actor,target:id,action:"ABSENCE_REASON_UPDATED"}});
    await notify(tx,id,[e.hostId||e.ownerId,e.ownerId].filter(p=>p!==actor),"Đã cập nhật lý do vắng mặt");
    return {ok:true};
  }
  if(b.action==="finish"){
    await policy(tx,actor,"meeting.read","attendance.occurred");
    if(actor!==(e.hostId||e.ownerId))throw denied();
    const end=new Date();
    if(end<=e.start||end>=e.end||e.finalizedAt)throw new ConflictException("Chỉ kết thúc sớm khi cuộc họp đang diễn ra.");
    await tx.event.update({where:{id,revision:e.revision},data:{plannedEnd:e.end,end,occurred:true,revision:{increment:1}}});
    await tx.review.create({data:{actor,eventId:id,action:"Kết thúc sớm",note:"Giờ kết thúc dự kiến "+e.end.toISOString()}});
    await tx.adminLog.create({data:{actor,target:id,action:"MEETING_FINISHED_EARLY"}});
    await notify(tx,id,[e.ownerId,...e.invitations.filter(i=>!i.blocked).map(i=>i.personId)],"Cuộc họp đã kết thúc sớm");
    return {ok:true};
  }
  const permission=b.action==="invite"?"invite":b.action==="supplement"?"add":b.action==="close"?"close":e.finalizedAt?"correct":actor===b.personId&&actor!==(e.hostId||e.ownerId)&&b.action==="present"?"self":"mark";
  const access=await policy(tx,actor,"meeting.read");
  const selfLive=b.action==="present"&&actor===b.personId&&!e.finalizedAt&&new Date()<e.end;
  if(!selfLive||!access.rights["attendance.self"])requireKeys(access,"attendance."+permission);
  const now=new Date(), live=now<e.end;
  const host=actor===(e.hostId||e.ownerId);
  const roster=new Set([e.ownerId,...e.invitations.filter(i=>!i.blocked).map(i=>i.personId)]);
  if(!roster.has(actor)||(!host && (b.action!=="present"||actor!==b.personId))) throw denied();
  if(now<e.start) throw new ConflictException("Cuộc họp chưa bắt đầu.");
  const personId=b.personId;
  const previous=e.attendance.find(a=>a.personId===personId);
  if(b.action==="supplement"){
    if(live||e.finalizedAt)throw new ConflictException("Chỉ bổ sung thực tế sau giờ họp và trước khi chốt.");
    if(personId===e.ownerId||e.invitations.some(i=>i.personId===personId&&!i.blocked))throw new ConflictException("Đã có trong danh sách.");
    const active=await tx.account.count({where:{id:personId,verified:true,locked:false}});
    if(!active)throw new BadRequestException("Tài khoản không khả dụng.");
    await tx.invitation.upsert({where:{personId_eventId:{personId,eventId:id}},
      create:{eventId:id,personId,addedAt:now,supplemental:true},
      update:{blocked:false,addedAt:now,supplemental:true}});
    await tx.attendance.create({data:{eventId:id,personId,present:true,markedAt:now,markedBy:actor}});
  } else if(b.action==="invite") {
    if(!live||e.finalizedAt) throw new ConflictException("Chỉ mời bổ sung khi cuộc họp đang diễn ra.");
    if(personId===e.ownerId||e.invitations.some(i=>i.personId===personId))
      throw new ConflictException("Người này đã có trong danh sách.");
    const account=await tx.account.findFirst({where:{id:personId,verified:true,locked:false},include:{job:true}});
    if(!account) throw new BadRequestException("Tài khoản không khả dụng.");

    const busy=await tx.invitation.count({where:{personId,blocked:false,reply:"ACCEPTED",
      event:{state:"SCHEDULED",deletedAt:null,start:{lt:e.end},end:{gt:now}}}});
    if(busy) throw new ConflictException("Người này đã xác nhận cuộc họp trùng giờ.");
    await tx.invitation.create({data:{eventId:id,personId,addedAt:now}});
    await notify(tx,id,[personId],"Mời bổ sung vào cuộc họp");
  } else if(b.action==="close") {
    if(live||e.finalizedAt) throw new ConflictException("Chỉ chốt một lần sau giờ kết thúc.");
    if([...roster].some(p=>!e.attendance.some(a=>a.personId===p)))
      throw new ConflictException("Hãy xác nhận có mặt hoặc vắng mặt cho từng người.");
    await tx.event.update({where:{id},data:{finalizedAt:now,finalizedBy:actor}});
  } else {
    if(!roster.has(personId)) throw denied();
    if(!host && (!live||e.finalizedAt||previous?.markedBy!==undefined&&previous.markedBy!==actor)) throw denied();
    if(e.finalizedAt&&!b.reason.trim()) throw new BadRequestException("Cần lý do sửa sau chốt.");
    const present=b.action==="present";
    if(previous?.present===present) return {ok:true};
    const data={markedAt:now,markedBy:actor,present,absenceReason:null};
    await tx.attendance.upsert({where:{eventId_personId:{eventId:id,personId}},
      create:{eventId:id,personId,...data},update:data});
  }
  if(["present","absent","supplement"].includes(b.action)){
    await notify(tx,id,[personId],b.action==="absent"?"Điểm danh • Vắng mặt. Bạn có thể cập nhật lý do trong cuộc họp.":"Điểm danh • Đã tham gia");
  }
  await tx.adminLog.create({data:{actor,target:id,action:JSON.stringify({
    action:b.action,personId,previous:previous?.present,reason:b.reason.trim()
  })}});
  return {ok:true};
}
