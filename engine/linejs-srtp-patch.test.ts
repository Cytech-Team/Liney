import { expect, test } from "bun:test";
import { buildRtp, deriveSrtpContext, parseRtp, SRTP_KEYING_LEN, srtpDecrypt, srtpEncrypt } from "@evex/linejs/call";

// Guards evex-dev/linejs#332: absorbed upstream in LINEJS 3.6.15, but a
// compatibility-floor guard so a later update cannot drop the fix silently.
test("SRTP receive follows a sequence wrap, including reordering across it", async () => {
  const keying = new Uint8Array(SRTP_KEYING_LEN).fill(7);
  const send = await deriveSrtpContext(keying);
  const recv = await deriveSrtpContext(keying);
  // Two full wraps, sent in order.
  const sequences = [0xfffe, 0xffff, 0, 1, 0x7000, 0xe000, 0xffff, 0, 1];
  const wire: Uint8Array[] = [];
  for (const seq of sequences) {
    const payload = new Uint8Array([seq & 255]);
    wire.push(await srtpEncrypt(send, buildRtp({ payloadType: 96, seq, timestamp: 0, ssrc: 1, payload })));
  }
  // The second packet arrives late, after the first wrap.
  for (const i of [0, 2, 1, 3, 4, 5, 6, 7, 8]) {
    expect(parseRtp(await srtpDecrypt(recv, wire[i]!)).payload[0]).toBe(sequences[i]! & 255);
  }
});

test("a forged packet does not move the receive state", async () => {
  const keying = new Uint8Array(SRTP_KEYING_LEN).fill(9);
  const send = await deriveSrtpContext(keying);
  const recv = await deriveSrtpContext(keying);
  const packet = (seq: number) =>
    srtpEncrypt(send, buildRtp({ payloadType: 96, seq, timestamp: 0, ssrc: 1, payload: new Uint8Array([1]) }));
  await srtpDecrypt(recv, await packet(100));
  const next = await packet(101);
  const forged = next.slice();
  forged[2] = 0x7f; // sequence far ahead, tag now wrong
  await expect(srtpDecrypt(recv, forged)).rejects.toThrow("auth tag mismatch");
  expect(parseRtp(await srtpDecrypt(recv, next)).payload[0]).toBe(1);
});
