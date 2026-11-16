const ANDROID = /Android/i;
const CHROMIUM = /Chrome\//i;
const EDGE_ANDROID = /EdgA\//i;

function currentUserAgent(): string {
  return typeof navigator === "undefined" ? "" : navigator.userAgent;
}

function isAndroid(userAgent = currentUserAgent()) {
  return ANDROID.test(userAgent);
}

function isEdgeAndroid(userAgent = currentUserAgent()) {
  return isAndroid(userAgent) && EDGE_ANDROID.test(userAgent);
}

export function shouldRecommendEdge(userAgent = currentUserAgent()) {
  return (
    isAndroid(userAgent) &&
    CHROMIUM.test(userAgent) &&
    !isEdgeAndroid(userAgent)
  );
}
