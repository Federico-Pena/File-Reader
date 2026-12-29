/**
 * `crypto.randomUUID` sólo existe en secure contexts (HTTPS o localhost).
 * Para poder importar documentos desde el teléfono por HTTP usamos
 * `getRandomValues`, que sí está disponible, y caemos a `Math.random`
 * como último recurso.
 */
export function createDocumentId(): string {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }

  const bytes = randomBytes(16);
  bytes[6] = (bytes[6] & 0x0f) | 0x40; // versión 4
  bytes[8] = (bytes[8] & 0x3f) | 0x80; // variante RFC 4122

  return formatUuid(bytes);
}
function randomBytes(length: number): Uint8Array {
  const bytes = new Uint8Array(length);

  // `getRandomValues` es la única función de Web Crypto disponible también
  // en contextos inseguros (por ejemplo, abrir la app por IP en la LAN).
  if (typeof globalThis.crypto?.getRandomValues === "function") {
    globalThis.crypto.getRandomValues(bytes);
    return bytes;
  }

  for (let index = 0; index < bytes.length; index += 1) {
    bytes[index] = Math.floor(Math.random() * 256);
  }

  return bytes;
}

function formatUuid(bytes: Uint8Array): string {
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0"));

  return [
    hex.slice(0, 4).join(""),
    hex.slice(4, 6).join(""),
    hex.slice(6, 8).join(""),
    hex.slice(8, 10).join(""),
    hex.slice(10, 16).join(""),
  ].join("-");
}
