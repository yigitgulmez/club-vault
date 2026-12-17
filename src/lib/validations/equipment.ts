import { z } from "zod";

export const createEquipmentSchema = z.object({
  name: z.string().trim().min(1, "Ekipman adı zorunludur"),
  description: z.string().trim().optional(),
  serialNumber: z.string().trim().optional(),
});

export const updateEquipmentSchema = z.object({
  name: z.string().trim().min(1, "Ekipman adı boş olamaz").optional(),
  description: z.string().trim().optional(),
  serialNumber: z.string().trim().optional(),
  status: z.enum(["AVAILABLE", "MAINTENANCE"]).optional(),
});

export const equipmentQuerySchema = z.object({
  clubId: z.uuid("Ge�ersiz kul�p ID").optional(),
  status: z.enum(["AVAILABLE", "BORROWED", "MAINTENANCE"]).optional(),
});

export type CreateEquipmentInput = z.infer<typeof createEquipmentSchema>;
export type UpdateEquipmentInput = z.infer<typeof updateEquipmentSchema>;
export type EquipmentQuery = z.infer<typeof equipmentQuerySchema>;
