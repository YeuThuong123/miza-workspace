import {joinLink} from "./join";
import {accessFields,resolve,fullAdminEmail} from "./policy";
import { Prisma, PrismaClient } from "@prisma/client";
import { createTransport } from "nodemailer";

type DB=Prisma.TransactionClient;
export async function notify(tx:DB,eventId:string,people:string[],message:string,priorityId?:string) {
  const ids=[...new Set(people)];
  if(!ids.length)return;
  await tx.notice.createMany({data:ids.map(personId=>({eventId,personId,message,priorityId}))});
}

export async function recipients(tx:DB,route:string) {
  if(route!=="PRIORITY")return [];
  const permissions=["PROXY","DIRECT_CHAIR"];
  const users=await tx.account.findMany({where:{verified:true,locked:false,OR:[
    {grants:{some:{permission:{in:permissions}}}},
    {email:{equals:fullAdminEmail,mode:"insensitive"},role:"ADMIN"}
  ]},select:accessFields});
  return users.filter(u=>{const p=resolve(u);return p.rights["coord.queue"]&&(p.rights["priority.proxy"]||p.role==="CHAIRMAN"&&p.rights["priority.direct"])}).map(g=>g.id);
}

export async function dispatch(tx:DB,id:string,action:string,removed:string[]=[],priorityId?:string){
  const e=await tx.event.findUniqueOrThrow({where:{id},include:{invitations:true}});
  const active=e.invitations.filter(i=>!i.blocked).map(i=>i.personId);
  await tx.notice.updateMany({where:{eventId:id,status:"QUEUED"},data:{status:"SUPERSEDED"}});
  const lost=removed.filter(p=>!active.includes(p));
  await notify(tx,id,lost,"Lời mời trước đã được thu hồi");
  if(e.state==="PENDING"){
    await notify(tx,id,await recipients(tx,e.route||"COORDINATE"),"Đề nghị ưu tiên cần xử lý");
    await notify(tx,id,[e.ownerId],"Đã tiếp nhận đề nghị");
  }else{
    await notify(tx,id,e.deletedAt?[e.ownerId,...active]:active,action,priorityId);
  }
}

const smtp=createTransport({host:process.env.SMTP_HOST||"127.0.0.1",port:1025,connectionTimeout:4000,socketTimeout:8000});
export async function sendBatch(db:PrismaClient){
  const rows=await db.notice.findMany({
    where:{status:"QUEUED",nextAttempt:{lte:new Date()}},
    orderBy:{createdAt:"asc"},take:20,
    include:{person:{include:{account:{select:accessFields}}},
      event:{select:{link:true,room:{select:{meetLink:true}},id:true,start:true,end:true,kind:true,title:true,ownerId:true,state:true,deletedAt:true,route:true,escalated:true,
        invitations:{where:{blocked:false},select:{personId:true}}}}}
  });
  for(const row of rows){
    const claimed=await db.notice.updateMany({where:{id:row.id,status:"QUEUED",nextAttempt:row.nextAttempt},
      data:{nextAttempt:new Date(Date.now()+60000),attempts:{increment:1}}});
    if(!claimed.count)continue;
    const account=row.person.account,e=row.event;
    const authorized=e.ownerId===row.personId||e.invitations.some(i=>i.personId===row.personId);
    const generic=!!row.priorityId&&!authorized||row.message==="Lời mời trước đã được thu hồi"||row.message.startsWith("Lịch liên quan đã hủy");
    if(!account?.verified||account.locked||(!authorized&&!generic&&
      !((await recipients(db,e.escalated?"COORDINATE":e.route||"COORDINATE")).includes(row.personId)&&(e.state==="PENDING"||e.escalated)))){
      await db.notice.update({where:{id:row.id},data:{status:"SKIPPED"}});continue;
    }
    try{
      const time=(d:Date)=>d.toLocaleString("vi-VN",{timeZone:"Asia/Ho_Chi_Minh"});
      const destination=!authorized?(e.route==="PRIORITY"?"priority":"queue"):["PERSONAL","HOLD"].includes(e.kind)?"calendar":"meeting";
      const url=(process.env.WEB_URL||"http://127.0.0.1:3000")+"/?"+destination+"="+encodeURIComponent(e.id);
      const meet=authorized&&!generic&&e.end>new Date()?joinLink(e,true,resolve(account).rights):null;
      const body=generic?row.message:[row.message,e.title,time(e.start)+" – "+time(e.end),
        e.deletedAt?"Lịch đã hủy":e.kind==="DIRECT"?"Họp trực tiếp":e.kind==="HYBRID"?"Họp kết hợp":"Họp trực tuyến",
        ...(meet?["Tham gia Google Meet · "+meet]:[]),
        "Đăng nhập Miza để xem chi tiết và phản hồi lời mời.",url].join("\n");
      await smtp.sendMail({from:"Miza <calendar@miza.test>",to:account.email,subject:"Miza · "+(row.message.startsWith("Chủ tịch cho phép")?"Chỉ đạo tham dự":row.message.slice(0,90)),text:body});
      await db.notice.updateMany({where:{id:row.id,status:"QUEUED"},data:{status:"SENT",sentAt:new Date(),error:null}});
    }catch{
      await db.notice.updateMany({where:{id:row.id,status:"QUEUED"},data:{
        status:row.attempts>=3?"FAILED":"QUEUED",error:"Không thể gửi qua SMTP",
        nextAttempt:new Date(Date.now()+15000*2**row.attempts)}});
    }
  }
}
