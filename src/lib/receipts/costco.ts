/**
 * Parses the text of a Costco "Orders & Purchases" PDF. Ported from the old
 * app (lib/costcoReceiptParser.js). The format:
 *
 *   <code> <NAME...> <price> <Y|N>      a purchased item
 *   <n> @ <unitPrice>                   describes the NEXT item line
 *   <code> TPD/<ref> <amount>-          instant savings off item <ref>
 *   <code> DEPOSIT/<ref> <amount>       deposit or fee added to item <ref>
 */

const ITEM = /^(\d+)\s+(.+?)\s+(\d+\.\d{2})\s+([YN])$/;
const QTY = /^(\d+)\s*@\s*(\d+\.\d{2})$/;
// The PDF sometimes puts a stray space mid-word ("DEPOSI T", "+PROP ANE"), and
// some receipts drop the word altogether ("407206 / 402498 3.50-"). The
// reference is normally an item code, but can be a word ("MULTIPLE").
const ADJUSTMENT =
  /^(\d+)\s+(?:T\s?P\s?D|D\s?E\s?P\s?O\s?S\s?I\s?T|\+[A-Za-z](?:\s?[A-Za-z])*)?\s*\/\s*(\w+)\s+(\d+\.\d{2})(-?)$/;
const SUBTOTAL = /^SUBTOTAL\s+(\d+\.\d{2})$/;
const TAX = /^TAX\s+(\d+\.\d{2})$/;
const TOTAL = /^\*+\s*TOTAL\s+(\d+\.\d{2})$/;
// A 4-digit year: the print timestamp at the top of the page uses 2.
const DATE = /(\d{2})\/(\d{2})\/(\d{4})/;

/** A discount or fee that names no item on the receipt. */
export type LooseAdjustment = { ref: string; amount: number };

export type ReceiptItem = { name: string; price: number; size: string | null };

export function parseCostcoReceipt(text: string) {
  const items: (ReceiptItem & { code: string })[] = [];
  const loose: LooseAdjustment[] = [];
  let pending: { qty: number; unit: number } | null = null;
  let subtotal: number | null = null;
  let tax: number | null = null;
  let total: number | null = null;
  let date: string | null = null;

  for (const raw of text.split("\n")) {
    const line = raw.trim().replace(/\s+/g, " ");
    if (!line) continue;

    const qty = line.match(QTY);
    if (qty) {
      pending = { qty: Number(qty[1]), unit: Number(qty[2]) };
      continue;
    }

    const item = line.match(ITEM);
    if (item) {
      const [, code, name, priceText] = item;
      const price = Number(priceText);
      const size =
        pending && Math.abs(pending.qty * pending.unit - price) < 0.02
          ? `${pending.qty} ct`
          : null;
      pending = null;
      items.push({ code, name, price, size });
      continue;
    }
    pending = null;

    const adjustment = line.match(ADJUSTMENT);
    if (adjustment) {
      const [, , ref, amount, sign] = adjustment;
      const target = items.findLast((i) => i.code === ref);
      const change = Number(amount) * (sign === "-" ? -1 : 1);
      if (target) {
        target.price = Math.round((target.price + change) * 100) / 100;
      } else {
        loose.push({ ref, amount: change });
      }
      continue;
    }

    subtotal = Number(line.match(SUBTOTAL)?.[1] ?? subtotal ?? NaN) || subtotal;
    tax = line.match(TAX) ? Number(line.match(TAX)![1]) : tax;
    total = line.match(TOTAL) ? Number(line.match(TOTAL)![1]) : total;
    const when: RegExpMatchArray | null = date ? null : line.match(DATE);
    if (when) date = `${when[3]}-${when[1]}-${when[2]}`;
  }

  return {
    date,
    items: items.map(({ name, price, size }) => ({ name, price, size })),
    loose,
    subtotal,
    tax,
    total,
  };
}

const CATEGORIES: [string, string[]][] = [
  [
    "drinks",
    [
      "kombucha",
      "energy drink",
      "milk",
      "juice",
      "soda",
      "pop",
      "green tea",
      "iced tea",
    ],
  ],
  [
    "produce",
    [
      "apple",
      "banana",
      "blueberr",
      "avocado",
      "mango",
      "cucumber",
      "spinach",
      "strawberr",
      "lettuce",
      "tomato",
      "cherries",
      "cherry",
    ],
  ],
  [
    "meals",
    [
      "chicken",
      "beef",
      "bacon",
      "pork",
      "fish",
      "salmon",
      "turkey",
      "sausage",
      "tofu",
      "egg",
    ],
  ],
  [
    "snacks",
    [
      "granola",
      "pretzel",
      "nutella",
      "mixed nuts",
      "cashew",
      "cookie",
      "chip",
      "candy",
      "chocolate",
      "cracker",
    ],
  ],
  [
    "household",
    [
      "paper towel",
      "propane",
      "cleaning",
      "detergent",
      "tissue",
      "toilet paper",
      "garbage bag",
    ],
  ],
];

/** A budget category from keywords in the name; "pantry" if none match. */
export function guessCategory(name: string) {
  const lower = name.toLowerCase();
  return (
    CATEGORIES.find(([, words]) => words.some((w) => lower.includes(w)))?.[0] ??
    "pantry"
  );
}
