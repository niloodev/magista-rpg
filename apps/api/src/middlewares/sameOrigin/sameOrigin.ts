import type { RequestHandler } from "express";

const READ_METHODS = ["GET", "HEAD", "OPTIONS"];

/**
 * Refuses a change that a browser sends from another site. It covers the routes without a body, which the
 * "only JSON" rule does not protect. Requests without `Origin` (tools, not browsers) go on to the usual checks.
 */
export function sameOrigin(webOrigin: string): RequestHandler {
  return (req, res, next) => {
    const { origin } = req.headers;
    if (READ_METHODS.includes(req.method) || origin === undefined || origin === webOrigin) {
      next();
      return;
    }
    res.status(403).json({ error: "Origem não permitida." });
  };
}
