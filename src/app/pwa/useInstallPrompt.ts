import { useEffect } from "react";
import { toast } from "sonner";
import { logger } from "@/app/utils/logger";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

const INSTALL_TOAST_ID = "pwa-install";

let deferredPrompt: BeforeInstallPromptEvent | null = null;
let installed = false;
const availabilityListeners = new Set<() => void>();

function notifyAvailability() {
  for (const listener of availabilityListeners) listener();
}

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredPrompt = event as BeforeInstallPromptEvent;
    notifyAvailability();
  });

  window.addEventListener("appinstalled", () => {
    installed = true;
    deferredPrompt = null;
    notifyAvailability();
  });
}

function isStandaloneDisplay() {
  const standaloneMedia = window.matchMedia(
    "(display-mode: standalone)",
  ).matches;
  const iosStandalone =
    (navigator as Navigator & { standalone?: boolean }).standalone === true;

  return standaloneMedia || iosStandalone;
}

/**
 * Debe llamarse de forma síncrona dentro de un gesto del usuario (por ejemplo,
 * el click de un botón). El navegador sólo permite usar el evento una vez.
 */
function promptInstall() {
  const promptEvent = deferredPrompt;
  if (!promptEvent) return;

  try {
    // Llamar a prompt() antes de limpiar la referencia: el navegador exige que
    // ocurra dentro del gesto del usuario y el evento queda consumido.
    void promptEvent.prompt().catch((error) => {
      logger.error("No se pudo mostrar el diálogo de instalación", error);
    });
  } catch (error) {
    logger.error("No se pudo mostrar el diálogo de instalación", error);
  } finally {
    deferredPrompt = null;
  }
}

/**
 * Muestra un toast para instalar la PWA cada vez que se abre la app, siempre
 * que el navegador haya entregado `beforeinstallprompt` y no esté ya instalada.
 */
export function useInstallPrompt() {
  useEffect(() => {
    let dismissed = false;
    let toastVisible = false;

    const dismissToast = () => {
      if (!toastVisible) return;
      toastVisible = false;
      toast.dismiss(INSTALL_TOAST_ID);
    };

    const syncToast = () => {
      if (installed || !deferredPrompt || isStandaloneDisplay()) {
        dismissToast();
        return;
      }

      if (dismissed || toastVisible) return;

      toastVisible = true;

      toast("Instalar File Reader", {
        id: INSTALL_TOAST_ID,
        description:
          "Instalá la app para abrirla más rápido y leer sin conexión.",
        duration: Infinity,
        action: {
          label: "Instalar",
          onClick: () => {
            dismissed = true;
            promptInstall();
            dismissToast();
          },
        },
        onDismiss: () => {
          dismissed = true;
          toastVisible = false;
        },
      });
    };

    availabilityListeners.add(syncToast);
    syncToast();

    return () => {
      availabilityListeners.delete(syncToast);
      dismissToast();
    };
  }, []);
}
