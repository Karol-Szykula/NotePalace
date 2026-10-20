import { t } from "src/i18n";
import type {
  CliErrorCode,
  CliFailure,
  CliSuccess,
} from "src/services/commands/cli";

export function parseSuccess<T>(output: string): T {
  const result = JSON.parse(output) as CliSuccess<T>;
  if (result.ok !== true) {
    throw new Error("expected a successful CLI response");
  }
  return result.data;
}

export function parseFailure(output: string): CliFailure {
  const result = JSON.parse(output) as CliFailure;
  if (result.ok !== false) {
    throw new Error("expected a failed CLI response");
  }
  return result;
}

export function errorText(message: string, code: CliErrorCode): string {
  return t("cli.error.text", { code, message });
}
