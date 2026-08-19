/**
 * Builds the id_with_prefix value from a row's own auto-incremented id, e.g.
 * buildPrefixCode('M', 7n) => 'M-000007'. Using the real DB-assigned id (rather than a
 * "count of existing rows" guess) means the prefix is guaranteed unique and stable even
 * after deletions — call this AFTER the row has been inserted and its id is known.
 */
export function buildPrefixCode(letter: string, id: bigint | number): string {
  const padded = String(id).padStart(6, '0');
  return `${letter.toUpperCase()}-${padded}`;
}

export function genderToPrefixLetter(gender: 'male' | 'female' | 'other'): string {
  switch (gender) {
    case 'male':
      return 'M';
    case 'female':
      return 'F';
    case 'other':
      return 'O';
    default:
      return 'O';
  }
}
