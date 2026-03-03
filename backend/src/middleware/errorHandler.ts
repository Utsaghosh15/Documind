import type { ErrorRequestHandler } from "express";

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  const statusCode = typeof err?.statusCode === "number" ? err.statusCode : 500;
  const message = typeof err?.message === "string" ? err.message : "Internal Server Error";
  const isDev = process.env.NODE_ENV !== "production";

  const payload: Record<string, unknown> = { statusCode, message };
  if (isDev && err?.stack) payload.stack = err.stack;

  res.status(statusCode).json(payload);
};

