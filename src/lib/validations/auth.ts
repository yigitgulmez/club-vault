import { z } from "zod";

export const registerSchema = z.object({
  firstName: z.string().trim().min(2, "Ad en az 2 karakter olmalı"),
  lastName: z.string().trim().min(2, "Soyad en az 2 karakter olmalı"),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email("Geçerli bir e-posta adresi girin"))
    .refine((v) => v.endsWith(".edu.tr"), {
      message: "Sadece .edu.tr uzantılı mail kabul edilir",
    }),
  studentNumber: z
    .string()
    .trim()
    .regex(/^\d+$/, "Öğrenci numarası sadece rakamlardan oluşmalı")
    .min(5, "Öğrenci numarası en az 5 haneli olmalı"),
  password: z.string().min(8, "Şifre en az 8 karakter olmalı"),
});

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email("Geçerli bir e-posta adresi girin")),
  password: z.string().min(1, "Şifre zorunludur"),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;