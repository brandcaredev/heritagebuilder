"use server";

import { getPathname } from "@/i18n/routing";
import { Locales, type LocaleType } from "@/lib/constans";
import { getURL } from "@/lib/utils";
import { createClient } from "@/supabase/server";
import { forgotPasswordSchema } from "./forgot-password-schema";

function getSafeLocale(locale: string): LocaleType {
  const supportedLocales = Object.keys(Locales) as LocaleType[];
  return supportedLocales.includes(locale as LocaleType)
    ? (locale as LocaleType)
    : "hu";
}

export async function requestPasswordReset(data: FormData, locale: string) {
  const formData = Object.fromEntries(data);
  const { success, data: parsedData } =
    forgotPasswordSchema.safeParse(formData);

  if (!success) {
    return {
      message: "Invalid email",
      isSuccess: false,
    };
  }

  const safeLocale = getSafeLocale(locale);
  const supabase = await createClient();
  const resetPath = getPathname({
    href: "/reset-password",
    locale: safeLocale,
  });
  const redirectUrl = new URL("/api/auth/confirm", getURL());
  redirectUrl.searchParams.set("next", resetPath);

  const { error } = await supabase.auth.resetPasswordForEmail(
    parsedData.email,
    {
      redirectTo: redirectUrl.toString(),
    },
  );

  if (error) {
    console.error(error);
  }

  // Avoid leaking whether the email exists
  return {
    message: "If an account exists for that email, we've sent a reset code.",
    isSuccess: true,
  };
}
