"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { type User } from "@supabase/supabase-js";
import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { verifyEmailCode } from "./email-code-action";

const RESEND_DELAY = 60;

type Props = {
  email: string;
  flow: "signup" | "recovery";
  onVerified: (user: User) => void;
  onResend: () => Promise<{ isSuccess: boolean }>;
  backToLogin: () => void;
};

export default function EmailCodeForm({
  email,
  flow,
  onVerified,
  onResend,
  backToLogin,
}: Props) {
  const t = useTranslations();
  const [code, setCode] = useState("");
  const [isVerifying, setIsVerifying] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [timeLeft, setTimeLeft] = useState(RESEND_DELAY);
  const [invalid, setInvalid] = useState(false);
  const busy = isVerifying || isResending;

  useEffect(() => {
    if (timeLeft <= 0) return;
    const timer = setTimeout(() => setTimeLeft(timeLeft - 1), 1000);
    return () => clearTimeout(timer);
  }, [timeLeft]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsVerifying(true);
    setInvalid(false);
    try {
      const result = await verifyEmailCode(email, code, flow);
      if (!result.isSuccess) {
        setInvalid(true);
        return;
      }
      onVerified(result.user);
    } catch {
      toast.error(t("toast.loginError"));
    } finally {
      setIsVerifying(false);
    }
  }

  async function resendCode() {
    setIsResending(true);
    try {
      const result = await onResend();
      if (!result.isSuccess) {
        toast.error(t("auth.codeSendError"));
        return;
      }
      setTimeLeft(RESEND_DELAY);
      setCode("");
      setInvalid(false);
      toast.success(t("auth.codeResent"));
    } catch {
      toast.error(t("auth.codeSendError"));
    } finally {
      setIsResending(false);
    }
  }

  return (
    <div className="grid gap-4">
      <p className="text-brown-900 text-center text-sm break-words">{email}</p>
      <form onSubmit={submit} className="grid gap-4">
        <div className="grid gap-2">
          <Label htmlFor="email-code" className="text-green-dark-60">
            {t("auth.verificationCode")}
          </Label>
          <Input
            id="email-code"
            autoComplete="one-time-code"
            inputMode="numeric"
            pattern="[0-9]{6,10}"
            maxLength={10}
            value={code}
            disabled={busy}
            aria-invalid={invalid}
            aria-describedby={invalid ? "email-code-error" : undefined}
            onChange={(event) => {
              setCode(event.target.value.replace(/\D/g, "").slice(0, 10));
              setInvalid(false);
            }}
            className="bg-white-2 text-brown-900 text-center text-2xl tracking-widest"
            required
          />
          {invalid && (
            <p
              id="email-code-error"
              role="alert"
              className="text-sm text-red-500"
            >
              {t("auth.codeInvalid")}
            </p>
          )}
        </div>
        <Button
          type="submit"
          disabled={busy || code.length < 6}
          className="rounded-xl"
        >
          {isVerifying && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {t("auth.verifyCode")}
        </Button>
      </form>
      <Button
        type="button"
        variant="outline"
        disabled={busy || timeLeft > 0}
        onClick={resendCode}
      >
        {isResending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        {t("auth.resendCode")}
        {timeLeft > 0 && ` (${timeLeft}s)`}
      </Button>
      <Button
        type="button"
        variant="outline"
        disabled={busy}
        onClick={backToLogin}
      >
        {t("auth.backToLogin")}
      </Button>
    </div>
  );
}
