import { useMemo } from "react";
import { InputRange } from "@/app/components/ui/InputRange";
import { Select } from "@/app/components/ui/Select";
import { useSpeechSettingsStore } from "../store/speech-settings.store";
import type { FollowMode } from "../types";
import { findLanguage } from "../core/languages";
import { useVoices } from "../hooks/useVoices";

const FOLLOW_OPTIONS = [
  { label: "No seguir", value: "off" },
  { label: "A la vista", value: "in-view" },
  { label: "Centrar", value: "center" },
];

interface SpeechSettingsProps {
  disabled?: boolean;
}

function isFollowMode(value: string): value is FollowMode {
  return value === "off" || value === "in-view" || value === "center";
}

function getLanguageLabel(lang: string): string {
  const normalized = lang.replace(/_/g, "-");
  const known = findLanguage(normalized);
  if (known) return known.nativeName;

  try {
    const displayNames = new Intl.DisplayNames([normalized], {
      type: "language",
    });
    const label = displayNames.of(normalized);
    if (label) return label;
  } catch {
    // Sin Intl.DisplayNames se muestra el código tal cual.
  }

  return normalized;
}

function getVoiceLabel(voice: SpeechSynthesisVoice): string {
  const name = voice.name.split(" - ")[0]?.trim();
  return name || voice.name || voice.voiceURI;
}

export const SpeechSettings = ({ disabled = false }: SpeechSettingsProps) => {
  const voices = useVoices();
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

  const optionsVoices = useMemo(
    () =>
      voices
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
      <summary className="cursor-pointer select-none pb-3 text-xs font-semibold text-muted-foreground hover:text-foreground">
        Ajustes de lectura
      </summary>

      {disabled && (
        <p className="pb-3 text-xs text-muted-foreground">
          Detén la lectura para cambiar velocidad, tono, volumen o voz.
        </p>
      )}

      <div className="grid gap-4 border-t border-b border-border py-3 sm:grid-cols-3">
        <InputRange
          label="Velocidad"
          value={rate}
          min={0.5}
          max={2}
          step={0.1}
          format={(value) => `${value.toFixed(1)}×`}
          onChange={setRate}
          disabled={disabled}
        />
        <InputRange
          label="Tono"
          value={pitch}
          min={0}
          max={2}
          step={0.1}
          format={(value) => value.toFixed(1)}
          onChange={setPitch}
          disabled={disabled}
        />
        <InputRange
          label="Volumen"
          value={volume}
          min={0}
          max={1}
          step={0.1}
          format={(value) => `${Math.round(value * 100)}%`}
          onChange={setVolume}
          disabled={disabled}
        />
        <div className="sm:col-span-2">
          <Select
            label="Voz"
            options={optionsVoices}
            onChange={(voice) => setVoiceURI(voice)}
            value={voiceURI}
            placeholder="Predeterminada del sistema"
            placement="top"
            disabled={disabled}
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
