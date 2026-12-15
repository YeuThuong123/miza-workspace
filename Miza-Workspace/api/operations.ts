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

import {activeUnits} from "./organization";
import {dispatch,notify,recipients} from "./delivery";
import {interval} from "./schedule";

type DB=Prisma.TransactionClient;
const include={
  owner:{select:{name:true}},requester:{select:{name:true}}, reviews:{orderBy:{at:"desc" as const}},
  invitations:{include:{person:{select:{name:true,account:{select:{job:{select:{name:true}},locked:true,verified:true}}}}}}
};
type Meeting=Prisma.EventGetPayload<{include:typeof include}>;
const allowed=["approve","return","reject","reschedule","external","occurred","resend","note"];
class Decision {
  @ApiProperty({enum:allowed}) @IsIn(allowed) action!:string;
  @ApiProperty() @IsInt() @Min(0) revision!:number;
  @ApiProperty() @IsString() @MaxLength(800) note!:string;
  @ApiProperty() @IsString() @MaxLength(100) person!:string;
  @ApiProperty() @IsString() @MaxLength(40) start!:string;
  @ApiProperty() @IsString() @MaxLength(90000) choices!:string;
}
const deny=()=>new ForbiddenException("Không có quyền xử lý hồ sơ này.");
const stale=()=>new ConflictException("Lịch đã thay đổi. Hãy tải lại danh sách và kiểm tra giờ.");
const bad=(s:string)=>new BadRequestException(s);
function authorizePriority(p:Awaited<ReturnType<typeof policy>>){
  requireKeys(p,"coord.queue");
  if(!(p.role==="CHAIRMAN"&&p.rights["priority.direct"])&&!(p.grants.includes("PROXY")&&p.rights["priority.proxy"]))throw deny();
}
function ids(e:Meeting){
  return [...new Set([e.requesterId||e.ownerId,e.hostId||e.ownerId,...e.invitations.map(i=>i.personId)])];
}
async function schedule(db:DB,e:Meeting){
  const participants=ids(e);
  const start=new Date(e.start);
  start.setTime(Math.floor((+start+25200000)/86400000)*86400000-25200000);
  const end=new Date(+start+7*86400000);
  const room=e.requestedRoomId||e.roomId;
  const rows=await db.event.findMany({where:{
    id:{not:e.id},deletedAt:null,state:"SCHEDULED",
    start:{lt:end},end:{gt:start},
    OR:[{ownerId:{in:participants}},{companions:{some:{personId:{in:participants}}}},{invitations:{some:{blocked:false,personId:{in:participants},reply:{not:"DECLINED"}}}},
      ...(room?[{roomId:room}]:[])]
  },select:{id:true,kind:true,revision:true,start:true,end:true,roomId:true,ownerId:true,title:true,companions:{select:{personId:true}},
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
    id:r.id,revision:r.revision,start:r.start,end:r.end,kind:r.kind,ownerId:r.ownerId,title:r.title,room:!!room&&room===r.roomId,
    affected:[...new Set([r.ownerId,...r.invitations.map(i=>i.personId),...r.companions.flatMap(c=>c.personId?[c.personId]:[])].filter(p=>participants.includes(p)))]
  }));
  return {free,conflicts};
}

@Injectable()
export class Operations {
  constructor(private admin:AdminService){}
  get db(){return this.admin.db}
  async queue(actor:string){
    const p=await policy(this.db,actor,"coord.queue");
    authorizePriority(p);
    const rows=await this.db.event.findMany({where:{deletedAt:null,priority:true,state:"PENDING"},include,orderBy:{start:"asc"}});
    return Promise.all(rows.map(async e=>{
      const room=e.requestedRoomId?await this.db.room.findUnique({where:{id:e.requestedRoomId}}):null;
      const {free,conflicts}=await schedule(this.db,e);
      const safe=await Promise.all(conflicts.map(async c=>({...c,title:c.ownerId===actor||
        (c.kind==="PERSONAL"?await covers(this.db,p,"work.detail",c.ownerId):p.rights["meeting.read"]==="A")?c.title:null})));
      return {id:e.id,title:e.title,owner:e.owner.name,ownerId:e.ownerId,room:room?.name,requester:e.requester?.name,
        requesterId:e.requesterId,requestedAt:e.requestedAt,description:e.description,priority:true,
        start:e.start,end:e.end,revision:e.revision,urgent:e.urgentReason,
        people:e.invitations.map(i=>({id:i.personId,name:i.person.name,required:i.required})),
        external:e.reviews.filter(r=>r.action==="Lịch ngoài").map(r=>({id:r.id,reference:r.note})),
        free,conflicts:safe};
    }));
  }
  async journal(actor:string){
    const p=await policy(this.db,actor,"coord.log");authorizePriority(p);
    const events=await this.db.event.findMany({where:{priority:true},orderBy:{start:"desc"},
      select:{id:true,title:true,start:true,owner:{select:{name:true}},requester:{select:{name:true}},requestedAt:true,
        reviews:{orderBy:{at:"desc"}}}});
    const ids=events.map(e=>e.id);
    const people=await this.db.person.findMany({where:{id:{in:events.flatMap(e=>e.reviews.map(r=>r.actor))}},select:{id:true,name:true}});
    const messages=await this.db.notice.findMany({where:{OR:[{eventId:{in:ids}},{priorityId:{in:ids}}]},orderBy:{createdAt:"desc"},
      select:{eventId:true,priorityId:true,message:true,status:true,createdAt:true,sentAt:true,person:{select:{name:true}}}});
    return events.map(e=>({...e,reviews:e.reviews.map(r=>({...r,actor:people.find(a=>a.id===r.actor)?.name||r.actor})),
      messages:messages.filter(m=>(m.priorityId||m.eventId)===e.id)}));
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
      const key:Record<string,string>={approve:"coord.approve",return:"coord.return",reject:"coord.reject",external:"coord.conflict",reschedule:"coord.move",note:"coord.queue",resend:"meeting.resend",occurred:"attendance.occurred"};
      requireKeys(p,key[b.action]);
      if(["resend","occurred"].includes(b.action))requireKeys(p,"meeting.read");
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
      authorizePriority(p);
      if(!e.priority||e.state!=="PENDING"||e.route!=="PRIORITY")throw deny();
      if(b.action==="external"||b.action==="note"){
        if(!note)throw bad("Nhập mã lịch ngoài hoặc nội dung ghi chú.");
        if(b.action==="external"&&e.reviews.some(r=>r.action==="Lịch ngoài"&&r.note===note))throw bad("Mã lịch ngoài đã được ghi nhận.");
        await update({});await review(b.action==="external"?"Lịch ngoài":"Ghi nhận trao đổi");return {ok:true};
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
        await update({start:next,end:new Date(+next+(+e.end-+e.start))});
        await review("Đổi giờ đề nghị");await notify(tx,id,[e.ownerId],"Đã đề xuất giờ mới");return {ok:true};
      }
      if(b.action!=="approve"||e.start<=now)throw bad("Cần chọn khung giờ trong tương lai.");
      if(e.invitations.some(i=>!i.person.account?.verified||i.person.account.locked))throw bad("Có tài khoản không khả dụng. Hãy trả lại đề nghị.");
      if(e.requestedRoomId){
        const room=await tx.room.findUnique({where:{id:e.requestedRoomId}});
        if(!room?.active||!activeUnits(await tx.unit.findMany()).some(u=>u.id===room.siteId))throw bad("Phòng hoặc cơ sở không khả dụng.");
      }
      if(!e.requesterId||!await tx.account.count({where:{id:e.requesterId,role:"CHAIRMAN",verified:true,locked:false}}))
        throw bad("Cần người đăng ký cập nhật Chủ tịch yêu cầu trước khi chốt.");
      const external=e.reviews.filter(r=>r.action==="Lịch ngoài");
      if(conflicts.length||external.length)requireKeys(p,"coord.conflict");
      let choices:Record<string,{action:string;note:string}>;
      try{choices=JSON.parse(b.choices)}catch{throw bad("Dữ liệu xử lý không hợp lệ.");}
      if(!choices||typeof choices!=="object"||Array.isArray(choices)||Object.keys(choices).length!==conflicts.length+external.length)throw stale();
      const decision=(key:string)=>{
        const v=choices[key];
        if(!v||typeof v.note!=="string"||!v.note.trim()||v.note.length>800)throw bad("Ghi rõ chỉ đạo hoặc kết quả cho từng xung đột.");
        requireKeys(p,v.action==="keep"?"priority.keep":"priority.cancel");
        return {action:v.action,reason:v.note.trim()};
      };
      for(const x of external){
        const v=decision("ext:"+x.id);
        if(!["keep","confirmed"].includes(v.action))throw bad("Cần xác nhận xử lý lịch ngoài.");
        await tx.review.create({data:{actor,eventId:id,related:x.id,action:v.action==="keep"?"Cho phép giữ lịch ngoài":"Đã xác nhận hủy bên ngoài",note:x.note+" · "+v.reason}});
      }
      const instructions:{people:string[];reason:string}[]=[];
      for(const c of conflicts){
        if(!c.affected.length)throw bad("Phòng đã được đặt bởi người ngoài danh sách. Hãy đổi phòng hoặc giờ.");
        const v=decision(c.id+"@"+c.revision);
        const started=c.start<=new Date();
        const keep=v.action==="keep";
        if(keep&&c.room)throw bad("Không thể giữ hai lịch cùng phòng. Hãy đổi phòng hoặc giờ.");
        if(!keep&&v.action!==(started?"confirmed":"cancel"))throw bad("Cần kiểm tra lại trạng thái từng lịch trùng.");
        const action=keep?"Cho phép giữ lịch":started?"Xác nhận đã hủy lịch đang diễn ra":"Hủy lịch trùng";
        await tx.review.create({data:{eventId:id,actor,action,related:c.id,note:v.reason}});
        if(keep){
          instructions.push({people:c.affected,reason:v.reason});
          continue;
        }
        const reason="Theo chỉ đạo ưu tiên của Chủ tịch · "+v.reason;
        const old=await tx.event.update({where:{id:c.id,revision:c.revision,deletedAt:null,state:"SCHEDULED"},
          data:{deletedAt:new Date(),state:"CANCELLED",cancelReason:reason,revision:{increment:1}},
          include:{companions:true,invitations:true}});
        await tx.review.create({data:{actor,eventId:c.id,action:"Hủy theo ưu tiên",note:reason,related:id}});
        await dispatch(tx,old.id,"Lịch đã hủy theo chỉ đạo ưu tiên",[],id);
        const sent=new Set([old.ownerId,...old.invitations.filter(i=>!i.blocked).map(i=>i.personId)]);
        const others=[old.hostId,...old.companions.map(c=>c.personId)].filter((x):x is string=>!!x&&!sent.has(x));
        await notify(tx,old.id,others,"Lịch liên quan đã hủy theo chỉ đạo Chủ tịch",id);
      }
      await tx.invitation.updateMany({where:{eventId:id},data:{blocked:false,reply:"PENDING"}});
      await update({state:"SCHEDULED",roomId:e.requestedRoomId,requestedRoomId:null,decision:note||null});
      await review("Đã chốt");await dispatch(tx,id,"Lịch họp đã chốt");
      for(const item of instructions)await notify(tx,id,item.people,"Chủ tịch cho phép giữ lịch trùng · "+item.reason,id);
      await notify(tx,id,[...new Set([e.ownerId,e.requesterId])],"Đề nghị đã được chốt");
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
        target:n.event.priority&&n.message==="Đề nghị ưu tiên cần xử lý"?"priority":access?(meeting?"meeting":"calendar"):n.message.includes("thu hồi")?"none":n.event.priority?"priority":"none",eventId:n.eventId};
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
    ]},include:{owner:{include:{account:{select:{role:true}}}},room:true,companions:true,attendance:true,invitations:{include:{person:true}}},orderBy:{start:"asc"}});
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
      if(attend&&!personal&&(own||host)&&e.owner.account?.role==="CHAIRMAN"&&!e.invitations.some(i=>i.personId===e.ownerId)){
        guests.unshift({name:e.owner.name,absenceReason:absence(e.ownerId),reason:"",supplemental:false,reply:"Chủ tịch đăng ký",actual:actual(e.ownerId),extra:false,required:false});
      }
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
  @Get("priority-log") async journal(@Req() r:Request){return this.service.journal(await this.auth.current(r))}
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
