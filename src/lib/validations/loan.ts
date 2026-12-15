import { z } from "zod";

export const createLoanSchema = z.object({
  equipmentId: z.uuid("Geçersiz ekipman ID"),
});

export const loanQuerySchema = z.object({
  status: z.enum(["ACTIVE", "RETURNED"]).optional(),
});

export type CreateLoanInput = z.infer<typeof createLoanSchema>;
export type LoanQuery = z.infer<typeof loanQuerySchema>;
