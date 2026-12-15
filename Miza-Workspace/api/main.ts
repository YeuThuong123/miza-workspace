import {ProfileController} from "./profile";
import {joinLink} from "./join";
import {expireInvitations} from "./deadline";
import {AccessController} from "./access";
import {policy} from "./policy";
import {Operations,OpsController} from "./operations";
import { MeetingController, MeetingService } from "./meetings";
import { ScheduleController, ScheduleService } from "./schedule";
import { AdminController, AdminService } from "./admin";
import "reflect-metadata";
import { AuthService, AuthController } from "./auth";
import { ThrottlerModule } from "@nestjs/throttler";
import { Req, ValidationPipe } from "@nestjs/common";
import type { Request, Response, NextFunction } from "express";
import cookieParser = require("cookie-parser");
import { ApiCookieAuth } from "@nestjs/swagger";
import {
  Controller,
  Get,
  Module,
  Injectable,
  Query,
  DefaultValuePipe,
  ParseIntPipe,
  BadRequestException,
  ServiceUnavailableException,
} from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import {
  SwaggerModule,
  DocumentBuilder,
  ApiQuery,
  ApiOperation,
} from "@nestjs/swagger";
import { PrismaClient } from "@prisma/client";
import { Queue } from "bullmq";

@Injectable()
class OverviewService {
  private db = new PrismaClient();
  private queue = new Queue("system", {
    connection: {
      host: process.env.REDIS_HOST || "localhost",
      maxRetriesPerRequest: 1,
    },
  });
  async health() {
    await this.db.$queryRaw`SELECT 1`;
    if (!(await this.queue.getWorkers()).length)
      throw new ServiceUnavailableException("Worker chưa sẵn sàng");
    return { database: "ok", redis: "ok", worker: "ok", version: "0.9.9" };
  }
  async week(offset: number, id: string) {
    if (Math.abs(offset) > 5300)
      throw new BadRequestException("Tuần ngoài phạm vi");
    const now = new Date();
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() - ((start.getDay() + 6) % 7) + 7 * offset);
    const end = new Date(start);
    end.setDate(end.getDate() + 7);
    const user = await this.db.person.findUniqueOrThrow({
      where: { id },
      include: {
        account: { select: { email: true, theme:true, role: true, grants: true } },
      },
    });
    const access=await policy(this.db,id);
    await expireInvitations(this.db,{start:{gte:start,lt:end},invitations:{some:{personId:user.id}}});
    const events = await this.db.event.findMany({
      where: {
        deletedAt: null,
        state: "SCHEDULED",
        start: { gte: start, lt: end },
        OR: [
          { ownerId: user.id },
          {
            kind: { not: "PERSONAL" },
            invitations: {
              some: {
                blocked: false,
                personId: user.id,
                
              },
            },
          },
        ],
      },
      include: {
        companions: true,
        room: true,
        attendance:{where:{personId:user.id}}, invitations: { where: { personId: user.id } },
      },
      orderBy: { start: "asc" },
    });
    return {
      user: user.name,
      email: user.account?.email,
      theme:user.account?.theme,
      needsAdmin:
        user.account?.role !== "ADMIN" &&
        !(await this.db.account.findFirst({
          where: { role: "ADMIN" },
          select: { id: true },
        })),
      role: user.account?.role,
      permissions:access.grants, rights:access.rights,
      start,
      now,
      events: events.filter(e=>access.rights[e.kind==="PERSONAL"?"work.read":e.kind==="HOLD"?"rooms.read":"meeting.read"]).map((e) => ({
        id: e.id,
        revision: e.revision,
        completed: e.completed,
        proposal: e.proposal,
        organization: e.organization,
        companions: e.companions,
        roomId: e.roomId,
        title: e.title,
        link:joinLink(e,e.ownerId===user.id||e.invitations.some(i=>!i.blocked),access.rights),
        kind: e.kind,
        start: e.start,
        end: e.end,
        place: e.room?.name || e.place || "Online",
        pending: !e.invitations[0]?.supplemental && e.invitations[0]?.reply === "PENDING",
        result:e.attendance[0]?.present?"Đã tham gia":e.attendance[0]?
          ["Vắng mặt",e.attendance[0].absenceReason||e.invitations[0]?.declineReason].filter(Boolean).join(" · "):
          e.invitations[0]?.reply==="DECLINED"?"Đã từ chối · "+(e.invitations[0].declineReason||""):
          e.invitations[0]?.reply==="ACCEPTED"?"Đã xác nhận":"",
      })),
    };
  }
}
@Controller()
class DashboardController {
  constructor(
    private service: OverviewService,
    private auth: AuthService,
  ) {}
  @Get("local-mail")
  mailPort() {
    return { port: Number(process.env.MAIL_PORT || 8025) };
  }
  @Get("health")
  @ApiOperation({ summary: "Kiểm tra PostgreSQL, Redis và worker" })
  health() {
    return this.service.health();
  }
  @Get("overview")
  @ApiOperation({ summary: "Tổng quan tuần của người dùng đăng nhập" })
  @ApiQuery({
    name: "offset",
    required: false,
    type: Number,
    description: "Số tuần lệch so với tuần hiện tại, từ -520 đến 520",
  })
  @ApiCookieAuth("access")
  async overview(
    @Req() req: Request,
    @Query("offset", new DefaultValuePipe(0), ParseIntPipe) offset: number,
  ) {
    return this.service.week(offset, await this.auth.current(req));
  }
}
@Module({
  imports: [ThrottlerModule.forRoot([{ ttl: 60000, limit: 15 }])],
  providers: [
    Operations,
    MeetingService,
    ScheduleService,
    AdminService,
    OverviewService,
    AuthService,
  ],
  controllers: [ProfileController,AccessController,
    OpsController,
    MeetingController,
    ScheduleController,
    AdminController,
    DashboardController,
    AuthController,
  ],
})
class AppModule {}
async function main() {
  const app = await NestFactory.create(AppModule);
  app.use(cookieParser());
  app.use((req: Request, res: Response, next: NextFunction) => {
    res.setHeader("Cache-Control", "no-store");
    if (
      req.method === "POST" &&
      (!req.is("application/json") ||
        req.headers["sec-fetch-site"] === "cross-site")
    )
      return res.sendStatus(403);
    next();
  });
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
    }),
  );
  app.setGlobalPrefix("api");
  const config = new DocumentBuilder()
    .addCookieAuth("access", { type: "apiKey", in: "cookie" }, "access")
    .setTitle("Miza Workspace")
    .setVersion("0.9.9")
    .build();
  SwaggerModule.setup(
    "api/docs",
    app,
    SwaggerModule.createDocument(app, config),
  );
  await app.listen(4000, "0.0.0.0");
}
main();
