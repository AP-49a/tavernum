import {
  Controller,
  Get,
  Module,
  ServiceUnavailableException,
} from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { ThrottlerGuard, ThrottlerModule } from "@nestjs/throttler";
import { AttendanceModule } from "./attendance/attendance.module";
import { AuthModule } from "./auth/auth.module";
import { Database, DatabaseModule } from "./database/database";
import { EmployeeModule } from "./employees/employee.module";
import { ShiftModule } from "./shifts/shift.module";
import { WorkspaceModule } from "./workspace/workspace.module";

@Controller("health")
class HealthController {
  constructor(private readonly db: Database) {}

  @Get()
  async health() {
    try {
      await this.db.$queryRaw`SELECT 1`;
      return { status: "ok" };
    } catch {
      throw new ServiceUnavailableException("Database unavailable.");
    }
  }
}

@Module({
  imports: [
    DatabaseModule,
    AuthModule,
    WorkspaceModule,
    EmployeeModule,
    AttendanceModule,
    ShiftModule,
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 300 }]),
  ],
  controllers: [HealthController],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
