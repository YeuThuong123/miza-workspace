import { validateAssignment } from "./organization";
import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Get,
  HttpCode,
  Injectable,
  Post,
  Req,
  Res,
  ServiceUnavailableException,
  UnauthorizedException,
  UseGuards,
} from "@nestjs/common";
import { ApiTags, ApiOperation, ApiCookieAuth } from "@nestjs/swagger";
import { JwtService } from "@nestjs/jwt";
import { ThrottlerGuard } from "@nestjs/throttler";
import { PrismaClient, Prisma, Account } from "@prisma/client";
import { randomBytes, randomInt, randomUUID, createHmac } from "node:crypto";
import { hash, verify } from "@node-rs/argon2";
import { createTransport } from "nodemailer";
import type { Request, Response } from "express";
import { ChangePassword, Registration, Login, Code, Email, Reset } from "./dto";

const secret = process.env.JWT_SECRET;
if (!secret || secret.length < 32) throw Error("JWT_SECRET is required");
const digest = (s: string) =>
  createHmac("sha256", secret).update(s).digest("hex");
const jwt = new JwtService({ secret });
const ttl = 7 * 86400000;
const cookie = {
  httpOnly: true,
  sameSite: "strict" as const,
  path: "/api",
  secure: process.env.COOKIE_SECURE === "true",
};
const clearCode = { codeHash: null, expires: null, attempts: 0 };
const invalidCode = () =>
  new BadRequestException(
    "Mã sai, đã hết hạn hoặc đã dùng. Hãy yêu cầu mã mới.",
  );
const invalidLogin = () =>
  new UnauthorizedException("Email hoặc mật khẩu chưa đúng.");
export const temporaryPassword="123123123";
export const passwordHash = (p: string) =>
  hash(p, { memoryCost: 19456, timeCost: 2, parallelism: 1 });

@Injectable()
export class AuthService {
  private db = new PrismaClient();
  private mail = createTransport({
    host: process.env.SMTP_HOST || "127.0.0.1",
    port: 1025,
    connectionTimeout: 5000,
    socketTimeout: 10000,
  });
  async register(input: Registration) {
    const {
      name,
      email,
      company,
      department,
      phone,
      position,
      password,
      confirm,
    } = input;
    if(password===temporaryPassword)throw new BadRequestException("Hãy chọn mật khẩu khác mật khẩu mặc định.");
    if (password !== confirm)
      throw new BadRequestException("Hai mật khẩu chưa trùng khớp.");
    try {
      const id = randomUUID();
      const hashed = await passwordHash(password);
      const account = await this.db.$transaction(
        async (tx) => {
          await validateAssignment(tx, input);
          return tx.account.create({
            data: {
              email,
              employer: { connect: { id: company } },
              division: { connect: { id: department } },
              phone,
              job: { connect: { id: position } },
              passwordHash: hashed,
              person:
                email === "ha@miza.test"
                  ? { connect: { id: "ha" } }
                  : { create: { id, name } },
            },
          });
        },
        { isolationLevel: "Serializable" },
      );
      await this.send(account, false);
    } catch (e) {
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        ["P2002", "P2014"].includes(e.code)
      )
        throw new ConflictException(
          "Email đã đăng ký. Đăng nhập hoặc yêu cầu mã kích hoạt mới.",
        );
      throw e;
    }
  }
  async resend(email: string, reset: boolean) {
    const user = await this.db.account.findUnique({ where: { email } });
    if (user && !user.locked && user.verified === reset)
      await this.send(user, reset);
  }
  private async send(user: Account, reset: boolean) {
    const code = String(randomInt(100000, 1000000));
    const result = await this.db.account.updateMany({
      where: { id: user.id, verified: reset, codeHash: user.codeHash },
      data: {
        codeHash: digest(user.id + code),
        expires: new Date(Date.now() + 600000),
        attempts: 0,
      },
    });
    if (!result.count) return;
    const action = reset ? "đặt lại mật khẩu" : "kích hoạt tài khoản";
    try {
      await this.mail.sendMail({
        from: "Miza <workspace@miza.test>",
        to: user.email,
        subject: "Miza · Mã " + action,
        text:
          "Mã " +
          action +
          " của bạn là " +
          code +
          ". Mã dùng một lần trong 10 phút.",
      });
    } catch {
      throw new ServiceUnavailableException(
        "Chưa gửi được email. Kiểm tra Mailpit và yêu cầu gửi lại mã.",
      );
    }
  }
  async consume(input: Code, reset?: Reset) {
    if(reset&&reset.password===temporaryPassword)throw new BadRequestException("Không được dùng lại mật khẩu mặc định.");
    if (reset && reset.password !== reset.confirm)
      throw new BadRequestException("Hai mật khẩu chưa trùng khớp.");
    const a = await this.db.account.findUnique({
      where: { email: input.email },
    });
    if (
      !a ||
      a.locked ||
      a.verified !== !!reset ||
      !a.codeHash ||
      a.attempts >= 5
    )
      throw invalidCode();
    const where = {
      id: a.id,
      verified: !!reset,
      codeHash: a.codeHash,
      attempts: { lt: 5 },
      expires: { gt: new Date() },
    };
    if (a.codeHash !== digest(a.id + input.code)) {
      await this.db.account.updateMany({
        where,
        data: { attempts: { increment: 1 } },
      });
      throw invalidCode();
    }
    const passwordHashValue = reset
      ? await passwordHash(reset.password)
      : undefined;
    await this.db.$transaction(async (tx) => {
      const changed = await tx.account.updateMany({
        where: { ...where, expires: { gt: new Date() } },
        data: { ...clearCode, verified: true, mustChangePassword:false, passwordHash: passwordHashValue },
      });
      if (!changed.count) throw invalidCode();
      if (reset) await tx.session.deleteMany({ where: { accountId: a.id } });
    });
  }
  private issue(
    res: Response,
    id: string,
    sessionId: string,
    refresh: string,
    remaining: number,
  ) {
    const token = jwt.sign({ sub: id, sid: sessionId }, { expiresIn: "15m" });
    res.cookie("access", token, { ...cookie, maxAge: 900000 });
    res.cookie("refresh", refresh, { ...cookie, maxAge: remaining });
  }
  async login(input: Login, res: Response) {
    const a = await this.db.account.findUnique({
      where: { email: input.email },
    });
    if (!a || !(await verify(a.passwordHash, input.password)))
      throw invalidLogin();
    if (a.locked) throw new UnauthorizedException("Tài khoản đã bị khóa.");
    if (!a.verified)
      throw new UnauthorizedException(
        "Hãy xác thực email trước khi đăng nhập.",
      );
    if(a.mustChangePassword){
      if(!a.expires||a.expires.getTime()<=Date.now()||a.attempts>=5||!a.codeHash)await this.send(a,true);
      return {changeRequired:true};
    }
    const refresh = randomBytes(48).toString("hex");
    const session = await this.db.$transaction(async (tx) => {
      const locked = await tx.account.updateMany({
        where: { id: a.id, locked: false, passwordHash: a.passwordHash },
        data: { verified: true },
      });
      if (!locked.count) throw invalidLogin();
      await tx.session.deleteMany({
        where: { accountId: a.id, expires: { lte: new Date() } },
      });
      return tx.session.create({
        data: {
          accountId: a.id,
          refreshHash: digest(refresh),
          expires: new Date(Date.now() + ttl),
        },
      });
    });
    this.issue(res, a.id, session.id, refresh, ttl);
    return {ok:true};
  }
  async changePassword(id:string,b:ChangePassword){
    if(b.password!==b.confirm||b.password===temporaryPassword||b.password===b.current||!b.password.trim())
      throw new BadRequestException("Mật khẩu mới phải khác mật khẩu hiện tại và mặc định. Hãy nhập lại đúng mật khẩu mới.");
    const a=await this.db.account.findUniqueOrThrow({where:{id}});
    if(!await verify(a.passwordHash,b.current))throw new BadRequestException("Mật khẩu hiện tại chưa đúng.");
    const next=await passwordHash(b.password);
    await this.db.$transaction(async tx=>{
      const result=await tx.account.updateMany({where:{id,locked:false,verified:true,passwordHash:a.passwordHash,mustChangePassword:false},
        data:{passwordHash:next,...clearCode,revision:{increment:1}}});
      if(!result.count)throw new ConflictException("Tài khoản đã thay đổi. Vui lòng đăng nhập lại.");
      await tx.session.deleteMany({where:{accountId:id}});
      await tx.adminLog.create({data:{actor:id,target:id,action:"PASSWORD_CHANGED"}});
    });
    return {ok:true};
  }
  async current(req: Request) {
    let payload: { sid: string; sub: string };
    try {
      payload = jwt.verify(req.cookies.access, { algorithms: ["HS256"] });
    } catch {
      throw new UnauthorizedException();
    }
    const session = await this.db.session.findFirst({
      where: {
        id: payload.sid,
        accountId: payload.sub,
        account: { locked: false, verified: true },
        expires: { gt: new Date() },
      },
      select: { accountId: true },
    });
    if (!session) throw new UnauthorizedException();
    return session.accountId;
  }
  async refresh(req: Request, res: Response) {
    const refreshHash = digest(req.cookies.refresh || "");
    const s = await this.db.session.findUnique({ where: { refreshHash } });
    if (!s) throw new UnauthorizedException();
    const token = randomBytes(48).toString("hex");
    const result = await this.db.session.updateMany({
      where: {
        refreshHash,
        account: { locked: false },
        expires: { gt: new Date() },
      },
      data: { refreshHash: digest(token) },
    });
    if (!result.count) throw new UnauthorizedException();
    this.issue(res, s.accountId, s.id, token, +s.expires - Date.now());
  }
  async logout(req: Request, res: Response) {
    await this.db.session.deleteMany({
      where: { refreshHash: digest(req.cookies.refresh || "") },
    });
    for (const name of ["access", "refresh"]) res.clearCookie(name, cookie);
  }
}

@ApiTags("Tài khoản")
@Controller("auth")
@UseGuards(ThrottlerGuard)
export class AuthController {
  constructor(private auth: AuthService) {}
  @Post("register")
  @ApiOperation({ summary: "Đăng ký và gửi mã kích hoạt" })
  async register(@Body() data: Registration) {
    await this.auth.register(data);
    return { ok: true };
  }
  @Post("resend")
  @HttpCode(200)
  @ApiOperation({ summary: "Gửi lại mã kích hoạt" })
  async resend(@Body() data: Email) {
    await this.auth.resend(data.email, false);
    return { ok: true };
  }
  @Post("verify")
  @HttpCode(200)
  @ApiOperation({ summary: "Xác thực email" })
  async verify(@Body() data: Code) {
    await this.auth.consume(data);
    return { ok: true };
  }
  @Post("forgot")
  @HttpCode(200)
  @ApiOperation({ summary: "Gửi mã đặt lại mật khẩu" })
  async forgot(@Body() data: Email) {
    await this.auth.resend(data.email, true);
    return { ok: true };
  }
  @Post("reset")
  @HttpCode(200)
  @ApiOperation({ summary: "Đặt mật khẩu mới và thu hồi phiên" })
  async reset(@Body() data: Reset) {
    await this.auth.consume(data, data);
    return { ok: true };
  }
  @Post("login")
  @HttpCode(200)
  @ApiOperation({ summary: "Tạo phiên bằng cookie HttpOnly" })
  async login(@Body() data: Login, @Res({ passthrough: true }) res: Response) {
    return this.auth.login(data, res);
  }
  @Post("password")
  @ApiCookieAuth("access")
  @ApiOperation({summary:"Đổi mật khẩu cá nhân và kết thúc mọi phiên"})
  async change(@Req() req:Request,@Body() data:ChangePassword){
    return this.auth.changePassword(await this.auth.current(req),data);
  }
  @Get("me")
  @ApiCookieAuth("access")
  async me(@Req() req: Request) {
    return { id: await this.auth.current(req) };
  }
  @Post("refresh")
  @HttpCode(200)
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    await this.auth.refresh(req, res);
    return { ok: true };
  }
  @Post("logout")
  @HttpCode(200)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    await this.auth.logout(req, res);
    return { ok: true };
  }
}
