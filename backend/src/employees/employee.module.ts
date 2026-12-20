import {
  Body,
  Controller,
  Get,
  Module,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import { ApiCookieAuth, ApiQuery, ApiTags } from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";
import { AuthModule } from "../auth/auth.module";
import { cookieName, SessionGuard, type AuthRequest } from "../auth/sessions";
import { BodySchema, opaqueId, read } from "../validation";
import { WorkspaceModule } from "../workspace/workspace.module";
import { employeeFilters, employeeInput, employeePatch } from "./employee-input";
import { EmployeeService } from "./employee.service";

@ApiTags("Employees")
@ApiCookieAuth(cookieName)
@UseGuards(SessionGuard)
@Controller("organizations/:organizationId/employees")
class EmployeeController {
  constructor(private readonly employees: EmployeeService) {}

  @Get()
  @ApiQuery({ name: "q", required: false, type: String })
  @ApiQuery({
    name: "status",
    required: false,
    enum: ["Active", "Archived", "Invited"],
  })
  @ApiQuery({ name: "department", required: false, type: String })
  @ApiQuery({ name: "page", required: false, type: Number })
  @ApiQuery({ name: "pageSize", required: false, type: Number })
  @ApiQuery({ name: "sort", required: false, enum: ["name", "-name"] })
  list(
    @Param("organizationId") id: string,
    @Req() request: AuthRequest,
    @Query() query: unknown,
  ) {
    return this.employees.list(
      request.auth.userId,
      read(opaqueId, id),
      read(employeeFilters, query),
    );
  }

  @Get(":employeeId")
  detail(
    @Param("organizationId") id: string,
    @Param("employeeId") employeeId: string,
    @Req() request: AuthRequest,
  ) {
    return this.employees.detail(
      request.auth.userId,
      read(opaqueId, id),
      read(opaqueId, employeeId),
    );
  }

  @Post()
  @BodySchema(employeeInput)
  create(
    @Param("organizationId") id: string,
    @Req() request: AuthRequest,
    @Body() body: unknown,
  ) {
    return this.employees.create(
      request.auth.userId,
      read(opaqueId, id),
      read(employeeInput, body),
    );
  }

  @Patch(":employeeId")
  @BodySchema(employeePatch)
  update(
    @Param("organizationId") id: string,
    @Param("employeeId") employeeId: string,
    @Req() request: AuthRequest,
    @Body() body: unknown,
  ) {
    return this.employees.update(
      request.auth.userId,
      read(opaqueId, id),
      read(opaqueId, employeeId),
      read(employeePatch, body),
    );
  }

  @Post(":employeeId/invite")
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  invite(
    @Param("organizationId") id: string,
    @Param("employeeId") employeeId: string,
    @Req() request: AuthRequest,
  ) {
    return this.employees.invite(
      request.auth.userId,
      read(opaqueId, id),
      read(opaqueId, employeeId),
    );
  }
}

@Module({
  imports: [AuthModule, WorkspaceModule],
  controllers: [EmployeeController],
  providers: [EmployeeService],
})
export class EmployeeModule {}
