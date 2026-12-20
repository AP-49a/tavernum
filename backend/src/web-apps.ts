import { accessSync } from "node:fs";
import { resolve } from "node:path";
import type { NestExpressApplication } from "@nestjs/platform-express";
import type { NextFunction, Request, Response } from "express";

const workspaceRoute = /^\/(?:login|register|forgot-password|reset-password|verify-email|invite|select-workspace|onboarding|workspace|employee|admin)(?:\/|$)/i;

export function mountWebApps(app: NestExpressApplication, repositoryRoot: string) {
  const landing = resolve(repositoryRoot, "landing-page", "dist");
  const workspace = resolve(repositoryRoot, "frontend", "dist");
  const landingIndex = resolve(landing, "index.html");
  const workspaceIndex = resolve(workspace, "index.html");
  accessSync(landingIndex);
  accessSync(workspaceIndex);

  app.useStaticAssets(workspace, { prefix: "/workspace-assets/", index: false, redirect: false });
  app.useStaticAssets(landing, { index: false, redirect: false });
  app.use((request: Request, response: Response, next: NextFunction) => {
    if (!['GET', 'HEAD'].includes(request.method) || /^\/(?:api|docs|assets|workspace-assets)(?:\/|$)/i.test(request.path)) return next();
    response.sendFile(workspaceRoute.test(request.path) ? workspaceIndex : landingIndex, {
      headers: { "Cache-Control": "no-cache" },
    });
  });
}
