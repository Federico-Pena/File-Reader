/**
 * Cómo acompaña el scroll a la palabra que se está leyendo.
 * - `off`: no se mueve solo.
 * - `in-view`: solo se mueve si la palabra sale del área visible.
 * - `center`: la mantiene dentro de una franja central.
 */
export type FollowMode = "off" | "in-view" | "center";

export interface SpeechSettings {
  rate: number;
  pitch: number;
  volume: number;
  voiceURI?: string;
  followMode: FollowMode;
}

export interface SpeechOptions {
  rate?: number;
  pitch?: number;
  volume?: number;
  voice?: SpeechSynthesisVoice;
}

export interface SpeechCallbacks {
  onEnd?: () => void;
  onError?: (error: SpeechSynthesisErrorEvent) => void;
  onBoundary?: (event: SpeechSynthesisEvent) => void;
}

export type SpeechStatus = "idle" | "speaking" | "paused";

/** Punto del DOM usado para construir un `Range` sobre el texto. */
export interface DomPoint {
  node: Node;
  offset: number;
}

/** Una palabra hablable y su ubicación en el DOM renderizado. */
export interface SpeechToken {
  /** Offset inicial dentro del texto de la unidad. */
  start: number;
  /** Offset final (exclusivo) dentro del texto de la unidad. */
  end: number;
  startPoint: DomPoint;
  endPoint: DomPoint;
  /** Índice global de la palabra dentro de la página. */
  wordIndex: number;
  /** Elemento asociado cuando la palabra proviene de un `alt` de imagen. */
  mediaElement?: Element;
}

/** Fragmento que se envía a `SpeechSynthesisUtterance`. */
export interface SpeechChunk {
  text: string;
  /** Offset inicial dentro del texto de la unidad. */
  start: number;
  /** Offset final (exclusivo) dentro del texto de la unidad. */
  end: number;
}

/** Unidad de lectura: normalmente un bloque renderizado. */
export interface SpeechUnit {
  tokens: SpeechToken[];
  chunks: SpeechChunk[];
}

export interface SpeechDocumentModel {
  units: SpeechUnit[];
  tokens: SpeechToken[];
}
