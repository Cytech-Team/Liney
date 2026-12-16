import { afterEach, describe, expect, test } from "bun:test";
import { createPrivateKey, createPublicKey } from "node:crypto";
import { readFileSync } from "node:fs";
import { BaseClient } from "@evex/linejs/base";
import { LineJsAdapter, createPollingSession, E2EE_KEYCHAIN_REFRESH_MESSAGE, fetchMessageAsset, getChatMetadataBatch, getTalkMessageReadRanges, getTargetProfiles, isE2EEFileMessage, isMissingE2EEKeyError, LINEJS_VERSION, lineyQrLoginInit, lineyTransportOptions, missingE2EEReceiverKeyId, missingE2EESenderKeyId, updateOwnProfile, markTalkMessageRead, normalizeTalkMessageReadRanges, parseE2EEKeyData, replyTargetMessageId, sendSquareForward, sendTalkForward, sendTalkMessage, sendTalkMediaE2EE, talkMessageEditState } from "./adapter";

function publicKeyFromX25519PrivateKey(privateKey: Buffer): Buffer {
  const pkcs8Prefix = Buffer.from("302e020100300506032b656e04220420", "hex");
  const key = createPrivateKey({ key: Buffer.concat([pkcs8Prefix, privateKey]), format: "der", type: "pkcs8" });
  return Buffer.from(createPublicKey(key).export({ format: "der", type: "spki" })).subarray(-32);
}

function createRealE2EEKeyVerifier(): (privateKey: Buffer, publicKey: Buffer) => boolean {
  const client = new BaseClient({ device: "ANDROID" });
  return client.e2ee.verifyE2EEKeyPair.bind(client.e2ee);
}

describe("LineJsAdapter sender metadata", () => {
  test("deduplicates sender MIDs and requests target profiles through LINEJS", async () => {
    let request: unknown;
    const client = {
      base: {
        relation: {
          getTargetProfiles: async (value: unknown) => {
            request = value;
            return { responses: [{ targetUserMid: "u-bot", userType: "BOT" }] };
          },
        },
      },
    } as any;

    const profiles = await getTargetProfiles(client, ["u-bot", "", "u-bot"]);

    expect(request).toEqual({
      request: {
        targetUsers: [{ targetUserMid: "u-bot" }],
        syncReason: "INTERNAL",
      },
    });
    expect(profiles).toEqual([{ targetUserMid: "u-bot", userType: "BOT" }]);
  });

  test("does not call LINEJS for an empty sender list", async () => {
    let called = false;
    const client = {
      base: {
        relation: {
          getTargetProfiles: async () => {
            called = true;
            return { responses: [] };
          },
        },
      },
    } as any;

    await expect(getTargetProfiles(client, ["", "  "])).resolves.toEqual([]);
    expect(called).toBe(false);
  });

  test("keeps message asset fetching behind the adapter boundary", async () => {
    let requestedUrl = "";
    const client = {
      base: {
        fetch: async (url: string) => {
          requestedUrl = url;
          return new Response(new Blob(["image"]), { status: 200, headers: { "content-type": "image/png" } });
        },
      },
    } as any;

    const asset = await fetchMessageAsset(client, "https://cdn.example.test/card.png");

    expect(requestedUrl).toBe("https://cdn.example.test/card.png");
    expect(asset).toBeInstanceOf(Blob);
    await expect(fetchMessageAsset({ base: { fetch: async () => new Response("no", { status: 403 }) } } as any, "https://cdn.example.test/card.png")).rejects.toThrow("403");
  });
});

describe("LineJsAdapter E2EE file detection", () => {
  test("recognizes encrypted file envelopes that carry no plaintext name", () => {
    expect(isE2EEFileMessage({ contentType: 14, contentMetadata: { e2eeVersion: "2" }, chunks: [1] })).toBe(true);
    expect(isE2EEFileMessage({ contentType: "FILE", contentMetadata: { e2eeVersion: "2" }, chunks: [1] })).toBe(true);
    expect(isE2EEFileMessage({ contentType: 14, contentMetadata: {}, chunks: [1] })).toBe(false);
    expect(isE2EEFileMessage({ contentType: 1, contentMetadata: { e2eeVersion: "2" }, chunks: [1] })).toBe(false);
    expect(isE2EEFileMessage({ contentType: 14, contentMetadata: { e2eeVersion: "2" }, chunks: [] })).toBe(false);
    expect(isE2EEFileMessage(null)).toBe(false);
  });
});

describe("LineJsAdapter transport options", () => {
  const previous = process.env.LINEY_ENABLE_LEGY_ENCRYPTION;
  afterEach(() => {
    if (previous === undefined) delete process.env.LINEY_ENABLE_LEGY_ENCRYPTION;
    else process.env.LINEY_ENABLE_LEGY_ENCRYPTION = previous;
  });

  test("keeps authenticated traffic off the LEGY gateway by default", () => {
    delete process.env.LINEY_ENABLE_LEGY_ENCRYPTION;
    expect(lineyTransportOptions()).toEqual({ legy: { encrypted: false } });
    expect(lineyQrLoginInit("DESKTOPWIN", {} as any)).toMatchObject({
      device: "DESKTOPWIN",
      legy: { encrypted: false },
    });
  });

  test("honors the explicit LEGY opt-in", () => {
    process.env.LINEY_ENABLE_LEGY_ENCRYPTION = "1";
    expect(lineyTransportOptions()).toEqual({});
    expect(lineyQrLoginInit("DESKTOPWIN", {} as any)).not.toHaveProperty("legy");
  });
});

describe("LineJsAdapter E2EE receiver key lookup", () => {
  const selfMid = `u${"a".repeat(32)}`;
  const peerMid = `u${"b".repeat(32)}`;

  function e2eeMessage(receiverKeyId: number, overrides: Record<string, unknown> = {}) {
    const keyChunk = Buffer.alloc(4);
    keyChunk.writeUInt32BE(receiverKeyId);
    return {
      from: peerMid,
      to: selfMid,
      toType: "USER",
      contentType: "NONE",
      chunks: [Buffer.alloc(16), Buffer.alloc(48), Buffer.alloc(12), Buffer.alloc(4), keyChunk],
      ...overrides,
    };
  }

  function clientWithKeys(...keyIds: number[]) {
    return {
      base: {
        profile: { mid: selfMid },
        e2ee: {
          getE2EESelfKeyDataByKeyId: async (keyId: number) =>
            keyIds.includes(Number(keyId)) ? { keyId, privKey: "private", pubKey: "public" } : undefined,
        },
      },
    } as any;
  }

  test("reports a receiver key that this device's keychain does not contain", async () => {
    await expect(missingE2EEReceiverKeyId(clientWithKeys(6134447), e2eeMessage(6136058))).resolves.toBe(6136058);
  });

  test("accepts an envelope encrypted to a stored key generation", async () => {
    await expect(missingE2EEReceiverKeyId(clientWithKeys(6136058), e2eeMessage(6136058))).resolves.toBeUndefined();
  });

  test("ignores outgoing, group and legacy envelopes", async () => {
    const client = clientWithKeys();
    await expect(missingE2EEReceiverKeyId(client, e2eeMessage(6136058, { from: selfMid }))).resolves.toBeUndefined();
    await expect(missingE2EEReceiverKeyId(client, e2eeMessage(6136058, { toType: "GROUP" }))).resolves.toBeUndefined();
    await expect(missingE2EEReceiverKeyId(client, e2eeMessage(6136058, { chunks: [Buffer.alloc(16), Buffer.alloc(48)] }))).resolves.toBeUndefined();
    await expect(missingE2EEReceiverKeyId(client, {})).resolves.toBeUndefined();
  });

  test("names the phone's sender key missing on an own message from another device", async () => {
    const keyIdBytes = (keyId: number) => {
      const bytes = Buffer.alloc(4);
      bytes.writeUInt32BE(keyId);
      return bytes;
    };
    const own = e2eeMessage(5628153, {
      from: selfMid,
      to: "u-friend",
      chunks: [Buffer.alloc(16), Buffer.alloc(48), Buffer.alloc(12), keyIdBytes(6144923), keyIdBytes(5628153)],
    });
    await expect(missingE2EESenderKeyId(clientWithKeys(6143971), own)).resolves.toBe(6144923);
    await expect(missingE2EESenderKeyId(clientWithKeys(6144923), own)).resolves.toBeUndefined();
    // Incoming messages belong to the receiver-key check, not this one.
    await expect(missingE2EESenderKeyId(clientWithKeys(), e2eeMessage(6136058))).resolves.toBeUndefined();
  });
});

describe("LineJsAdapter E2EE key storage", () => {
  test("reads JSON-string key records and rejects malformed records", () => {
    const key = { keyId: 7, privKey: "private", pubKey: "public" };

    expect(parseE2EEKeyData(JSON.stringify(key))).toEqual(key);
    expect(parseE2EEKeyData(key)).toEqual(key);
    expect(parseE2EEKeyData("not-json")).toBeNull();
    expect(parseE2EEKeyData("[]")).toBeNull();
  });
});


describe("LineJsAdapter fallback polling", () => {
  test("creates one stateful LINEJS Polling instance for talk and square fallback cycles", () => {
    let created = 0;
    const calls: string[] = [];
    const polling = {
      _listenTalkEvents: (options: unknown) => { calls.push(`talk:${String(Boolean(options))}`); return {} as AsyncIterable<unknown>; },
      _listenSquareEvents: (options: unknown) => { calls.push(`square:${String(Boolean(options))}`); return {} as AsyncIterable<unknown>; },
    };
    const client = {
      base: {
        square: { fetchMyEvents: async () => ({ events: [], syncToken: "sync" }) },
        createPolling: () => { created += 1; return polling; },
      },
    } as any;

    const session = createPollingSession(client);
    session.talk({ pollingInterval: 1000 });
    session.square({ pollingInterval: 1000 });
    session.talk({ pollingInterval: 250 });

    expect(created).toBe(1);
    expect(calls).toEqual(["talk:true", "talk:true"]);
  });

  test("drains Square continuation pages before releasing the shared PUSH cursor", async () => {
    const requests: Array<Record<string, unknown>> = [];
    const events: string[] = [];
    let releasePush!: () => void;
    const pushStarted = new Promise<void>((resolve) => { releasePush = resolve; });
    let pushFinished = false;
    const pollingState = { sync: { square: "initial-sync", talk: {} }, _listenTalkEvents: () => ({}) };
    const client = {
      base: {
        square: {
          fetchMyEvents: async (request: Record<string, unknown>) => {
            requests.push(request);
            if (request.subscriptionId) {
              pushFinished = true;
              return { events: [], syncToken: "push-sync" };
            }
            if (!request.continuationToken) {
              releasePush();
              return { events: [{ id: "page-1" }], syncToken: "page-sync", continuationToken: "next-page" };
            }
            return { events: [{ id: "page-2" }], syncToken: "final-sync" };
          },
        },
        createPolling: () => pollingState,
      },
    } as any;

    const session = createPollingSession(client);
    const controller = new AbortController();
    const iterator = session.square({ signal: controller.signal, pollingInterval: 60_000 })[Symbol.asyncIterator]();
    const first = await iterator.next();
    events.push(first.value.id);

    const pushRequest = client.base.square.fetchMyEvents({ subscriptionId: 7, syncToken: "ignored" });
    await pushStarted;
    const second = await iterator.next();
    events.push(second.value.id);
    controller.abort();
    const finished = await iterator.next();
    expect(finished.done).toBe(true);
    await pushRequest;

    expect(events).toEqual(["page-1", "page-2"]);
    expect(requests.slice(0, 2)).toEqual([
      { syncToken: "initial-sync", continuationToken: undefined, limit: 100 },
      { syncToken: "page-sync", continuationToken: "next-page", limit: 100 },
    ]);
    expect(pushFinished).toBe(true);
    expect(pollingState.sync.square).toBe("final-sync");
  });

  test("serializes the complete PUSH response so it snapshots the committed REST cursor", async () => {
    const pollingState = { sync: { square: "initial-sync", talk: {} }, _listenTalkEvents: () => ({}) };
    const requests: Array<Record<string, unknown>> = [];
    const client = {
      base: {
        push: {
          onPushResponse: async () => {
            const syncToken = pollingState.sync.square;
            await client.base.square.fetchMyEvents({ subscriptionId: 7, syncToken });
            pollingState.sync.square = "push-committed";
          },
        },
        square: {
          fetchMyEvents: async (request: Record<string, unknown>) => {
            requests.push(request);
            if (request.subscriptionId) return { events: [], syncToken: "push-response-sync" };
            if (!request.continuationToken) {
              return { events: [{ id: "page-1" }], syncToken: "page-sync", continuationToken: "next-page" };
            }
            return { events: [{ id: "page-2" }], syncToken: "final-sync" };
          },
        },
        createPolling: () => pollingState,
      },
    } as any;

    const session = createPollingSession(client);
    const controller = new AbortController();
    const iterator = session.square({ signal: controller.signal, pollingInterval: 60_000 })[Symbol.asyncIterator]();
    expect((await iterator.next()).value.id).toBe("page-1");

    const pushResponse = client.base.push.onPushResponse({});
    await Promise.resolve();
    expect(requests.some((request) => request.subscriptionId === 7)).toBe(false);

    expect((await iterator.next()).value.id).toBe("page-2");
    controller.abort();
    expect((await iterator.next()).done).toBe(true);
    await pushResponse;

    expect(requests.find((request) => request.subscriptionId === 7)).toEqual({
      subscriptionId: 7,
      syncToken: "final-sync",
    });
    expect(pollingState.sync.square).toBe("push-committed");
  });

  test("keeps REST out until PUSH has committed its cursor after fetch", async () => {
    const pollingState = { sync: { square: "before-push", talk: {} }, _listenTalkEvents: () => ({}) };
    const requests: Array<Record<string, unknown>> = [];
    let finishFetch!: () => void;
    const fetchGate = new Promise<void>((resolve) => { finishFetch = resolve; });
    let pushFetchStarted!: () => void;
    const started = new Promise<void>((resolve) => { pushFetchStarted = resolve; });
    const client = {
      base: {
        push: {
          onPushResponse: async () => {
            const cursor = pollingState.sync.square;
            await client.base.square.fetchMyEvents({ subscriptionId: 9, syncToken: cursor });
            pollingState.sync.square = "after-push-commit";
          },
        },
        square: {
          fetchMyEvents: async (request: Record<string, unknown>) => {
            requests.push(request);
            if (request.subscriptionId) {
              pushFetchStarted();
              await fetchGate;
              return { events: [], syncToken: "push-result" };
            }
            return { events: [{ id: "rest-event" }], syncToken: "rest-result" };
          },
        },
        createPolling: () => pollingState,
      },
    } as any;

    const session = createPollingSession(client);
    const pushResponse = client.base.push.onPushResponse({});
    await started;
    const controller = new AbortController();
    const iterator = session.square({ signal: controller.signal, pollingInterval: 60_000 })[Symbol.asyncIterator]();
    await Promise.resolve();
    expect(requests.filter((request) => !request.subscriptionId)).toHaveLength(0);

    finishFetch();
    await pushResponse;
    expect(pollingState.sync.square).toBe("after-push-commit");
    expect((await iterator.next()).value.id).toBe("rest-event");
    expect(requests.find((request) => !request.subscriptionId)?.syncToken).toBe("after-push-commit");
    controller.abort();
    await iterator.next();
  });

  test("releases the shared cursor lock when a PUSH handler throws synchronously", async () => {
    const errors: unknown[] = [];
    let fetchCalls = 0;
    const client = {
      base: {
        push: {
          onPushResponse: () => {
            throw new Error("synchronous PUSH failure");
          },
        },
        square: {
          fetchMyEvents: async () => {
            fetchCalls++;
            return { events: [], syncToken: "rest-sync" };
          },
        },
        createPolling: () => ({
          sync: { square: "initial-sync", talk: {} },
          _listenTalkEvents: () => ({}),
        }),
        log: (_message: string, details: unknown) => errors.push(details),
      },
    } as any;

    createPollingSession(client);
    await client.base.push.onPushResponse({});

    const fetchResult = await Promise.race([
      client.base.square.fetchMyEvents({ syncToken: "initial-sync" }),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error("cursor lock was not released")), 250)),
    ]);

    expect(fetchResult.syncToken).toBe("rest-sync");
    expect(fetchCalls).toBe(1);
    expect(errors).toHaveLength(1);
  });

  test("serializes PUSH sign-on cursor updates behind an active Square pagination chain", async () => {
    const pollingState = { sync: { square: "initial-sync", talk: {} }, _listenTalkEvents: () => ({}) };
    const requests: Array<Record<string, unknown>> = [];
    let signOnFinished = false;
    const client = {
      base: {
        push: {
          onSignOnResponse: async () => {
            pollingState.sync.square = "push-sign-on-sync";
            signOnFinished = true;
          },
        },
        square: {
          fetchMyEvents: async (request: Record<string, unknown>) => {
            requests.push(request);
            if (!request.continuationToken) {
              return { events: [{ id: "page-1" }], syncToken: "page-sync", continuationToken: "next-page" };
            }
            return { events: [{ id: "page-2" }], syncToken: "final-sync" };
          },
        },
        createPolling: () => pollingState,
      },
    } as any;

    const session = createPollingSession(client);
    const controller = new AbortController();
    const iterator = session.square({ signal: controller.signal, pollingInterval: 60_000 })[Symbol.asyncIterator]();
    expect((await iterator.next()).value.id).toBe("page-1");

    const signOn = client.base.push.onSignOnResponse();
    await Promise.resolve();
    expect(signOnFinished).toBe(false);

    expect((await iterator.next()).value.id).toBe("page-2");
    controller.abort();
    expect((await iterator.next()).done).toBe(true);
    await signOn;

    expect(signOnFinished).toBe(true);
    expect(pollingState.sync.square).toBe("push-sign-on-sync");
    expect(requests).toHaveLength(2);
  });
});


describe("LineJsAdapter fallback polling", () => {
  test("creates one stateful LINEJS Polling instance for talk and square fallback cycles", () => {
    let created = 0;
    const calls: string[] = [];
    const polling = {
      _listenTalkEvents: (options: unknown) => { calls.push(`talk:${String(Boolean(options))}`); return {} as AsyncIterable<unknown>; },
      _listenSquareEvents: (options: unknown) => { calls.push(`square:${String(Boolean(options))}`); return {} as AsyncIterable<unknown>; },
    };
    const client = {
      base: {
        square: { fetchMyEvents: async () => ({ events: [], syncToken: "sync" }) },
        createPolling: () => { created += 1; return polling; },
      },
    } as any;

    const session = createPollingSession(client);
    session.talk({ pollingInterval: 1000 });
    session.square({ pollingInterval: 1000 });
    session.talk({ pollingInterval: 250 });

    expect(created).toBe(1);
    expect(calls).toEqual(["talk:true", "talk:true"]);
  });
});


describe("LineJsAdapter E2EE Talk media", () => {
  test("keeps media replies encrypted and attaches the relation to the final Talk message", async () => {
    const uploads: Array<Record<string, unknown>> = [];
    let sent: Record<string, unknown> | undefined;
    const privateKey = Buffer.alloc(32, 11);
    const publicKey = publicKeyFromX25519PrivateKey(privateKey);
    const verifyKeyPair = createRealE2EEKeyVerifier();
    const client = {
      base: {
        profile: { mid: "u-self" },
        e2ee: {
          getE2EESelfKeyData: async () => ({ keyId: 7, privKey: privateKey.toString("base64"), pubKey: publicKey.toString("base64") }),
          verifyE2EEKeyPair: verifyKeyPair,
          encryptByKeyMaterial: async () => ({ keyMaterial: Buffer.alloc(32, 1).toString("base64"), encryptedData: Buffer.from("encrypted") }),
          encryptE2EEMessage: async () => ["chunk-a", "chunk-b"],
        },
        obs: {
          uploadObjectForService: async (value: Record<string, unknown>) => {
            uploads.push(value);
            return { objId: "obj-e2ee" };
          },
        },
        talk: {
          getE2EEPublicKeys: async () => [{ keyId: 7, keyData: publicKey.toString("base64") }],
          sendMessage: async (value: Record<string, unknown>) => { sent = value; return { id: "631457091218833700" }; },
        },
      },
    } as any;

    const result = await sendTalkMediaE2EE(client, {
      to: "u-peer",
      oType: "video",
      data: new Blob(["video"], { type: "video/mp4" }),
      filename: "clip.mp4",
      durationMs: 1234.6,
      relatedMessageId: "631457091218833634",
    });

    expect(result).toEqual({ id: "631457091218833700" });
    expect(uploads).toHaveLength(2);
    expect(String(uploads[0]?.obsPath)).toContain("talk/emv/reqid-");
    expect(uploads[1]?.obsPath).toBe("talk/emv/obj-e2ee__ud-preview");
    expect(sent).toMatchObject({
      to: "u-peer",
      contentType: 2,
      relatedMessageId: "631457091218833634",
      chunks: ["chunk-a", "chunk-b"],
      contentMetadata: {
        SID: "emv",
        OID: "obj-e2ee",
        e2eeVersion: "2",
        DURATION: "1235",
      },
    });
  });

  test("a media forward sends FORWARD instead of REPLY", async () => {
    const calls: Array<{ method: string; fields: any }> = [];
    const privateKey = Buffer.alloc(32, 12);
    const publicKey = publicKeyFromX25519PrivateKey(privateKey);
    const verifyKeyPair = createRealE2EEKeyVerifier();
    const client = {
      base: {
        profile: { mid: "u-self" },
        getReqseq: async () => 12,
        request: { request: async (fields: any, method: string) => { calls.push({ method, fields }); return { id: "srv-msg" }; } },
        e2ee: {
          getE2EESelfKeyData: async () => ({ keyId: 7, privKey: privateKey.toString("base64"), pubKey: publicKey.toString("base64") }),
          verifyE2EEKeyPair: verifyKeyPair,
          encryptByKeyMaterial: async () => ({ keyMaterial: Buffer.alloc(32, 1).toString("base64"), encryptedData: Buffer.from("encrypted") }),
          encryptE2EEMessage: async () => ["chunk-a"],
        },
        obs: { uploadObjectForService: async () => ({ objId: "obj-e2ee" }) },
        talk: {
          protocolType: "TALK",
          requestPath: "/S4",
          getE2EEPublicKeys: async () => [{ keyId: 7, keyData: publicKey.toString("base64") }],
          sendMessage: async () => { throw new Error("media forwards must not use the REPLY-rewriting sender"); },
        },
      },
    } as any;

    function findValue(fields: any, id: number): any {
      if (!Array.isArray(fields)) return undefined;
      for (const entry of fields) {
        if (!Array.isArray(entry)) continue;
        if (entry[1] === id) return entry[2];
        const nested = findValue(entry[2], id);
        if (nested !== undefined) return nested;
      }
      return undefined;
    }

    await sendTalkMediaE2EE(client, {
      to: "u-peer",
      oType: "image",
      data: new Blob(["image"], { type: "image/jpeg" }),
      filename: "a.jpg",
      relation: { relatedMessageId: "srv-1", relatedMessageServiceCode: "TALK" },
    });

    expect(calls[0].method).toBe("sendMessage");
    const message = findValue(calls[0].fields, 2);
    expect(findValue(message, 22)).toBe(0);
    expect(findValue(message, 21)).toBe("srv-1");
  });

  test("round-trips an uploaded file through two real LINEJS E2EE clients offline", async () => {
    const alicePrivateKey = Buffer.alloc(32, 41);
    const alicePublicKey = publicKeyFromX25519PrivateKey(alicePrivateKey);
    const bobPrivateKey = Buffer.alloc(32, 42);
    const bobPublicKey = publicKeyFromX25519PrivateKey(bobPrivateKey);
    const aliceBase = new BaseClient({ device: "ANDROID" });
    const bobBase = new BaseClient({ device: "ANDROID" });
    aliceBase.profile = { mid: "u-alice" } as any;
    bobBase.profile = { mid: "u-bob" } as any;
    aliceBase.getToType = () => 0;
    aliceBase.e2ee.getE2EESelfKeyData = async () => ({
      keyId: 41, privKey: alicePrivateKey.toString("base64"), pubKey: alicePublicKey.toString("base64"),
    });
    aliceBase.talk.negotiateE2EEPublicKey = async () => ({
      specVersion: 2, publicKey: { keyId: 42, keyData: bobPublicKey },
    }) as any;
    aliceBase.talk.getE2EEPublicKeys = async () => [{ keyId: 41, keyData: alicePublicKey }] as any;

    let uploadedCiphertext: Blob | undefined;
    let sentMessage: Record<string, unknown> | undefined;
    aliceBase.obs.uploadObjectForService = async (options: any) => {
      uploadedCiphertext = options.data;
      return { objId: "offline-e2ee-object", objHash: "offline-hash", headers: new Headers() };
    };
    aliceBase.talk.sendMessage = async (message: any) => {
      sentMessage = message;
      return { id: "offline-e2ee-message" } as any;
    };

    bobBase.e2ee.getE2EESelfKeyDataByKeyId = async () => ({
      keyId: 42, privKey: bobPrivateKey.toString("base64"), pubKey: bobPublicKey.toString("base64"),
    });
    bobBase.e2ee.getE2EELocalPublicKey = async () => alicePublicKey;

    const original = Buffer.from("Liney E2EE file round-trip — receiver must read these exact bytes.", "utf8");
    const sendResult = await sendTalkMediaE2EE({ base: aliceBase } as any, {
      to: "u-bob",
      oType: "file",
      data: new Blob([original], { type: "text/plain" }),
      filename: "round-trip.txt",
    });

    expect(sendResult).toEqual({ id: "offline-e2ee-message" });
    expect(uploadedCiphertext).toBeInstanceOf(Blob);
    expect(sentMessage).toMatchObject({
      to: "u-bob", contentType: 14, e2ee: true,
      contentMetadata: { SID: "emf", OID: "offline-e2ee-object", e2eeVersion: "2" },
    });

    const receivedMeta = await bobBase.e2ee.decryptE2EEDataMessage({
      id: "offline-e2ee-message", from: "u-alice", to: "u-bob", toType: "USER",
      contentType: 14, contentMetadata: { e2eeVersion: "2" },
      chunks: (sentMessage as any).chunks,
    } as any);
    expect(receivedMeta.fileName).toBe("round-trip.txt");
    expect(Buffer.from(receivedMeta.keyMaterial, "base64")).toHaveLength(32);

    const recovered = await bobBase.e2ee.decryptByKeyMaterial(
      Buffer.from(await uploadedCiphertext!.arrayBuffer()),
      receivedMeta.keyMaterial,
    );
    expect(recovered).toEqual(original);
  });

  test("accepts LINE's registered sender key returned as a raw binary string", async () => {
    const privateKey = Buffer.alloc(32, 14);
    const publicKey = publicKeyFromX25519PrivateKey(privateKey);
    const verifyKeyPair = createRealE2EEKeyVerifier();
    let uploadCalls = 0;
    const client = {
      base: {
        profile: { mid: "u-self" },
        e2ee: {
          getE2EESelfKeyData: async () => ({ keyId: 8, privKey: privateKey.toString("base64"), pubKey: publicKey.toString("base64") }),
          verifyE2EEKeyPair: verifyKeyPair,
          encryptByKeyMaterial: async () => ({ keyMaterial: Buffer.alloc(32, 1).toString("base64"), encryptedData: Buffer.from("encrypted") }),
          encryptE2EEMessage: async () => ["chunk-a"],
        },
        obs: {
          uploadObjectForService: async () => { uploadCalls += 1; return { objId: "obj-e2ee" }; },
        },
        talk: {
          getE2EEPublicKeys: async () => [{ keyId: 8, keyData: publicKey.toString("latin1") }],
          sendMessage: async () => ({ id: "server-message-2" }),
        },
      },
    } as any;

    await expect(sendTalkMediaE2EE(client, {
      to: "u-peer",
      oType: "file",
      data: new Blob(["safe file"]),
      filename: "safe.txt",
    })).resolves.toEqual({ id: "server-message-2" });
    expect(uploadCalls).toBe(1);
  });

  test("stops before upload when the active sender key differs from LINE's registered key", async () => {
    const uploads: Array<Record<string, unknown>> = [];
    let encryptionCalls = 0;
    const privateKey = Buffer.alloc(32, 21);
    const localPublicKey = publicKeyFromX25519PrivateKey(privateKey);
    const registeredPublicKey = publicKeyFromX25519PrivateKey(Buffer.alloc(32, 22));
    const verifyKeyPair = createRealE2EEKeyVerifier();
    const client = {
      base: {
        profile: { mid: "u-self" },
        e2ee: {
          getE2EESelfKeyData: async () => ({ keyId: 7, privKey: privateKey.toString("base64"), pubKey: localPublicKey.toString("base64") }),
          verifyE2EEKeyPair: verifyKeyPair,
          encryptByKeyMaterial: async () => { encryptionCalls += 1; return { keyMaterial: "", encryptedData: Buffer.from("encrypted") }; },
          encryptE2EEMessage: async () => ["chunk-a"],
        },
        obs: {
          uploadObjectForService: async (value: Record<string, unknown>) => { uploads.push(value); return { objId: "obj-e2ee" }; },
        },
        talk: {
          getE2EEPublicKeys: async () => [{ keyId: 7, keyData: registeredPublicKey }],
          sendMessage: async () => ({ id: "should-not-send" }),
        },
      },
    } as any;

    await expect(sendTalkMediaE2EE(client, {
      to: "u-peer",
      oType: "file",
      data: new Blob(["secret file"]),
      filename: "secret.txt",
    })).rejects.toThrow("does not match LINE's registered public key");

    expect(encryptionCalls).toBe(0);
    expect(uploads).toHaveLength(0);
  });

  test("stops before upload when the stored private key does not derive the stored public key", async () => {
    const privateKey = Buffer.alloc(32, 31);
    const wrongPublicKey = publicKeyFromX25519PrivateKey(Buffer.alloc(32, 32));
    const verifyKeyPair = createRealE2EEKeyVerifier();
    let uploadCalls = 0;
    const client = {
      base: {
        profile: { mid: "u-self" },
        e2ee: {
          getE2EESelfKeyData: async () => ({ keyId: 9, privKey: privateKey.toString("base64"), pubKey: wrongPublicKey.toString("base64") }),
          verifyE2EEKeyPair: verifyKeyPair,
          encryptByKeyMaterial: async () => ({ keyMaterial: "", encryptedData: Buffer.from("encrypted") }),
          encryptE2EEMessage: async () => ["chunk-a"],
        },
        obs: {
          uploadObjectForService: async () => { uploadCalls += 1; return { objId: "must-not-upload" }; },
        },
        talk: {
          getE2EEPublicKeys: async () => [{ keyId: 9, keyData: wrongPublicKey }],
          sendMessage: async () => ({ id: "must-not-send" }),
        },
      },
    } as any;

    await expect(sendTalkMediaE2EE(client, {
      to: "u-peer",
      oType: "file",
      data: new Blob(["secret file"]),
      filename: "secret.txt",
    })).rejects.toThrow("active LINE E2EE keypair is invalid");
    expect(uploadCalls).toBe(0);
  });
});

describe("LineJsAdapter Talk media plaintext fallback", () => {
  function retryPlainError(): Error {
    return Object.assign(
      new Error('Request internal failed, getLastE2EEPublicKeys(/S4) -> {"code":"E2EE_RETRY_PLAIN","reason":"member settings off","parameterMap":{}}'),
      { data: { code: "E2EE_RETRY_PLAIN", reason: "member settings off", parameterMap: {} } },
    );
  }

  function fixValueIn(fields: any, id: number): any {
    if (!Array.isArray(fields)) return undefined;
    for (const entry of fields) {
      if (!Array.isArray(entry)) continue;
      if (entry[1] === id) return entry[2];
      const nested = fixValueIn(entry[2], id);
      if (nested !== undefined) return nested;
    }
    return undefined;
  }

  function createMediaClient(options: {
    encryptMessage?: () => Promise<string[]>;
    sendMessage?: (params: Record<string, unknown>) => Promise<unknown>;
  } = {}) {
    const privateKey = Buffer.alloc(32, 51);
    const publicKey = publicKeyFromX25519PrivateKey(privateKey);
    const verifyKeyPair = createRealE2EEKeyVerifier();
    const encryptedUploads: Array<Record<string, unknown>> = [];
    const plainUploads: Array<unknown[]> = [];
    const sent: Array<Record<string, unknown>> = [];
    const requests: Array<{ method: string; fields: any }> = [];
    const client = {
      base: {
        profile: { mid: "u-self" },
        getReqseq: async () => 12,
        e2ee: {
          getE2EESelfKeyData: async () => ({
            keyId: 7,
            privKey: privateKey.toString("base64"),
            pubKey: publicKey.toString("base64"),
          }),
          verifyE2EEKeyPair: verifyKeyPair,
          encryptByKeyMaterial: async () => ({
            keyMaterial: Buffer.alloc(32, 1).toString("base64"),
            encryptedData: Buffer.from("encrypted"),
          }),
          encryptE2EEMessage: options.encryptMessage ?? (async () => ["chunk-a"]),
        },
        obs: {
          uploadObjectForService: async (value: Record<string, unknown>) => {
            encryptedUploads.push(value);
            return { objId: "encrypted-object" };
          },
          uploadObjTalk: async (...args: unknown[]) => {
            plainUploads.push(args);
            return { objId: "plain-object", objHash: "plain-hash" };
          },
        },
        request: {
          request: async (fields: any, method: string) => {
            requests.push({ method, fields });
            return { id: "plain-forward-message" };
          },
        },
        talk: {
          protocolType: "TALK",
          requestPath: "/S4",
          getE2EEPublicKeys: async () => [{ keyId: 7, keyData: publicKey.toString("base64") }],
          sendMessage: async (value: Record<string, unknown>) => {
            sent.push(value);
            return options.sendMessage ? options.sendMessage(value) : { id: "plain-media-message" };
          },
        },
      },
    } as any;
    return { client, encryptedUploads, plainUploads, sent, requests };
  }

  test("uploads plaintext Talk media when LINE answers E2EE_RETRY_PLAIN for the group", async () => {
    const media = createMediaClient({
      encryptMessage: async () => { throw retryPlainError(); },
    });

    const result = await sendTalkMediaE2EE(media.client, {
      to: "c-group-1",
      oType: "image",
      data: new Blob(["photo-bytes"], { type: "image/jpeg" }),
      filename: "photo.jpg",
    });

    expect(result).toEqual({ id: "plain-media-message" });
    expect(media.encryptedUploads).toHaveLength(0);
    expect(media.plainUploads).toHaveLength(1);
    expect(media.plainUploads[0]?.[0]).toBe("c-group-1");
    expect(media.plainUploads[0]?.[1]).toBe("image");
    expect(media.plainUploads[0]?.[2]).toBeInstanceOf(Blob);
    expect(media.plainUploads[0]?.[3]).toBe("plain-media-message");
    expect(media.plainUploads[0]?.[4]).toBe("photo.jpg");
    expect(media.sent).toEqual([
      expect.objectContaining({
        to: "c-group-1",
        contentType: "IMAGE",
        text: "",
        e2ee: false,
      }),
    ]);
  });

  test("keeps a media reply relation in the plaintext fallback", async () => {
    const media = createMediaClient({
      encryptMessage: async () => { throw retryPlainError(); },
    });

    await sendTalkMediaE2EE(media.client, {
      to: "c-group-1",
      oType: "image",
      data: new Blob(["photo-bytes"], { type: "image/jpeg" }),
      filename: "photo.jpg",
      relatedMessageId: "srv-parent",
    });

    expect(media.sent[0]).toMatchObject({
      to: "c-group-1",
      contentType: "IMAGE",
      text: "",
      relatedMessageId: "srv-parent",
      e2ee: false,
    });
    expect(media.plainUploads[0]?.[3]).toBe("plain-media-message");
  });

  test("keeps a media forward relation in the plaintext fallback", async () => {
    const media = createMediaClient({
      encryptMessage: async () => { throw retryPlainError(); },
    });

    await sendTalkMediaE2EE(media.client, {
      to: "c-group-1",
      oType: "image",
      data: new Blob(["photo-bytes"], { type: "image/jpeg" }),
      filename: "photo.jpg",
      relation: { relatedMessageId: "srv-origin", relatedMessageServiceCode: "TALK" },
    });

    expect(media.sent).toHaveLength(0);
    expect(media.requests).toHaveLength(1);
    expect(media.requests[0]?.method).toBe("sendMessage");
    const message = fixValueIn(media.requests[0]?.fields, 2);
    expect(fixValueIn(message, 15)).toBe(1);
    expect(fixValueIn(message, 21)).toBe("srv-origin");
    expect(fixValueIn(message, 22)).toBe(0);
    expect(media.plainUploads).toHaveLength(1);
    expect(media.plainUploads[0]?.[3]).toBe("plain-forward-message");
  });

  test("falls back when the encrypted media message itself is rejected with E2EE_RETRY_PLAIN", async () => {
    const media = createMediaClient({
      sendMessage: async (params) => {
        if (params.e2ee === true) throw retryPlainError();
        return { id: "plain-after-send-error" };
      },
    });

    const result = await sendTalkMediaE2EE(media.client, {
      to: "c-group-1",
      oType: "image",
      data: new Blob(["photo-bytes"], { type: "image/jpeg" }),
      filename: "photo.jpg",
    });

    expect(result).toEqual({ id: "plain-after-send-error" });
    expect(media.sent.map((item) => item.e2ee)).toEqual([true, false]);
    expect(media.plainUploads).toHaveLength(1);
    expect(media.plainUploads[0]?.[3]).toBe("plain-after-send-error");
  });
});

describe("LineJsAdapter E2EE text sender-key recovery", () => {
  test("never rotates a rejected sender key locally; the phone keychain must be imported", async () => {
    let registerCalls = 0;
    let sendCalls = 0;
    const client = {
      base: {
        profile: { mid: "u-self" },
        e2ee: {
          registerE2EEKeyPair: async () => {
            registerCalls += 1;
            return { keyId: 5, privKey: Buffer.alloc(32, 5), pubKey: Buffer.alloc(32, 6), e2eeVersion: 1 };
          },
        },
        talk: {
          sendMessage: async () => {
            sendCalls += 1;
            throw Object.assign(new Error("send rejected"), { data: { code: "E2EE_UPDATE_SENDER_KEY" } });
          },
        },
      },
    } as any;

    await expect(sendTalkMessage(client, { to: "u-peer", text: "hello" }))
      .rejects.toThrow(E2EE_KEYCHAIN_REFRESH_MESSAGE);

    // A local key the phone never sees would make the sent message unreadable
    // on the user's own phone. Nothing may be registered or retried.
    expect(registerCalls).toBe(0);
    expect(sendCalls).toBe(1);
  });

  test("switches to the newest registered key from the keychain and retries", async () => {
    let activeKey: Record<string, unknown> = { keyId: 5, privKey: Buffer.alloc(32, 5).toString("base64"), pubKey: Buffer.alloc(32, 6).toString("base64") };
    const newerKey = { keyId: 6144923, privKey: Buffer.alloc(32, 7).toString("base64"), pubKey: Buffer.alloc(32, 8).toString("base64"), e2eeVersion: 1 };
    let saved: Record<string, unknown> | undefined;
    let sendCalls = 0;
    const client = {
      base: {
        profile: { mid: "u-self" },
        e2ee: {
          getE2EESelfKeyData: async () => activeKey,
          getE2EESelfKeyDataByKeyId: async (keyId: number) =>
            Number(keyId) === newerKey.keyId ? newerKey : Number(keyId) === 5 ? activeKey : undefined,
          saveE2EESelfKeyData: async (value: Record<string, unknown>) => {
            saved = value;
            activeKey = value;
          },
          verifyE2EEKeyPair: () => true,
          verifyStoredKeyAgainstServer: async (keyId: number) => Number(keyId) === newerKey.keyId,
        },
        talk: {
          getE2EEPublicKeys: async () => [{ keyId: 5 }, { keyId: newerKey.keyId }],
          sendMessage: async () => {
            sendCalls += 1;
            if (sendCalls === 1) throw Object.assign(new Error("send rejected"), { data: { code: "E2EE_UPDATE_SENDER_KEY" } });
            return { id: "server-message-1" };
          },
        },
      },
    } as any;

    await expect(sendTalkMessage(client, { to: "u-peer", text: "hello" })).resolves.toEqual({ id: "server-message-1" });

    // No new key was registered: this is a key the phone already shared.
    expect(saved).toMatchObject({ keyId: newerKey.keyId, privKey: newerKey.privKey });
    expect(sendCalls).toBe(2);
  });

  test("leaves non-E2EE metadata failures untouched", async () => {
    const client = {
      base: {
        profile: { mid: "u-self" },
        talk: {
          sendMessage: async () => {
            throw Object.assign(new Error("send rejected"), { data: { code: "E2EE_UPDATE_SENDER_KEY" } });
          },
        },
      },
    } as any;

    await expect(sendTalkMessage(client, { to: "u-peer", e2ee: false })).rejects.toThrow("send rejected");
  });
});


describe("LineJsAdapter reply relations", () => {
  test("only treats REPLY relations as quoted replies", () => {
    expect(replyTargetMessageId({ relatedMessageId: "631457091218833634", messageRelationType: 3 })).toBe("631457091218833634");
    expect(replyTargetMessageId({ message: { relatedMessageId: "square-1", messageRelationType: "REPLY" } })).toBe("square-1");
    expect(replyTargetMessageId({ relatedMessageId: "forwarded", messageRelationType: 0 })).toBeUndefined();
    expect(replyTargetMessageId({ relatedMessageId: "automatic", messageRelationType: "AUTO_REPLY" })).toBeUndefined();
    expect(replyTargetMessageId({ relatedMessageId: "legacy-without-type" })).toBeUndefined();
  });
});

describe("LineJsAdapter message edit state", () => {
  test("recognizes edit markers from live operations and fetched history", () => {
    expect(talkMessageEditState({ raw: { contentMetadata: { EDITED: "true", UPDATED_TIME: "1789230000123" } } })).toEqual({
      edited: true,
      updatedTime: 1789230000123,
    });
    expect(talkMessageEditState({ contentMetadata: { UPDATED_TIME: "1789230000456" } })).toEqual({
      edited: true,
      updatedTime: 1789230000456,
    });
    expect(talkMessageEditState({ contentMetadata: {} })).toEqual({ edited: false });
  });
});

describe("LineJsAdapter Talk read receipt", () => {
  test("uses a real reqSeq and preserves the full decimal message id", async () => {
    let request: unknown;
    const client = {
      base: {
        getReqseq: async () => 47,
        talk: {
          sendChatChecked: async (value: unknown) => { request = value; },
        },
      },
    } as any;

    await markTalkMessageRead(client, "c-room", "631457091218833634");
    expect(request).toEqual({
      chatMid: "c-room",
      lastMessageId: "631457091218833634",
      seq: 47,
    });
  });

  test("rejects optimistic ids before they reach Talk", async () => {
    const client = { base: { getReqseq: async () => 1, talk: { sendChatChecked: async () => undefined } } } as any;
    await expect(markTalkMessageRead(client, "u-peer", "local:123")).rejects.toThrow("not available yet");
  });
});

describe("LineJsAdapter read ranges", () => {
  test("normalizes LINEJS 3.4.2 raw `th` range entries without rounding message ids", () => {
    const normalized = normalizeTalkMessageReadRanges([{
      chatId: "c-room",
      ranges: {
        "u-a": {
          0: { 1: 631457091218833634n, 2: 631457091218833700n, 3: 1789209060138n, 4: 1789209069999n },
        },
        "u-b": [{ startMessageId: 631457091218833620n, endMessageId: 631457091218833650n, startTime: 10n, endTime: 20n }],
      },
    }]);

    expect(normalized).toEqual([{
      chatId: "c-room",
      ranges: {
        "u-a": [{
          startMessageId: "631457091218833634",
          endMessageId: "631457091218833700",
          startTime: 1789209060138,
          endTime: 1789209069999,
        }],
        "u-b": [{
          startMessageId: "631457091218833620",
          endMessageId: "631457091218833650",
          startTime: 10,
          endTime: 20,
        }],
      },
    }]);
  });

  test("deduplicates chats and calls getMessageReadRange with INTERNAL sync reason", async () => {
    let request: unknown;
    const client = {
      base: {
        talk: {
          getMessageReadRange: async (value: unknown) => {
            request = value;
            return [{ chatId: "u-peer", ranges: {} }];
          },
        },
      },
    } as any;

    await expect(getTalkMessageReadRanges(client, ["u-peer", "", "u-peer"])).resolves.toEqual([{ chatId: "u-peer", ranges: {} }]);
    expect(request).toEqual({ chatIds: ["u-peer"], syncReason: "INTERNAL" });
  });
});


describe("LINEJS compatibility floor", () => {
  test("tracks package.json and keeps the required upstream fixes", () => {
    const packageJson = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8"));
    const spec = String(packageJson.dependencies?.["@evex/linejs"] ?? "");
    const pinned = spec.match(/@jsr\/evex__linejs@(?:\^|~)?(\d+\.\d+\.\d+)/)?.[1];
    expect(pinned).toBe(LINEJS_VERSION);

    const [major, minor, patch] = LINEJS_VERSION.split(".").map(Number);
    expect(major > 3 || (major === 3 && (minor > 1 || (minor === 1 && patch >= 7)))).toBe(true);
  });

  test("keeps PLANET reply transaction correlation for T103 compatibility", () => {
    // The 3.4.2 local patch was absorbed upstream: 3.5.0 ships the same
    // PLANET reply correlation, so no patchedDependencies entry is needed.
    // This test pins the fix markers in the installed dependency instead.
    const packageJson = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8"));
    expect(packageJson.patchedDependencies?.["@jsr/evex__linejs@3.4.2"]).toBeUndefined();
    const transport = readFileSync(
      new URL("../../node_modules/@evex/linejs/client/features/call/planet/transport.js", import.meta.url),
      "utf8",
    );
    expect(transport).toContain("replyTo: request.message.hdr");
    expect(transport).toContain("#planetReplyHdr(msgId, request)");
    expect(transport).toContain("tranSeq: request.tranSeq");
    expect(transport).toContain("sessId: request.sessId?.length ? request.sessId : this.#sessId");

    const callModule = readFileSync(
      new URL("../../node_modules/@evex/linejs/client/features/call/mod.js", import.meta.url),
      "utf8",
    );
    expect(callModule).toContain("async answerIncoming(event, opts)");
    expect(callModule).toContain("verifyIncomingDetailed");
    expect(callModule).toContain("acceptIncomingDetailed");
  });
});

describe("LineJsAdapter own profile update validation", () => {
  test("forwards only supported fields and preserves boolean types", async () => {
    let received: unknown;
    const client = { updateMyProfile: async (update: unknown) => { received = update; } } as any;
    await updateOwnProfile(client, { displayName: "Liney", allowSearchByUserid: false, notSupported: "secret" });
    expect(received).toEqual({ displayName: "Liney", allowSearchByUserid: false });
  });
  test("rejects mismatched types and missing changes", async () => {
    const client = { updateMyProfile: async () => { throw new Error("should not be called"); } } as any;
    expect(() => updateOwnProfile(client, { allowSearchByEmail: "false" })).toThrow("Invalid profile field");
    expect(() => updateOwnProfile(client, {})).toThrow("No supported profile fields");
  });
});

describe("LineJsAdapter group metadata recovery", () => {
  test("uses one bounded getChats request without member enumeration", async () => {
    const requests: unknown[] = [];
    const client = {
      base: {
        talk: {
          getChats: async (options: unknown) => {
            requests.push(options);
            return { chats: [
              { chatMid: "c111", chatName: "กลุ่มทดสอบ", picturePath: "picture-hash" },
              { chatMid: "c222", chatName: "", picturePath: "" },
            ] };
          },
        },
      },
    } as never;
    const results = await getChatMetadataBatch(client, ["c111", "c222"]);
    expect(requests).toEqual([{ chatMids: ["c111", "c222"], withInvitees: false, withMembers: false }]);
    expect(results[0]).toEqual({
      mid: "c111", name: "กลุ่มทดสอบ", raw: { chatMid: "c111", chatName: "กลุ่มทดสอบ", picturePath: "picture-hash" },
    });
    expect(results[1].name).toBe("");
  });

  test("does not call LINE for empty group list", async () => {
    const result = await getChatMetadataBatch({} as never, []);
    expect(result).toEqual([]);
  });
});

// Regression: engine imports the LineJsAdapter facade, not named exports.
// All public methods used by engine/main.ts must be reachable via that facade.
// `observePushHeartbeat` shipped without being added here, so every PUSH
// supervision cycle threw before it could report a connection.
describe("LineJsAdapter public facade contract", () => {
  test("exposes every helper engine/main.ts calls", () => {
    const source = readFileSync(new URL("../main.ts", import.meta.url), "utf8");
    const used = new Set(
      [...source.matchAll(/LineJsAdapter\.([A-Za-z0-9_]+)/g)].map((match) => match[1]),
    );
    const missing = [...used].filter((name) => (LineJsAdapter as Record<string, unknown>)[name] === undefined);
    expect(missing).toEqual([]);
  });
});

describe("forwarded message detection", () => {
  test("forwarded messages are detected from either wire shape", () => {
    expect(LineJsAdapter.isForwardedMessage({ relatedMessageId: "1", messageRelationType: "FORWARD" })).toBe(true);
    expect(LineJsAdapter.isForwardedMessage({ relatedMessageId: "1", messageRelationType: 0 })).toBe(true);
    expect(LineJsAdapter.isForwardedMessage({ relatedMessageId: "1", messageRelationType: "REPLY" })).toBe(false);
    expect(LineJsAdapter.isForwardedMessage({ contentMetadata: { message_relation_type_code: "forward" } })).toBe(true);
    expect(LineJsAdapter.isForwardedMessage({ relatedMessageId: "1" })).toBe(false);
    expect(LineJsAdapter.isForwardedMessage(undefined)).toBe(false);
  });
});

describe("forward sends", () => {
  function captureClient(calls: Array<{ method: string; fields: any }>) {
    const record = (method: string) => async (fields: any) => { calls.push({ method, fields }); return { ok: true }; };
    return {
      base: {
        getReqseq: async () => 12,
        request: { request: record("sendMessage") },
        talk: { protocolType: "TALK", requestPath: "/S4" },
        square: { protocolType: "SQUARE", requestPath: "/SQ1" },
        e2ee: { encryptE2EEMessage: async () => ["chunk-a"] },
      },
    } as any;
  }

  /** LINEJS thrift arguments are nested [type, fieldId, value] triples. */
  function findValue(fields: any, id: number): any {
    if (!Array.isArray(fields)) return undefined;
    for (const entry of fields) {
      if (!Array.isArray(entry)) continue;
      if (entry[1] === id) return entry[2];
      const nested = findValue(entry[2], id);
      if (nested !== undefined) return nested;
    }
    return undefined;
  }

  test("talk forward sends FORWARD with the source service", async () => {
    const calls: Array<{ method: string; fields: any }> = [];
    await sendTalkForward(captureClient(calls), {
      to: "u1", text: "hi", contentType: 0, relatedMessageId: "srv-1",
      relatedMessageServiceCode: "TALK", e2ee: false,
    });
    expect(calls[0].method).toBe("sendMessage");
    const message = findValue(calls[0].fields, 2);
    expect(findValue(message, 22)).toBe(0);
    expect(findValue(message, 21)).toBe("srv-1");
    expect(findValue(message, 24)).toBe(1);
  });

  test("square forward uses the square request path and keeps the source service", async () => {
    const calls: Array<{ method: string; fields: any }> = [];
    await sendSquareForward(captureClient(calls), {
      squareChatMid: "c1", text: "hi", contentType: 0, relatedMessageId: "srv-1", relatedMessageServiceCode: "TALK",
    });
    expect(calls[0].method).toBe("sendMessage");
    expect(findValue(calls[0].fields, 22)).toBe(0);
    expect(findValue(calls[0].fields, 24)).toBe(1);
  });

  test("an E2EE forward carries chunks and E2EE metadata", async () => {
    const calls: Array<{ method: string; fields: any }> = [];
    await sendTalkForward(captureClient(calls), {
      to: "u1", text: "hi", contentType: 0, relatedMessageId: "srv-1", relatedMessageServiceCode: "TALK", e2ee: true,
    });
    const message = findValue(calls[0].fields, 2);
    // The writer tags each chunk with its binary type marker.
    expect(JSON.stringify(findValue(message, 20))).toContain("chunk-a");
    expect(JSON.stringify(message)).toContain("e2eeMark");
  });
});

describe("forward E2EE body", () => {
  test("an E2EE forward never carries plaintext text next to its chunks", async () => {
    const calls: Array<{ method: string; fields: any }> = [];
    const record = (method: string) => async (fields: any) => { calls.push({ method, fields }); return { ok: true }; };
    const client = {
      base: {
        getReqseq: async () => 12,
        request: { request: record("sendMessage") },
        talk: { protocolType: "TALK", requestPath: "/S4" },
        e2ee: { encryptE2EEMessage: async () => ["chunk-a"] },
      },
    } as any;

    function findValue(fields: any, id: number): any {
      if (!Array.isArray(fields)) return undefined;
      for (const entry of fields) {
        if (!Array.isArray(entry)) continue;
        if (entry[1] === id) return entry[2];
        const nested = findValue(entry[2], id);
        if (nested !== undefined) return nested;
      }
      return undefined;
    }

    await sendTalkForward(client, {
      to: "u1", text: "secret", contentType: 0, relatedMessageId: "srv-1",
      relatedMessageServiceCode: "TALK", e2ee: true,
    });
    const message = findValue(calls[0].fields, 2);
    expect(findValue(message, 10)).toBeUndefined();
    expect(JSON.stringify(message)).not.toContain("secret");
    expect(JSON.stringify(findValue(message, 20))).toContain("chunk-a");
  });
});

describe("isMissingE2EEKeyError", () => {
  test("recognises LINEJS's missing group-key TypeError", () => {
    // V8 (Electron's Worker) wording; Bun words the same failure differently.
    const error = new TypeError("Cannot read properties of undefined (reading 'privKey')");
    expect(isMissingE2EEKeyError(error)).toBe(true);
    expect(isMissingE2EEKeyError(new Error("E2EE Key has not been saved"))).toBe(true);
  });

  test("ignores unrelated failures", () => {
    expect(isMissingE2EEKeyError(new TypeError("Cannot read properties of undefined (reading 'foo')"))).toBe(false);
    expect(isMissingE2EEKeyError(new Error("unable to authenticate data"))).toBe(false);
    expect(isMissingE2EEKeyError("reading 'privKey'")).toBe(false);
  });
});
