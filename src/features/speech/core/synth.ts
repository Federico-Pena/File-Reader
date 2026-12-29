import type { SpeechEnvironment } from "../types";

function isSpeechSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.speechSynthesis !== "undefined" &&
    typeof window.SpeechSynthesisUtterance === "function"
  );
}

export function resolveEnvironment(): SpeechEnvironment | undefined {
  if (!isSpeechSupported()) return undefined;

  return {
    synthesis: window.speechSynthesis,
    createUtterance: (text) => new window.SpeechSynthesisUtterance(text),
  };
}

export function loadVoices(
  synthesis?: SpeechSynthesis,
  timeoutMs = 2000,
): Promise<SpeechSynthesisVoice[]> {
  const synth =
    synthesis ?? (isSpeechSupported() ? window.speechSynthesis : undefined);
  if (!synth) return Promise.resolve([]);

  const existing = synth.getVoices();
  if (existing.length > 0) return Promise.resolve(existing);

  return new Promise((resolve) => {
    let done = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const finish = () => {
      if (done) return;
      done = true;
      synth.removeEventListener("voiceschanged", finish);
      if (timer !== undefined) clearTimeout(timer);
      resolve(synth.getVoices());
    };

    timer = setTimeout(finish, timeoutMs);
    synth.addEventListener("voiceschanged", finish);
  });
}
