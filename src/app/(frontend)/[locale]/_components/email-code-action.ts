"use server";

import { createClient } from "@/supabase/server";
import { z } from "zod";

const emailCodeSchema = z.object({
  email: z.string().email(),
  code: z.string().regex(/^\d{6,10}$/),
  flow: z.enum(["signup", "recovery"]),
});

export async function verifyEmailCode(
  email: string,
  code: string,
  flow: "signup" | "recovery",
) {
  const parsed = emailCodeSchema.safeParse({ email, code, flow });
  if (!parsed.success) return { isSuccess: false as const };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.verifyOtp({
    email: parsed.data.email,
    token: parsed.data.code,
    type: parsed.data.flow,
  });

  if (error || !data.session || !data.user) {
    return { isSuccess: false as const };
  }

  return { isSuccess: true as const, user: data.user };
}
