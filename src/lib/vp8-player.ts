// Decodes the other side's VP8 frames with WebCodecs and paints them on the call window's canvas.
let decoder: VideoDecoder | null = null;
let canvas: HTMLCanvasElement | null = null;
let rotation = 0;
let timestamp = 0;
let onError: (message: string) => void = () => {};
let failure: ReturnType<typeof setTimeout> | undefined;

let onBroken: () => void = () => {};

/** broken: the decoder stopped and needs a full picture. error: none came. */
export function onVideoDecodeError(handler: (message: string) => void, broken: () => void): void {
  onError = handler;
  onBroken = broken;
}

export function attachVideoCanvas(element: HTMLCanvasElement | null): void {
  canvas = element;
}

export function resetVideoPlayer(): void {
  clearTimeout(failure);
  failure = undefined;
  if (decoder && decoder.state !== "closed") decoder.close();
  decoder = null;
}

export function pushVideoFrame(data: Uint8Array, keyframe: boolean, quarterTurns: number): void {
  rotation = quarterTurns;
  if (!decoder || decoder.state === "closed") {
    // A decoder can only start on a keyframe.
    if (!keyframe) return;
    decoder = new VideoDecoder({ output: paint, error: (error) => {
      onBroken();
      // A damaged frame now and then is normal: the next full picture starts a new decoder. Say so only if none does.
      failure ??= setTimeout(() => onError(error.message), 5_000);
    } });
    // The GPU decoder rejects some of the phone's frames with a bare "Decoding error".
    decoder.configure({ codec: "vp8", optimizeForLatency: true, hardwareAcceleration: "prefer-software" });
  }
  decoder.decode(new EncodedVideoChunk({ type: keyframe ? "key" : "delta", timestamp: timestamp++, data }));
}

function paint(frame: VideoFrame): void {
  clearTimeout(failure);
  failure = undefined;
  const context = canvas?.getContext("2d");
  if (canvas && context) {
    const { displayWidth: width, displayHeight: height } = frame;
    const sideways = rotation % 2 === 1;
    canvas.width = sideways ? height : width;
    canvas.height = sideways ? width : height;
    context.translate(canvas.width / 2, canvas.height / 2);
    context.rotate((rotation * Math.PI) / 2);
    context.drawImage(frame, -width / 2, -height / 2);
  }
  frame.close();
}
