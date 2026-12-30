// Captures the camera and encodes it as VP8 with WebCodecs, for the engine to send to the other side.
type TrackProcessor = new (init: { track: MediaStreamTrack }) => { readable: ReadableStream<VideoFrame> };

let stop: (() => void) | null = null;

export function stopCamera(): void {
  stop?.();
  stop = null;
}

export async function startCamera(deviceName: string, send: (vp8: Uint8Array, keyframe: boolean) => void): Promise<void> {
  stopCamera();
  const cameras = (await navigator.mediaDevices.enumerateDevices()).filter((device) => device.kind === "videoinput");
  // shortcut: Chromium hides labels until the first grant, so the saved camera applies from the second call on.
  const chosen = deviceName ? cameras.find((device) => device.label.includes(deviceName)) : undefined;
  const stream = await navigator.mediaDevices.getUserMedia({
    video: { width: 320, height: 240, frameRate: 15, ...(chosen ? { deviceId: { exact: chosen.deviceId } } : {}) },
  });
  const [track] = stream.getVideoTracks();
  const encoder = new VideoEncoder({
    output: (chunk) => {
      const data = new Uint8Array(chunk.byteLength);
      chunk.copyTo(data);
      send(data, chunk.type === "key");
    },
    error: (error) => console.error("camera encode failed:", error.message),
  });
  encoder.configure({ codec: "vp8", width: 320, height: 240, bitrate: 300_000, framerate: 15, latencyMode: "realtime" });
  const Processor = (window as unknown as { MediaStreamTrackProcessor: TrackProcessor }).MediaStreamTrackProcessor;
  const reader = new Processor({ track: track! }).readable.getReader();
  let running = true;
  let count = 0;
  stop = () => {
    running = false;
    void reader.cancel();
    track?.stop();
    if (encoder.state !== "closed") encoder.close();
  };
  void (async () => {
    while (running) {
      const { value, done } = await reader.read();
      if (done) break;
      // A keyframe every two seconds repairs whatever the network lost.
      if (running && encoder.encodeQueueSize < 2) encoder.encode(value, { keyFrame: count++ % 30 === 0 });
      value.close();
    }
  })();
}
