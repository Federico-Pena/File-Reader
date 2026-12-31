import { useCallback, useEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import { toast } from "sonner";
import { useDocumentStore } from "@/features/documents/stores/useDocumentStore";
import { SpeechController } from "../core/speech-controller";
import type { SpeechControllerCallbacks } from "../core/speech-controller";
import {
  clearSpeechHighlights,
  followSpeechToken,
  updateSpeechHighlights,
} from "../core/highlight";
import { buildSpeechModel } from "../core/speech-model";
import { isSpeechSupported, resolveVoice } from "../core/voices";
import { useSpeechSettingsStore } from "../store/speech-settings.store";
import type { SpeechDocumentModel, SpeechStatus, SpeechToken } from "../types";
import { useVoices } from "./useVoices";

interface UseSpeechOptions {
  documentId: string | null;
  pageNumber: number | null;
  containerRef: RefObject<HTMLElement | null>;
  canAdvance: boolean;
  onAdvancePage: () => void;
}

export interface UseSpeechReturn {
  isSupported: boolean;
  hasContent: boolean;
  status: SpeechStatus;
  play: () => void;
  pause: () => void;
  resume: () => void;
  stop: () => void;
}

const EMPTY_MODEL: SpeechDocumentModel = { units: [], tokens: [] };

function getErrorMessage(error: SpeechSynthesisErrorEvent): string {
  switch (error.error) {
    case "not-allowed":
      return "El navegador bloqueó la lectura en voz alta.";
    case "language-unavailable":
    case "voice-unavailable":
      return "La voz seleccionada no está disponible.";
    case "network":
      return "La voz seleccionada necesita conexión a internet.";
    default:
      return "No se pudo reproducir la lectura en voz alta.";
  }
}

export function useSpeech({
  documentId,
  pageNumber,
  containerRef,
  canAdvance,
  onAdvancePage,
}: UseSpeechOptions): UseSpeechReturn {
  const controllerRef = useRef<SpeechController | null>(null);
  const modelRef = useRef<SpeechDocumentModel | null>(null);
  const statusRef = useRef<SpeechStatus>("idle");
  const activeTokenRef = useRef<SpeechToken | null>(null);
  const previousDocumentIdRef = useRef<string | null>(null);
  const previousPageRef = useRef<number | null>(null);
  const restoredPageKeyRef = useRef<string | null>(null);
  const pendingStartWordRef = useRef(0);
  const canAdvanceRef = useRef(canAdvance);
  const onAdvancePageRef = useRef(onAdvancePage);

  const [status, setStatus] = useState<SpeechStatus>("idle");
  const [hasContent, setHasContent] = useState(false);
  const [isSupported] = useState(() => isSpeechSupported());

  const rate = useSpeechSettingsStore((state) => state.rate);
  const pitch = useSpeechSettingsStore((state) => state.pitch);
  const volume = useSpeechSettingsStore((state) => state.volume);
  const voiceURI = useSpeechSettingsStore((state) => state.voiceURI);

  const voices = useVoices();
  const selectedVoice = resolveVoice(voices, voiceURI);
  const language =
    selectedVoice?.lang ??
    (typeof navigator !== "undefined" ? navigator.language : undefined);

  const clearVisuals = useCallback(() => {
    activeTokenRef.current = null;
    clearSpeechHighlights();
  }, []);

  const updateStatus = useCallback((next: SpeechStatus) => {
    if (statusRef.current === next) return;
    statusRef.current = next;
    setStatus(next);
  }, []);

  const finishPlayback = useCallback(() => {
    updateStatus("idle");
    clearVisuals();
  }, [clearVisuals, updateStatus]);

  useEffect(() => {
    canAdvanceRef.current = canAdvance;
    onAdvancePageRef.current = onAdvancePage;
  }, [canAdvance, onAdvancePage]);

  // Crea el controller una sola vez y conecta sus eventos.
  useEffect(() => {
    if (!isSupported) return;

    const controller = new SpeechController();

    const callbacks: SpeechControllerCallbacks = {
      onStateChange: (next) => {
        updateStatus(next);
        if (next === "idle") clearVisuals();
      },

      onToken: (token) => {
        const model = modelRef.current;
        if (!model) return;
        if (activeTokenRef.current?.wordIndex === token.wordIndex) return;

        activeTokenRef.current = token;

        const range = updateSpeechHighlights(model, token);
        if (range) {
          followSpeechToken(
            range,
            useSpeechSettingsStore.getState().followMode,
          );
        }

        useDocumentStore.getState().setWordIndex(token.wordIndex);
      },

      onComplete: () => {
        activeTokenRef.current = null;
        clearSpeechHighlights();

        if (canAdvanceRef.current) {
          updateStatus("speaking");
          onAdvancePageRef.current();
          return;
        }

        finishPlayback();
      },

      onError: (error) => {
        finishPlayback();
        if (error.error === "canceled" || error.error === "interrupted") {
          return;
        }
        toast.error(getErrorMessage(error));
      },
    };

    controller.setCallbacks(callbacks);
    controllerRef.current = controller;

    return () => {
      controller.destroy();
      controllerRef.current = null;
      activeTokenRef.current = null;
      clearSpeechHighlights();
      statusRef.current = "idle";
    };
  }, [clearVisuals, finishPlayback, isSupported, updateStatus]);

  // Mantiene los ajustes actualizados (solo se editan con la lectura detenida).
  useEffect(() => {
    controllerRef.current?.setOptions({
      rate,
      pitch,
      volume,
      voice: selectedVoice,
    });
  }, [rate, pitch, volume, selectedVoice]);

  // Construye el modelo de la página y orquesta cambios de página.
  useEffect(() => {
    const previousDocument = previousDocumentIdRef.current;
    const previousPage = previousPageRef.current;

    const isInitial = previousDocument === null && previousPage === null;
    const documentChanged =
      previousDocument !== null && previousDocument !== documentId;
    const pageChanged = previousPage !== null && previousPage !== pageNumber;

    previousDocumentIdRef.current = documentId;
    previousPageRef.current = pageNumber;

    if (!isSupported) {
      setHasContent(false);
      return;
    }

    const controller = controllerRef.current;
    const wasActive = statusRef.current !== "idle";

    if (!isInitial && !documentChanged && !pageChanged && wasActive) {
      return;
    }

    if (!isInitial && documentChanged) {
      controller?.stop();
      updateStatus("idle");
      clearVisuals();
    } else if (!isInitial && pageChanged) {
      controller?.stop();
    }

    const container = containerRef.current;
    const model =
      container !== null ? buildSpeechModel(container, language) : EMPTY_MODEL;

    modelRef.current = model;
    controller?.setUnits(model.units);
    setHasContent(model.units.length > 0);
    activeTokenRef.current = null;
    clearSpeechHighlights();

    const pageKey =
      documentId !== null && pageNumber !== null
        ? `${documentId}:${pageNumber}`
        : null;
    const shouldRestore =
      pageKey !== null && restoredPageKeyRef.current !== pageKey;

    if (shouldRestore) {
      restoredPageKeyRef.current = pageKey;
      const savedWordIndex = useDocumentStore.getState().progress.wordIndex;
      const savedToken = model.tokens.find(
        (token) => token.wordIndex === savedWordIndex,
      );
      pendingStartWordRef.current =
        savedWordIndex > 0 ? (savedToken?.wordIndex ?? 0) : 0;
    }

    if (pendingStartWordRef.current > 0) {
      const restoredToken = model.tokens.find(
        (token) => token.wordIndex === pendingStartWordRef.current,
      );

      if (restoredToken) {
        activeTokenRef.current = restoredToken;
        const range = updateSpeechHighlights(model, restoredToken);
        if (range) {
          followSpeechToken(
            range,
            useSpeechSettingsStore.getState().followMode,
          );
        }
      }
    }

    const shouldAutoStart =
      !isInitial && !documentChanged && pageChanged && wasActive;

    if (!shouldAutoStart) return;

    if (model.units.length > 0) {
      updateStatus("speaking");
      controller?.play(0);
      return;
    }

    if (canAdvanceRef.current) {
      updateStatus("speaking");
      onAdvancePageRef.current();
      return;
    }

    finishPlayback();
  }, [
    clearVisuals,
    containerRef,
    documentId,
    finishPlayback,
    isSupported,
    language,
    pageNumber,
    updateStatus,
  ]);

  const play = useCallback(() => {
    if (!isSupported || statusRef.current !== "idle") return;

    const controller = controllerRef.current;
    const model = modelRef.current;
    if (!controller || !model || model.units.length === 0) return;

    controller.setUnits(model.units);
    controller.play(pendingStartWordRef.current);
    pendingStartWordRef.current = 0;
  }, [isSupported]);

  const pause = useCallback(() => {
    if (!isSupported || statusRef.current !== "speaking") return;
    controllerRef.current?.pause();
    void useDocumentStore.getState().flushProgress();
  }, [isSupported]);

  const resume = useCallback(() => {
    if (!isSupported || statusRef.current !== "paused") return;
    controllerRef.current?.resume();
  }, [isSupported]);

  const stop = useCallback(() => {
    controllerRef.current?.stop();
    finishPlayback();
    void useDocumentStore.getState().flushProgress();
  }, [finishPlayback]);

  return {
    isSupported,
    hasContent,
    status,
    play,
    pause,
    resume,
    stop,
  };
}
