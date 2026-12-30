import type { ListMarker } from "@/features/documents/block.types";

const ROMAN_NUMERALS: [number, string][] = [
  [1000, "M"],
  [900, "CM"],
  [500, "D"],
  [400, "CD"],
  [100, "C"],
  [90, "XC"],
  [50, "L"],
  [40, "XL"],
  [10, "X"],
  [9, "IX"],
  [5, "V"],
  [4, "IV"],
  [1, "I"],
];

function numberToAlpha(value: number): string {
  let n = Math.max(1, Math.trunc(value));
  let result = "";

  while (n > 0) {
    n -= 1;
    result = String.fromCharCode(97 + (n % 26)) + result;
    n = Math.floor(n / 26);
  }

  return result;
}

function numberToRoman(value: number): string {
  let n = Math.max(1, Math.trunc(value));
  let result = "";

  for (const [amount, numeral] of ROMAN_NUMERALS) {
    while (n >= amount) {
      result += numeral;
      n -= amount;
    }
  }

  return result;
}

/** Etiqueta visible del marcador para un ítem en la posición `ordinal` (1-based). */
export function formatListMarker(
  marker: ListMarker,
  ordinal: number,
): string {
  switch (marker) {
    case "bullet":
      return "•";
    case "decimal":
      return `${ordinal}.`;
    case "lowerAlpha":
      return `${numberToAlpha(ordinal)}.`;
    case "upperAlpha":
      return `${numberToAlpha(ordinal).toUpperCase()}.`;
    case "lowerRoman":
      return `${numberToRoman(ordinal).toLowerCase()}.`;
    case "upperRoman":
      return `${numberToRoman(ordinal)}.`;
    default:
      return marker;
  }
}
