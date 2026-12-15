import {expireInvitations} from "./deadline";
import { Worker } from "bullmq";
const worker = new Worker(
  "system",
  async (job) => {
    if (job.name !== "ping") throw new Error("Unknown job");
    return { status: "ok" };
  },
  { connection: { host: process.env.REDIS_HOST || "localhost" } },
);
worker.on("error", console.error);
process.on("SIGTERM", async () => {
  await worker.close();
});

import {PrismaClient} from "@prisma/client";
import {sendBatch} from "./delivery";
const db=new PrismaClient();
let processing=false;
const poll=setInterval(async()=>{
  if(processing)return;
  processing=true;
  try{await expireInvitations(db);await sendBatch(db);}
  catch(e){if((e as {code?:string}).code!=="P2021")console.error("Chưa thể xử lý lời mời hoặc hàng đợi email");}
  finally{processing=false}
},4000);
process.on("SIGTERM",()=>{clearInterval(poll);void db.$disconnect()});
