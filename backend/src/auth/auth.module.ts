import {
  Body,
  Controller,
  Get,
  HttpCode,
  Module,
  Post,
  Req,
  Res,
  UseGuards,
} from "@nestjs/common";
import { ApiCookieAuth, ApiTags } from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";
import type { Request, Response } from "express";
import { BodySchema, read } from "../validation";
import {
  acceptInvitationInput,
  invitationInput,
  loginInput,
  registerInput,
} from "./auth-input";
import { AuthService } from "./auth.service";
import { Invitations } from "./invitations";
import { cookieName, SessionGuard, Sessions, type AuthRequest } from "./sessions";

@ApiTags("Sessions")
@Controller("auth")
class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly sessions: Sessions,
  ) {}

  @Post("register")
  @Throttle({ default: { limit: 8, ttl: 60_000 } })
  @BodySchema(registerInput)
  async register(
    @Body() body: unknown,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const { session, credential } = await this.auth.register(
      read(registerInput, body),
      request,
    );
    this.sessions.setCookie(response, credential);
    return { session };
  }

  @Post("login")
  @HttpCode(200)
  @Throttle({ default: { limit: 12, ttl: 60_000 } })
  @BodySchema(loginInput)
  async login(
    @Body() body: unknown,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const { session, credential } = await this.auth.login(
      read(loginInput, body),
      request,
    );
    this.sessions.setCookie(response, credential);
    return { session };
  }

  @Get("session")
  @UseGuards(SessionGuard)
  @ApiCookieAuth(cookieName)
  async session(
    @Req() request: AuthRequest,
    @Res({ passthrough: true }) response: Response,
  ) {
    this.sessions.setCsrf(response, request.auth.token);
    return this.auth.sessionFor(request.auth.userId);
  }

  @Post("invite/preview")
  @HttpCode(200)
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @BodySchema(invitationInput)
  previewInvitation(@Body() body: unknown) {
    return this.auth.previewInvitation(read(invitationInput, body).token);
  }

  @Post("invite")
  @HttpCode(200)
  @Throttle({ default: { limit: 12, ttl: 60_000 } })
  @BodySchema(acceptInvitationInput)
  async acceptInvitation(
    @Body() body: unknown,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const { token, password } = read(acceptInvitationInput, body);
    const { session, credential, organizationId } = await this.auth.acceptInvitation(
      token,
      password,
      request,
    );
    this.sessions.setCookie(response, credential);
    return { session, organizationId };
  }

  @Post("logout")
  @HttpCode(204)
  @UseGuards(SessionGuard)
  @ApiCookieAuth(cookieName)
  async logout(
    @Req() request: AuthRequest,
    @Res({ passthrough: true }) response: Response,
  ) {
    await this.sessions.revoke(request, response);
  }
}

@Module({
  controllers: [AuthController],
  providers: [AuthService, Invitations, Sessions, SessionGuard],
  exports: [AuthService, Invitations, Sessions, SessionGuard],
})
export class AuthModule {}
