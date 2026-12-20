import { createHash, randomBytes } from "node:crypto";
import { ConflictException, GoneException, Injectable, Logger } from "@nestjs/common";
import { config } from "../config";
import type { Prisma } from "../generated/prisma/client";

const lifetime = 7 * 24 * 60 * 60 * 1000;
const digest = (token: string) => createHash("sha256").update(token).digest("hex");

@Injectable()
export class Invitations {
  private readonly logger = new Logger(Invitations.name);

  async issue(
    db: Prisma.TransactionClient,
    employee: { id: string; email: string; organizationId: string },
    organization: string,
    actorId: string,
  ) {
    const { id: employeeId, email, organizationId } = employee;
    const member = await db.membership.findFirst({
      where: { organizationId, OR: [{ employeeId }, { user: { email } }] },
      select: { userId: true },
    });
    if (member)
      throw new ConflictException(
        "This employee or email already has workspace access.",
      );

    const token = randomBytes(32).toString("base64url");
    const tokenHash = digest(token);
    const expiresAt = new Date(Date.now() + lifetime);
    await db.employeeInvitation.upsert({
      where: { employeeId },
      create: { employeeId, tokenHash, expiresAt },
      update: { tokenHash, expiresAt },
    });
    await db.employee.update({
      where: { id: employeeId },
      data: { status: "Invited" },
    });
    await db.auditEvent.create({
      data: {
        organizationId,
        actorId,
        subjectId: employeeId,
        action: "employee.invited",
      },
    });
    return { employeeId, email, organization, token, expiresAt };
  }

  async find(db: Prisma.TransactionClient, token: string) {
    const invitation = await db.employeeInvitation.findUnique({
      where: { tokenHash: digest(token) },
      include: { employee: { include: { organization: { select: { name: true } } } } },
    });
    if (
      !invitation ||
      invitation.expiresAt <= new Date() ||
      invitation.employee.status !== "Invited"
    ) {
      throw new GoneException(
        "This invitation has expired or is no longer valid. Ask your workspace owner for a new link.",
      );
    }
    return invitation;
  }

  async deliver({
    employeeId,
    email,
    organization,
    token,
    expiresAt,
  }: Awaited<ReturnType<Invitations["issue"]>>) {
    const env = config();
    const url = new URL("/invite#" + token, env.inviteOrigin).href;
    const result = { employeeId, expiresAt };
    if (!env.RESEND_API_KEY) return { ...result, delivery: "manual" as const, url };

    try {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + env.RESEND_API_KEY,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: env.INVITE_FROM_EMAIL,
          to: [email],
          subject: "Your Tavernum invitation",
          text: `${organization} invited you to join their Tavernum workspace.\n\n${url}\n\nThis link expires in 7 days and can be used once.`,
        }),
        signal: AbortSignal.timeout(5_000),
      });
      if (response.ok) return { ...result, delivery: "sent" as const };
      this.logger.warn(`Invitation email provider returned HTTP ${response.status}.`);
    } catch {
      this.logger.warn("Invitation email provider was unreachable.");
    }
    return { ...result, delivery: "failed" as const, url };
  }
}
