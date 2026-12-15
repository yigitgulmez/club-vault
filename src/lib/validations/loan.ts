import { z } from "zod";

export const createLoanSchema = z.object({
  equipmentId: z.string().uuid("Geçerli bir ekipman seçin"),
});

export type CreateLoanInput = z.infer<typeof createLoanSchema>;
