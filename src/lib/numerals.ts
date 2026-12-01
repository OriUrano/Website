const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

/** Chapter numbering used in page headings: 1 → I, 2 → II … */
export function roman(n: number): string {
  return ROMAN[n - 1] ?? String(n);
}
