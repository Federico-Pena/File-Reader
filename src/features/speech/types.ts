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
  lang?: string;
  followMode: FollowMode;
}

export interface SpeechEnvironment {
  synthesis: SpeechSynthesis;
  createUtterance(text: string): SpeechSynthesisUtterance;
}
