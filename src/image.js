// Sizing frames before they go to a model, so the coordinates that come back
// are in pixels of exactly the image we keep on screen.

/**
 * Largest aspect-preserving size that fits a model's vision limits.
 * Port of Anthropic's published resize rule (28 px patches, edge and token caps).
 * Sending at this size means Claude does not resize again, so its pixel
 * coordinates match our image 1:1.
 */
export function fitSize(width, height, { maxEdge = 1568, maxTokens = 4784, patch = 28 } = {}) {
  const fits = (w, h) =>
    Math.ceil(w / patch) * patch <= maxEdge &&
    Math.ceil(h / patch) * patch <= maxEdge &&
    Math.ceil(w / patch) * Math.ceil(h / patch) <= maxTokens;
  if (fits(width, height)) return { width, height };
  if (height > width) {
    const r = fitSize(height, width, { maxEdge, maxTokens, patch });
    return { width: r.height, height: r.width };
  }
  const aspect = width / height;
  let lo = 1, hi = width;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (fits(mid, Math.max(roundHalfEven(mid / aspect), 1))) lo = mid;
    else hi = mid;
  }
  return { width: lo, height: Math.max(roundHalfEven(lo / aspect), 1) };
}

function roundHalfEven(x) {
  const f = Math.floor(x), d = x - f;
  if (d > 0.5) return f + 1;
  if (d < 0.5) return f;
  return f % 2 === 0 ? f : f + 1;
}

/** Draw any image source onto a canvas at the size a model wants. */
export function toCanvas(source, srcW, srcH, limits) {
  const { width, height } = fitSize(srcW, srcH, limits);
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const g = c.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(source, 0, 0, width, height);
  return c;
}

/** JPEG as base64 (no data: prefix) plus a data URL for display. */
export function canvasToJpeg(canvas, quality = 0.85) {
  const dataUrl = canvas.toDataURL('image/jpeg', quality);
  return { dataUrl, base64: dataUrl.slice(dataUrl.indexOf(',') + 1), mediaType: 'image/jpeg' };
}

/** Read a picked or captured photo file, honouring its EXIF rotation. */
export async function fileToBitmap(file) {
  if ('createImageBitmap' in globalThis) {
    try {
      return await createImageBitmap(file, { imageOrientation: 'from-image' });
    } catch { /* fall through */ }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
