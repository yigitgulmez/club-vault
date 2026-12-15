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
    .max(500, "Açıklama en fazla 500 karakter olabilir")
    .optional(),
  presidentId: z.string().uuid("Geçerli bir kullanıcı seçin").optional(),
});

export const assignPresidentSchema = z.object({
  presidentId: z.string().uuid("Geçerli bir kullanıcı seçin").nullable(),
});

export type CreateClubInput = z.infer<typeof createClubSchema>;
export type AssignPresidentInput = z.infer<typeof assignPresidentSchema>;
