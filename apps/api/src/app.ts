import cookieParser from "cookie-parser";
import cors from "cors";
import express, { type Express } from "express";
import helmet from "helmet";

import { getEnv } from "@/core/services/env";
import { MEDIA_ROUTE } from "@/core/services/media";
import {
  apiRateLimit,
  errorHandler,
  mediaRateLimit,
  notFoundHandler,
  sameOrigin,
} from "@/middlewares";
import {
  accountRoutes,
  arenaRoutes,
  authRoutes,
  characterRoutes,
  folderRoutes,
  healthRoutes,
  imageRoutes,
  journalRoutes,
  libraryRoutes,
  mediaRoutes,
} from "@/routes";

/**
 * Builds the Express application with every HTTP route.
 */
export function createApp(): Express {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", getEnv().TRUST_PROXY);
  app.use(helmet({ crossOriginResourcePolicy: { policy: "same-site" } }));
  app.use(cors({ origin: getEnv().WEB_ORIGIN, credentials: true }));
  app.use(sameOrigin(getEnv().WEB_ORIGIN));
  app.use("/health", healthRoutes);
  app.use(cookieParser());
  app.use(MEDIA_ROUTE, mediaRateLimit, mediaRoutes);
  app.use(apiRateLimit);
  app.use(express.json({ limit: "1mb" }));
  app.use("/auth", authRoutes);
  app.use("/characters", characterRoutes);
  app.use("/folders", folderRoutes);
  app.use("/library", libraryRoutes);
  app.use("/accounts", accountRoutes);
  app.use("/arena", arenaRoutes);
  app.use("/images", imageRoutes);
  app.use("/journal", journalRoutes);
  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
