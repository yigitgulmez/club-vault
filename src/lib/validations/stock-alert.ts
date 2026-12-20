import { z } from "zod";

export const createStockAlertSchema = z.object({
  equipmentId: z.uuid("Geçersiz ekipman ID"),
});

export const stockAlertParamSchema = z.object({
  equipmentId: z.uuid("Geçersiz ekipman ID"),
});

export type CreateStockAlertInput = z.infer<typeof createStockAlertSchema>;
