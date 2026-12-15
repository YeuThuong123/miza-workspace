// Loaded only by the separate local acceptance stack.
import {PrismaClient} from "@prisma/client";
import {hash} from "@node-rs/argon2";
import {dispatch} from "./delivery";
const db=new PrismaClient();
const people:[string,string,string,string[]][]=[
  ["admin","Quản trị thử nghiệm","staff",["PERSONAL"]],
  ["lan","Nguyễn Ngọc Lan","staff",[]],
  ["minh","Trần Đức Minh","staff",[]],
  ["an","Phạm Minh An","staff",[]],
  ["ceo","Lê Hải Nam","chief",[]],
  ["chair","Ngô Thanh Bình","president",["DIRECT_CHAIR"]],
  ["assistant","Trợ lý Tổng Giám đốc","staff",[]],
  ["secretary","Thư ký Chủ tịch","staff",["PROXY"]],
  ["plan","Điều phối KHĐH","staff",[]]
];
async function seed(){
  const password=process.env.DEMO_PASSWORD;
  if(!password||password.length<16||new URL(process.env.DATABASE_URL!).pathname!=="/miza_review09")throw Error("Isolated demo database only");
  const passwordHash=await hash(password);
  await db.$transaction(async tx=>{
    if(await tx.account.count())return;
    await tx.unit.createMany({data:[
      {id:"chief",name:"Tổng Giám đốc",kind:"POSITION"},
      {id:"president",name:"Chủ tịch HĐQT",kind:"POSITION"}
    ]});
    for(const [index,[id,name,position,grants]] of people.entries()){
      await tx.person.create({data:{id,name,account:{create:{
        email:id+"@miza.test",company:"miza",department:"plan",position,officeId:"office",phone:"090000000"+index,
        verified:true,passwordHash,role:id==="admin"?"ADMIN":id==="chair"?"CHAIRMAN":id==="ceo"?"LEADER":id==="secretary"?"CHAIR_ASSISTANT":["assistant","plan"].includes(id)||grants.length?"COORDINATOR":"EMPLOYEE",
        overrides:{create:id==="admin"?["work.detail","report.work","report.meet","report.attend"].map(code=>({code,level:"A"})):id==="secretary"?["priority.proxy","priority.keep","priority.cancel"].map(code=>({code,level:"U"})):[]},grants:{create:grants.map(permission=>({permission}))}
      }}}});
    }
    const now=Date.now();
    const tomorrow=new Date(now);tomorrow.setDate(tomorrow.getDate()+1);tomorrow.setHours(9,0,0,0);
    const h=3600000;
    await tx.room.create({data:{id:"review-room",name:"Phòng nghiệm thu",location:"Trụ sở Miza",siteId:"hq"}});
    await tx.event.createMany({data:[0,1].map(n=>({
      id:"task-"+n,ownerId:"minh",title:n?"Đánh giá nhà cung cấp":"Rà soát kế hoạch",kind:"PERSONAL" as const,
      place:"Văn phòng",organization:"Miza",start:new Date(+tomorrow+n*h),end:new Date(+tomorrow+(n+1)*h)
    }))});
    async function meeting(id:string,title:string,ownerId:string,guests:string[],time:number,route:string|null=null){
      await tx.event.create({data:{id,title,ownerId,description:"Dữ liệu minh họa phục vụ nghiệm thu",kind:"DIRECT",
        roomId:route?null:"review-room",requestedRoomId:route?"review-room":null,
        start:new Date(time),end:new Date(time+h),state:route?"PENDING":"SCHEDULED",route,
        requesterId:ownerId,requestedAt:route?new Date():null,priority:route==="PRIORITY",urgentReason:route==="PRIORITY"?"Rà soát lịch ưu tiên theo chỉ đạo":null,
        invitations:{create:guests.map(personId=>({personId,blocked:!!route,required:true}))}
      }});
      await dispatch(tx,id,"Lời mời họp thử nghiệm");
    }
    await meeting("review-live","Họp đang diễn ra · điểm danh","lan",["minh"],now-300000);
    await meeting("review-old","Kiểm tra chốt điểm danh","lan",["minh","an"],now-2*h);
    await meeting("review-invite","Giao ban · chờ phản hồi","lan",["minh","an"],+tomorrow+2*h);
    await meeting("review-dual","Kế hoạch hai lãnh đạo","lan",["ceo","chair","an"],+tomorrow+4*h);
    await meeting("review-priority","Kiểm tra lịch trùng","chair",["minh"],+tomorrow,"PRIORITY");
  },{timeout:30000});
}
seed().finally(()=>db.$disconnect());
