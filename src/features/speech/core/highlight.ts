import type {
  FollowMode,
  SpeechDocumentModel,
  SpeechToken,
} from "../types";
import { createRangeForPoints } from "./speech-model";

const READ_HIGHLIGHT = "speech-read";
const ACTIVE_HIGHLIGHT = "speech-active";
const ACTIVE_MEDIA_CLASS = "speech-active-media";

interface HighlightRegistryLike {
  set: (name: string, highlight: unknown) => void;
  delete: (name: string) => void;
}

interface HighlightApi {
  registry: HighlightRegistryLike;
  create: (...ranges: Range[]) => unknown;
}

function getHighlightApi(): HighlightApi | null {
  if (typeof CSS === "undefined" || typeof document === "undefined") {
    return null;
  }

  const registry = (CSS as unknown as { highlights?: HighlightRegistryLike })
    .highlights;
  const HighlightConstructor = (
    globalThis as unknown as {
      Highlight?: new (...ranges: Range[]) => unknown;
    }
  ).Highlight;

  if (!registry || !HighlightConstructor) return null;

  return {
    registry,
    create: (...ranges) => new HighlightConstructor(...ranges),
  };
}

function clearActiveMedia(): void {
  document
    .querySelectorAll(`.${ACTIVE_MEDIA_CLASS}`)
    .forEach((element) => element.classList.remove(ACTIVE_MEDIA_CLASS));
}

export function clearSpeechHighlights(): void {
  if (typeof document === "undefined") return;

  const api = getHighlightApi();
  api?.registry.delete(READ_HIGHLIGHT);
  api?.registry.delete(ACTIVE_HIGHLIGHT);
  clearActiveMedia();
}

export function updateSpeechHighlights(
  model: SpeechDocumentModel,
  token: SpeechToken,
): Range | null {
  const activeRange = createRangeForPoints(token.startPoint, token.endPoint);
  if (!activeRange) return null;

  clearActiveMedia();
  if (token.mediaElement) {
    token.mediaElement.classList.add(ACTIVE_MEDIA_CLASS);
  }

  const api = getHighlightApi();
  if (!api) return activeRange;

  api.registry.delete(READ_HIGHLIGHT);
  api.registry.delete(ACTIVE_HIGHLIGHT);

  const firstToken = model.tokens[0];
  if (firstToken && firstToken.wordIndex !== token.wordIndex) {
    const readRange = createRangeForPoints(
      firstToken.startPoint,
      token.startPoint,
    );
    if (readRange && !readRange.collapsed) {
      api.registry.set(READ_HIGHLIGHT, api.create(readRange));
    }
  }

  api.registry.set(ACTIVE_HIGHLIGHT, api.create(activeRange.cloneRange()));

  return activeRange;
}

function getHeaderBottom(): number {
  const header = document.querySelector<HTMLElement>("header");
  if (!header) return 0;

  const position = window.getComputedStyle(header).position;
  if (position !== "sticky" && position !== "fixed") return 0;

  return Math.max(0, header.getBoundingClientRect().bottom);
}

function getDockTop(): number | null {
  const dock = document.querySelector<HTMLElement>("[data-reader-dock]");
  if (!dock) return null;

  const rect = dock.getBoundingClientRect();
  return rect.height > 0 ? rect.top : null;
}

function scrollWordTo(rect: DOMRect, targetTop: number): void {
  const delta = rect.top - targetTop;
  if (Math.abs(delta) < 2) return;

  const reduceMotion = window.matchMedia?.(
    "(prefers-reduced-motion: reduce)",
  ).matches;

  window.scrollBy({
    top: delta,
    behavior: reduceMotion ? "instant" : "smooth",
  });
}

export function followSpeechToken(range: Range, mode: FollowMode): void {
  if (mode === "off") return;

  const rect = range.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) return;

  const viewportHeight = window.innerHeight;
  const visibleTop = getHeaderBottom();
  const dockTop = getDockTop() ?? viewportHeight;
  const visibleBottom = Math.min(viewportHeight, dockTop);

  const margin = 16;
  const safeTop = visibleTop + margin;
  const safeBottom = visibleBottom - margin;
  const availableHeight = safeBottom - safeTop;

  if (availableHeight < 60) return;

  if (mode === "in-view") {
    if (rect.top >= safeTop && rect.bottom <= safeBottom) return;

    const targetTop = safeTop + availableHeight * 0.35;
    scrollWordTo(rect, targetTop);
    return;
  }

  const bandTop = safeTop + availableHeight * 0.2;
  const bandBottom = safeBottom - availableHeight * 0.2;

  if (rect.top >= bandTop && rect.bottom <= bandBottom) return;

  const targetTop = safeTop + availableHeight * 0.4;
  scrollWordTo(rect, targetTop);
}
