// The back camera, live, with a file picker as the fallback (old browsers,
// a refused permission, or a page that is not on HTTPS).

export async function startCamera(video) {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('no-camera-api');
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1440 } },
  });
  video.srcObject = stream;
  video.setAttribute('playsinline', '');
  video.muted = true;
  await video.play();
  // Ask for continuous focus where the browser allows it; screens up close blur easily.
  const [track] = stream.getVideoTracks();
  try {
    const caps = track.getCapabilities?.() || {};
    if (caps.focusMode?.includes('continuous')) await track.applyConstraints({ advanced: [{ focusMode: 'continuous' }] });
  } catch { /* not supported, fine */ }
  return stream;
}

export function stopCamera(stream) {
  stream?.getTracks().forEach((t) => t.stop());
}

/** Freeze the current video frame. Returns a canvas at full camera resolution. */
export function grabFrame(video) {
  const w = video.videoWidth, h = video.videoHeight;
  if (!w || !h) throw new Error('camera-not-ready');
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  c.getContext('2d').drawImage(video, 0, 0, w, h);
  return c;
}
