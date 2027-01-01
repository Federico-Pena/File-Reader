import { useEffect } from "react";

/** Pide al navegador que no desaloje IndexedDB ni la caché si hay presión de espacio. */
export function usePersistentStorage() {
  useEffect(() => {
    if (!navigator.storage?.persist) return;

    void navigator.storage.persist().catch(() => {});
  }, []);
}
