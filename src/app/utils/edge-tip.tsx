import { toast } from "sonner";
import { shouldRecommendEdge } from "@/app/utils/browser";

const EDGE_TIP_ID = "edge-tip";
const EDGE_PLAY_STORE_URL =
  "https://play.google.com/store/apps/details?id=com.microsoft.emmx";

const Description = (
  <p>
    Edge resalta el texto y mantiene la lectura con la pantalla bloqueada.{" "}
    <a
      href={EDGE_PLAY_STORE_URL}
      target="_blank"
      rel="noopener noreferrer"
      className="font-medium text-primary underline underline-offset-2"
    >
      Descarga Edge
    </a>
  </p>
);

export function showEdgeTip() {
  if (!shouldRecommendEdge()) return;

  toast("Mejor experiencia en Edge", {
    id: EDGE_TIP_ID,
    description: Description,
    duration: Infinity,
    position: "top-center",
    closeButton: true,
  });
}
