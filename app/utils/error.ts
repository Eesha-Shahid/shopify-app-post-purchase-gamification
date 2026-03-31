import z, { ZodSafeParseResult } from "zod";
export class HttpError extends Error {
  status: number;

  constructor(message: string, status = 500) {
    super(message);
    this.name = "HttpError";
    this.status = status;
  }
}

export type ErrorPayload = {
  key: string;
  error: string;
  field?: string;
  index?: number;
};

export const parseError = <T>(
  validation: ZodSafeParseResult<z.infer<T>>,
): ErrorPayload => {
  const issue = validation?.error?.issues[0];
  if (!issue) return { key: "", error: "" };

  const error = issue.message;
  const key = issue.path[0].toString();

  let field: string | undefined;
  let index: number | undefined;

  if (issue.path[0] === "prizes" && typeof issue.path[1] === "number") {
    index = issue.path[1] as number;
    field = issue.path[2] as string;
  }

  return { key, error, field, index };
};

export const extractPrismaError = (error: Error | string): string => {
  const errorString = error instanceof Error ? error.message : error;
  const lines = errorString.split("\n").map((l: string) => l.trim());
  return lines[lines.length - 1];
};