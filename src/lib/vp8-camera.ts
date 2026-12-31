// Captures the camera or the screen and encodes it as VP8 with WebCodecs, for the engine to send to the other side.
type TrackProcessor = new (init: { track: MediaStreamTrack }) => { readable: ReadableStream<VideoFrame> };

type Send = (vp8: Uint8Array, keyframe: boolean) => void;

let stop: (() => void) | null = null;

/** What we are sending, so the call window can show it back to us. */
let sending: MediaStream | null = null;
let preview: HTMLVideoElement | null = null;

export function attachSelfPreview(element: HTMLVideoElement | null): void {
  preview = element;
  if (element) element.srcObject = sending;
}

function showSelf(stream: MediaStream | null): void {
  sending = stream;
  if (preview) preview.srcObject = stream;
}

/** Stops whichever capture is running. */
export function stopCamera(): void {
  generation++;
  stop?.();
  stop = null;
  showSelf(null);
}

/** A capture that opens after another stop or start is closed again. */
let generation = 0;

export async function startCamera(deviceName: string, send: Send): Promise<void> {
  stopCamera();
  const cameras = (await navigator.mediaDevices.enumerateDevices()).filter((device) => device.kind === "videoinput");
  // shortcut: Chromium hides labels until the first grant, so the saved camera applies from the second call on.
  const chosen = deviceName ? cameras.find((device) => device.label.includes(deviceName)) : undefined;
  const stream = await wanted(navigator.mediaDevices.getUserMedia({
    video: { width: 320, height: 240, frameRate: 15, ...(chosen ? { deviceId: { exact: chosen.deviceId } } : {}) },
  }));
  if (stream) encodeTrack(stream, send, 300_000);
}

/** Our screen goes to the other side as ordinary call video. onEnded: the system's own "stop sharing". */
export async function startScreen(send: Send, onEnded: () => void): Promise<void> {
  stopCamera();
  const stream = await wanted(navigator.mediaDevices.getDisplayMedia({
    video: { width: { max: 1280 }, height: { max: 720 }, frameRate: 10 },
    audio: false,
  }));
  if (!stream) return;
  stream.getVideoTracks()[0]!.addEventListener("ended", onEnded);
  encodeTrack(stream, send, 800_000);
}

/**
 * What the other side sees while our camera is off: our picture with a crossed-out camera. It goes out as
 * ordinary video, because the phone keeps showing the last picture it got.
 */
export async function showCameraOff(avatar: () => Promise<string | undefined>, send: Send): Promise<void> {
  stopCamera();
  const asked = generation;
  const image = new Image();
  try {
    image.src = (await avatar()) ?? "";
    await image.decode();
  } catch { /* no picture: the icon alone still says the camera is off */ }
  if (asked !== generation) return;
  const canvas = new OffscreenCanvas(480, 480);
  const draw = canvas.getContext("2d")!;
  draw.fillStyle = "#1f2229";
  draw.fillRect(0, 0, 480, 480);
  draw.save();
  draw.beginPath();
  draw.arc(240, 190, 110, 0, Math.PI * 2);
  draw.fillStyle = "#3a3f4a";
  draw.fill();
  draw.clip();
  if (image.naturalWidth) {
    const side = Math.min(image.naturalWidth, image.naturalHeight);
    draw.drawImage(image, (image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2, side, side, 130, 80, 220, 220);
  }
  draw.restore();
  // A camera body, its lens, and the line through both.
  draw.strokeStyle = "#ffffff";
  draw.lineWidth = 7;
  draw.lineJoin = draw.lineCap = "round";
  draw.strokeRect(195, 350, 62, 46);
  draw.beginPath();
  draw.moveTo(257, 364);
  draw.lineTo(285, 350);
  draw.lineTo(285, 396);
  draw.lineTo(257, 382);
  draw.moveTo(190, 335);
  draw.lineTo(290, 412);
  draw.stroke();
  // One frame; encode() repeats a still picture by itself.
  const frames = new ReadableStream<VideoFrame>({
    start: (controller) => controller.enqueue(new VideoFrame(canvas, { timestamp: 0 })),
  });
  encode(frames, () => {}, send, 300_000);
}

/** Drops a capture that arrives after it was stopped, so nothing keeps recording after the call. */
async function wanted(request: Promise<MediaStream>): Promise<MediaStream | null> {
  const asked = generation;
  const stream = await request;
  if (asked === generation) return stream;
  stream.getTracks().forEach((track) => track.stop());
  return null;
}

function encodeTrack(stream: MediaStream, send: Send, bitrate: number): void {
  const track = stream.getVideoTracks()[0]!;
  showSelf(stream);
  const Processor = (window as unknown as { MediaStreamTrackProcessor: TrackProcessor }).MediaStreamTrackProcessor;
  encode(new Processor({ track }).readable, () => track.stop(), send, bitrate);
}

function encode(frames: ReadableStream<VideoFrame>, release: () => void, send: Send, bitrate: number): void {
  const encoder = new VideoEncoder({
    output: (chunk) => {
      const data = new Uint8Array(chunk.byteLength);
      chunk.copyTo(data);
      send(data, chunk.type === "key");
    },
    error: (error) => console.error("video encode failed:", error.message),
  });
  const reader = frames.getReader();
  let running = true;
  let size = "";
  let keyframeAt = 0;
  let latest: VideoFrame | undefined;
  let encodedAt = 0;
  const startedAt = performance.now();
  const encodeFrame = (frame: VideoFrame) => {
    if (encoder.encodeQueueSize >= 2) return;
    // A shared window can change size, so follow the frames.
    const next = `${frame.displayWidth}x${frame.displayHeight}`;
    if (next !== size) {
      size = next;
      keyframeAt = 0;
      encoder.configure({ codec: "vp8", width: frame.displayWidth, height: frame.displayHeight, bitrate, latencyMode: "realtime" });
    }
    // A keyframe every two seconds repairs whatever the network lost.
    encodedAt = performance.now();
    // More often at the start: the other side drops what arrives before it learns the video is back.
    const keyFrame = encodedAt - keyframeAt >= (encodedAt - startedAt < 3000 ? 400 : 2000);
    if (keyFrame) keyframeAt = encodedAt;
    // The encoder wants rising timestamps, and a repeated frame still carries its old one.
    const stamped = new VideoFrame(frame, { timestamp: Math.round(encodedAt * 1000) });
    encoder.encode(stamped, { keyFrame });
    stamped.close();
  };
  // A still screen delivers no new frames, and the other side needs them to start and to repair: send the last one again.
  const repeat = setInterval(() => {
    if (latest && performance.now() - encodedAt >= 200) encodeFrame(latest);
  }, 100);
  stop = () => {
    running = false;
    clearInterval(repeat);
    latest?.close();
    latest = undefined;
    void reader.cancel();
    release();
    if (encoder.state !== "closed") encoder.close();
  };
  void (async () => {
    while (running) {
      const { value, done } = await reader.read();
      if (done) break;
      if (running) {
        latest?.close();
        latest = value.clone();
        encodeFrame(value);
      }
      value.close();
    }
  })();
}
