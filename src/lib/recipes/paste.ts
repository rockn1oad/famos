// Turn a recipe pasted from a website into form fields. No AI, no network:
// just headings, quantities and units. The person reviews the result before
// saving, so a wrong guess costs a quick edit, not bad data.

export type PastedIngredient = {
  quantity: string;
  name: string;
  section: string;
};

export type PastedRecipe = {
  name: string;
  servings: number | null;
  prepMinutes: number | null;
  sourceUrl: string;
  ingredients: PastedIngredient[];
  instructions: string;
};

const FRACTIONS = "½¼¾⅓⅔⅛⅜⅝⅞";
const NUM = String.raw`(?:\d+\s+\d\/\d|\d+\/\d+|\d+(?:\.\d+)?\s?[${FRACTIONS}]?|[${FRACTIONS}])`;
const RANGE = String.raw`${NUM}(?:\s*(?:–|—|-|to)\s*${NUM})?`;
const UNITS = [
  "tablespoons?",
  "teaspoons?",
  "tbsp\\.?",
  "tsp\\.?",
  "cups?",
  "pounds?",
  "lbs?\\.?",
  "ounces?",
  "oz\\.?",
  "kg",
  "g",
  "grams?",
  "ml",
  "l",
  "litres?",
  "liters?",
  "cloves?",
  "cans?",
  "pinch(?:es)?",
  "dash(?:es)?",
  "slices?",
  "bunch(?:es)?",
  "packages?",
  "pkgs?\\.?",
  "sticks?",
  "heads?",
  "sprigs?",
  "stalks?",
  "bags?",
  "jars?",
  "cm",
].join("|");
const QUANTITY = new RegExp(
  `^(${RANGE})(?:\\s*(${UNITS})(?![a-z]))?\\s*(?:of\\s+)?(.*)$`,
  "i",
);

const HEADINGS: Record<string, "ingredients" | "instructions" | "notes"> = {
  ingredients: "ingredients",
  directions: "instructions",
  instructions: "instructions",
  method: "instructions",
  steps: "instructions",
  preparation: "instructions",
  notes: "notes",
  "quick notes": "notes",
  "quick notes & variations": "notes",
  variations: "notes",
  tips: "notes",
  storage: "notes",
};

const clean = (line: string) =>
  line
    .replace(/\*\*|__/g, "")
    .replace(/^#+\s*/, "")
    .replace(/\u00a0/g, " ")
    .trim();

const stripBullet = (line: string) => line.replace(/^[•·▪◦*–—-]\s+/, "");

/** Split "1 tbsp salt, 1 tsp pepper" at commas that start a new quantity. */
function splitItems(text: string): string[] {
  const items: string[] = [];
  let depth = 0;
  let start = 0;
  const starts = new RegExp(`^\\s*(?:${NUM})`);
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === "(") depth++;
    else if (c === ")") depth = Math.max(0, depth - 1);
    else if (c === "," && depth === 0 && starts.test(text.slice(i + 1))) {
      items.push(text.slice(start, i));
      start = i + 1;
    }
  }
  items.push(text.slice(start));
  return items.map((s) => s.trim()).filter(Boolean);
}

export function parseIngredient(text: string): {
  quantity: string;
  name: string;
} {
  const m = QUANTITY.exec(text.trim());
  if (!m || !m[3]?.trim()) return { quantity: "", name: text.trim() };
  return {
    quantity: [m[1].trim(), m[2]?.replace(/\.$/, "")].filter(Boolean).join(" "),
    name: m[3].trim(),
  };
}

const looksLikeIngredient = (line: string) =>
  new RegExp(`^(?:${RANGE})\\s*(?:${UNITS})(?![a-z])`, "i").test(line);

/** "Sauce:" or "For the sauce:", with nothing after the colon. */
const sectionOnly = (line: string) =>
  /^[^:]{1,40}:$/.test(line) && !/^\d/.test(line);

export function parsePastedRecipe(raw: string): PastedRecipe {
  const lines = raw.split(/\r?\n/).map(clean);
  const out: PastedRecipe = {
    name: "",
    servings: null,
    prepMinutes: null,
    sourceUrl: raw.match(/https?:\/\/\S+/)?.[0] ?? "",
    ingredients: [],
    instructions: "",
  };

  const first = lines.find(Boolean) ?? "";
  if (
    first &&
    first.length <= 80 &&
    !/[.!?:]$/.test(first) &&
    !HEADINGS[first.toLowerCase()] &&
    !looksLikeIngredient(first)
  ) {
    out.name = first;
  }

  const hours = /(\d+(?:\.\d+)?)\s*(?:hours?|hrs?)\s*(?:of\s*)?prep/i.exec(raw);
  const mins =
    /(\d+)\s*(?:minutes?|mins?)\s*(?:of\s*)?prep/i.exec(raw) ??
    /prep(?:\s*time)?\s*:?\s*(\d+)\s*(?:minutes?|mins?)/i.exec(raw);
  if (mins) out.prepMinutes = Number(mins[1]);
  else if (hours) out.prepMinutes = Math.round(Number(hours[1]) * 60);

  const serves =
    /(?:serves|servings?:?|makes|yields?:?)\s*(\d+)/i.exec(raw) ??
    /(\d+)\s*servings/i.exec(raw);
  if (serves) out.servings = Number(serves[1]);

  let mode: "intro" | "ingredients" | "instructions" | "notes" = "intro";
  let section = "";
  const steps: string[] = [];
  const notes: string[] = [];

  for (const line of lines) {
    if (!line) continue;
    const heading = HEADINGS[line.replace(/:$/, "").toLowerCase()];
    if (heading) {
      mode = heading;
      section = "";
      if (heading === "notes") notes.push(line.replace(/:$/, "") + ":");
      continue;
    }
    if (mode === "intro" && looksLikeIngredient(stripBullet(line))) {
      mode = "ingredients";
    }

    if (mode === "ingredients") {
      let body = stripBullet(line);
      if (sectionOnly(body)) {
        section = body.slice(0, -1).replace(/^for the\s+/i, "");
        continue;
      }
      const label = /^([^:\d][^:]{0,40}):\s+(.+)$/.exec(body);
      if (label) {
        section = label[1].replace(/^for the\s+/i, "");
        body = label[2];
      }
      for (const item of splitItems(body)) {
        out.ingredients.push({ ...parseIngredient(item), section });
      }
    } else if (mode === "instructions") {
      steps.push(stripBullet(line));
    } else if (mode === "notes") {
      notes.push(/^[•·▪◦*]\s+/.test(line) ? `- ${stripBullet(line)}` : line);
    }
  }

  out.instructions = [steps.join("\n"), notes.join("\n")]
    .filter(Boolean)
    .join("\n\n");
  return out;
}
