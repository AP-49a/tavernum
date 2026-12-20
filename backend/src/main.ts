import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import cookieParser from "cookie-parser";
import type { NextFunction, Request, Response } from "express";
import helmet from "helmet";
import { AppModule } from "./app.module";
import { cookieName } from "./auth/sessions";
import { config } from "./config";
import { DatabaseErrors } from "./database/database-errors";
import { mountWebApps } from "./web-apps";

async function bootstrap() {
  const env = config();
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bodyParser: false,
  });
  app.setGlobalPrefix("api/v1");
  app.enableShutdownHooks();
  if (env.TRUST_PROXY_HOPS) app.set("trust proxy", env.TRUST_PROXY_HOPS);
  app.use(helmet());
  if (env.PUBLIC_WEB_ROOT) mountWebApps(app, env.PUBLIC_WEB_ROOT);
  app.use((request: Request, response: Response, next: NextFunction) => {
    response.setHeader("Cache-Control", "no-store");
    const origin = request.get("Origin");
    if (
      !["GET", "HEAD", "OPTIONS"].includes(request.method) &&
      origin &&
      !env.origins.includes(origin)
    ) {
      response
        .status(403)
        .json({ statusCode: 403, message: "This origin is not allowed." });
      return;
    }
    next();
  });
  app.enableCors({
    origin: env.origins,
    credentials: true,
    exposedHeaders: ["X-CSRF-Token"],
  });
  app.use(cookieParser());
  app.useBodyParser("json", { limit: "32kb" });
  app.useGlobalFilters(new DatabaseErrors(app.getHttpAdapter()));

  if (env.NODE_ENV !== "production") {
    const document = new DocumentBuilder()
      .setTitle("Tavernum API")
      .setVersion("1")
      .addCookieAuth(cookieName, { type: "apiKey", in: "cookie" }, cookieName)
      .build();
    SwaggerModule.setup("docs", app, () =>
      SwaggerModule.createDocument(app, document),
    );
  }

  await app.listen(env.PORT, env.HOST);
}

void bootstrap().catch((error) => {
  console.error(
    error instanceof Error
      ? error.message
      : "Could not start the Tavernum API.",
  );
  process.exitCode = 1;
});
