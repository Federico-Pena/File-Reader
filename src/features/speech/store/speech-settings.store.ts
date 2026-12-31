import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import type { FollowMode, SpeechSettings } from "../types";

interface SpeechSettingsState extends SpeechSettings {
  setRate: (rate: number) => void;
  setPitch: (pitch: number) => void;
  setVolume: (volume: number) => void;
  setVoiceURI: (voiceURI: string | undefined) => void;
  setFollowMode: (followMode: FollowMode) => void;
}

const DEFAULT_SETTINGS: SpeechSettings = {
  rate: 1,
  pitch: 1,
  volume: 1,
  voiceURI: undefined,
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

      setFollowMode: (followMode) => set({ followMode }),
    }),
    {
      name: "speech-settings",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        rate: state.rate,
        pitch: state.pitch,
        volume: state.volume,
        voiceURI: state.voiceURI,
        followMode: state.followMode,
      }),
    },
  ),
);
