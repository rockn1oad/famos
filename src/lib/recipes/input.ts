import { z } from "zod";

/** What the recipe form sends, and how it's checked before saving. */

const optionalText = z
  .string()
  .trim()
  .transform((v) => v || null)
  .nullable();

const optionalNumber = (label: string) =>
  z
    .string()
    .trim()
    .transform((v) => (v === "" ? null : Number(v)))
    .refine(
      (v) => v === null || (Number.isFinite(v) && v >= 0),
      `${label} must be a number, 0 or more.`,
    );

const ingredient = z.object({
  id: z.guid().optional(),
  name: z.string().trim().min(1, "Every ingredient needs a name.").max(200),
  quantity: optionalText,
  section: optionalText,
});

const addon = z.object({
  id: z.guid().optional(),
  name: z.string().trim().min(1, "Every extra needs a name.").max(200),
  choice_group: optionalText,
  calories_per_serving: optionalNumber("Extra calories"),
});

export const recipeSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Give the recipe a name.")
    .max(160, "Keep the name under 160 characters."),
  icon: z
    .string()
    .trim()
    .max(8, "Use a single emoji for the icon.")
    .transform((v) => v || "🍽️"),
  servings: z.coerce
    .number()
    .int("Servings must be a whole number.")
    .min(1, "Servings must be at least 1.")
    .max(100),
  prep_time_minutes: optionalNumber("Prep time").transform((v) =>
    v === null ? null : Math.round(v),
  ),
  meal_types: z.array(z.enum(["breakfast", "lunch", "dinner", "snack"])),
  // Typed as "quick, healthy".
  tags: z.string().transform((v) => [
    ...new Set(
      v
        .split(",")
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean),
    ),
  ]),
  instructions: z.string().max(20_000).trim(),
  source_url: optionalText,
  calories_per_serving: optionalNumber("Calories"),
  protein_g: optionalNumber("Protein"),
  carbs_g: optionalNumber("Carbs"),
  fat_g: optionalNumber("Fat"),
});

export const ingredientsSchema = z.array(ingredient).max(100);
export const addonsSchema = z.array(addon).max(50);
