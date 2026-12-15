import { z } from "zod";

export const registerSchema = z.object({
  firstName: z.string().trim().min(1, "Ad zorunludur"),
  lastName: z.string().trim().min(1, "Soyad zorunludur"),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email("Geçerli bir e-posta adresi girin"))
    .refine((v) => v.endsWith(".edu.tr"), {
      message: "Sadece .edu.tr uzantýlý mail kabul edilir",
    }),
  studentNumber: z
    .string()
    .trim()
    .regex(/^\d+$/, "Öðrenci numarasý sadece rakamlardan oluþmalýdýr"),
  password: z.string().min(8, "Þifre en az 8 karakter olmalýdýr"),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email("Geçerli bir e-posta adresi girin")),
  password: z.string().min(1, "Þifre zorunludur"),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
