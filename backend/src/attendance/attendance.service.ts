import { ConflictException, ForbiddenException, Injectable } from "@nestjs/common";
import { Database } from "../database/database";
import { lockEmployee } from "../employees/employee-lock";
import type { AttendanceRecord, Prisma } from "../generated/prisma/client";
import {
  businessDate,
  dateOnly,
  WorkspaceService,
} from "../workspace/workspace.service";
import type { AttendanceFilters, AttendancePunch } from "./attendance-input";

function attendanceRow(record: AttendanceRecord, employeeName?: string) {
  return {
    id: record.id,
    employeeId: record.employeeId,
    employeeName,
    date: record.workDate.toISOString().slice(0, 10),
    checkIn: record.checkIn.toISOString(),
    checkOut: record.checkOut?.toISOString() ?? "",
    breakMinutes: 0,
    status: "Present" as const,
  };
}

function monthRange(month: string) {
  const start = dateOnly(month + "-01");
  const end = new Date(start);
  end.setUTCMonth(end.getUTCMonth() + 1);
  return { gte: start, lt: end };
}

@Injectable()
export class AttendanceService {
  constructor(
    private readonly db: Database,
    private readonly workspace: WorkspaceService,
  ) {}

  async list(userId: string, organizationId: string, filters: AttendanceFilters) {
    return this.db.$transaction(
      async (db) => {
        const member = await this.member(db, userId, organizationId);
        const { date, month, department, status, page = 1 } = filters;
        const employee = member.role === "employee";
        const departmentId =
          member.role === "manager" ? member.departmentId! : undefined;
        const scope: Prisma.EmployeeWhereInput = {
          AND: [{ departmentId }, { departmentId: department }],
        };
        const workDate = date
          ? dateOnly(date)
          : month
            ? monthRange(month)
            : employee
              ? undefined
              : monthRange(businessDate(member.organization.timezone).slice(0, 7));
        const where: Prisma.AttendanceRecordWhereInput = {
          organizationId,
          workDate,
          employeeId: employee ? member.employeeId! : undefined,
          employee: scope,
        };

        if (employee) {
          if (status === "Not Recorded") return { items: [], total: 0 };
          const records = await db.attendanceRecord.findMany({
            where,
            orderBy: [{ workDate: "desc" }, { id: "asc" }],
            take: 30,
            skip: (page - 1) * 30,
          });
          return {
            items: records.map((record) => attendanceRow(record)),
            total: await db.attendanceRecord.count({ where }),
          };
        }

        const records = await db.attendanceRecord.findMany({
          where,
          orderBy: [{ workDate: "desc" }, { employee: { name: "asc" } }, { id: "asc" }],
          include: { employee: { select: { name: true } } },
        });
        const recorded = records.map((record) =>
          attendanceRow(record, record.employee.name),
        );
        const people =
          date && status !== "Present"
            ? await db.employee.findMany({
                where: {
                  ...scope,
                  organizationId,
                  status: "Active",
                  joined: { lte: dateOnly(date) },
                  id: { notIn: records.map((record) => record.employeeId) },
                },
                orderBy: [{ name: "asc" }, { id: "asc" }],
                select: { id: true, name: true },
              })
            : [];
        const items = [
          ...(status === "Not Recorded" ? [] : recorded),
          ...people.map((person) => ({
            id: "",
            employeeId: person.id,
            employeeName: person.name,
            date: date!,
            checkIn: "",
            checkOut: "",
            breakMinutes: 0,
            status: "Not Recorded" as const,
          })),
        ];
        return { items, total: items.length };
      },
      { isolationLevel: "RepeatableRead" },
    );
  }

  async today(userId: string, organizationId: string) {
    return this.db.$transaction(
      async (db) => {
        const { employeeId, organization } = await this.employee(
          db,
          userId,
          organizationId,
        );
        const timezone = organization.timezone;
        const date = businessDate(timezone);
        const key = { organizationId, employeeId };
        const record =
          (await db.attendanceRecord.findFirst({
            where: { ...key, checkOut: null },
          })) ??
          (await db.attendanceRecord.findUnique({
            where: {
              organizationId_employeeId_workDate: { ...key, workDate: dateOnly(date) },
            },
          }));
        return { date, timezone, entry: record ? attendanceRow(record) : null };
      },
      { isolationLevel: "RepeatableRead" },
    );
  }

  async punch(userId: string, organizationId: string, input: AttendancePunch) {
    return this.db.$transaction(async (db) => {
      const { employeeId } = await this.employee(db, userId, organizationId);
      // Punches and employee archival use the same row lock.
      await lockEmployee(db, organizationId, employeeId);
      const { organization } = await this.employee(db, userId, organizationId);
      const now = new Date();
      const key = { organizationId, employeeId };
      if (input.action === "out") {
        const record = await db.attendanceRecord.findFirst({
          where: { ...key, id: input.attendanceId },
        });
        if (!record)
          throw new ConflictException("There is no matching check-in to close.");
        if (record.checkOut) return attendanceRow(record);
        if (now < record.checkIn)
          throw new ConflictException(
            "Check-out must follow check-in. Try again shortly.",
          );
        return attendanceRow(
          await db.attendanceRecord.update({
            where: { id: record.id },
            data: { checkOut: now },
          }),
        );
      }

      const open = await db.attendanceRecord.findFirst({
        where: { ...key, checkOut: null },
      });
      if (open) return attendanceRow(open);
      const workDate = dateOnly(businessDate(organization.timezone, now));
      const completed = await db.attendanceRecord.findUnique({
        where: { organizationId_employeeId_workDate: { ...key, workDate } },
      });
      if (completed)
        throw new ConflictException(
          "Your attendance is already complete for this workday.",
        );
      return attendanceRow(
        await db.attendanceRecord.create({ data: { ...key, workDate, checkIn: now } }),
      );
    });
  }

  private async member(
    db: Prisma.TransactionClient,
    userId: string,
    organizationId: string,
  ) {
    const member = await db.membership.findUnique({
      where: { userId_organizationId: { userId, organizationId } },
      include: {
        organization: { select: { timezone: true, onboardedAt: true } },
        employee: { select: { status: true } },
      },
    });
    if (member?.role !== "employee")
      return this.workspace.ready(db, userId, organizationId);
    if (!member.organization.onboardedAt || member.employee?.status !== "Active") {
      throw new ForbiddenException(
        "You need an active employee account in this workspace.",
      );
    }
    return member;
  }

  private async employee(
    db: Prisma.TransactionClient,
    userId: string,
    organizationId: string,
  ) {
    const member = await this.member(db, userId, organizationId);
    if (member.role !== "employee" || !member.employeeId) {
      throw new ForbiddenException(
        "Sign in with your employee account to clock in or out.",
      );
    }
    return { ...member, employeeId: member.employeeId };
  }
}
