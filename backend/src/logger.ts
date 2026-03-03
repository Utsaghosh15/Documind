import winston from "winston";

export function createLogger(nodeEnv: string) {
  const isDev = nodeEnv !== "production";
  return winston.createLogger({
    level: isDev ? "debug" : "info",
    format: winston.format.combine(
      winston.format.timestamp(),
      winston.format.errors({ stack: true }),
      winston.format.json()
    ),
    transports: [
      new winston.transports.Console({
        format: isDev
          ? winston.format.combine(winston.format.colorize(), winston.format.simple())
          : winston.format.json()
      })
    ]
  });
}

export type AppLogger = ReturnType<typeof createLogger>;

