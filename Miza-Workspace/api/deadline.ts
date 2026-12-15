import {Prisma} from "@prisma/client";

// Invitations added during a meeting stay open until it ends.
export function expireInvitations(db:Prisma.TransactionClient,scope:Prisma.EventWhereInput={},now=new Date()){
  return db.invitation.updateMany({
    where:{blocked:false,supplemental:false,reply:"PENDING",
      event:{AND:[scope,{deletedAt:null,state:"SCHEDULED",kind:{in:["DIRECT","ONLINE","HYBRID"]},start:{lte:now}}]},
      OR:[{addedAt:null},{event:{end:{lte:now}}}]},
    data:{reply:"DECLINED",declineReason:"chưa xác nhận tham gia",respondedAt:now}
  });
}
