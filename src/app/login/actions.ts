"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import { createClient } from "@/lib/supabase/server";

export type SignInState = {
  step: "email" | "code";
  email?: string;
  error?: string;
};

const emailSchema = z.email();
const codeSchema = z.string().regex(/^\d{6}$/);

// Errors Supabase returns when the email isn't a family member. We move on to
// the code step anyway, so the form doesn't reveal who has an account.
const UNKNOWN_USER_CODES = new Set([
  "otp_disabled",
  "signup_disabled",
  "user_not_found",
]);

/** Step 1: email a 6-digit code. Never creates an account. */
export async function sendCode(
  _prev: SignInState,
  formData: FormData,
): Promise<SignInState> {
  const parsed = emailSchema.safeParse(
    String(formData.get("email") ?? "")
      .trim()
      .toLowerCase(),
  );
  if (!parsed.success) {
    return { step: "email", error: "Enter a valid email address." };
  }
  const email = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { shouldCreateUser: false },
  });

  if (error && !UNKNOWN_USER_CODES.has(error.code ?? "")) {
    if (error.status === 429) {
      return {
        step: "email",
        email,
        error: "Too many codes requested. Wait a minute and try again.",
      };
    }
    console.error("sendCode failed", error.code, error.message);
    return {
      step: "email",
      email,
      error: "Couldn't send a code right now. Try again in a moment.",
    };
  }

  return { step: "code", email };
}

/** Step 2: check the code. On success the session cookie is set. */
export async function verifyCode(
  _prev: SignInState,
  formData: FormData,
): Promise<SignInState> {
  const email = emailSchema.safeParse(String(formData.get("email") ?? ""));
  if (!email.success) {
    return { step: "email", error: "Start again with your email." };
  }

  const code = codeSchema.safeParse(
    String(formData.get("code") ?? "").replace(/\s/g, ""),
  );
  if (!code.success) {
    return { step: "code", email: email.data, error: "The code is 6 digits." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({
    email: email.data,
    token: code.data,
    type: "email",
  });

  if (error) {
    return {
      step: "code",
      email: email.data,
      error:
        error.status === 429
          ? "Too many tries. Wait a minute and try again."
          : "That code didn't work. Check it, or send a new one.",
    };
  }

  redirect("/");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
