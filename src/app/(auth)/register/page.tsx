"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button, Input } from "@/components/ui";
import { ApiError, apiClient } from "@/lib/api-client";
import { registerSchema } from "@/lib/validations/auth";
import {
  zodErrorsToFieldErrors,
  type FieldErrors,
} from "@/lib/validations/error";
import type { AuthUser } from "@/types/api";

export default function RegisterPage() {
  const router = useRouter();
  const [formState, setFormState] = useState({
    firstName: "",
    lastName: "",
    email: "",
    studentNumber: "",
    password: "",
  });
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const updateField = (field: keyof typeof formState, value: string) => {
    setFormState((prev) => ({ ...prev, [field]: value }));
    setFieldErrors((prev) => {
      if (!prev[field]) {
        return prev;
      }
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    const parsed = registerSchema.safeParse(formState);
    if (!parsed.success) {
      setFieldErrors(zodErrorsToFieldErrors(parsed.error));
      return;
    }

    setFieldErrors({});
    setIsSubmitting(true);
    try {
      await apiClient.post<AuthUser>("/api/auth/register", parsed.data, {
        skipAuthRefresh: true,
      });
      window.dispatchEvent(new Event("clubvault-auth-change"));
      router.replace("/");
      router.refresh();
    } catch (err) {
      if (err instanceof ApiError) {
        setFormError(err.error);
        if (err.details) {
          setFieldErrors(err.details);
        }
      } else {
        setFormError("Kayıt sırasında beklenmeyen bir hata oluştu.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8 dark:border-zinc-800 dark:bg-zinc-900">
      <div className="mb-6">
        <h1 className="text-xl font-semibold text-zinc-900 dark:text-zinc-100">
          Üye Kaydı Oluştur
        </h1>
        <p className="mt-1.5 text-sm text-zinc-500 dark:text-zinc-400">
          Yalnızca <span className="font-medium">.edu.tr</span> uzantılı
          öğrenci e-postası ile kayıt olunabilir.
        </p>
      </div>

      {formError && (
        <div
          role="alert"
          className="mb-5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
        >
          {formError}
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Ad"
            name="firstName"
            autoComplete="given-name"
            placeholder="Zeynep"
            required
            value={formState.firstName}
            onChange={(e) => updateField("firstName", e.target.value)}
            error={fieldErrors.firstName}
          />
          <Input
            label="Soyad"
            name="lastName"
            autoComplete="family-name"
            placeholder="Tiryaki"
            required
            value={formState.lastName}
            onChange={(e) => updateField("lastName", e.target.value)}
            error={fieldErrors.lastName}
          />
        </div>

        <Input
          label="Öğrenci E-postası"
          type="email"
          name="email"
          autoComplete="email"
          placeholder="ad.soyad@kocaeli.edu.tr"
          hint="Sadece .edu.tr uzantılı öğrenci maili kabul edilir."
          required
          value={formState.email}
          onChange={(e) => updateField("email", e.target.value)}
          error={fieldErrors.email}
        />

        <Input
          label="Öğrenci Numarası"
          name="studentNumber"
          inputMode="numeric"
          placeholder="220201001"
          hint="Yalnızca rakamlardan oluşmalıdır."
          required
          value={formState.studentNumber}
          onChange={(e) => updateField("studentNumber", e.target.value)}
          error={fieldErrors.studentNumber}
        />

        <Input
          label="Şifre"
          type="password"
          name="password"
          autoComplete="new-password"
          placeholder="En az 8 karakter"
          required
          value={formState.password}
          onChange={(e) => updateField("password", e.target.value)}
          error={fieldErrors.password}
        />

        <Button
          type="submit"
          fullWidth
          isLoading={isSubmitting}
          className="mt-2"
        >
          Kayıt Ol
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-zinc-500 dark:text-zinc-400">
        Zaten hesabın var mı?{" "}
        <Link
          href="/login"
          className="font-medium text-indigo-600 hover:underline dark:text-indigo-400"
        >
          Giriş Yap
        </Link>
      </p>
    </div>
  );
}
