import {
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";
import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import type { Request, Response } from "express";
import { config } from "../config";
import { Database } from "../database/database";
import type { Prisma } from "../generated/prisma/client";

export const cookieName = "tavernum_session";
const sessionDuration = 7 * 24 * 60 * 60 * 1000;
const validToken = /^[A-Za-z0-9_-]{43}$/;
const cookieOptions = () => ({
  httpOnly: true,
  secure: config().secureCookie,
  sameSite: "lax" as const,
  path: "/",
});
const digest = (token: string) =>
  createHash("sha256").update(token).digest("hex");
const csrfFor = (token: string) =>
  createHmac("sha256", token).update("tavernum:csrf:v1").digest("base64url");

export type SessionCredential = { token: string; expiresAt: Date };
export type AuthRequest = Request & { auth: { userId: string; token: string } };

@Injectable()
export class Sessions {
  constructor(private readonly db: Database) {}

  token(request: Request): string | undefined {
    const value: unknown = request.cookies?.[cookieName];
    return typeof value === "string" && validToken.test(value)
      ? value
      : undefined;
  }

  async issue(
    db: Prisma.TransactionClient,
    userId: string,
    request: Request,
  ): Promise<SessionCredential> {
    const oldToken = this.token(request);
    if (oldToken)
      await db.session.deleteMany({ where: { tokenHash: digest(oldToken) } });
    const token = randomBytes(32).toString("base64url");
    const expiresAt = new Date(Date.now() + sessionDuration);
    await db.session.create({
      data: { tokenHash: digest(token), userId, expiresAt },
    });
    return { token, expiresAt };
  }

  async authenticate(request: Request) {
    const token = this.token(request);
    if (!token) throw new UnauthorizedException("Sign in to continue.");
    const session = await this.db.session.findUnique({
      where: { tokenHash: digest(token) },
    });
    if (!session || session.expiresAt <= new Date())
      throw new UnauthorizedException("Your session has expired.");
    return { token, userId: session.userId };
  }

  verifyCsrf(request: AuthRequest) {
    const submitted = request.get("X-CSRF-Token");
    if (
      !submitted ||
      !validToken.test(submitted) ||
      !timingSafeEqual(
        Buffer.from(submitted),
        Buffer.from(csrfFor(request.auth.token)),
      )
    ) {
      throw new ForbiddenException(
        "Refresh the page and try this action again.",
      );
    }
  }

  setCookie(response: Response, session: SessionCredential) {
    response.cookie(cookieName, session.token, {
      ...cookieOptions(),
      expires: session.expiresAt,
    });
    this.setCsrf(response, session.token);
  }

  setCsrf(response: Response, token: string) {
    response.setHeader("X-CSRF-Token", csrfFor(token));
  }

  async revoke(request: AuthRequest, response: Response) {
    await this.db.session.deleteMany({
      where: { tokenHash: digest(request.auth.token) },
    });
    response.clearCookie(cookieName, cookieOptions());
  }
}

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(private readonly sessions: Sessions) {}

  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<AuthRequest>();
    request.auth = await this.sessions.authenticate(request);
    if (!["GET", "HEAD", "OPTIONS"].includes(request.method))
      this.sessions.verifyCsrf(request);
    return true;
  }
}
