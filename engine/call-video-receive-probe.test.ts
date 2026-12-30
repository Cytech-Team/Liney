import { describe, expect, test } from "bun:test";
import { parseIncomingAudioCall } from "../node_modules/@evex/linejs/client/features/call/incoming.js";
// The video code lives in the patched LINEJS package; these paths are not exported by name.
import { buildKeyframeRequests, packetizeVp8, buildResendRequest, FrameOrder, LossTracker, protectRtcp, VideoAssembler, VideoProbe, videoEntry } from "../node_modules/@evex/linejs/client/features/call/planet/video_probe.js";
import { buildPdtp, parsePdtp, ShareReceiver, varint } from "../node_modules/@evex/linejs/client/features/call/planet/share_receive.js";
import { buildVideoControl } from "../node_modules/@evex/linejs/client/features/call/planet/transport.js";
import { decodeNativeSetupOffer, packNativeAnswer, packNativeSetupOffer } from "../node_modules/@evex/linejs/client/features/call/planet/schema.js";
import { derivePlanetMediaStreamKeying } from "../node_modules/@evex/linejs/client/features/call/planet/crypto.js";
import { buildRtp, deriveSrtpContext, parseRtp, srtpDecrypt, srtpEncrypt } from "../node_modules/@evex/linejs/client/features/call/srtp.js";

const material = {
  mediaPubKey: new Uint8Array(33).fill(2),
  mediaKeyId: 1,
  mediaNonce: new Uint8Array(16),
  mediaSecret: new Uint8Array(30).fill(7),
};

describe("1:1 video", () => {
  test("offers video only when asked", () => {
    for (const pack of [packNativeSetupOffer, packNativeAnswer]) {
      expect(videoEntry(pack(material))?.enabled).toBe(0);
      expect(videoEntry(pack(material, { video: true }))?.enabled).toBe(1);
      const dataEnabled = (bytes: Uint8Array) => decodeNativeSetupOffer(bytes).media.find((m) => m.name === "D")?.enabled;
      expect(dataEnabled(pack(material))).toBe(1);
      expect(dataEnabled(pack(material, { video: true }))).toBe(1);
    }
  });

  test("counts authenticated video packets by descriptor shape, and no payload", async () => {
    const events: Record<string, unknown>[] = [];
    const peer = videoEntry(packNativeAnswer(material, { video: true }));
    const probe = new VideoProbe([material.mediaSecret], peer, (event: Record<string, unknown>) => events.push(event));
    const send = await deriveSrtpContext(derivePlanetMediaStreamKeying(material.mediaSecret, "VIDEO"));
    const wrong = await deriveSrtpContext(new Uint8Array(30).fill(9));
    const packet = async (ctx: unknown, seq: number, first: number, payloadType = peer!.rtpId) =>
      srtpEncrypt(ctx as never, buildRtp({ payloadType, seq, timestamp: 1, ssrc: 5, payload: Uint8Array.of(first, 0x55, 0x66) }));

    let seq = 1;
    for (const first of [0xba, 0x80, 0x84, 0xbe, 0x11]) expect(probe.take(await packet(send, seq++, first), 96)).toBe(true);
    expect(probe.take(await packet(wrong, seq++, 0xba), 96)).toBe(true);
    expect(probe.take(await packet(send, seq++, 0xba, 96), 96)).toBe(false);
    await probe.finish();

    expect(events.at(-1)).toEqual({
      type: "video_probe_summary",
      payloadType: 97,
      payloadMap: "2",
      received: 6,
      decrypted: 5,
      start: 1,
      middle: 1,
      end: 1,
      single: 1,
      other: 1,
      frames: 0,
      keyframes: 0,
      badFrames: 2,
      gaps: 0,
      heldFrames: 0,
      lateFrames: 0,
      lostPackets: 0,
      recovered: 0,
      keyframeRequests: 0,
      sentFrames: 0,
      seenPayloadTypes: "97:6,96:1",
    });
    expect(events.find((e) => e.type === "video_probe")?.mode).toBe("video-label");
  });
});

describe("VP8 frame rebuild", () => {
  // A keyframe: VP8 tag byte with bit 0 clear, then the start code.
  const picture = Uint8Array.from([0x10, 0, 0, 0x9d, 0x01, 0x2a, 7, 8, 9, 10]); // first partition of 0 bytes
  const size = picture.length + 3;
  const length = [size & 3, (size >> 2) & 0xff, size >> 10];
  const first = Uint8Array.from([0xba, 0x12, 0x34, 0x00, 0x62, ...length, ...picture.subarray(0, 6)]);
  const last = Uint8Array.from([0x84, 0x12, 0x34, ...picture.subarray(6)]);

  test("joins fragments that arrive out of order and reads the rotation", () => {
    const assembler = new VideoAssembler();
    expect(assembler.push({ seq: 0, timestamp: 1, payload: last })).toBeUndefined();
    expect(assembler.push({ seq: 0xffff, timestamp: 1, payload: first })).toEqual({ id: 0x1234, data: picture, key: true, rotation: 1 });
  });

  test("strips the extra codec header the phone camera adds", () => {
    const body = Uint8Array.from([1, 2, 3, 4, 5, 6, 0, 0, 0, picture.length, ...picture]);
    const wrapped = body.length + 3;
    const payload = Uint8Array.from([0xbe, 0, 1, 0, 0x22, wrapped & 3, (wrapped >> 2) & 0xff, wrapped >> 10, ...body]);
    expect(new VideoAssembler().push({ seq: 1, timestamp: 3, payload })).toEqual({ id: 1, data: picture, key: true, rotation: 0 });
  });

  test("takes a keyframe's orientation from the byte after the layer byte", () => {
    const head = [0xbe, 0, 1, 0x10, 0xe5, 0x80, 0x04, 0x01, 0x0a];
    const payload = Uint8Array.from([...head, ...length, ...picture]);
    expect(new VideoAssembler().push({ seq: 1, timestamp: 4, payload })?.rotation).toBe(3);
  });

  test("rejects a frame whose declared size does not match", () => {
    const assembler = new VideoAssembler();
    expect(assembler.push({ seq: 1, timestamp: 2, payload: Uint8Array.from([0xbe, 0, 1, 0, 0x22, 3, 99, 0, 1, 2]) })).toBeNull();
  });
});

describe("frame order", () => {
  const ids = (frames: { id: number }[]) => frames.map((frame) => frame.id);

  test("holds a frame that arrived early and gives up on a lost one", () => {
    const order = new FrameOrder();
    expect(ids(order.push({ id: 0xffff, key: true }))).toEqual([0xffff]);
    expect(ids(order.push({ id: 1, key: false }))).toEqual([]);
    expect(ids(order.push({ id: 0, key: false }))).toEqual([0, 1]);
    // Frame 2 never arrives.
    for (const id of [3, 4, 5, 6, 7]) expect(order.push({ id, key: false })).toEqual([]);
    expect(ids(order.push({ id: 8, key: false }))).toEqual([3, 4, 5, 6, 7, 8]);
    expect(order.gaps).toBe(1);
  });
});

describe("resend requests", () => {
  test("asks for a missing packet three times and counts it when it arrives", () => {
    const loss = new LossTracker();
    expect(loss.see(0xfffe, 100)).toEqual([]);
    expect(loss.see(0, 200)).toEqual([0xffff]);
    expect(loss.see(1, 210)).toEqual([]);
    expect(loss.see(2, 300)).toEqual([0xffff]);
    expect(loss.see(0xffff, 310)).toEqual([]);
    expect([loss.lost, loss.recovered]).toEqual([1, 1]);
  });

  test("builds both keyframe requests", () => {
    const [pli, fir] = buildKeyframeRequests(1, 2, 3);
    expect(Array.from(pli!)).toEqual([0x81, 206, 0, 2, 0, 0, 0, 1, 0, 0, 0, 2]);
    expect([fir!.length, fir![0], fir![3], fir![16]]).toEqual([28, 0x91, 6, 3]);
  });

  test("matches the request layout and SRTCP framing", () => {
    const two = buildResendRequest(1, 2, [3, 4]);
    expect(Array.from(two)).toEqual([0xa5, 205, 0, 4, 0, 0, 0, 1, 0, 0, 0, 2, 0, 2, 0, 3, 0, 4, 0, 2]);
    const wire = protectRtcp(Uint8Array.from({ length: 30 }, (_, i) => i), two, 7);
    expect(wire.length).toBe(two.length + 14);
    expect(Array.from(wire.subarray(0, 8))).toEqual(Array.from(two.subarray(0, 8)));
    expect(Array.from(wire.subarray(two.length, two.length + 4))).toEqual([0x80, 0, 0, 7]);
  });
});

describe("camera packetizer", () => {
  test("round-trips through the receiving side, key and delta, over several fragments", () => {
    for (const key of [true, false]) {
      const data = Uint8Array.from({ length: 2000 }, (_, i) => i & 0xff);
      data.set(key ? [0x10, 0, 0, 0x9d, 0x01, 0x2a] : [0x11, 0, 0]);
      const assembler = new VideoAssembler();
      const frames = packetizeVp8(data, key, 9).map((payload, seq) => assembler.push({ seq, timestamp: 1, payload }));
      expect(frames.length).toBe(3);
      expect(frames[2]).toEqual({ id: 9, data, key, rotation: 0 });
    }
  });
});

describe("camera send", () => {
  test("waits for the phone's first packet, then sends frames the other side can rebuild", async () => {
    const sendSecret = new Uint8Array(30).fill(9);
    const sent: Uint8Array[] = [];
    const probe = new VideoProbe([material.mediaSecret], videoEntry(packNativeAnswer(material, { video: true })), () => {}, undefined, {
      ssrc: 212,
      sendBaseFor: () => sendSecret,
      send: (wire: Uint8Array) => sent.push(wire),
    });
    const data = Uint8Array.from([0x10, 0, 0, 0x9d, 0x01, 0x2a, 1, 2, 3, 4]); // a keyframe needs at least 10 bytes
    expect(probe.sendFrame({ data, key: true })).toBe(false);
    const inbound = await deriveSrtpContext(derivePlanetMediaStreamKeying(material.mediaSecret, "VIDEO"));
    const payload = packetizeVp8(data, true, 1)[0]!;
    probe.take(await srtpEncrypt(inbound, buildRtp({ payloadType: 97, seq: 1, timestamp: 1, ssrc: 112, payload, marker: true })), 96);
    await Bun.sleep(20);
    expect(probe.sendFrame({ data, key: true })).toBe(true);
    await Bun.sleep(20);
    const context = await deriveSrtpContext(derivePlanetMediaStreamKeying(sendSecret, "VIDEO"));
    const packet = parseRtp(await srtpDecrypt(context, sent.at(-1)!));
    expect([packet.ssrc, packet.payloadType]).toEqual([212, 97]);
    expect(new VideoAssembler().push({ seq: packet.seq, timestamp: 1, payload: packet.payload })?.data).toEqual(data);
  });
});

describe("camera in a voice call", () => {
  test("can send before the phone has sent any video, with the key guessed from the audio", async () => {
    const guess = new Uint8Array(30).fill(7);
    const sent: Uint8Array[] = [];
    const probe = new VideoProbe([material.mediaSecret], videoEntry(packNativeAnswer(material, { video: true })), () => {}, undefined, {
      ssrc: 212,
      sendBaseFor: () => undefined,
      defaultSendBase: guess,
      send: (wire: Uint8Array) => sent.push(wire),
    });
    const data = Uint8Array.from([0x10, 0, 0, 0x9d, 0x01, 0x2a, 1, 2, 3, 4]);
    expect(probe.sendFrame({ data, key: true })).toBe(true);
    await Bun.sleep(20);
    const context = await deriveSrtpContext(derivePlanetMediaStreamKeying(guess, "VIDEO"));
    expect(parseRtp(await srtpDecrypt(context, sent.at(-1)!)).ssrc).toBe(212);
  });
});

describe("screen share receive", () => {
  test("rebuilds the shared screen from the data channel and acknowledges it", async () => {
    const sendSecret = new Uint8Array(30).fill(9);
    const sent: Uint8Array[] = [];
    const frames: { data: Uint8Array; key: boolean }[] = [];
    const receiver = new ShareReceiver([material.mediaSecret], { payloadType: 98, ssrc: 222, sendBaseFor: () => sendSecret, send: (wire: Uint8Array) => sent.push(wire) }, () => {}, (frame: { data: Uint8Array; key: boolean }) => frames.push(frame));
    const vp8 = Uint8Array.from([0x10, 0, 0, 0x9d, 0x01, 0x2a, 1, 2, 3, 4]);
    // The phone's first fragment: layer byte, resolution byte, then the two extensions and no 3-byte length.
    const fragment = Buffer.from([0xbe, 0, 1, 0x10, 0x23, 5, 2, 0, 9, 9, 0x84, 0, 0, 0, 13, ...vp8]);
    const inbound = await deriveSrtpContext(derivePlanetMediaStreamKeying(material.mediaSecret, "DATA"));
    // stream 4, flags "first and last" (each with a bare number), offset, length, bytes
    const chunk = Buffer.concat([varint(4), Buffer.from([0x0c, 0, 0]), varint(0), varint(fragment.length), fragment]);
    const payload = buildPdtp(0, "PLANET", 1, chunk);
    for (const seq of [0, 1]) receiver.take(await srtpEncrypt(inbound, buildRtp({ payloadType: 98, seq, timestamp: 1, ssrc: 122, payload, marker: true })));
    await receiver.finish();
    expect(frames).toEqual([{ data: vp8, key: true, rotation: 0 } as never]); // the retransmission adds nothing
    const context = await deriveSrtpContext(derivePlanetMediaStreamKeying(sendSecret, "DATA"));
    const reply = parseRtp(await srtpDecrypt(context, sent[0]!));
    expect([reply.ssrc, reply.payloadType]).toEqual([222, 98]);
    const ack = parsePdtp(reply.payload, reply.seq);
    expect([ack.service, ack.eliciting]).toEqual(["", false]);
  });
});

describe("video stream control", () => {
  test("carries the action and stream ids where the phone reads them", () => {
    expect([...buildVideoControl(3, [212], "u1")]).toEqual([0, 1, 0, 0, 0, 21, 0, 0, 0, 3, 0, 1, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 212, 0, 3, 117, 49, 0]);
    expect(buildVideoControl(1, [112, 212], "u1").length).toBe(33);
  });

});

describe("incoming call", () => {
  test("accepts a video call as well as a voice call", () => {
    const [me, caller] = [`u${"1".repeat(32)}`, `u${"2".repeat(32)}`];
    const op = (k: string) => ({
      type: "NOTIFIED_RECEIVED_CALL", param1: caller, param2: "tok", createdTime: 1,
      param3: JSON.stringify({ k, n: "tok", vs: "call", vfz: "a", vtz: "b", h: "127.0.0.1", p: 1, vc: JSON.stringify({ mpkey: Buffer.from([2, ...new Uint8Array(32)]).toString("base64") }) }),
    });
    expect(Boolean(parseIncomingAudioCall(op("CA"), me))).toBe(true);
    expect(Boolean(parseIncomingAudioCall(op("CV"), me))).toBe(true);
    expect(parseIncomingAudioCall(op("XX"), me)).toBeUndefined();
  });
});
