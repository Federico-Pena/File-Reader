import { InputRange } from "@/app/components/ui/InputRange";
import { Select } from "@/app/components/ui/Select";
import { useSpeechSettingsStore } from "../store/speech-settings.store";
import type { FollowMode } from "../types";
import { useEffect, useMemo, useState } from "react";
import { loadVoices } from "../core/synth";
import { findLanguage } from "../core/languages";

const FOLLOW_OPTIONS = [
  { label: "No seguir", value: "off" },
  { label: "A la vista", value: "in-view" },
  { label: "Centrar", value: "center" },
];

function isFollowMode(value: string): value is FollowMode {
  return value === "off" || value === "in-view" || value === "center";
}

function getLanguageLabel(lang: string): string {
  const normalized = lang.replace("_", "-");
  return findLanguage(normalized)?.nativeName ?? normalized;
}

function getVoiceLabel(voice: SpeechSynthesisVoice): string {
  const suffix = `-`;
  return voice.name.split(suffix)[0];
}

export const SpeechSettings = () => {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const voiceURI = useSpeechSettingsStore((state) => state.voiceURI);
  const rate = useSpeechSettingsStore((state) => state.rate);
  const pitch = useSpeechSettingsStore((state) => state.pitch);
  const volume = useSpeechSettingsStore((state) => state.volume);
  const followMode = useSpeechSettingsStore((state) => state.followMode);
  const setRate = useSpeechSettingsStore((state) => state.setRate);
  const setPitch = useSpeechSettingsStore((state) => state.setPitch);
  const setVolume = useSpeechSettingsStore((state) => state.setVolume);
  const setFollowMode = useSpeechSettingsStore((state) => state.setFollowMode);
  const setVoiceURI = useSpeechSettingsStore((state) => state.setVoiceURI);

  useEffect(() => {
    let cancelled = false;

    void loadVoices().then((loaded) => {
      // Chromium puede devolver la misma voz más de una vez (mismo voiceURI).
      const uniqueVoices = Array.from(
        new Map(loaded.map((voice) => [voice.voiceURI, voice])).values(),
      ).filter(
        (voice) => voice.lang.includes("es") || voice.lang.includes("en"),
      );

      if (!cancelled) setVoices(uniqueVoices);
    });

    return () => {
      cancelled = true;
    };
  }, []);

  const optionsVoices = useMemo(
    () =>
      Array.from(
        new Map(voices.map((voice) => [voice.voiceURI, voice])).values(),
      )
        .map((voice) => ({
          label: getVoiceLabel(voice),
          value: voice.voiceURI,
          group: getLanguageLabel(voice.lang),
        }))
        .sort(
          (a, b) =>
            a.group.localeCompare(b.group, "es") ||
            a.label.localeCompare(b.label, "es"),
        ),
    [voices],
  );

  return (
    <details className="mt-3">
      <summary className="pb-3 cursor-pointer select-none text-xs font-semibold text-muted-foreground hover:text-foreground">
        Ajustes de lectura
      </summary>

      <div className="grid gap-4 sm:grid-cols-3 border-t border-b border-border py-3">
        <InputRange
          label="Velocidad"
          value={rate}
          min={0.5}
          max={2}
          step={0.1}
          format={(value) => `${value.toFixed(1)}×`}
          onChange={setRate}
        />
        <InputRange
          label="Tono"
          value={pitch}
          min={0}
          max={2}
          step={0.1}
          format={(value) => value.toFixed(1)}
          onChange={setPitch}
        />
        <InputRange
          label="Volumen"
          value={volume}
          min={0}
          max={1}
          step={0.1}
          format={(value) => `${Math.round(value * 100)}%`}
          onChange={setVolume}
        />
        <div className="sm:col-span-2">
          <Select
            label="Voz"
            options={optionsVoices}
            onChange={(voice) => setVoiceURI(voice)}
            value={voiceURI}
            placeholder="Predeterminada del sistema"
            placement="top"
          />
        </div>
        <Select
          label="Desplazamiento"
          value={followMode}
          options={FOLLOW_OPTIONS}
          onChange={(value) => {
            if (value && isFollowMode(value)) setFollowMode(value);
          }}
          placement="top"
        />
      </div>
    </details>
  );
};
