import {
  Body,
  Controller,
  Get,
  HttpCode,
  Module,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import { ApiCookieAuth, ApiQuery, ApiTags } from "@nestjs/swagger";
import { AuthModule } from "../auth/auth.module";
import { cookieName, SessionGuard, type AuthRequest } from "../auth/sessions";
import { BodySchema, opaqueId, read } from "../validation";
import { WorkspaceModule } from "../workspace/workspace.module";
import { attendanceFilters, attendancePunch } from "./attendance-input";
import { AttendanceService } from "./attendance.service";

@ApiTags("Attendance")
@ApiCookieAuth(cookieName)
@UseGuards(SessionGuard)
@Controller("organizations/:organizationId/attendance")
class AttendanceController {
  constructor(private readonly attendance: AttendanceService) {}

  @Get()
  @ApiQuery({ name: "date", required: false, type: String })
  @ApiQuery({ name: "month", required: false, type: String })
  @ApiQuery({ name: "department", required: false, type: String })
  @ApiQuery({ name: "status", required: false, enum: ["Present", "Not Recorded"] })
  @ApiQuery({ name: "page", required: false, type: Number })
  list(
    @Param("organizationId") id: string,
    @Req() request: AuthRequest,
    @Query() query: unknown,
  ) {
    return this.attendance.list(
      request.auth.userId,
      read(opaqueId, id),
      read(attendanceFilters, query),
    );
  }

  @Get("today")
  today(@Param("organizationId") id: string, @Req() request: AuthRequest) {
    return this.attendance.today(request.auth.userId, read(opaqueId, id));
  }

  @Post("check")
  @HttpCode(200)
  @BodySchema(attendancePunch)
  punch(
    @Param("organizationId") id: string,
    @Req() request: AuthRequest,
    @Body() body: unknown,
  ) {
    return this.attendance.punch(
      request.auth.userId,
      read(opaqueId, id),
      read(attendancePunch, body),
    );
  }
}

@Module({
  imports: [AuthModule, WorkspaceModule],
  controllers: [AttendanceController],
  providers: [AttendanceService],
})
export class AttendanceModule {}
