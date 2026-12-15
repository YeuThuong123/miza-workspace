import {joinLink} from "./join";
import {expireInvitations} from "./deadline";
import {policy,requireKeys,covers,units as scopeUnits} from "./policy";
import {BadRequestException,Body,ConflictException,Controller,ForbiddenException,Get,Injectable,Param,Post,Query,Req} from "@nestjs/common";
import {ApiCookieAuth,ApiProperty,ApiTags} from "@nestjs/swagger";
import {IsIn,IsInt,IsString,MaxLength,Min} from "class-validator";
import type {Request} from "express";
import { Prisma } from "@prisma/client";
import {AdminService} from "./admin";
import {AuthService} from "./auth";
import {leader} from "./live";
import {activeUnits} from "./organization";
import {dispatch,notify,recipients} from "./delivery";
import {interval} from "./schedule";

type DB=Prisma.TransactionClient;
const include={
  owner:{select:{name:true}}, reviews:{orderBy:{at:"desc" as const}},
  invitations:{include:{person:{select:{name:true,account:{select:{job:{select:{name:true}},locked:true,verified:true}}}}}}
};
type Meeting=Prisma.EventGetPayload<{include:typeof include}>;
const allowed=["approve","return","reject","reschedule","escalate","release","occurred","resend","note"];
class Decision {
  @ApiProperty({enum:allowed}) @IsIn(allowed) action!:string;
  @ApiProperty() @IsInt() @Min(0) revision!:number;
  @ApiProperty() @IsString() @MaxLength(800) note!:string;
  @ApiProperty() @IsString() @MaxLength(100) person!:string;
  @ApiProperty() @IsString() @MaxLength(40) start!:string;
  @ApiProperty() @IsString() @MaxLength(10000) choices!:string;
}
const deny=()=>new ForbiddenException("Không có quyền xử lý hồ sơ này.");
const stale=()=>new ConflictException("Lịch đã thay đổi. Hãy tải lại danh sách và kiểm tra giờ.");
const bad=(s:string)=>new BadRequestException(s);
const roles=async(db:DB,actor:string)=>(await db.grant.findMany({where:{accountId:actor}})).map(g=>g.permission);
function can(route:string|null,grants:string[]){
  if(route==="PRIORITY")return grants.some(g=>["DIRECT_CHAIR","PROXY"].includes(g));
  return grants.includes(route==="BOTH"?"CEO":route||"COORDINATE");
}
function ids(e:Meeting){
  return [...new Set([e.ownerId,...e.invitations.filter(i=>e.priority||i.required||i.personId===e.hostId||leader(i.person.account?.job.name||"")).map(i=>i.personId)])];
}
async function schedule(db:DB,e:Meeting){
  const participants=ids(e);
  const start=new Date(e.start);
  start.setTime(Math.floor((+start+25200000)/86400000)*86400000-25200000);
  const end=new Date(+start+7*86400000);
  const room=e.requestedRoomId||e.roomId;
  const rows=await db.event.findMany({where:{
    id:{notIn:[e.id,...(e.sourceId?[e.sourceId]:[])]},deletedAt:null,state:"SCHEDULED",
    start:{lt:end},end:{gt:start},
    OR:[{ownerId:{in:participants}},{invitations:{some:{blocked:false,personId:{in:participants},reply:{not:"DECLINED"}}}},
      ...(room?[{roomId:room}]:[])]
  },select:{id:true,kind:true,revision:true,start:true,end:true,roomId:true,ownerId:true,
    invitations:{where:{blocked:false,reply:{not:"DECLINED"}},select:{personId:true}}}});
  const free:Date[]=[];
  const duration=+e.end-+e.start;
  for(let d=0;d<7&&free.length<6;d++){
    for(let t=480;t+duration/60000<=1080&&free.length<6;t+=30){
      const from=+start+d*86400000+t*60000;
      if(from>Date.now()&&from!==+e.start&&!rows.some(r=>+r.start<from+duration&&+r.end>from))free.push(new Date(from));
    }
  }
  const conflicts=rows.filter(r=>r.start<e.end&&r.end>e.start).map(r=>({
    id:r.id,revision:r.revision,start:r.start,end:r.end,kind:r.kind,room:!!room&&room===r.roomId,
    affected:[r.ownerId,...r.invitations.map(i=>i.personId)].filter(p=>participants.includes(p))
  }));
  return {free,conflicts};
}

@Injectable()
export class Operations {
  constructor(private admin:AdminService){}
  get db(){return this.admin.db}
  async queue(actor:string){
    const p=await policy(this.db,actor,"coord.queue");
    const grants=p.grants;
    const routes=["CEO","CHAIR","BOTH","PRIORITY","COORDINATE"].filter(r=>can(r,grants)||(r!=="PRIORITY"&&["A","D"].includes(p.rights["coord.queue"])));
    const rows=await this.db.event.findMany({where:{deletedAt:null,OR:[
      {state:"PENDING",route:{in:routes},...(p.rights["coord.queue"]==="D"?{owner:{account:{department:{in:await scopeUnits(this.db,p)}}}}:{})},
      ...(grants.includes("COORDINATE")?[{escalated:true,state:"SCHEDULED"}]:[])
    ]},include,orderBy:[{priority:"desc"},{start:"asc"}]});
    return Promise.all(rows.map(async e=>{
      const roomId=e.roomId||e.requestedRoomId;
      const room=roomId?await this.db.room.findUnique({where:{id:roomId}}):null;
      return {id:e.id,title:e.title,owner:e.owner.name,ownerId:e.ownerId,room:room?.name,
        description:e.description,route:e.route,priority:e.priority,escalated:e.escalated,
        start:e.start,end:e.end,revision:e.revision,urgent:e.urgentReason,reviews:p.rights["coord.log"]?e.reviews:[],
        people:e.invitations.map(i=>({id:i.personId,name:i.person.name,required:i.required,blocked:i.blocked})),
        ...await schedule(this.db,e)};
    }));
  }
  async history(actor:string,id:string){
    const e=await this.db.event.findUnique({where:{id},select:{ownerId:true,hostId:true,kind:true}});
    if(!e||![e.ownerId,e.hostId].includes(actor)||["PERSONAL","HOLD"].includes(e.kind))throw deny();
    const p=await policy(this.db,actor,"meeting.read","notice.history");
    const reviews=await this.db.review.findMany({where:{eventId:id},orderBy:{at:"desc"}});
    const people=await this.db.person.findMany({where:{id:{in:reviews.map(r=>r.actor)}}});
    const notices=await this.db.notice.findMany({where:{eventId:id,event:{invitations:{some:{blocked:false}}}},
      include:{person:{select:{name:true}}},orderBy:{createdAt:"desc"},take:100});
    const guests=await this.db.invitation.findMany({where:{eventId:id,blocked:false}});
    return {reviews:reviews.map(r=>({action:r.action,at:r.at,actor:people.find(p=>p.id===r.actor)?.name,note:r.related?"Đã ghi chỉ đạo xử lý xung đột":r.note})),
      notices:notices.filter(n=>guests.some(g=>g.personId===n.personId)).map(n=>({id:n.id,person:n.person.name,message:n.message,status:n.status,attempts:n.attempts,at:n.createdAt,error:n.error}))};
  }
  async decide(actor:string,id:string,b:Decision){
    try{return await this.db.$transaction(async tx=>{
      const e=await tx.event.findFirst({where:{id,deletedAt:null,kind:{in:["DIRECT","ONLINE","HYBRID"]}},include});
      if(!e||e.revision!==b.revision)throw stale();
      const p=await policy(tx,actor);
      const grants=p.grants, now=new Date(), note=b.note.trim();
      const key:Record<string,string>={approve:"coord.approve",return:"coord.return",reject:"coord.reject",release:"coord.conflict",reschedule:"coord.move",note:"coord.queue",escalate:"meeting.request",resend:"meeting.resend",occurred:"attendance.occurred"};
      requireKeys(p,key[b.action]);
      if(["escalate","resend","occurred"].includes(b.action))requireKeys(p,"meeting.read");
      else {
        requireKeys(p,"coord.queue");
        for(const k of ["coord.queue",key[b.action]])if(p.rights[k]==="D"&&!await covers(tx,p,k,e.ownerId))throw deny();
      }
      if(b.action==="resend")requireKeys(p,"notice.retry");
      const owner=e.ownerId===actor, host=actor===(e.hostId||e.ownerId);
      const review=(action:string,related?:string)=>tx.review.create({data:{eventId:id,actor,action,note,related}});
      const update=(data:Prisma.EventUncheckedUpdateInput)=>tx.event.update({where:{id,revision:e.revision},data:{...data,revision:{increment:1}}});
      if(b.action==="occurred"){
        if(!host||e.state!=="SCHEDULED"||e.end>now||e.occurred)throw deny();
        await update({occurred:true});await review("Đã diễn ra");return {ok:true};
      }
      if(b.action==="resend"){
        if(!owner||e.end<=now||e.state!=="SCHEDULED")throw deny();
        if(!e.invitations.some(i=>i.personId===b.person&&!i.blocked))throw bad("Lời mời chưa được phát hành.");
        const recent=await tx.notice.count({where:{eventId:id,personId:b.person,message:"Gửi lại lời mời",createdAt:{gt:new Date(+now-60000)}}});
        if(recent)throw bad("Vui lòng chờ một phút trước khi gửi lại.");
        await notify(tx,id,[b.person],"Gửi lại lời mời");await review("Gửi lại lời mời",b.person);return {ok:true};
      }
      if(b.action==="escalate"){
        if(!owner||e.state!=="SCHEDULED"||e.start<=now||e.escalated||!e.invitations.some(i=>i.required&&i.blocked))throw deny();
        await update({escalated:true});await review("Đề nghị KHĐH");
        await notify(tx,id,await recipients(tx,"COORDINATE"),"Cần xử lý trùng lịch");return {ok:true};
      }
      const escalated=e.escalated&&e.state==="SCHEDULED";
      if(escalated?!grants.includes("COORDINATE"):!(e.state==="PENDING"&&(can(e.route,grants)||(!e.priority&&["A","D"].includes(p.rights["coord.queue"])))))throw deny();
      if(b.action==="note"){
        if(!note)throw bad("Nhập nội dung trao đổi.");
        await review("Ghi nhận trao đổi");await notify(tx,id,[e.ownerId],"Điều phối đã ghi chú");return {ok:true};
      }
      if(escalated){
        if(b.action!=="release")throw deny();
        const blocked=e.invitations.filter(i=>i.blocked);
        const release:string[]=[];
        for(const i of blocked){
          const busy=await tx.invitation.count({where:{personId:i.personId,reply:"ACCEPTED",blocked:false,
            event:{deletedAt:null,state:"SCHEDULED",start:{lt:e.end},end:{gt:e.start}}}});
          if(!busy&&i.person.account?.verified&&!i.person.account.locked)release.push(i.personId);
        }
        if(!release.length||e.start<=now)throw bad("Chưa có người hết trùng lịch hoặc cuộc họp đã bắt đầu.");
        await tx.invitation.updateMany({where:{eventId:id,personId:{in:release}},data:{blocked:false,reply:"PENDING"}});
        await update({escalated:blocked.some(i=>i.required&&!release.includes(i.personId))});
        await notify(tx,id,release,"Lời mời sau điều phối");await review("Phát hành sau điều phối");
        return {ok:true};
      }
      if(["return","reject"].includes(b.action)){
        if(!note)throw bad("Cần ghi lý do.");
        await update({state:b.action==="return"?"RETURNED":"REJECTED",decision:note});
        const label=b.action==="return"?"Cần bổ sung":"Đã từ chối đề nghị";
        await review(label);await notify(tx,id,[e.ownerId],label);return {ok:true};
      }
      const {free,conflicts}=await schedule(tx,e);
      if(b.action==="reschedule"){
        const next=free.find(t=>t.toISOString()===b.start);
        if(!next)throw stale();
        const both=e.route==="CHAIR"&&e.invitations.some(i=>leader(i.person.account?.job.name||"")&&/tổng giám đốc/i.test(i.person.account?.job.name||""));
        await update({start:next,end:new Date(+next+(+e.end-+e.start)),route:both?"BOTH":e.route});
        await review("Đổi giờ đề nghị");await notify(tx,id,[e.ownerId],"Đã đề xuất giờ mới");return {ok:true};
      }
      if(b.action!=="approve"||e.start<=now)throw bad("Cần chọn khung giờ trong tương lai.");
      if(e.invitations.some(i=>!i.person.account?.verified||i.person.account.locked))throw bad("Có tài khoản không khả dụng. Hãy trả lại đề nghị.");
      if(e.requestedRoomId){
        const room=await tx.room.findUnique({where:{id:e.requestedRoomId}});
        if(!room?.active||!activeUnits(await tx.unit.findMany()).some(u=>u.id===room.siteId))throw bad("Phòng hoặc cơ sở không khả dụng.");
      }
      if(conflicts.length&&!e.priority)throw bad("Còn lịch trùng. Chọn giờ trống hoặc trả lại đề nghị.");
      if(e.route==="BOTH"){
        await update({route:"CHAIR"});await review("Tổng Giám đốc đã duyệt");
        await notify(tx,id,await recipients(tx,"CHAIR"),"Chờ chốt lịch Chủ tịch");return {ok:true};
      }
      if(e.priority&&conflicts.length){
        if(!note)throw bad("Cần ghi rõ chỉ đạo xử lý từng lịch trùng.");
        let choices:Record<string,string>;
        try{choices=JSON.parse(b.choices)}catch{throw bad("Chọn xử lý cho từng lịch.");}
        if(!choices||typeof choices!=="object"||Array.isArray(choices))throw bad("Cần chọn chỉ đạo cho từng lịch.");
        for(const c of conflicts){
          const resolution=choices?.[c.id+"@"+c.revision];
          if(resolution==="keep"&&!c.room){requireKeys(p,"priority.keep");await review("Cho phép giữ lịch",c.id);continue;}
          if(resolution!=="cancel"||c.start<=now)throw bad("Chưa xử lý xong xung đột. Không thể hủy lịch đã bắt đầu hoặc giữ phòng trùng.");
          requireKeys(p,"priority.cancel");
          const old=await tx.event.update({where:{id:c.id,revision:c.revision,deletedAt:null},data:{deletedAt:now,
            state:"CANCELLED",cancelReason:"Theo chỉ đạo ưu tiên của Chủ tịch",revision:{increment:1}}});
          await review("Hủy lịch trùng",c.id);
          await tx.review.create({data:{actor,eventId:c.id,action:"Hủy theo ưu tiên",note:"Theo chỉ đạo của Chủ tịch",related:id}});
          await dispatch(tx,old.id,"Lịch đã hủy theo chỉ đạo ưu tiên");
        }
      }
      const blocked=await tx.invitation.findMany({where:{personId:{in:e.invitations.map(i=>i.personId)},blocked:false,reply:"ACCEPTED",
        event:{id:{not:id},deletedAt:null,state:"SCHEDULED",start:{lt:e.end},end:{gt:e.start}}}});
      await tx.invitation.updateMany({where:{eventId:id},data:{blocked:false,reply:"PENDING"}});
      if(!e.priority&&blocked.length)await tx.invitation.updateMany({where:{eventId:id,personId:{in:blocked.map(i=>i.personId)}},data:{blocked:true}});
      await update({state:"SCHEDULED",roomId:e.requestedRoomId,requestedRoomId:null,decision:note||null});
      await review("Đã chốt");await dispatch(tx,id,"Lịch họp đã chốt");
      await notify(tx,id,[e.ownerId],"Đề nghị đã được chốt");
      return {ok:true};
    },{isolationLevel:"Serializable",timeout:20000})}catch(err){
      if(err instanceof Prisma.PrismaClientKnownRequestError||String(err).includes("room_no_overlap"))throw stale();
      throw err;
    }
  }

  async notices(actor:string){
    const {rights}=await policy(this.db,actor);
    if(!rights["notice.read"])return {count:0,rows:[]};
    const rows=await this.db.notice.findMany({where:{personId:actor},orderBy:{createdAt:"desc"},take:100,include:{
      event:{select:{title:true,ownerId:true,kind:true,priority:true,start:true,end:true,deletedAt:true,state:true,link:true,room:{select:{meetLink:true}},invitations:{where:{personId:actor,blocked:false}}}}
    }});
    const count=await this.db.notice.count({where:{personId:actor,seenAt:null}});
    return {count,rows:rows.map(n=>{
      const mine=n.event.ownerId===actor, meeting=!["PERSONAL","HOLD"].includes(n.event.kind);
      const access=mine||n.event.invitations.length>0;
      return {link:joinLink(n.event,access&&!n.message.includes("thu hồi"),rights),id:n.id,at:n.createdAt,message:n.message,seen:n.seenAt,title:access?n.event.title:"",start:access?n.event.start:null,
        target:access?(meeting?"meeting":"calendar"):n.message.includes("thu hồi")?"none":n.event.priority?"priority":"queue",eventId:n.eventId};
    })};
  }
  async report(actor:string,from:string,to:string,person?:string){
    if(!from||!to)throw bad("Chọn ngày bắt đầu và ngày kết thúc.");
    const start=interval({day:from,start:"00:00",end:"01:00",revision:0}).start;
    const end=new Date(+interval({day:to,start:"00:00",end:"01:00",revision:0}).start+86400000);
    if(start>=end||+end-+start>366*86400000)throw bad("Chọn khoảng ngày hợp lệ, tối đa 366 ngày.");
    const id=person||actor;
    const p=await policy(this.db,actor);
    const [work,meet,attend]=await Promise.all(["report.work","report.meet","report.attend"].map(k=>covers(this.db,p,k,id)));
    if(!work&&!meet&&!attend)throw deny();
    await expireInvitations(this.db,{start:{gte:start,lt:end},OR:[{ownerId:id},{hostId:id},{invitations:{some:{personId:id}}}]});
    const rows=await this.db.event.findMany({where:{start:{gte:start,lt:end},kind:{not:"HOLD"},OR:[
      {ownerId:id},{kind:{not:"PERSONAL"},state:{in:["SCHEDULED","CANCELLED"]},invitations:{some:{personId:id,blocked:false}}}
    ]},include:{owner:true,room:true,companions:true,attendance:true,invitations:{include:{person:true}}},orderBy:{start:"asc"}});
    return rows.filter(e=>e.kind==="PERSONAL"?work:meet||attend).map(e=>{
      const own=e.ownerId===id, host=(e.hostId||e.ownerId)===id, personal=e.kind==="PERSONAL";
      const actual=(pid:string)=>{
        if(!attend||e.deletedAt||e.state!=="SCHEDULED")return "—";
        if(e.start>new Date())return "Chưa đến giờ";
        const a=e.attendance.find(a=>a.personId===pid);
        return a?a.present?"Đã tham gia":"Vắng mặt":"Chưa điểm danh";
      };
      const absence=(pid:string)=>actual(pid)==="Vắng mặt"?
        e.attendance.find(a=>a.personId===pid)?.absenceReason||e.invitations.find(i=>i.personId===pid)?.declineReason||"":"";
      const reply=(r:string)=>r==="ACCEPTED"?"Đã xác nhận":r==="DECLINED"?"Từ chối":"Chờ phản hồi";
      const invitation=e.invitations.find(i=>attend&&i.personId===id&&!i.blocked);
      const guests=e.invitations.filter(i=>attend&&!i.blocked&&(own||host||i.personId===id)).map(i=>({
        name:i.person.name,absenceReason:absence(i.personId),reason:i.declineReason||"",supplemental:i.supplemental,reply:i.supplemental?"Bổ sung thực tế":reply(i.reply),actual:actual(i.personId),extra:!!i.addedAt,required:i.required
      }));
      return {id:e.id,title:e.title,kind:e.kind,start:e.start,end:e.end,personal,own,host,owner:e.owner.name,
        state:e.deletedAt?"CANCELLED":e.state,occurred:e.occurred,completed:e.completed,invited:!!invitation,supplemental:!!invitation?.supplemental,
        absenceReason:absence(id),reason:invitation?.declineReason||"",reply:invitation?.supplemental?"Bổ sung thực tế":invitation?reply(invitation.reply):"—",actual:personal?"—":actual(id),
        place:e.room?.name||e.place||(e.kind==="ONLINE"?"Trực tuyến":""),organization:e.organization||"",
        companions:e.companions.map(c=>c.name).join(", "),guests};
    });
  }
}

@ApiTags("Điều hành")
@ApiCookieAuth()
@Controller("ops")
export class OpsController{
  constructor(private auth:AuthService,private service:Operations){}
  @Get("queue") async queue(@Req() r:Request){return this.service.queue(await this.auth.current(r))}
  @Get("history/:id") async history(@Req() r:Request,@Param("id") id:string){
    return this.service.history(await this.auth.current(r),id)
  }
  @Post("decision/:id") async act(@Req() r:Request,@Param("id") id:string,@Body() body:Decision){
    return this.service.decide(await this.auth.current(r),id,body)
  }
  @Get("notices") async notices(@Req() r:Request){return this.service.notices(await this.auth.current(r))}
  @Post("read/:id") async read(@Req() r:Request,@Param("id") id:string){
    const actor=await this.auth.current(r);
    await policy(this.service.db,actor,"notice.read");
    return this.service.db.notice.updateMany({where:{personId:actor,seenAt:null,...(id==="all"?{}:{id})},data:{seenAt:new Date()}});
  }
  @Get("report") async report(@Req() r:Request,@Query("from") from:string,@Query("to") to:string,@Query("person") person:string){
    return this.service.report(await this.auth.current(r),from,to,person);
  }
}
