import { z } from "zod";

const nameField = z
  .string()
  .trim()
  .min(2, "Ekipman adı en az 2 karakter olmalı")
  .max(150, "Ekipman adı en fazla 150 karakter olabilir");
const descriptionField = z
  .string()
  .trim()
  .max(1000, "Açıklama en fazla 1000 karakter olabilir");
const serialNumberField = z
  .string()
  .trim()
  .max(100, "Seri numarası en fazla 100 karakter olabilir");

export const createEquipmentSchema = z.object({
  name: nameField,
  description: descriptionField.optional(),
  serialNumber: serialNumberField.optional(),
});

/** Boş string (`""`) gönderilen `description` / `serialNumber` alanları temizlenir (`null`). */
export const updateEquipmentSchema = z
  .object({
    name: nameField.optional(),
    description: descriptionField.optional(),
    serialNumber: serialNumberField.optional(),
    status: z
      .enum(["AVAILABLE", "MAINTENANCE"], "Durum yalnızca AVAILABLE veya MAINTENANCE olabilir")
      .optional(),
  })
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: "Güncellenecek en az bir alan gönderilmelidir",
  });

export const equipmentQuerySchema = z.object({
  clubId: z.uuid("Geçersiz kulüp ID").optional(),
  status: z.enum(["AVAILABLE", "BORROWED", "MAINTENANCE"], "Geçersiz ekipman durumu").optional(),
  search: z.string().trim().max(100, "Arama en fazla 100 karakter olabilir").optional(),
});

export const equipmentIdParamSchema = z.object({
  id: z.uuid("Geçersiz ekipman ID"),
});

export type CreateEquipmentInput = z.infer<typeof createEquipmentSchema>;
export type UpdateEquipmentInput = z.infer<typeof updateEquipmentSchema>;
export type EquipmentQuery = z.infer<typeof equipmentQuerySchema>;
export type EquipmentIdParamInput = z.infer<typeof equipmentIdParamSchema>;