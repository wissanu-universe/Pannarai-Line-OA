type LogLevel = "info" | "warn" | "error";

interface LogContext {
  [key: string]: string | number | boolean | undefined;
}

function logToConsole(level: LogLevel, event: string, ctx?: LogContext) {
  const line = {
    ts: new Date().toISOString(),
    level,
    event,
    ...ctx,
  };
  const output = JSON.stringify(line);
  if (level === "error") console.error(output);
  else if (level === "warn") console.warn(output);
  else console.log(output);
}

export const log = {
  info: (event: string, ctx?: LogContext) => logToConsole("info", event, ctx),
  warn: (event: string, ctx?: LogContext) => logToConsole("warn", event, ctx),
  error: (event: string, ctx?: LogContext) => logToConsole("error", event, ctx),
};
