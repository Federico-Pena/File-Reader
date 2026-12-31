import type { ListMarker } from "@/features/documents/block.types";

export interface MarkerInfo {
  marker: ListMarker;
  /** Ordinal del marcador (solo cuando es numérico o romano). */
  value?: number;
}

const ROMAN = /^M{0,4}(CM|CD|D?C{0,3})(XC|XL|L?X{0,3})(IX|IV|V?I{0,3})$/;
const BULLET_CHARS = "•·‣▪▸◦⁃∗*-–—●○■□・";

function isRomanToken(token: string): boolean {
  // Un carácter suelto (A, I, X…) es ambiguo: se trata como alfabético.
  // Solo romano con más de un carácter y válido como número romano.
  return token.length > 1 && ROMAN.test(token.toUpperCase());
}

/** Convierte un número romano a decimal; `undefined` si no es válido. */
export function romanToNumber(roman: string): number | undefined {
  const map: Record<string, number> = {
    I: 1,
    V: 5,
    X: 10,
    L: 50,
    C: 100,
    D: 500,
    M: 1000,
  };
  const s = roman.toUpperCase();
  if (s.length === 0 || !ROMAN.test(s)) return undefined;
  let total = 0;
  let prev = 0;
  for (let i = s.length - 1; i >= 0; i--) {
    const v = map[s[i]];
    if (v === undefined) return undefined;
    total += v < prev ? -v : v;
    prev = Math.max(prev, v);
  }
  return total;
}

/**
 * Detecta el marcador de lista al principio de una línea.
 *
 * Heurística deliberada: `a.` y `i.` son ambiguos (alfabético vs romano);
 * un token de un carácter se trata como alfabético, uno de varios como romano
 * si es un número romano válido.
 */
export function parseMarker(line: string): MarkerInfo | undefined {
  const t = line.replace(/^\s+/, "");

  // Marcador literal tipo "1-a)" (ListMarker admite texto literal).
  let m = /^(\d{1,3}-[A-Za-z])\s*[.)\]:]/.exec(t);
  if (m) return { marker: m[1] };

  // Decimal: "1." / "1)" / "(1)" / "1-" / "1:"
  // `(?!\d)` evita tomar "1.1 Marco" como marcador decimal: es numeración
  // jerárquica de heading.
  m = /^\(?\s*(\d{1,6})\s*[.)\]:](?!\d)\s*/.exec(t);
  if (m) return { marker: "decimal", value: Number(m[1]) };

  // Alfabético o romano: "a." / "A)" / "(iv)" / "iv."
  // Solo una letra suelta o un romano válido: evita confundir "Ejemplos:"
  // o "Resumen." con un marcador.
  m = /^\(?\s*([A-Za-z]{1,8})\s*[.)\]]\s*/.exec(t);
  if (m) {
    const tok = m[1];
    if (isRomanToken(tok)) {
      return {
        marker: tok === tok.toUpperCase() ? "upperRoman" : "lowerRoman",
        value: romanToNumber(tok),
      };
    }
    if (tok.length === 1) {
      return { marker: tok === tok.toUpperCase() ? "upperAlpha" : "lowerAlpha" };
    }
    return undefined;
  }

  // Viñeta.
  if (BULLET_CHARS.includes(t[0] ?? "")) return { marker: "bullet" };

  return undefined;
}

/**
 * Quita el marcador del principio de una línea de lista.
 * Solo tiene sentido sobre líneas donde `parseMarker` encontró algo.
 */
export function stripMarker(text: string): string {
  if (!parseMarker(text)) return text.trim();
  const t = text.replace(/^\s+/, "");
  const m =
    /^\(?\s*(?:\d{1,3}-[A-Za-z]|\d{1,6}|[A-Za-z]{1,8}|[•·‣▪▸◦⁃∗*\-–—●○■□・])\s*[.)\]:]?\s*/.exec(
      t,
    );
  return m ? t.slice(m[0].length) : text.trim();
}
