import { describe, expect, test } from "bun:test";
import { ConnectedPlanetAudioTransport, synthesizeRtpFromPlainOpus } from "./call-manager";

async function* source(...packets: number[][]) {
  for (const p of packets) yield Uint8Array.from(p);
}
async function collect<T>(items: AsyncIterable<T>): Promise<T[]> {
  const out: T[] = [];
  for await (const item of items) out.push(item);
  return out;
}

describe("incoming call without the detailed RTP receive API", () => {
  test("numbers plain Opus packets and strips LINE's 0x00 framing", async () => {
    const packets = await collect(synthesizeRtpFromPlainOpus(source([0, 7, 8], [9, 9]), 960));
    expect(packets.map((p) => [p.seq, p.timestamp])).toEqual([[0, 0], [1, 960]]);
    expect([...packets[0]!.payload]).toEqual([7, 8]);
    expect([...packets[1]!.payload]).toEqual([9, 9]);
  });

  test("transport falls back instead of throwing and frames outgoing audio", async () => {
    const sent: number[][] = [];
    const planet = {
      receive: () => source([0, 1, 2]),
      send: async (payload: Uint8Array) => { sent.push([...payload]); },
      close: async () => undefined,
    };
    const transport = new ConnectedPlanetAudioTransport(planet as never);
    const packets = await collect(transport.receiveMediaDetailed());
    expect([...packets[0]!.payload]).toEqual([1, 2]);
    await transport.send(Uint8Array.from([5, 6]));
    expect(sent[0]).toEqual([0, 5, 6]);
  });

  test("uses the detailed API unchanged when the library provides it", async () => {
    const detailed = { payloadType: 111, seq: 4, timestamp: 4, ssrc: 2, marker: false, payload: Uint8Array.from([3]) };
    const sent: number[][] = [];
    const planet = {
      receive: () => source(),
      receiveMediaDetailed: async function* () { yield detailed; },
      send: async (payload: Uint8Array) => { sent.push([...payload]); },
    };
    const transport = new ConnectedPlanetAudioTransport(planet as never);
    expect(await collect(transport.receiveMediaDetailed())).toEqual([detailed]);
    await transport.send(Uint8Array.from([5, 6]));
    expect(sent[0]).toEqual([5, 6]);
  });
});
