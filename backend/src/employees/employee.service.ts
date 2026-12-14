import {
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from "@nestjs/common";
import { Database } from "../database/database";
import type { Employee, Prisma } from "../generated/prisma/client";
import { dateOnly, WorkspaceService } from "../workspace/workspace.service";
import type {
  EmployeeFilters,
  EmployeeInput,
  EmployeePatch,
} from "./employee-input";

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
  ) {}

  async list(userId: string, organizationId: string, filters: EmployeeFilters) {
    const member = await this.workspace.ready(this.db, userId, organizationId);
    const where: Prisma.EmployeeWhereInput = {
      organizationId,
      status: filters.status,
      AND: [
        ...(member.role === "manager"
          ? [{ departmentId: member.departmentId! }]
          : []),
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
          orderBy: [
            { name: filters.sort === "-name" ? "desc" : "asc" },
            { id: "asc" },
          ],
        }),
        this.db.employee.count({ where }),
      ],
      { isolationLevel: "RepeatableRead" },
    );
    return { items: employees.map(publicEmployee), total };
  }

  async detail(userId: string, organizationId: string, employeeId: string) {
    const member = await this.workspace.ready(this.db, userId, organizationId);
    const employee = await this.db.employee.findFirst({
      where: {
        id: employeeId,
        organizationId,
        ...(member.role === "manager"
          ? { departmentId: member.departmentId! }
          : {}),
      },
    });
    if (!employee)
      throw new NotFoundException("This employee could not be found.");
    return publicEmployee(employee);
  }

  async create(userId: string, organizationId: string, input: EmployeeInput) {
    return this.db.$transaction(async (db) => {
      await this.workspace.ready(db, userId, organizationId, true);
      await this.checkDepartment(db, organizationId, input.departmentId);
      const employee = await db.employee.create({
        data: { ...input, organizationId, joined: dateOnly(input.joined) },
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

  async update(
    userId: string,
    organizationId: string,
    id: string,
    input: EmployeePatch,
  ) {
    return this.db.$transaction(async (db) => {
      await this.workspace.ready(db, userId, organizationId, true);
      if (input.departmentId)
        await this.checkDepartment(db, organizationId, input.departmentId);
      const employee = await db.employee.update({
        where: { organizationId_id: { organizationId, id } },
        data: {
          ...input,
          joined: input.joined ? dateOnly(input.joined) : undefined,
        },
      });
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
