/** Lower case, no accents or punctuation. */
function words(text: string) {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .split(/[^a-z0-9%]+/)
    .filter(Boolean);
}

/** True if a and b differ by at most one added, dropped or changed letter. */
function nearly(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const skipA = a.length >= b.length ? 1 : 0;
  const skipB = b.length >= a.length ? 1 : 0;
  return a.slice(i + skipA) === b.slice(i + skipB);
}

/**
 * Does a pantry item match what's typed? Every typed word must appear in the
 * name. Words of four letters or more forgive one typo ("vanila"), including
 * while still typing ("vanil").
 */
export function matchesSearch(name: string, query: string) {
  const inName = words(name);
  return words(query).every((q) =>
    inName.some(
      (w) =>
        w.includes(q) ||
        (q.length >= 4 &&
          [q.length - 1, q.length, q.length + 1].some((n) =>
            nearly(w.slice(0, n), q),
          )),
    ),
  );
}
