import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from "@nestjs/common";
import { Invitations } from "../auth/invitations";
import { Database } from "../database/database";
import type { Employee, Prisma } from "../generated/prisma/client";
import { dateOnly, WorkspaceService } from "../workspace/workspace.service";
import { nextEmployeeCode } from "./employee-code";
import { lockEmployee } from "./employee-lock";
import type { EmployeeFilters, EmployeeInput, EmployeePatch } from "./employee-input";

function publicEmployee({
  id,
  name,
  email,
  code,
  designation,
  departmentId,
  status,
  joined,
}: Employee) {
  return {
    id,
    name,
    email,
    code,
    designation,
    departmentId,
    status,
    joined: joined.toISOString().slice(0, 10),
  };
}

@Injectable()
export class EmployeeService {
  constructor(
    private readonly db: Database,
    private readonly workspace: WorkspaceService,
    private readonly invitations: Invitations,
  ) {}

  async list(userId: string, organizationId: string, filters: EmployeeFilters) {
    const member = await this.workspace.ready(this.db, userId, organizationId);
    const where: Prisma.EmployeeWhereInput = {
      organizationId,
      status: filters.status,
      AND: [
        ...(member.role === "manager" ? [{ departmentId: member.departmentId! }] : []),
        ...(filters.department ? [{ departmentId: filters.department }] : []),
      ],
    };
    if (filters.q) {
      const search = { contains: filters.q, mode: "insensitive" as const };
      where.OR = [
        { name: search },
        { email: search },
        { code: search },
        { designation: search },
      ];
    }
    const take = filters.pageSize ?? 100;
    const [employees, total] = await this.db.$transaction(
      [
        this.db.employee.findMany({
          where,
          take,
          skip: ((filters.page ?? 1) - 1) * take,
          orderBy: [{ name: filters.sort === "-name" ? "desc" : "asc" }, { id: "asc" }],
        }),
        this.db.employee.count({ where }),
      ],
      { isolationLevel: "RepeatableRead" },
    );
    return { items: employees.map(publicEmployee), total };
  }

  async detail(userId: string, organizationId: string, employeeId: string) {
    const ownMembership = await this.db.membership.findUnique({
      where: { userId_organizationId: { userId, organizationId } },
      select: { role: true, employeeId: true },
    });
    if (ownMembership?.role === "employee") {
      if (ownMembership.employeeId !== employeeId)
        throw new ForbiddenException("You can only open your own employee record.");
      const ownRecord = await this.db.employee.findFirst({
        where: { organizationId, id: employeeId, status: "Active" },
      });
      if (!ownRecord)
        throw new ForbiddenException(
          "You do not have an active employee record in this workspace.",
        );
      return publicEmployee(ownRecord);
    }
    const member = await this.workspace.ready(this.db, userId, organizationId);
    const employee = await this.db.employee.findFirst({
      where: {
        id: employeeId,
        organizationId,
        ...(member.role === "manager" ? { departmentId: member.departmentId! } : {}),
      },
      include: {
        _count: { select: { memberships: true } },
        invitation: { select: { expiresAt: true } },
      },
    });
    if (!employee) throw new NotFoundException("This employee could not be found.");
    return {
      ...publicEmployee(employee),
      hasAccount: employee._count.memberships > 0,
      invitationExpiresAt: employee.invitation?.expiresAt,
    };
  }

  async create(userId: string, organizationId: string, input: EmployeeInput) {
    return this.db.$transaction(async (db) => {
      await this.workspace.ready(db, userId, organizationId, true);
      await this.checkDepartment(db, organizationId, input.departmentId);
      if (input.code)
        await db.$queryRaw`SELECT id FROM "Organization" WHERE id = ${organizationId} FOR UPDATE`;
      const code = input.code ?? (await nextEmployeeCode(db, organizationId));
      const employee = await db.employee.create({
        data: { ...input, code, organizationId, joined: dateOnly(input.joined) },
      });
      await db.auditEvent.create({
        data: {
          organizationId,
          actorId: userId,
          subjectId: employee.id,
          action: "employee.created",
        },
      });
      return publicEmployee(employee);
    });
  }

  async invite(userId: string, organizationId: string, id: string) {
    const invitation = await this.db.$transaction(async (db) => {
      const member = await this.workspace.ready(db, userId, organizationId, true);
      await lockEmployee(db, organizationId, id);
      const employee = await db.employee.findUnique({
        where: { organizationId_id: { organizationId, id } },
      });
      if (!employee) throw new NotFoundException("This employee could not be found.");
      if (employee.status === "Archived")
        throw new ConflictException(
          "Restore this employee before sending an invitation.",
        );
      return this.invitations.issue(db, employee, member.organization.name, userId);
    });
    return this.invitations.deliver(invitation);
  }

  async update(
    userId: string,
    organizationId: string,
    id: string,
    input: EmployeePatch,
  ) {
    return this.db.$transaction(async (db) => {
      await this.workspace.ready(db, userId, organizationId, true);
      if (input.code)
        await db.$queryRaw`SELECT id FROM "Organization" WHERE id = ${organizationId} FOR UPDATE`;
      await lockEmployee(db, organizationId, id);
      const current = await db.employee.findUnique({
        where: { organizationId_id: { organizationId, id } },
        include: { memberships: { select: { userId: true } } },
      });
      if (!current) throw new NotFoundException("This employee could not be found.");
      const changedEmail = input.email !== undefined && input.email !== current.email;
      if (current.memberships.length && (changedEmail || input.status === "Invited")) {
        throw new ConflictException(
          "This employee already has an account. Their sign-in email and invitation status cannot be changed here.",
        );
      }
      if (input.departmentId)
        await this.checkDepartment(db, organizationId, input.departmentId);
      const employee = await db.employee.update({
        where: { organizationId_id: { organizationId, id } },
        data: {
          ...input,
          joined: input.joined ? dateOnly(input.joined) : undefined,
        },
      });
      if (changedEmail || (input.status && input.status !== "Invited")) {
        await db.employeeInvitation.deleteMany({ where: { employeeId: id } });
      }
      const action =
        input.status === "Archived" ? "employee.archived" : "employee.updated";
      await db.auditEvent.create({
        data: { organizationId, actorId: userId, subjectId: id, action },
      });
      return publicEmployee(employee);
    });
  }

  private async checkDepartment(
    db: Prisma.TransactionClient,
    organizationId: string,
    id: string,
  ) {
    const department = await db.department.findUnique({
      where: { organizationId_id: { organizationId, id } },
      select: { id: true },
    });
    if (!department)
      throw new UnprocessableEntityException(
        "Select a department within this workspace.",
      );
  }
}
