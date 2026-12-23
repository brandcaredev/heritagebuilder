"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useLocale } from "next-intl";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { getQueryClient } from "@/trpc/react";
import type { User } from "@supabase/supabase-js";
import EmailCodeForm from "../email-code-form";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import type * as z from "zod";
import { resend, signUpWithEmail } from "./signup-action";
import { signUpSchema } from "./signup-schema";
import { DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Loader2 } from "lucide-react";
import { CastleIcon } from "@/components/icons/castle-icon";

type SignUpValues = z.infer<typeof signUpSchema>;

export default function Register({
  switchDialog,
  closeDialog,
}: {
  switchDialog: () => void;
  closeDialog: () => void;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [email, setEmail] = useState("");

  function onVerified(user: User) {
    getQueryClient().setQueryData(["user"], { user });
    toast.success(t("auth.accountVerified"));
    closeDialog();
    router.refresh();
  }

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<SignUpValues>({
    resolver: zodResolver(signUpSchema),
  });

  async function onSubmit(data: SignUpValues) {
    try {
      setIsLoading(true);
      const formData = new FormData();
      formData.append("password", data.password);
      formData.append("email", data.email);
      formData.append("confirmPassword", data.confirmPassword);
      const result = await signUpWithEmail(formData, locale);

      if (!result.isSuccess) {
        toast.error(result.message);
        return;
      }

      if (result.user) {
        onVerified(result.user);
      } else {
        setEmail(data.email);
      }
    } catch {
      toast.error(t("toast.registerError"));
    } finally {
      setIsLoading(false);
    }
  }
  if (email) {
    return (
      <>
        <DialogHeader>
          <DialogTitle className="text-brown text-center text-3xl font-bold">
            {t("auth.verifyEmail")}
          </DialogTitle>
        </DialogHeader>
        <p className="text-brown-900 text-center">{t("auth.checkEmail")}</p>
        <EmailCodeForm
          email={email}
          flow="signup"
          onVerified={onVerified}
          onResend={() => resend(email, locale)}
          backToLogin={switchDialog}
        />
      </>
    );
  }
  return (
    <>
      <DialogHeader>
        <DialogTitle className="flex flex-col space-y-2 text-center">
          <CastleIcon className="mx-auto h-16 w-16" />
          <h1 className="text-brown text-3xl font-bold">
            {t("auth.register")}
          </h1>
          <p className="text-muted-foreground px-8 text-center text-xs font-medium">
            {t("auth.logInUsingEmailAddress").toUpperCase()}
          </p>
        </DialogTitle>
      </DialogHeader>
      <div className="grid gap-6">
        <form onSubmit={handleSubmit(onSubmit)}>
          <div className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="email" className="text-green-dark-60">
                {t("auth.email")}
              </Label>
              <Input
                id="email"
                placeholder={t("auth.emailPlaceholder")}
                type="email"
                autoCapitalize="none"
                autoComplete="email"
                autoCorrect="off"
                disabled={isLoading}
                className="bg-white-2 text-brown-900 placeholder:text-brown-200"
                {...register("email")}
              />
              {errors.email && (
                <p className="text-sm text-red-500">{errors.email.message}</p>
              )}
            </div>
            <div className="grid gap-2">
              <Label htmlFor="password" className="text-green-dark-60">
                {t("auth.password")}
              </Label>
              <Input
                id="password"
                type="password"
                disabled={isLoading}
                className="bg-white-2 text-brown-900 placeholder:text-brown-200"
                {...register("password")}
              />
              {errors.password && (
                <p className="text-sm text-red-500">
                  {errors.password.message}
                </p>
              )}
            </div>
            <div className="grid gap-2">
              <Label htmlFor="confirmPassword" className="text-green-dark-60">
                {t("auth.confirmPassword")}
              </Label>
              <Input
                id="confirmPassword"
                type="password"
                disabled={isLoading}
                className="bg-white-2 text-brown-900 placeholder:text-brown-200"
                {...register("confirmPassword")}
              />
              {errors.confirmPassword && (
                <p className="text-sm text-red-500">
                  {errors.confirmPassword.message}
                </p>
              )}
            </div>
            <Button disabled={isLoading} className="rounded-xl">
              {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {t("auth.register")}
            </Button>
          </div>
        </form>
      </div>
      <p className="text-muted-foreground px-8 text-center text-sm">
        {t("auth.alreadyHaveAccount")}{" "}
        <div
          onClick={switchDialog}
          className="text-green hover:text-green-2 font-semibold underline underline-offset-4"
        >
          {t("auth.signIn")}
        </div>
      </p>
    </>
  );
}
