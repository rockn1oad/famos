"use client";

import {
  startTransition,
  useActionState,
  useState,
  type ComponentProps,
  type FormEvent,
} from "react";

import { saveRecipe, type SaveRecipeState } from "@/app/(app)/recipes/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { getRecipe } from "@/lib/recipes/queries";

type Recipe = NonNullable<Awaited<ReturnType<typeof getRecipe>>>;

const MEALS = ["breakfast", "lunch", "dinner", "snack"];
const PHOTO_MAX_SIDE = 1600;

const textareaClass =
  "w-full rounded-md border bg-transparent px-3 py-2 text-sm";

/** Scale a photo down to a JPEG small enough to send (phones take huge ones). */
async function shrinkPhoto(file: File) {
  const bitmap = await createImageBitmap(file, {
    imageOrientation: "from-image",
  });
  const scale = Math.min(
    1,
    PHOTO_MAX_SIDE / Math.max(bitmap.width, bitmap.height),
  );
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext("2d")!;
  context.fillStyle = "white"; // JPEG has no transparency
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  const blob = await new Promise<Blob | null>((done) =>
    canvas.toBlob(done, "image/jpeg", 0.82),
  );
  if (!blob) throw new Error("Couldn't process the photo.");
  return new File([blob], "photo.jpg", { type: "image/jpeg" });
}

/** Rows the person can add to and remove from. `key` is for React only. */
function useRows<T extends object>(initial: T[], blank: T) {
  const [rows, setRows] = useState(() =>
    initial.map((row, i) => ({ ...row, key: String(i) })),
  );
  return {
    rows,
    add: () => setRows((r) => [...r, { ...blank, key: crypto.randomUUID() }]),
    remove: (key: string) => setRows((r) => r.filter((x) => x.key !== key)),
    set: (key: string, change: Partial<T>) =>
      setRows((r) => r.map((x) => (x.key === key ? { ...x, ...change } : x))),
    /** What gets sent: filled-in rows, without the React key. */
    json: () =>
      JSON.stringify(
        rows
          .filter((row) =>
            Object.entries(row).some(
              ([k, v]) => k !== "key" && k !== "id" && String(v).trim(),
            ),
          )
          .map((row) => ({ ...row, key: undefined })),
      ),
  };
}

function Field({
  label,
  name,
  ...props
}: { label: string; name: string } & ComponentProps<typeof Input>) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={name}>{label}</Label>
      <Input id={name} name={name} {...props} />
    </div>
  );
}

// TODO (UX): plain working starter.
export function RecipeForm({ recipe }: { recipe?: Recipe }) {
  const [state, action, pending] = useActionState(
    saveRecipe,
    {} as SaveRecipeState,
  );
  const [preparing, setPreparing] = useState(false);
  const [photoError, setPhotoError] = useState("");

  const ingredients = useRows<{
    id?: string;
    quantity: string;
    name: string;
    section: string;
  }>(
    recipe?.ingredients.map((i) => ({
      id: i.id,
      quantity: i.quantity ?? "",
      name: i.name,
      section: i.section ?? "",
    })) ?? [{ quantity: "", name: "", section: "" }],
    { quantity: "", name: "", section: "" },
  );
  const addons = useRows<{
    id?: string;
    name: string;
    choice_group: string;
    calories_per_serving: string;
  }>(
    recipe?.addons.map((a) => ({
      id: a.id,
      name: a.name,
      choice_group: a.choice_group ?? "",
      calories_per_serving: a.calories_per_serving?.toString() ?? "",
    })) ?? [],
    { name: "", choice_group: "", calories_per_serving: "" },
  );

  // Submitted by hand rather than through <form action>, which would clear the
  // fields after a failed save.
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    data.set("ingredients", ingredients.json());
    data.set("addons", addons.json());
    setPhotoError("");

    const photo = data.get("photo");
    if (photo instanceof File && photo.size > 0) {
      setPreparing(true);
      try {
        data.set("photo", await shrinkPhoto(photo));
      } catch {
        setPhotoError("That photo couldn't be read. Try another one.");
        return;
      } finally {
        setPreparing(false);
      }
    }
    startTransition(() => action(data));
  }

  const busy = pending || preparing;

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      {recipe && <input type="hidden" name="id" value={recipe.id} />}

      <Field
        label="Name"
        name="name"
        defaultValue={recipe?.name}
        maxLength={160}
        required
      />
      <div className="grid grid-cols-3 gap-3">
        <Field label="Icon" name="icon" defaultValue={recipe?.icon ?? "🍽️"} />
        <Field
          label="Servings"
          name="servings"
          type="number"
          min={1}
          defaultValue={recipe?.servings ?? 4}
          required
        />
        <Field
          label="Prep (min)"
          name="prep_time_minutes"
          type="number"
          min={0}
          defaultValue={recipe?.prep_time_minutes ?? ""}
        />
      </div>

      <fieldset className="flex flex-wrap gap-4 text-sm">
        <legend className="mb-2 font-medium">Meals</legend>
        {MEALS.map((meal) => (
          <label key={meal} className="flex items-center gap-2 capitalize">
            <input
              type="checkbox"
              name="meal_types"
              value={meal}
              defaultChecked={recipe?.meal_types.includes(meal)}
            />
            {meal}
          </label>
        ))}
      </fieldset>
      <Field
        label="Tags, separated by commas"
        name="tags"
        defaultValue={recipe?.tags.join(", ")}
      />

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-2 font-medium">Ingredients</legend>
        {ingredients.rows.map((row) => (
          <div key={row.key} className="grid grid-cols-[6rem_1fr_auto] gap-2">
            <Input
              aria-label="Quantity"
              placeholder="1 cup"
              value={row.quantity}
              onChange={(e) =>
                ingredients.set(row.key, { quantity: e.target.value })
              }
            />
            <Input
              aria-label="Ingredient"
              placeholder="Ingredient"
              value={row.name}
              onChange={(e) =>
                ingredients.set(row.key, { name: e.target.value })
              }
            />
            <Button
              type="button"
              variant="ghost"
              aria-label={`Remove ${row.name || "ingredient"}`}
              onClick={() => ingredients.remove(row.key)}
            >
              ✕
            </Button>
            <Input
              className="col-span-2"
              aria-label="Section"
              placeholder="Section (optional), e.g. Sauce"
              value={row.section}
              onChange={(e) =>
                ingredients.set(row.key, { section: e.target.value })
              }
            />
          </div>
        ))}
        <Button type="button" variant="outline" onClick={ingredients.add}>
          Add ingredient
        </Button>
      </fieldset>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-2 font-medium">Extras (toppings, sides)</legend>
        {addons.rows.map((row) => (
          <div key={row.key} className="grid grid-cols-[1fr_auto] gap-2">
            <Input
              aria-label="Extra"
              placeholder="Name"
              value={row.name}
              onChange={(e) => addons.set(row.key, { name: e.target.value })}
            />
            <Button
              type="button"
              variant="ghost"
              aria-label={`Remove ${row.name || "extra"}`}
              onClick={() => addons.remove(row.key)}
            >
              ✕
            </Button>
            <Input
              aria-label="Group"
              placeholder="Pick-one group (optional)"
              value={row.choice_group}
              onChange={(e) =>
                addons.set(row.key, { choice_group: e.target.value })
              }
            />
            <Input
              aria-label="Calories per serving"
              placeholder="Cal"
              type="number"
              min={0}
              step="any"
              className="w-20"
              value={row.calories_per_serving}
              onChange={(e) =>
                addons.set(row.key, { calories_per_serving: e.target.value })
              }
            />
          </div>
        ))}
        <Button type="button" variant="outline" onClick={addons.add}>
          Add extra
        </Button>
      </fieldset>

      <div className="flex flex-col gap-2">
        <Label htmlFor="instructions">Instructions</Label>
        <textarea
          id="instructions"
          name="instructions"
          rows={8}
          defaultValue={recipe?.instructions}
          className={textareaClass}
        />
      </div>

      <fieldset>
        <legend className="mb-2 font-medium">Per serving (optional)</legend>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {(
            [
              ["calories_per_serving", "Calories"],
              ["protein_g", "Protein (g)"],
              ["carbs_g", "Carbs (g)"],
              ["fat_g", "Fat (g)"],
            ] as const
          ).map(([name, label]) => (
            <Field
              key={name}
              label={label}
              name={name}
              type="number"
              min={0}
              step="any"
              defaultValue={recipe?.[name] ?? ""}
            />
          ))}
        </div>
      </fieldset>

      <Field
        label="Link to the original recipe"
        name="source_url"
        defaultValue={recipe?.source_url ?? ""}
      />

      <Field
        label={recipe?.photoUrl ? "Replace the photo" : "Photo"}
        name="photo"
        type="file"
        accept="image/jpeg,image/png,image/webp"
      />
      {recipe?.photoUrl && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="remove_photo" /> Remove the photo
        </label>
      )}

      <p aria-live="polite" className="min-h-5 text-sm text-destructive">
        {photoError || state.message}
      </p>
      <Button type="submit" disabled={busy}>
        {busy ? "Saving…" : "Save recipe"}
      </Button>
    </form>
  );
}
