import { ConflictException, ForbiddenException, Injectable } from "@nestjs/common";
import { AuthService } from "../auth/auth.service";
import { Invitations } from "../auth/invitations";
import { Database } from "../database/database";
import { nextEmployeeCode } from "../employees/employee-code";
import type { Prisma } from "../generated/prisma/client";
import { shiftClock } from "../shifts/shift-time";
import type { DepartmentInput, Onboarding } from "./workspace-input";

export function businessDate(timezone: string, instant = new Date()) {
  const date = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const parts = Object.fromEntries(
    date.formatToParts(instant).map((part) => [part.type, part.value]),
  );
  return parts.year + "-" + parts.month + "-" + parts.day;
}

export function dateOnly(date: string) {
  return new Date(date + "T00:00:00.000Z");
}

const departmentFields = {
  id: true,
  name: true,
  manager: true,
  description: true,
};

@Injectable()
export class WorkspaceService {
  constructor(
    private readonly db: Database,
    private readonly auth: AuthService,
    private readonly invitations: Invitations,
  ) {}

  async member(
    db: Prisma.TransactionClient,
    userId: string,
    organizationId: string,
    ownerOnly = false,
  ) {
    const member = await db.membership.findUnique({
      where: { userId_organizationId: { userId, organizationId } },
      include: { organization: true },
    });
    if (
      !member ||
      member.role === "employee" ||
      (ownerOnly && member.role !== "owner") ||
      (member.role === "manager" && !member.departmentId)
    ) {
      throw new ForbiddenException(
        "Your account does not have access to this workspace or action.",
      );
    }
    return member;
  }

  async ready(
    db: Prisma.TransactionClient,
    userId: string,
    organizationId: string,
    ownerOnly = false,
  ) {
    const member = await this.member(db, userId, organizationId, ownerOnly);
    if (!member.organization.onboardedAt)
      throw new ConflictException("Complete workspace setup first.");
    return member;
  }

  async onboard(userId: string, organizationId: string, input: Onboarding) {
    const { session, invitation } = await this.db.$transaction(async (db) => {
      await this.member(db, userId, organizationId, true);
      const { department, holiday, inviteEmail, ...profile } = input;
      let invitation;
      const { count } = await db.organization.updateMany({
        where: { id: organizationId, onboardedAt: null },
        data: { ...profile, onboardedAt: new Date() },
      });
      if (count) {
        const firstDepartment = await db.department.create({
          data: { organizationId, name: department },
        });
        if (holiday) {
          await db.holiday.create({
            data: {
              organizationId,
              date: dateOnly(holiday),
              title: "Company holiday",
            },
          });
        }
        if (inviteEmail) {
          const employee = await db.employee.create({
            data: {
              organizationId,
              departmentId: firstDepartment.id,
              status: "Invited",
              email: inviteEmail,
              name: inviteEmail.split("@")[0],
              designation: "Team member",
              code: await nextEmployeeCode(db, organizationId),
              joined: dateOnly(businessDate(profile.timezone)),
            },
          });
          invitation = await this.invitations.issue(db, employee, profile.name, userId);
        }
        await db.auditEvent.create({
          data: {
            organizationId,
            actorId: userId,
            action: "workspace.onboarded",
          },
        });
      }
      return { session: await this.auth.sessionFor(userId, db), invitation };
    });
    return {
      session,
      invitation: invitation && (await this.invitations.deliver(invitation)),
    };
  }

  async organization(userId: string, organizationId: string) {
    const { organization } = await this.member(this.db, userId, organizationId);
    const {
      id,
      name,
      industry,
      city,
      timezone,
      workingDays,
      start,
      end,
      leavePolicy,
      attendancePolicy,
    } = organization;
    return {
      id,
      name,
      industry,
      city,
      timezone,
      workingDays,
      start,
      end,
      leavePolicy,
      attendancePolicy,
    };
  }

  async summary(userId: string, organizationId: string) {
    const member = await this.ready(this.db, userId, organizationId);
    const scoped = member.role === "manager" ? { id: member.departmentId! } : {};
    const date = businessDate(member.organization.timezone);
    const [details, calendar, present, shifts] = await this.db.$transaction(
      [
        this.db.department.findMany({
          where: { organizationId, ...scoped },
          orderBy: { name: "asc" },
          select: {
            name: true,
            _count: { select: { employees: { where: { status: "Active" } } } },
          },
        }),
        this.db.holiday.findMany({
          where: { organizationId, date: { gte: dateOnly(date) } },
          orderBy: { date: "asc" },
          take: 5,
        }),
        this.db.attendanceRecord.count({
          where: {
            organizationId,
            workDate: dateOnly(date),
            employee: { status: "Active", departmentId: scoped.id },
          },
        }),
        this.db.shiftAssignment.findMany({
          where: {
            organizationId,
            workDate: dateOnly(date),
            status: "Published",
            employee: { status: "Active", departmentId: scoped.id },
          },
          include: { employee: { select: { name: true } } },
          orderBy: [{ startMinute: "asc" }, { id: "asc" }],
          take: 5,
        }),
      ],
      { isolationLevel: "RepeatableRead" },
    );
    const departments = details.map((row) => ({
      name: row.name,
      count: row._count.employees,
    }));
    const people = departments.reduce((sum, department) => sum + department.count, 0);
    return {
      date,
      people,
      departments,
      current: { present, absent: 0, leave: 0, unrecorded: people - present },
      week: [],
      shifts: shifts.map((shift) => ({
        id: shift.id,
        title: shift.title,
        employee: shift.employee.name,
        time: shiftClock(shift.startMinute) + "–" + shiftClock(shift.endMinute),
      })),
      approvals: 0,
      activity: [],
      holidays: calendar.map((holiday) => ({
        id: holiday.id,
        title: holiday.title,
        date: holiday.date.toISOString().slice(0, 10),
      })),
    };
  }

  async departments(userId: string, organizationId: string) {
    const member = await this.ready(this.db, userId, organizationId);
    const items = await this.db.department.findMany({
      where: {
        organizationId,
        ...(member.role === "manager" ? { id: member.departmentId! } : {}),
      },
      select: departmentFields,
      orderBy: [{ name: "asc" }, { id: "asc" }],
    });
    return { items, total: items.length };
  }

  async addDepartment(userId: string, organizationId: string, input: DepartmentInput) {
    return this.db.$transaction(async (db) => {
      await this.ready(db, userId, organizationId, true);
      const department = await db.department.create({
        data: { organizationId, ...input },
        select: departmentFields,
      });
      await db.auditEvent.create({
        data: {
          organizationId,
          actorId: userId,
          subjectId: department.id,
          action: "department.created",
        },
      });
      return department;
    });
  }
}
