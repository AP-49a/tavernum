import { randomBytes } from "node:crypto";
import { Algorithm, hash, verify } from "@node-rs/argon2";
import { ConflictException, Injectable, UnauthorizedException } from "@nestjs/common";
import type { Request } from "express";
import { Database } from "../database/database";
import type { Prisma } from "../generated/prisma/client";
import type { Login, Registration } from "./auth-input";
import { Sessions } from "./sessions";
import { lockEmployee } from "../employees/employee-lock";
import { Invitations } from "./invitations";

const hashing = {
  algorithm: Algorithm.Argon2id,
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
};
const userSelection = {
  name: true,
  email: true,
  memberships: {
    orderBy: { organizationId: "asc" },
    include: { organization: true, employee: { select: { status: true } } },
  },
} satisfies Prisma.UserSelect;

@Injectable()
export class AuthService {
  private readonly dummyHash = hash(randomBytes(32).toString("hex"), hashing);

  constructor(
    private readonly db: Database,
    private readonly sessions: Sessions,
    private readonly invitations: Invitations,
  ) {}

  async register(input: Registration, request: Request) {
    const passwordHash = await hash(input.password, hashing);
    return this.db.$transaction(async (db) => {
      const user = await db.user.create({
        data: { name: input.name, email: input.email, passwordHash },
      });
      const organization = await db.organization.create({
        data: {
          name: input.business,
          industry: input.industry,
          size: input.size,
        },
      });
      await db.membership.create({
        data: {
          userId: user.id,
          organizationId: organization.id,
          role: "owner",
        },
      });
      await db.auditEvent.create({
        data: {
          actorId: user.id,
          organizationId: organization.id,
          action: "workspace.registered",
        },
      });
      const credential = await this.sessions.issue(db, user.id, request);
      return { session: await this.sessionFor(user.id, db), credential };
    });
  }

  async login(input: Login, request: Request) {
    const user = await this.db.user.findUnique({
      where: { email: input.email },
      select: { id: true, passwordHash: true },
    });
    const valid = await verify(
      user?.passwordHash ?? (await this.dummyHash),
      input.password,
    );
    if (!user || !valid)
      throw new UnauthorizedException("The email or password is incorrect.");

    return this.db.$transaction(async (db) => {
      const credential = await this.sessions.issue(db, user.id, request);
      await db.auditEvent.create({
        data: { actorId: user.id, action: "session.signed_in" },
      });
      return { session: await this.sessionFor(user.id, db), credential };
    });
  }

  async previewInvitation(token: string) {
    const { employee } = await this.invitations.find(this.db, token);
    const user = await this.db.user.findUnique({
      where: { email: employee.email },
      select: { id: true },
    });
    return {
      email: employee.email,
      organization: employee.organization.name,
      existingAccount: Boolean(user),
    };
  }

  async acceptInvitation(token: string, password: string, request: Request) {
    const { employee } = await this.invitations.find(this.db, token);
    const existing = await this.db.user.findUnique({
      where: { email: employee.email },
    });
    if (existing && !(await verify(existing.passwordHash, password))) {
      throw new UnauthorizedException(
        "Enter the password for your existing Tavernum account.",
      );
    }
    const passwordHash = existing ? undefined : await hash(password, hashing);

    return this.db.$transaction(async (db) => {
      await lockEmployee(db, employee.organizationId, employee.id);
      const current = await this.invitations.find(db, token);
      const {
        id: employeeId,
        organizationId,
        departmentId,
        email,
        name,
      } = current.employee;
      const user =
        existing ??
        (await db.user.create({ data: { name, email, passwordHash: passwordHash! } }));
      const member = await db.membership.findUnique({
        where: { userId_organizationId: { userId: user.id, organizationId } },
      });
      if (member)
        throw new ConflictException("This account already belongs to the workspace.");
      await db.membership.create({
        data: {
          userId: user.id,
          organizationId,
          role: "employee",
          employeeId,
          departmentId,
        },
      });
      await db.employee.update({
        where: { id: employeeId },
        data: { status: "Active" },
      });
      await db.employeeInvitation.delete({ where: { employeeId } });
      await db.auditEvent.create({
        data: {
          actorId: user.id,
          organizationId,
          subjectId: employeeId,
          action: "employee.invitation_accepted",
        },
      });
      const credential = await this.sessions.issue(db, user.id, request);
      return {
        session: await this.sessionFor(user.id, db),
        credential,
        organizationId,
      };
    });
  }

  async sessionFor(userId: string, db: Prisma.TransactionClient = this.db) {
    const user = await db.user.findUnique({
      where: { id: userId },
      select: userSelection,
    });
    if (!user) throw new UnauthorizedException("Sign in to continue.");
    return {
      name: user.name,
      email: user.email,
      platformAdmin: false,
      memberships: user.memberships
        .filter(
          (member) =>
            member.role !== "employee" || member.employee?.status === "Active",
        )
        .map((member) => ({
          organizationId: member.organizationId,
          organization: member.organization.name,
          role: member.role,
          employeeId: member.employeeId ?? "",
          ...(member.departmentId ? { departmentId: member.departmentId } : {}),
          onboarded: Boolean(member.organization.onboardedAt),
        })),
    };
  }
}
