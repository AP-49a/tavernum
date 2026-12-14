import {
  Body,
  Controller,
  Get,
  Module,
  Param,
  Post,
  Req,
  UseGuards,
} from "@nestjs/common";
import { ApiCookieAuth, ApiTags } from "@nestjs/swagger";
import { AuthModule } from "../auth/auth.module";
import { cookieName, SessionGuard, type AuthRequest } from "../auth/sessions";
import { BodySchema, opaqueId, read } from "../validation";
import { departmentInput, onboardingInput } from "./workspace-input";
import { WorkspaceService } from "./workspace.service";

@ApiTags("Workspaces")
@ApiCookieAuth(cookieName)
@UseGuards(SessionGuard)
@Controller("organizations/:organizationId")
class WorkspaceController {
  constructor(private readonly workspace: WorkspaceService) {}

  @Get()
  organization(
    @Param("organizationId") id: string,
    @Req() request: AuthRequest,
  ) {
    return this.workspace.organization(request.auth.userId, read(opaqueId, id));
  }

  @Post("onboarding")
  @BodySchema(onboardingInput)
  onboard(
    @Param("organizationId") id: string,
    @Req() request: AuthRequest,
    @Body() body: unknown,
  ) {
    return this.workspace.onboard(
      request.auth.userId,
      read(opaqueId, id),
      read(onboardingInput, body),
    );
  }

  @Get("summary")
  summary(@Param("organizationId") id: string, @Req() request: AuthRequest) {
    return this.workspace.summary(request.auth.userId, read(opaqueId, id));
  }

  @Get("departments")
  departments(
    @Param("organizationId") id: string,
    @Req() request: AuthRequest,
  ) {
    return this.workspace.departments(request.auth.userId, read(opaqueId, id));
  }

  @Post("departments")
  @BodySchema(departmentInput)
  addDepartment(
    @Param("organizationId") id: string,
    @Req() request: AuthRequest,
    @Body() body: unknown,
  ) {
    return this.workspace.addDepartment(
      request.auth.userId,
      read(opaqueId, id),
      read(departmentInput, body),
    );
  }
}

@Module({
  imports: [AuthModule],
  controllers: [WorkspaceController],
  providers: [WorkspaceService],
  exports: [WorkspaceService],
})
export class WorkspaceModule {}
