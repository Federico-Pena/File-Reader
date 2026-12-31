export function isSpeechSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.speechSynthesis !== "undefined" &&
    typeof window.SpeechSynthesisUtterance === "function"
  );
}

export function resolveVoice(
  voices: SpeechSynthesisVoice[],
  voiceURI?: string,
): SpeechSynthesisVoice | undefined {
  if (!voiceURI) return undefined;

  return voices.find((voice) => voice.voiceURI === voiceURI);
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
