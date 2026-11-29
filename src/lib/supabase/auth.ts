import { createClient } from "@/supabase/client";
import { getPathname } from "@/i18n/routing";
import type { LocaleType } from "@/lib/constans";
import { type Provider } from "@supabase/supabase-js";
import { getURL } from "../utils";

export const supabase = createClient();

export async function signInWithProvider(provider: Provider) {
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider,
    options: {
      redirectTo: `${`${getURL()}/api/auth/callback`}`,
    },
  });
  return { data, error };
}

export async function resetPassword(email: string, locale: LocaleType = "hu") {
  const redirectUrl = new URL("/api/auth/confirm", window.location.origin);
  redirectUrl.searchParams.set(
    "next",
    getPathname({ href: "/reset-password", locale }),
  );

  const { data, error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: redirectUrl.toString(),
  });
  return { data, error };
}

export async function updatePassword(password: string) {
  const { data, error } = await supabase.auth.updateUser({
    password,
  });
  return { data, error };
}
