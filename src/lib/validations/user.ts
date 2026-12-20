import { z } from "zod";

export const listUsersQuerySchema = z.object({
  search: z
    .string()
    .trim()
    .max(100, "Arama metni en fazla 100 karakter olabilir")
    .optional()
    .transform((v) => (v ? v : undefined)),
});

export type ListUsersQuery = z.infer<typeof listUsersQuerySchema>;
