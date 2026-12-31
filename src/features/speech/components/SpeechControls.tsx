import { Button } from "@/app/components/ui/Button";
import { PauseIcon, PlayIcon, StopIcon } from "@/app/components/ui/Icons";
import { SpeechSettings } from "./SpeechSettings";
import type { UseSpeechReturn } from "../hooks/useSpeech";

interface SpeechControlsProps {
  speech: UseSpeechReturn;
}

export function SpeechControls({ speech }: SpeechControlsProps) {
  const { isSupported, hasContent, status } = speech;

  const playing = status === "speaking";
  const paused = status === "paused";
  const idle = status === "idle";

  const handlePrimary = () => {
    if (!hasContent) return;

    if (playing) {
      speech.pause();
      return;
    }

    if (paused) {
      speech.resume();
      return;
    }

    speech.play();
  };

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          onClick={handlePrimary}
          disabled={!isSupported || !hasContent}
        >
          {playing ? (
            <PauseIcon className="size-4" />
          ) : (
            <PlayIcon className="size-4" />
          )}
          {playing ? "Pausar" : paused ? "Reanudar" : "Escuchar"}
        </Button>

        <Button
          variant="outline"
          size="sm"
          onClick={speech.stop}
          disabled={idle}
        >
          <StopIcon className="size-4" />
          Detener
        </Button>

        {!isSupported && (
          <span className="text-xs text-muted-foreground">
            Este navegador no soporta lectura en voz alta.
          </span>
        )}
      </div>

      {isSupported && <SpeechSettings disabled={!idle} />}
    </div>
  );
}
