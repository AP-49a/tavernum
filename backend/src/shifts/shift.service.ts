import { createHash } from "node:crypto";
import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from "@nestjs/common";
import { Database } from "../database/database";
import { lockEmployee } from "../employees/employee-lock";
import {
  Prisma,
  type ShiftAssignment,
  type ShiftTemplate,
} from "../generated/prisma/client";
import {
  businessDate,
  dateOnly,
  WorkspaceService,
} from "../workspace/workspace.service";
import type { ShiftEdit, ShiftInput, TemplateInput } from "./shift-input";
import { shiftClock, shiftMinutes } from "./shift-time";

function mondayFor(date: string) {
  const monday = dateOnly(date);
  monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
  return monday.toISOString().slice(0, 10);
}

function weekRange(week: string) {
  const start = dateOnly(week);
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + 7);
  return { gte: start, lt: end };
}

function assignmentRow(shift: ShiftAssignment, employeeName?: string) {
  return {
    id: shift.id,
    employeeId: shift.employeeId,
    employeeName,
    title: shift.title,
    date: shift.workDate.toISOString().slice(0, 10),
    start: shiftClock(shift.startMinute),
    end: shiftClock(shift.endMinute),
    status: shift.status,
    revision: shift.revision,
  };
}

function templateRow(template: ShiftTemplate) {
  return {
    id: template.id,
    title: template.title,
    color: template.color,
    start: shiftClock(template.startMinute),
    end: shiftClock(template.endMinute),
  };
}

function draftVersion(drafts: Array<{ id: string; revision: number }>) {
  const revisions = drafts.map(({ id, revision }) => `${id}:${revision}`).sort();
  return createHash("sha256").update(revisions.join("\n")).digest("hex");
}

@Injectable()
export class ShiftService {
  constructor(
    private readonly db: Database,
    private readonly workspace: WorkspaceService,
  ) {}

  async list(
    userId: string,
    organizationId: string,
    filters: { week?: string; page?: number },
  ) {
    return this.db.$transaction(
      async (db) => {
        const member = await db.membership.findUnique({
          where: { userId_organizationId: { userId, organizationId } },
          include: {
            organization: { select: { timezone: true, onboardedAt: true } },
            employee: { select: { status: true } },
          },
        });
        const orderBy = [
          { workDate: "asc" },
          { startMinute: "asc" },
          { id: "asc" },
        ] satisfies Prisma.ShiftAssignmentOrderByWithRelationInput[];
        if (member?.role === "employee") {
          if (
            !member.employeeId ||
            member.employee?.status !== "Active" ||
            !member.organization.onboardedAt
          ) {
            throw new ForbiddenException(
              "You need an active employee account in this workspace.",
            );
          }
          const timezone = member.organization.timezone;
          const where = {
            organizationId,
            employeeId: member.employeeId,
            status: "Published" as const,
            workDate: filters.week
              ? weekRange(filters.week)
              : { gte: dateOnly(businessDate(timezone)) },
          };
          const records = await db.shiftAssignment.findMany({
            where,
            orderBy,
            take: 30,
            skip: ((filters.page ?? 1) - 1) * 30,
          });
          return {
            items: records.map((item) => assignmentRow(item)),
            total: await db.shiftAssignment.count({ where }),
            timezone,
          };
        }

        const planner = await this.workspace.ready(db, userId, organizationId);
        const timezone = planner.organization.timezone;
        const week = filters.week ?? mondayFor(businessDate(timezone));
        const departmentId =
          planner.role === "manager" ? planner.departmentId! : undefined;
        const people = await db.employee.findMany({
          where: { organizationId, departmentId, status: "Active" },
          orderBy: [{ name: "asc" }, { id: "asc" }],
          select: { id: true, name: true },
        });
        const records = await db.shiftAssignment.findMany({
          where: {
            organizationId,
            workDate: weekRange(week),
            employee: { departmentId },
          },
          include: { employee: { select: { name: true, status: true } } },
          orderBy,
        });
        const drafts = records.filter(
          (shift) => shift.status === "Draft" && shift.employee.status === "Active",
        );
        return {
          items: records.map((item) => assignmentRow(item, item.employee.name)),
          total: records.length,
          week,
          timezone,
          people,
          draftVersion: draftVersion(drafts),
        };
      },
      { isolationLevel: "RepeatableRead" },
    );
  }

  async save(
    userId: string,
    organizationId: string,
    input: ShiftInput,
    edit?: { id: string; revision: number },
  ) {
    return this.db.$transaction(async (db) => {
      await this.lockSchedule(db, userId, organizationId);
      if (edit) {
        const current = await db.shiftAssignment.findUnique({
          where: { organizationId_id: { organizationId, id: edit.id } },
        });
        if (!current) throw new NotFoundException("This shift could not be found.");
        if (current.revision !== edit.revision)
          throw new ConflictException("This shift changed. Reopen it and try again.");
      }
      await lockEmployee(db, organizationId, input.employeeId);
      const employee = await db.employee.findUnique({
        where: { organizationId_id: { organizationId, id: input.employeeId } },
        select: { name: true, status: true },
      });
      if (employee?.status !== "Active")
        throw new UnprocessableEntityException(
          "Select an active employee in this workspace.",
        );

      const workDate = dateOnly(input.date);
      const startMinute = shiftMinutes(input.start);
      const endMinute = shiftMinutes(input.end);
      const overlap = await db.shiftAssignment.findFirst({
        where: {
          organizationId,
          employeeId: input.employeeId,
          workDate,
          id: edit && { not: edit.id },
          startMinute: { lt: endMinute },
          endMinute: { gt: startMinute },
        },
        select: { id: true },
      });
      if (overlap)
        throw new ConflictException(
          "This assignment overlaps another shift for the same employee.",
        );
      const data = {
        employeeId: input.employeeId,
        workDate,
        title: input.title,
        startMinute,
        endMinute,
        status: "Draft" as const,
      };
      const saved = edit
        ? await db.shiftAssignment.update({
            where: { organizationId_id: { organizationId, id: edit.id } },
            data: { ...data, revision: { increment: 1 } },
          })
        : await db.shiftAssignment.create({ data: { organizationId, ...data } });
      return assignmentRow(saved, employee.name);
    });
  }

  async publish(userId: string, organizationId: string, week: string, version: string) {
    return this.db.$transaction(async (db) => {
      await this.lockSchedule(db, userId, organizationId);
      const weekDrafts = {
        organizationId,
        workDate: weekRange(week),
        status: "Draft" as const,
      };
      const assigned = await db.shiftAssignment.findMany({
        where: weekDrafts,
        distinct: ["employeeId"],
        select: { employeeId: true },
      });
      const employeeIds = assigned.map((item) => item.employeeId);
      if (employeeIds.length) {
        await db.$queryRaw`SELECT id FROM "Employee" WHERE "organizationId" = ${organizationId} AND id IN (${Prisma.join(employeeIds)}) ORDER BY id FOR UPDATE`;
      }
      const drafts = await db.shiftAssignment.findMany({
        where: { ...weekDrafts, employee: { status: "Active" } },
        select: { id: true, revision: true },
      });
      if (!drafts.length) return { published: 0 };
      if (draftVersion(drafts) !== version)
        throw new ConflictException(
          "The week’s drafts changed. Review the updated schedule before publishing.",
        );
      const result = await db.shiftAssignment.updateMany({
        where: { ...weekDrafts, id: { in: drafts.map((item) => item.id) } },
        data: { status: "Published", revision: { increment: 1 } },
      });
      await db.auditEvent.create({
        data: { organizationId, actorId: userId, action: "shift.schedule_published" },
      });
      return { published: result.count };
    });
  }

  async templates(userId: string, organizationId: string) {
    await this.workspace.ready(this.db, userId, organizationId);
    const templates = await this.db.shiftTemplate.findMany({
      where: { organizationId },
      orderBy: [{ title: "asc" }, { id: "asc" }],
    });
    return { items: templates.map(templateRow), total: templates.length };
  }

  async addTemplate(userId: string, organizationId: string, input: TemplateInput) {
    await this.workspace.ready(this.db, userId, organizationId, true);
    const { start, end, ...details } = input;
    return templateRow(
      await this.db.shiftTemplate.create({
        data: {
          ...details,
          organizationId,
          startMinute: shiftMinutes(start),
          endMinute: shiftMinutes(end),
        },
      }),
    );
  }

  private async lockSchedule(
    db: Prisma.TransactionClient,
    userId: string,
    organizationId: string,
  ) {
    await this.workspace.ready(db, userId, organizationId, true);
    // Serialize schedule edits and publication before checking for conflicts.
    await db.$queryRaw`SELECT id FROM "Organization" WHERE id = ${organizationId} FOR UPDATE`;
  }
}
