/**
 * Master/config tables often store their searchable fields as Postgres enums, which Prisma
 * doesn't support `contains` filtering on. This resolves a free-text search term to the
 * subset of enum values that match it (case-insensitive substring), for use in an `{ in: [...] }`
 * filter. Returns an empty array when nothing matches, which callers should treat as
 * "force an empty result set" rather than "no filter" to keep search behavior intuitive.
 */
export function matchEnumValues<T extends Record<string, string>>(enumObj: T, search: string): string[] {
  const term = search.toLowerCase();
  return Object.values(enumObj).filter((value) => value.toLowerCase().includes(term));
}
