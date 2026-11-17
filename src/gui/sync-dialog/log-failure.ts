import { logger } from "src/services/logger";

export function logFailure(message: string, error: unknown): void {
  logger.error(message, error instanceof Error ? error.stack : error);
}
