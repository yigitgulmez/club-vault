import { z } from "zod";

export const createLoanSchema = z.object({
  equipmentId: z.uuid("Geçersiz ekipman ID"),
});

export const loanQuerySchema = z.object({
  status: z
    .enum(["ACTIVE", "RETURNED"], "Durum yalnızca ACTIVE veya RETURNED olabilir")
    .optional(),
});

export const loanIdParamSchema = z.object({
  id: z.uuid("Geçersiz ödünç ID"),
});

export type CreateLoanInput = z.infer<typeof createLoanSchema>;
export type LoanQuery = z.infer<typeof loanQuerySchema>;
export type LoanIdParamInput = z.infer<typeof loanIdParamSchema>;