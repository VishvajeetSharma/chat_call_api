/**
 * Generates a zero-padded sequential prefix code, e.g. generatePrefixCode('A', 0) => 'A-01'
 * `count` should be the number of existing records that already use this prefix family
 * (so the new record becomes count + 1).
 */
export function generatePrefixCode(letter: string, existingCount: number): string {
  const nextNumber = existingCount + 1;
  const padded = String(nextNumber).padStart(2, '0');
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
