import { create } from "zustand";
import { isSpeechSupported, loadVoices } from "../core/voices";

interface VoicesState {
  voices: SpeechSynthesisVoice[];
  load: () => void;
}

function dedupeVoices(
  voices: SpeechSynthesisVoice[],
): SpeechSynthesisVoice[] {
  return Array.from(
    new Map(voices.map((voice) => [voice.voiceURI, voice])).values(),
  );
}

let initialized = false;

export const useVoicesStore = create<VoicesState>((set) => ({
  voices: [],

  load: () => {
    if (initialized) return;
    initialized = true;

    if (!isSpeechSupported()) return;

    const synthesis = window.speechSynthesis;

    const update = (voices?: SpeechSynthesisVoice[]) => {
      set({ voices: dedupeVoices(voices ?? synthesis.getVoices()) });
    };

    synthesis.addEventListener("voiceschanged", () => update());

    const existing = synthesis.getVoices();
    if (existing.length > 0) {
      update(existing);
      return;
    }

    void loadVoices(synthesis).then((loaded) => update(loaded));
  },
}));
