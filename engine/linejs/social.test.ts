import { describe, expect, test } from "bun:test";
import { requireTalkGroupMid, requireTalkChatMid, requireFriendMid, renameGroup, inviteGroupFriends, leaveGroup, leaveSquareChat, renameFriend, setFriendFavorite, setFriendMuted, setFriendHidden, removeFriend, setTalkChatHidden, setTalkChatMuted, blockFriend, unblockFriend, kickGroupMembers, issueGroupInviteLink, joinGroupByTicket, createChatAnnouncement, removeChatAnnouncement, listGroupMembers, listFriendRequests, followAccount, setChatBgm, issueLiffToken, listPendingGroupInvitations, birthdayBoardAction, readBirthdayBoard, readVoomFeed, unwrapRestResponse } from "./social";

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
        setChatHiddenStatus: async (value: unknown) => { calls.push({ method: "setChatHiddenStatus", args: value }); },
        getRecentMessagesV2: async (value: unknown) => { calls.push({ method: "getRecentMessagesV2", args: value }); return [{ id: "555", contentType: 0, text: "pin me" }]; },
        updateChat: async (value: unknown) => { calls.push({ method: "updateChat", args: value }); },
        blockContact: async (value: unknown) => { calls.push({ method: "blockContact", args: value }); },
        unblockContact: async (value: unknown) => { calls.push({ method: "unblockContact", args: value }); },
        deleteOtherFromChat: async (value: unknown) => { calls.push({ method: "deleteOtherFromChat", args: value }); },
        reissueChatTicket: async (value: unknown) => { calls.push({ method: "reissueChatTicket", args: value }); return { ticketId: "AbC123" }; },
        findChatByTicket: async (value: unknown) => { calls.push({ method: "findChatByTicket", args: value }); return { chat: { chatMid: `c${"e".repeat(32)}`, chatName: "G" } }; },
        acceptChatInvitationByTicket: async (value: unknown) => { calls.push({ method: "acceptChatInvitationByTicket", args: value }); },
        createChatRoomAnnouncement: async (value: unknown) => { calls.push({ method: "createChatRoomAnnouncement", args: value }); },
        removeChatRoomAnnouncement: async (value: unknown) => { calls.push({ method: "removeChatRoomAnnouncement", args: value }); },
        getChat: async (value: unknown) => { calls.push({ method: "getChat", args: value }); return { extra: { groupExtra: { creator: mid, memberMids: { [mid]: 1 }, inviteeMids: {}, preventedJoinByTicket: true } } }; },
        getFriendRequests: async (value: unknown) => { calls.push({ method: "getFriendRequests", args: value }); return [{ mid, displayName: "A", timestamp: 5 }]; },
        follow: async (value: unknown) => { calls.push({ method: "follow", args: value }); },
        unfollow: async (value: unknown) => { calls.push({ method: "unfollow", args: value }); },
        updateChatRoomBGM: async (value: unknown) => { calls.push({ method: "updateChatRoomBGM", args: value }); return { ok: true }; },
        getAllChatMids: async (value: unknown) => { calls.push({ method: "getAllChatMids", args: value }); return { invitedChatMids: [chatId] }; },
        getChats: async (value: unknown) => { calls.push({ method: "getChats", args: value }); return { chats: [{ chatMid: chatId, chatName: "Inv" }] }; },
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
  test("leaving a group LINE reports as empty counts as already left", async () => {
    const { client } = fakeClient();
    (client as any).base.talk.deleteSelfFromChat = async () => { throw new Error('deleteSelfFromChat(/S4) -> {"code":"EMPTY_GROUP","reason":"empty group"}'); };
    expect(await leaveGroup(client, chatId)).toEqual({ left: true, alreadyGone: true });
    (client as any).base.talk.deleteSelfFromChat = async () => { throw new Error("boom"); };
    await expect(leaveGroup(client, chatId)).rejects.toThrow("boom");
  });
  test("a failed leave counts as left only when LINE no longer lists the group", async () => {
    const { client } = fakeClient();
    const talk = (client as any).base.talk;
    talk.deleteSelfFromChat = async () => { throw new Error('{"code":"ILLEGAL_ARGUMENT"}'); };
    talk.getAllChatMids = async () => ({ memberChatMids: [], invitedChatMids: [] });
    expect(await leaveGroup(client, chatId)).toEqual({ left: true, alreadyGone: true });
    talk.getAllChatMids = async () => ({ memberChatMids: [chatId], invitedChatMids: [] });
    await expect(leaveGroup(client, chatId)).rejects.toThrow("ILLEGAL_ARGUMENT");
    talk.getAllChatMids = async () => ({});
    await expect(leaveGroup(client, chatId)).rejects.toThrow("ILLEGAL_ARGUMENT");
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
  test("talk-service features without a LINEJS wrapper build the right requests", async () => {
    const { client, calls } = fakeClient();
    const last = () => calls[calls.length - 1];
    await setTalkChatHidden(client, mid, true);
    expect(calls.find((c) => c.method === "setChatHiddenStatus")?.args)
      .toEqual({ setChatHiddenStatusRequest: { reqSeq: 42, chatMid: mid, lastMessageId: "555", hidden: true } });
    await setTalkChatMuted(client, chatId, true);
    expect(last().args).toEqual({ request: { reqSeq: 42, chat: { chatMid: chatId, notificationDisabled: true }, updatedAttribute: "NOTIFICATION_SETTING" } });
    await blockFriend(client, mid);
    expect(last().args).toEqual({ reqSeq: 42, id: mid });
    await unblockFriend(client, mid);
    expect(last().method).toBe("unblockContact");
    await kickGroupMembers(client, chatId, [mid, mid]);
    expect(last().args).toEqual({ request: { reqSeq: 42, chatMid: chatId, targetUserMids: [mid] } });
    await expect(kickGroupMembers(client, chatId, [])).rejects.toThrow();
    expect(await issueGroupInviteLink(client, chatId)).toEqual({ ticketId: "AbC123", url: "https://line.me/R/ti/g/AbC123" });
    const joined = await joinGroupByTicket(client, "https://line.me/R/ti/g/AbC123");
    expect(joined.chatId).toBe(`c${"e".repeat(32)}`);
    expect(last().args).toEqual({ request: { reqSeq: 42, chatMid: joined.chatId, ticketId: "AbC123" } });
    await createChatAnnouncement(client, chatId);
    expect((last().args as any).contents).toMatchObject({ text: "pin me", link: `line://nv/chatMsg?chatId=${chatId}&messageId=555` });
    await removeChatAnnouncement(client, chatId, "77");
    expect((last().args as any).announcementSeq).toBe(77);
    await expect(removeChatAnnouncement(client, chatId, "x")).rejects.toThrow();
  });
  test("members, friend requests, follow, BGM and LIFF wrappers", async () => {
    const { client, calls } = fakeClient();
    expect(await listGroupMembers(client, chatId)).toEqual({ creator: mid, members: [mid], invitees: [], inviteLinkEnabled: false });
    expect((await listFriendRequests(client, "OUTGOING"))[0]).toMatchObject({ mid, name: "A", direction: "OUTGOING" });
    await followAccount(client, mid, true);
    await followAccount(client, mid, false);
    expect(calls.filter((c) => c.method === "follow" || c.method === "unfollow")).toHaveLength(2);
    await setChatBgm(client, chatId, null);
    expect(calls[calls.length - 1].args).toEqual({ reqSeq: 42, chatRoomMid: chatId, chatRoomBGMInfo: "" });
    (client as any).liff = { getToken: async () => "tok" };
    expect(await issueLiffToken(client, "1234567890-AbCdEfGh")).toEqual({ issued: true });
    await expect(issueLiffToken(client, "nope")).rejects.toThrow();
  });
  test("lists pending group invitations", async () => {
    const { client } = fakeClient();
    expect(await listPendingGroupInvitations(client)).toEqual([{ chatId, name: "Inv" }]);
  });
  test("birthday board actions validate ids and delegate", async () => {
    const { client } = fakeClient();
    const seen: unknown[] = [];
    (client as any).birthdayBoard = {
      createCardLike: async (...a: unknown[]) => { seen.push(["like", ...a]); return {}; },
      createCard: async (a: unknown) => { seen.push(["create", a]); return {}; },
    };
    await birthdayBoardAction(client, "like", { boardId: "b1", cardId: "c1" });
    await birthdayBoardAction(client, "create_card", { boardId: "b1", text: " Happy ", celebratorMid: mid });
    expect(seen).toEqual([["like", "b1", "c1"], ["create", { boardId: "b1", cardStatus: "PUBLISHED", text: "Happy", celebratorMid: mid }]]);
    await expect(birthdayBoardAction(client, "like", { boardId: "../x", cardId: "c1" })).rejects.toThrow();
    await expect(birthdayBoardAction(client, "nope")).rejects.toThrow();
  });
  test("REST envelopes are unwrapped and non-200 codes become errors", async () => {
    const { client } = fakeClient();
    (client as any).birthdayBoard = {
      getBoardId: async () => ({ code: 200, result: { boardId: "bd1" } }),
      listCards: async (a: unknown) => ({ code: 200, result: { cards: [{ cardId: "c1" }], asked: a } }),
    };
    (client as any).voom = { feed: async () => ({ code: 403, message: "forbidden" }) };
    const board = await readBirthdayBoard(client, "home1");
    expect(board.boardId).toBe("bd1");
    expect((board.cards as any).cards[0].cardId).toBe("c1");
    await expect(readVoomFeed(client, 5)).rejects.toThrow("LINE REST error 403: forbidden");
    expect(unwrapRestResponse({ code: 200, result: { a: 1 } })).toEqual({ a: 1 });
    expect(unwrapRestResponse({ code: 0, message: "success", result: { a: 2 } })).toEqual({ a: 2 });
  });
});
