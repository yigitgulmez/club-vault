import { z } from "zod";

export const createClubSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Kulüp adı en az 2 karakter olmalı")
    .max(100, "Kulüp adı en fazla 100 karakter olabilir"),
  description: z
    .string()
    .trim()
    .max(1000, "Açıklama en fazla 1000 karakter olabilir")
    .optional(),
  presidentId: z.uuid("Geçersiz başkan ID").optional(),
});

export const assignPresidentSchema = z.object({
  presidentId: z.uuid("Geçersiz başkan ID").nullable(),
});

export const clubIdParamSchema = z.object({
  id: z.uuid("Geçersiz kulüp ID"),
});

export type CreateClubInput = z.infer<typeof createClubSchema>;
export type AssignPresidentInput = z.infer<typeof assignPresidentSchema>;
export type ClubIdParamInput = z.infer<typeof clubIdParamSchema>;