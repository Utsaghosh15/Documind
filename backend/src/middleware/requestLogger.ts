import morgan from "morgan";
import type { AppLogger } from "../logger";

export function requestLogger(logger: AppLogger) {
  return morgan("combined", {
    stream: {
      write: (message) => logger.http(message.trim())
    }
  });
}

