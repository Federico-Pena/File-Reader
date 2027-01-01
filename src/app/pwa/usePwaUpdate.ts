import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { useRegisterSW } from "virtual:pwa-register/react";

const UPDATE_TOAST_ID = "pwa-update";
const BUSY_TOAST_ID = "pwa-update-busy";

/**
 * Avisa cuando hay una versión nueva esperando. No activa ni recarga nada
 * hasta que la persona acepta la actualización.
 */
export function usePwaUpdate(isProcessing: boolean) {
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  const busyRef = useRef(isProcessing);
  const dismissedRef = useRef(false);

  useEffect(() => {
    busyRef.current = isProcessing;
  }, [isProcessing]);

  useEffect(() => {
    if (!needRefresh) {
      dismissedRef.current = false;
      return;
    }

    if (dismissedRef.current || isProcessing) return;

    toast("Nueva versión disponible", {
      id: UPDATE_TOAST_ID,
      description: "Actualizá la aplicación para usar los últimos cambios.",
      duration: Infinity,
      action: {
        label: "Actualizar",
        onClick: () => {
          if (busyRef.current) {
            toast.info("Esperá a que termine la extracción para actualizar.", {
              id: BUSY_TOAST_ID,
              duration: 3500,
            });
            return;
          }

          dismissedRef.current = true;
          toast.dismiss(UPDATE_TOAST_ID);
          void updateServiceWorker(true);
        },
      },
      onDismiss: () => {
        dismissedRef.current = true;
      },
    });
  }, [isProcessing, needRefresh, updateServiceWorker]);

  useEffect(() => {
    return () => {
      toast.dismiss(UPDATE_TOAST_ID);
      toast.dismiss(BUSY_TOAST_ID);
    };
  }, []);
}
