import { Button } from "@/app/components/ui/Button";
import { PauseIcon, PlayIcon, StopIcon } from "@/app/components/ui/Icons";
import { SpeechSettings } from "./SpeechSettings";

export function SpeechControls() {
  const isSupported = false;
  const hasContent = true;
  const playing = false;
  const paused = false;
  const status = "stopped";

  const handlePrimary = () => {};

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
          // onClick={speech.stop}
          disabled={status === "stopped"}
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

      {isSupported && <SpeechSettings />}
    </div>
  );
}
