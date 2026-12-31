import { useEffect } from "react";
import { useVoicesStore } from "../store/voices.store";

export function useVoices(): SpeechSynthesisVoice[] {
  const voices = useVoicesStore((state) => state.voices);
  const load = useVoicesStore((state) => state.load);

  useEffect(() => {
    load();
  }, [load]);

  return voices;
}
