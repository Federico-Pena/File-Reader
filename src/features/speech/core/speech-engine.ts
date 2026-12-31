import type { SpeechCallbacks, SpeechOptions } from "../types";

/**
 * Chromium puede ignorar una utterance nueva si se encola justo después de
 * `cancel()`. Cuando hubo que cancelar algo, se espera un instante antes de
 * hablar. Entre fragmentos consecutivos (sin cancelación) no hay espera.
 */
const RESTART_DELAY_MS = 30;

export class SpeechEngine {
  private readonly synthesis: SpeechSynthesis;

  private utterance: SpeechSynthesisUtterance | null = null;

  private callbacks: SpeechCallbacks = {};

  private generation = 0;

  private speakTimer: ReturnType<typeof setTimeout> | null = null;

  private destroyed = false;

  constructor(synthesis?: SpeechSynthesis) {
    if (
      !synthesis &&
      (typeof window === "undefined" || !window.speechSynthesis)
    ) {
      throw new Error("Speech synthesis is not supported.");
    }

    this.synthesis = synthesis ?? window.speechSynthesis;
  }

  speak(
    text: string,
    options: SpeechOptions = {},
    callbacks: SpeechCallbacks = {},
  ): void {
    if (this.destroyed) return;
    if (!text.trim()) return;

    const wasBusy =
      this.utterance !== null ||
      this.synthesis.speaking ||
      this.synthesis.pending ||
      this.synthesis.paused;

    this.generation += 1;
    const generation = this.generation;

    this.teardownUtterance();

    if (wasBusy) {
      this.synthesis.cancel();
    }

    const utterance = new SpeechSynthesisUtterance(text);

    this.utterance = utterance;
    this.callbacks = callbacks;

    this.configure(utterance, options);
    this.attachEvents(utterance, generation);

    const start = () => {
      this.speakTimer = null;
      if (generation !== this.generation || this.utterance !== utterance) {
        return;
      }

      try {
        this.synthesis.speak(utterance);
      } catch {
        this.utterance = null;
        const currentCallbacks = this.callbacks;
        this.callbacks = {};
        currentCallbacks.onError?.({
          error: "synthesis-failed",
        } as SpeechSynthesisErrorEvent);
      }
    };

    if (wasBusy) {
      this.speakTimer = setTimeout(start, RESTART_DELAY_MS);
    } else {
      start();
    }
  }

  cancel(): void {
    if (this.destroyed) return;

    const active =
      this.utterance !== null ||
      this.speakTimer !== null ||
      this.synthesis.speaking ||
      this.synthesis.paused ||
      this.synthesis.pending;

    this.generation += 1;
    this.teardownUtterance();

    if (active) {
      this.synthesis.cancel();
    }
  }

  destroy(): void {
    if (this.destroyed) return;

    this.cancel();
    this.destroyed = true;
    this.callbacks = {};
  }

  private configure(
    utterance: SpeechSynthesisUtterance,
    options: SpeechOptions,
  ): void {
    utterance.rate = options.rate ?? 1;
    utterance.pitch = options.pitch ?? 1;
    utterance.volume = options.volume ?? 1;

    if (options.voice) {
      utterance.voice = options.voice;
      utterance.lang = options.voice.lang;
    }
  }

  private attachEvents(
    utterance: SpeechSynthesisUtterance,
    generation: number,
  ): void {
    const isCurrent = () =>
      generation === this.generation && this.utterance === utterance;

    utterance.onend = () => {
      if (!isCurrent()) return;

      const callbacks = this.callbacks;

      this.utterance = null;
      this.callbacks = {};
      this.detachEvents(utterance);

      callbacks.onEnd?.();
    };

    utterance.onerror = (event) => {
      if (!isCurrent()) return;

      const callbacks = this.callbacks;

      this.utterance = null;
      this.callbacks = {};
      this.detachEvents(utterance);

      callbacks.onError?.(event);
    };

    utterance.onboundary = (event) => {
      if (!isCurrent()) return;
      this.callbacks.onBoundary?.(event);
    };
  }

  private teardownUtterance(): void {
    if (this.speakTimer !== null) {
      clearTimeout(this.speakTimer);
      this.speakTimer = null;
    }

    if (this.utterance) {
      this.detachEvents(this.utterance);
      this.utterance = null;
    }

    this.callbacks = {};
  }

  private detachEvents(utterance: SpeechSynthesisUtterance): void {
    utterance.onstart = null;
    utterance.onend = null;
    utterance.onerror = null;
    utterance.onboundary = null;
  }
}
