import {
  Body,
  Controller,
  Get,
  HttpCode,
  Module,
  Param,
  Patch,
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
import {
  createShift,
  createTemplate,
  editShift,
  listShifts,
  publishShifts,
} from "./shift-input";
import { ShiftService } from "./shift.service";

@ApiTags("Shifts")
@ApiCookieAuth(cookieName)
@UseGuards(SessionGuard)
@Controller("organizations/:organizationId")
class ShiftController {
  constructor(private readonly shifts: ShiftService) {}

  @Get("shifts")
  @ApiQuery({ name: "week", required: false, type: String })
  @ApiQuery({ name: "page", required: false, type: Number })
  list(
    @Param("organizationId") id: string,
    @Req() request: AuthRequest,
    @Query() query: unknown,
  ) {
    return this.shifts.list(
      request.auth.userId,
      read(opaqueId, id),
      read(listShifts, query),
    );
  }

  @Post("shifts")
  @BodySchema(createShift)
  create(
    @Param("organizationId") id: string,
    @Req() request: AuthRequest,
    @Body() body: unknown,
  ) {
    return this.shifts.save(
      request.auth.userId,
      read(opaqueId, id),
      read(createShift, body),
    );
  }

  @Patch("shifts/:shiftId")
  @BodySchema(editShift)
  update(
    @Param("organizationId") id: string,
    @Param("shiftId") shiftId: string,
    @Req() request: AuthRequest,
    @Body() body: unknown,
  ) {
    const { revision, ...input } = read(editShift, body);
    return this.shifts.save(request.auth.userId, read(opaqueId, id), input, {
      id: read(opaqueId, shiftId),
      revision,
    });
  }

  @Post("shifts/publish")
  @HttpCode(200)
  @BodySchema(publishShifts)
  publish(
    @Param("organizationId") id: string,
    @Req() request: AuthRequest,
    @Body() body: unknown,
  ) {
    const { week, version } = read(publishShifts, body);
    return this.shifts.publish(request.auth.userId, read(opaqueId, id), week, version);
  }

  @Get("templates")
  templates(@Param("organizationId") id: string, @Req() request: AuthRequest) {
    return this.shifts.templates(request.auth.userId, read(opaqueId, id));
  }

  @Post("templates")
  @BodySchema(createTemplate)
  addTemplate(
    @Param("organizationId") id: string,
    @Req() request: AuthRequest,
    @Body() body: unknown,
  ) {
    return this.shifts.addTemplate(
      request.auth.userId,
      read(opaqueId, id),
      read(createTemplate, body),
    );
  }
}

@Module({
  imports: [AuthModule, WorkspaceModule],
  controllers: [ShiftController],
  providers: [ShiftService],
})
export class ShiftModule {}
