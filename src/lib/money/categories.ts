// Spending log categories: the keys the database accepts.
export const LOG_CATEGORIES = {
  living: { label: "Living", icon: "🧾" },
  grocery: { label: "Grocery", icon: "🛒" },
  gas: { label: "Gas", icon: "⛽️" },
  utilities: { label: "Utilities", icon: "💡" },
  spending: { label: "Spending money", icon: "🍔" },
  home: { label: "Home", icon: "🏠" },
  car: { label: "Car", icon: "🚗" },
  dog: { label: "Dog", icon: "🐕" },
  family: { label: "Family account", icon: "🎁" },
  vacation: { label: "Vacation", icon: "🏖" },
  property_tax: { label: "Property tax", icon: "🏛" },
  studio: { label: "Studio build", icon: "🎙️" },
  business: { label: "Business", icon: "💼" },
  interest: { label: "Interest and fees", icon: "📈" },
} as const;

export type LogCategory = keyof typeof LOG_CATEGORIES;
export const LOG_CATEGORY_KEYS = Object.keys(LOG_CATEGORIES) as LogCategory[];
