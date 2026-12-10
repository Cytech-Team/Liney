import { describe, expect, test } from "bun:test";
import { requireTalkGroupMid, requireTalkChatMid, requireFriendMid, renameGroup, inviteGroupFriends, leaveGroup, leaveSquareChat, renameFriend, setFriendFavorite, setFriendMuted, setFriendHidden, removeFriend } from "./social";

const chatId = `c${"a".repeat(32)}`;
const mid = `u${"b".repeat(32)}`;

function fakeClient() {
  const calls: Array<{ method: string; args: unknown }> = [];
  const client = {
    base: {
      getReqseq: async () => {
        calls.push({ method: "getReqseq", args: null });
        return 42;
      },
      talk: {
        updateContactSetting: async (value: unknown) => {
          calls.push({ method: "updateContactSetting", args: value });
        },
        deleteSelfFromChat: async (value: unknown) => {
          calls.push({ method: "deleteSelfFromChat", args: value });
        },
      },
      square: {
        getSquareChat: async (value: unknown) => {
          calls.push({ method: "getSquareChat", args: value });
          return { squareChatMember: { revision: 7 } };
        },
        leaveSquareChat: async (value: unknown) => {
          calls.push({ method: "leaveSquareChat", args: value });
        },
      },
    },
    getChat: async (id: string) => {
      calls.push({ method: "getChat", args: id });
      return {
        updateName: async (value: unknown) => { calls.push({ method: "updateName", args: value }); },
        invite: async (value: unknown) => { calls.push({ method: "invite", args: value }); },
      };
    },
    getUser: async (id: string) => {
      calls.push({ method: "getUser", args: id });
      return {
        rename: async (v: unknown) => { calls.push({ method: "rename", args: v }); },
        setFavorite: async (v: unknown) => { calls.push({ method: "favorite", args: v }); },
        setNotificationDisabled: async (v: unknown) => { calls.push({ method: "mute", args: v }); },
      };
    },
  } as any;
  return { client, calls };
}

describe("LINE group and friend commands", () => {
  test("does not allow invalid group or friend mids", () => {
    expect(() => requireTalkGroupMid("../room")).toThrow();
    expect(() => requireTalkGroupMid(mid)).toThrow();
    expect(() => requireFriendMid(chatId)).toThrow();
    expect(requireTalkGroupMid(chatId)).toBe(chatId);
    expect(() => requireTalkChatMid(mid)).toThrow();
    expect(requireTalkChatMid(chatId)).toBe(chatId);
    expect(requireTalkChatMid(`r${"a".repeat(32)}`)).toBe(`r${"a".repeat(32)}`);
  });
  test("renames and invites real group via high-level LINEJS Chat", async () => {
    const { client, calls } = fakeClient();
    await renameGroup(client, chatId, " Team ");
    await inviteGroupFriends(client, chatId, [mid, mid]);
    expect(calls.map((entry) => entry.method)).toEqual(["getChat", "updateName", "getChat", "invite"]);
    expect(calls[1].args).toBe("Team");
    expect(calls[3].args).toEqual([mid]);
    await expect(inviteGroupFriends(client, chatId, [])).rejects.toThrow();
  });
  test("leaving a group uses reqSeq and accepts legacy rooms", async () => {
    const { client, calls } = fakeClient();
    await leaveGroup(client, chatId);
    const roomId = `r${"c".repeat(32)}`;
    await leaveGroup(client, roomId);
    expect(calls).toEqual([
      { method: "getReqseq", args: null },
      { method: "deleteSelfFromChat", args: { request: { chatMid: chatId, reqSeq: 42 } } },
      { method: "getReqseq", args: null },
      { method: "deleteSelfFromChat", args: { request: { chatMid: roomId, reqSeq: 42 } } },
    ]);
  });
  test("leaving an OpenChat reads the live member revision", async () => {
    const { client, calls } = fakeClient();
    const squareChatMid = `m${"d".repeat(32)}`;
    await leaveSquareChat(client, squareChatMid);
    expect(calls).toEqual([
      { method: "getSquareChat", args: { squareChatMid } },
      {
        method: "leaveSquareChat",
        args: { request: { squareChatMid, sayGoodbye: false, squareChatMemberRevision: 7 } },
      },
    ]);
  });
  test("re-reads the member revision once when LINE reports a revision mismatch", async () => {
    const { client, calls } = fakeClient();
    const squareChatMid = `m${"d".repeat(32)}`;
    let revision = 7;
    let leaveCalls = 0;
    client.base.square.getSquareChat = async (value: unknown) => {
      calls.push({ method: "getSquareChat", args: value });
      return { squareChatMember: { revision } };
    };
    client.base.square.leaveSquareChat = async (value: unknown) => {
      calls.push({ method: "leaveSquareChat", args: value });
      leaveCalls += 1;
      if (leaveCalls === 1) {
        throw new Error('leaveSquareChat(/S01) -> {"errorCode":"REVISION_MISMATCH"}');
      }
      revision = 9;
    };
    await expect(leaveSquareChat(client, squareChatMid)).resolves.toEqual({ left: true });
    expect(leaveCalls).toBe(2);
    expect(calls.filter((entry) => entry.method === "getSquareChat")).toHaveLength(2);
  });
  test("rejects an OpenChat member record without a revision", async () => {
    const { client } = fakeClient();
    client.base.square.getSquareChat = async () => ({ squareChatMember: {} });
    await expect(leaveSquareChat(client, `m${"d".repeat(32)}`)).rejects.toThrow("revision");
  });
  test("friend settings use updateContactSetting without a contact lookup", async () => {
    const { client, calls } = fakeClient();
    await renameFriend(client, mid, " Buddy ");
    await renameFriend(client, mid, null);
    await setFriendFavorite(client, mid, true);
    await setFriendMuted(client, mid, false);
    await setFriendHidden(client, mid, true);
    await removeFriend(client, mid);
    const writes = calls.filter((entry) => entry.method === "updateContactSetting").map((entry) => entry.args);
    expect(writes).toEqual([
      { reqSeq: 42, mid, flag: "CONTACT_SETTING_DISPLAY_NAME_OVERRIDE", value: "Buddy" },
      { reqSeq: 42, mid, flag: "CONTACT_SETTING_DISPLAY_NAME_OVERRIDE", value: "" },
      { reqSeq: 42, mid, flag: "CONTACT_SETTING_FAVORITE", value: "true" },
      { reqSeq: 42, mid, flag: "CONTACT_SETTING_NOTIFICATION_DISABLE", value: "false" },
      { reqSeq: 42, mid, flag: "CONTACT_SETTING_CONTACT_HIDE", value: "true" },
      { reqSeq: 42, mid, flag: "CONTACT_SETTING_DELETE", value: "true" },
    ]);
    expect(calls.some((entry) => entry.method === "getUser")).toBe(false);
    await expect(setFriendFavorite(client, mid, "true")).rejects.toThrow();
  });
});
