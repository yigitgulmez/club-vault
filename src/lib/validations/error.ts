import type { ZodError } from "zod";

export type FieldErrors = Record<string, string[]>;

export function zodErrorsToFieldErrors(error: ZodError): FieldErrors {
  const flattened = error.flatten().fieldErrors;
  const result: FieldErrors = {};

  for (const [key, messages] of Object.entries(flattened)) {
    if (Array.isArray(messages) && messages.length > 0) {
      result[key] = messages;
    }
  }

  return result;
}
