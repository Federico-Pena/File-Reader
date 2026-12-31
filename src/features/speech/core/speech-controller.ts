import { SpeechEngine } from "./speech-engine";
import { findTokenAtOffset } from "./speech-model";
import type {
  SpeechCallbacks,
  SpeechOptions,
  SpeechStatus,
  SpeechToken,
  SpeechUnit,
} from "../types";

export interface SpeechControllerCallbacks {
  onStateChange?: (status: SpeechStatus) => void;
  onToken?: (token: SpeechToken) => void;
  onComplete?: () => void;
  onError?: (error: SpeechSynthesisErrorEvent) => void;
}

interface StartPosition {
  unitIndex: number;
  chunkIndex: number;
  offset: number;
}

export class SpeechController {
  private readonly engine: SpeechEngine;

  private units: SpeechUnit[] = [];

  private unitIndex = -1;

  private chunkIndex = 0;

  /** Offset dentro del chunk actual desde el que se reanuda la lectura. */
  private resumeOffset = 0;

  private options: SpeechOptions = {};

  private callbacks: SpeechControllerCallbacks = {};

  private status: SpeechStatus = "idle";

  private operationId = 0;

  constructor(engine?: SpeechEngine) {
    this.engine = engine ?? new SpeechEngine();
  }

  setUnits(units: SpeechUnit[]): void {
    this.units = units;
  }

  setOptions(options: SpeechOptions): void {
    this.options = options;
  }

  setCallbacks(callbacks: SpeechControllerCallbacks): void {
    this.callbacks = callbacks;
  }

  play(startWordIndex = 0): void {
    const position =
      this.resolveStartPosition(startWordIndex) ??
      this.resolveStartPosition(0);
    if (!position) return;

    this.operationId += 1;
    this.unitIndex = position.unitIndex;
    this.chunkIndex = position.chunkIndex;
    this.resumeOffset = position.offset;

    this.updateStatus("speaking");
    this.speakChunk(this.operationId);
  }

  pause(): void {
    if (this.status !== "speaking") return;

    this.operationId += 1;
    this.engine.cancel();
    this.updateStatus("paused");
  }

  resume(): void {
    if (this.status !== "paused") return;

    this.operationId += 1;
    this.updateStatus("speaking");
    this.speakChunk(this.operationId);
  }

  stop(): void {
    const wasActive = this.unitIndex >= 0 || this.status !== "idle";

    this.operationId += 1;
    this.engine.cancel();
    this.unitIndex = -1;
    this.chunkIndex = 0;
    this.resumeOffset = 0;

    if (wasActive) {
      this.updateStatus("idle");
    } else {
      this.status = "idle";
    }
  }

  destroy(): void {
    this.operationId += 1;
    this.engine.destroy();
    this.units = [];
    this.callbacks = {};
    this.options = {};
    this.unitIndex = -1;
    this.chunkIndex = 0;
    this.resumeOffset = 0;
    this.status = "idle";
  }

  private updateStatus(next: SpeechStatus): void {
    if (this.status === next) return;

    this.status = next;
    this.callbacks.onStateChange?.(next);
  }

  private resolveStartPosition(wordIndex: number): StartPosition | null {
    for (
      let unitIndex = 0;
      unitIndex < this.units.length;
      unitIndex += 1
    ) {
      const unit = this.units[unitIndex];
      const token = unit.tokens.find((item) => item.wordIndex === wordIndex);
      if (!token) continue;

      const chunkIndex = unit.chunks.findIndex(
        (chunk) => token.start >= chunk.start && token.start < chunk.end,
      );
      if (chunkIndex < 0) continue;

      const chunk = unit.chunks[chunkIndex];
      return {
        unitIndex,
        chunkIndex,
        offset: token.start - chunk.start,
      };
    }

    return null;
  }

  private speakChunk(operationId: number): void {
    if (operationId !== this.operationId) return;

    const unit = this.units[this.unitIndex];
    const chunk = unit?.chunks[this.chunkIndex];
    if (!unit || !chunk) return;

    const chunkOffset = this.resumeOffset;
    const chunkStart = chunk.start + chunkOffset;
    const text = chunk.text.slice(chunkOffset);

    if (!text.trim()) {
      this.handleChunkEnd(operationId, unit);
      return;
    }

    const callbacks: SpeechCallbacks = {
      onBoundary: (event) => {
        if (operationId !== this.operationId) return;
        if (this.status !== "speaking") return;

        const absoluteOffset = chunkStart + event.charIndex;
        const token = findTokenAtOffset(unit.tokens, absoluteOffset);

        if (!token || token.start < chunk.start || token.start >= chunk.end) {
          return;
        }

        this.resumeOffset = token.start - chunk.start;
        this.callbacks.onToken?.(token);
      },

      onEnd: () => {
        if (operationId !== this.operationId) return;
        if (this.status !== "speaking") return;
        this.handleChunkEnd(operationId, unit);
      },

      onError: (error) => {
        if (operationId !== this.operationId) return;

        this.operationId += 1;
        this.unitIndex = -1;
        this.chunkIndex = 0;
        this.resumeOffset = 0;
        this.updateStatus("idle");
        this.callbacks.onError?.(error);
      },
    };

    this.engine.speak(text, this.options, callbacks);
  }

  private handleChunkEnd(operationId: number, unit: SpeechUnit): void {
    if (operationId !== this.operationId) return;
    if (this.status !== "speaking") return;

    this.resumeOffset = 0;

    const nextChunkIndex = this.chunkIndex + 1;

    if (nextChunkIndex < unit.chunks.length) {
      this.chunkIndex = nextChunkIndex;
      this.scheduleNextChunk(operationId);
      return;
    }

    if (this.unitIndex + 1 < this.units.length) {
      this.unitIndex += 1;
      this.chunkIndex = 0;
      this.scheduleNextChunk(operationId);
      return;
    }

    this.unitIndex = -1;
    this.chunkIndex = 0;
    this.status = "idle";
    this.callbacks.onComplete?.();
  }

  private scheduleNextChunk(operationId: number): void {
    setTimeout(() => {
      if (operationId !== this.operationId) return;
      if (this.status !== "speaking") return;
      this.speakChunk(operationId);
    }, 0);
  }
}
