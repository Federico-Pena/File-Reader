import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import type { FollowMode, SpeechSettings } from "../types";

interface SpeechSettingsState extends SpeechSettings {
  setRate: (rate: number) => void;
  setPitch: (pitch: number) => void;
  setVolume: (volume: number) => void;
  setVoiceURI: (voiceURI: string | undefined) => void;
  setLang: (lang: string | undefined) => void;
  setFollowMode: (followMode: FollowMode) => void;
  updateSettings: (settings: Partial<SpeechSettings>) => void;
  resetSettings: () => void;
}

const DEFAULT_SETTINGS: SpeechSettings = {
  rate: 1,
  pitch: 1,
  volume: 1,
  voiceURI: undefined,
  lang: undefined,
  followMode: "in-view",
};

export const useSpeechSettingsStore = create<SpeechSettingsState>()(
  persist(
    (set) => ({
      ...DEFAULT_SETTINGS,

      setRate: (rate) => set({ rate }),

      setPitch: (pitch) => set({ pitch }),

      setVolume: (volume) => set({ volume }),

      setVoiceURI: (voiceURI) => set({ voiceURI }),

      setLang: (lang) => set({ lang }),

      setFollowMode: (followMode) => set({ followMode }),

      updateSettings: (settings) => set(settings),

      resetSettings: () => set(DEFAULT_SETTINGS),
    }),
    {
      name: "speech-settings",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        rate: state.rate,
        pitch: state.pitch,
        volume: state.volume,
        voiceURI: state.voiceURI,
        lang: state.lang,
      }),
    },
  ),
);
