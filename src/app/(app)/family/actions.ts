"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireParent } from "@/lib/auth/dal";
import { createAdminClient } from "@/lib/supabase/admin";

export type AddMemberState = {
  ok?: boolean;
  message?: string;
};

const memberSchema = z.object({
  email: z.email("Enter a valid email address."),
  displayName: z
    .string()
    .trim()
    .min(1, "Enter a name.")
    .max(40, "Keep the name under 40 characters."),
  role: z.enum(["parent", "kid"]),
});

/**
 * A parent adds someone to their own family. Creates the login (no email is
 * sent; they just sign in with a code) and the profile together. Uses the
 * secret key, so the parent check comes first.
 */
export async function addFamilyMember(
  _prev: AddMemberState,
  formData: FormData,
): Promise<AddMemberState> {
  const parent = await requireParent();

  const parsed = memberSchema.safeParse({
    email: String(formData.get("email") ?? "")
      .trim()
      .toLowerCase(),
    displayName: formData.get("displayName"),
    role: formData.get("role"),
  });
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message };
  }
  const { email, displayName, role } = parsed.data;

  const admin = createAdminClient();
  const { data: created, error: createError } =
    await admin.auth.admin.createUser({ email, email_confirm: true });

  if (createError || !created.user) {
    if (createError?.code === "email_exists") {
      return { ok: false, message: "That email already has a FamOS account." };
    }
    console.error("addFamilyMember: createUser failed", createError?.code);
    return { ok: false, message: "Couldn't add them. Try again." };
  }

  const { error: profileError } = await admin.from("profiles").insert({
    id: created.user.id,
    family_id: parent.family_id,
    role,
    display_name: displayName,
  });

  if (profileError) {
    // Don't leave a login without a family behind.
    await admin.auth.admin.deleteUser(created.user.id);
    console.error("addFamilyMember: profile insert failed", profileError.code);
    return { ok: false, message: "Couldn't add them. Try again." };
  }

  revalidatePath("/family");
  return {
    ok: true,
    message: `Added ${displayName}. They can sign in now with ${email}.`,
  };
}
