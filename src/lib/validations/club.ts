import { z } from "zod";

export const createClubSchema = z.object({
  name: z.string().trim().min(1, "Kulüp adý zorunludur"),
  description: z.string().trim().optional(),
  presidentId: z.uuid("Geçersiz baþkan ID").optional(),
});

export const assignPresidentSchema = z.object({
  presidentId: z.uuid("Geçersiz baþkan ID").nullable(),
});

export type CreateClubInput = z.infer<typeof createClubSchema>;
export type AssignPresidentInput = z.infer<typeof assignPresidentSchema>;
