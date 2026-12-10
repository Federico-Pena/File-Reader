type Logger = Pick<
  Console,
  "log" | "info" | "warn" | "error" | "debug" | "group" | "table"
>;

export const logger: Logger = import.meta.env.DEV
  ? console
  : {
      log: () => {},
      info: () => {},
      warn: () => {},
      error: () => {},
      debug: () => {},
      group: () => {},
      table: () => {},
    };