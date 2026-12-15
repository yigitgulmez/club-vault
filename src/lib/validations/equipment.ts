import { z } from "zod";

export const createEquipmentSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Ekipman adı en az 2 karakter olmalı")
    .max(120, "Ekipman adı en fazla 120 karakter olabilir"),
  description: z
    .string()
    .trim()
    .max(500, "Açıklama en fazla 500 karakter olabilir")
    .optional(),
  serialNumber: z
    .string()
    .trim()
    .max(80, "Seri numarası en fazla 80 karakter olabilir")
    .optional(),
});

export const updateEquipmentSchema = createEquipmentSchema.partial().extend({
  status: z.enum(["AVAILABLE", "MAINTENANCE"]).optional(),
});

export type CreateEquipmentInput = z.infer<typeof createEquipmentSchema>;
export type UpdateEquipmentInput = z.infer<typeof updateEquipmentSchema>;
