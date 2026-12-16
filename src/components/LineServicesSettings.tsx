import { useState } from "react";
import { LoaderCircle } from "lucide-react";
import { lineyEngine } from "../lib/engine";
import { useAppTranslation } from "../lib/i18n";

/** Collects readable strings from an arbitrary LINE REST payload (Voom/Birthday board shapes are loose). */
export function collectTexts(value: unknown, limit = 20, out: string[] = [], depth = 0): string[] {
  if (out.length >= limit || depth > 8 || value === null || value === undefined) return out;
  if (Array.isArray(value)) {
    for (const item of value) collectTexts(item, limit, out, depth + 1);
  } else if (typeof value === "object") {
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      if (typeof item === "string" && /^(text|message|title|name|displayName)$/i.test(key) && item.trim()) {
        if (out.length < limit) out.push(item.trim().slice(0, 200));
      } else {
        collectTexts(item, limit, out, depth + 1);
      }
    }
  }
  return out;
}

/** Finds board cards (objects with a card id) in a loose REST payload. */
export function collectCards(value: unknown, limit = 20, out: Array<{ cardId: string; text: string }> = [], depth = 0): Array<{ cardId: string; text: string }> {
  if (out.length >= limit || depth > 8 || value === null || typeof value !== "object") return out;
  if (Array.isArray(value)) {
    for (const item of value) collectCards(item, limit, out, depth + 1);
    return out;
  }
  const record = value as Record<string, unknown>;
  const cardId = typeof record.cardId === "string" ? record.cardId : "";
  if (cardId && !out.some((card) => card.cardId === cardId)) {
    out.push({ cardId, text: collectTexts(record, 1)[0] ?? cardId });
  } else {
    for (const item of Object.values(record)) collectCards(item, limit, out, depth + 1);
  }
  return out;
}

type Invitation = { chatId: string; name: string };

export function LineServicesSettings() {
  const { t, td } = useAppTranslation();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [invites, setInvites] = useState<Invitation[] | null>(null);
  const [voomTexts, setVoomTexts] = useState<string[] | null>(null);
  const [homeId, setHomeId] = useState("");
  const [birthday, setBirthday] = useState<{ boardId: string; texts: string[]; cards: Array<{ cardId: string; text: string }> } | null>(null);
  const [cardMid, setCardMid] = useState("");
  const [cardText, setCardText] = useState("");
  const [liffId, setLiffId] = useState("");
  const [liffResult, setLiffResult] = useState("");
  const [followMid, setFollowMid] = useState("");
  const [followResult, setFollowResult] = useState("");

  async function run(name: string, task: () => Promise<void>) {
    if (busy) return;
    setBusy(name);
    setError("");
    try {
      await task();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setBusy("");
    }
  }

  const spin = (name: string) => busy === name ? <LoaderCircle className="spin" size={14} /> : null;

  return <div className="settings-scroll line-services-settings">
    {error ? <div className="new-chat-error" role="alert"><span>{td(error)}</span></div> : null}

    <section className="setting-row-block">
      <h3>{t("คำเชิญเข้ากลุ่ม")}</h3>
      <button className="primary-button" type="button" disabled={Boolean(busy)} onClick={() => void run("invites", async () => {
        const result = await lineyEngine.request<{ items?: Invitation[] }>("group.pending_invites", {}, 30_000);
        setInvites(result?.items ?? []);
      })}>{spin("invites")} {t("โหลดคำเชิญ")}</button>
      {invites?.length === 0 ? <p>{t("ไม่มีคำเชิญที่รออยู่")}</p> : null}
      {invites?.map((invite) => <div className="setting-row" key={invite.chatId}>
        <div><strong>{invite.name || invite.chatId}</strong></div>
        <div className="setting-control">
          {[true, false].map((accept) => <button key={String(accept)} className={accept ? "primary-button" : "secondary-button"} type="button" disabled={Boolean(busy)} onClick={() => void run(`invite-${invite.chatId}`, async () => {
            await lineyEngine.request("group.invitation", { chatId: invite.chatId, accept }, 30_000);
            setInvites((current) => (current ?? []).filter((item) => item.chatId !== invite.chatId));
          })}>{accept ? t("ตอบรับ") : t("ปฏิเสธ")}</button>)}
        </div>
      </div>)}
    </section>

    <section className="setting-row-block">
      <h3>{t("ติดตามบัญชี")}</h3>
      <div className="new-chat-input-row">
        <input value={followMid} onChange={(event) => setFollowMid(event.target.value)} placeholder="MID (u…)" aria-label="MID" />
        {[true, false].map((follow) => <button key={String(follow)} className={follow ? "primary-button" : "secondary-button"} type="button" disabled={!followMid.trim() || Boolean(busy)} onClick={() => void run("follow", async () => {
          await lineyEngine.request("account.follow", { mid: followMid.trim(), follow }, 30_000);
          setFollowResult(follow ? t("ติดตามแล้ว") : t("เลิกติดตามแล้ว"));
        })}>{follow ? t("ติดตาม") : t("เลิกติดตาม")}</button>)}
      </div>
      {followResult ? <p role="status">{followResult}</p> : null}
    </section>

    <section className="setting-row-block">
      <h3>Voom</h3>
      <button className="primary-button" type="button" disabled={Boolean(busy)} onClick={() => void run("voom", async () => {
        const feed = await lineyEngine.request<unknown>("voom.feed", { postLimit: 10 }, 45_000);
        setVoomTexts(collectTexts(feed));
      })}>{spin("voom")} {t("โหลดฟีด Voom")}</button>
      {voomTexts?.length === 0 ? <p>{t("ไม่พบโพสต์")}</p> : null}
      <ul>{voomTexts?.map((text, index) => <li key={index}>{text}</li>)}</ul>
    </section>

    <section className="setting-row-block">
      <h3>{t("บอร์ดวันเกิด")}</h3>
      <div className="new-chat-input-row">
        <input value={homeId} onChange={(event) => setHomeId(event.target.value)} placeholder="Home ID" aria-label="Home ID" />
        <button className="primary-button" type="button" disabled={!homeId.trim() || Boolean(busy)} onClick={() => void run("birthday", async () => {
          const result = await lineyEngine.request<{ boardId: string; cards: unknown }>("birthday.board", { homeId: homeId.trim() }, 45_000);
          setBirthday({ boardId: result?.boardId ?? "", texts: collectTexts(result?.cards), cards: collectCards(result?.cards) });
        })}>{spin("birthday")} {t("โหลดบอร์ด")}</button>
      </div>
      {birthday ? <>
        <p>{t("บอร์ด:")} {birthday.boardId || "—"}</p>
        {birthday.cards.length ? <ul>{birthday.cards.map((card) => <li key={card.cardId}>
          {card.text}{" "}
          {[["like", t("ไลก์")], ["unlike", t("เลิกไลก์")], ["delete_card", t("ลบการ์ด")]].map(([action, label]) => <button key={action} className="secondary-button" type="button" disabled={Boolean(busy)} onClick={() => void run(`${action}-${card.cardId}`, async () => {
            if (action === "delete_card" && !window.confirm(t("ลบการ์ดนี้ใช่หรือไม่?"))) return;
            await lineyEngine.request("birthday.action", { action, boardId: birthday.boardId, cardId: card.cardId }, 30_000);
            if (action === "delete_card") setBirthday((current) => current && { ...current, cards: current.cards.filter((item) => item.cardId !== card.cardId) });
          })}>{label}</button>)}
        </li>)}</ul> : <ul>{birthday.texts.map((text, index) => <li key={index}>{text}</li>)}</ul>}
        <div className="new-chat-input-row">
          {[["celebrate", t("ร่วมอวยพร")], ["cancel_celebration", t("ยกเลิกอวยพร")]].map(([action, label]) => <button key={action} className="secondary-button" type="button" disabled={!birthday.boardId || Boolean(busy)} onClick={() => void run(action, async () => {
            await lineyEngine.request("birthday.action", { action, boardId: birthday.boardId }, 30_000);
          })}>{label}</button>)}
        </div>
        <div className="new-chat-input-row">
          <input value={cardMid} onChange={(event) => setCardMid(event.target.value)} placeholder="MID (u…)" aria-label="MID" />
          <input value={cardText} maxLength={500} onChange={(event) => setCardText(event.target.value)} placeholder={t("ข้อความอวยพร")} aria-label={t("ข้อความอวยพร")} />
          <button className="primary-button" type="button" disabled={!birthday.boardId || !cardMid.trim() || !cardText.trim() || Boolean(busy)} onClick={() => void run("card", async () => {
            await lineyEngine.request("birthday.action", { action: "create_card", boardId: birthday.boardId, celebratorMid: cardMid.trim(), text: cardText.trim() }, 30_000);
            setCardText("");
          })}>{spin("card")} {t("ส่งการ์ด")}</button>
        </div>
      </> : null}
    </section>

    <section className="setting-row-block">
      <h3>LIFF</h3>
      <div className="new-chat-input-row">
        <input value={liffId} onChange={(event) => setLiffId(event.target.value)} placeholder="1234567890-AbCdEfGh" aria-label="LIFF ID" />
        <button className="primary-button" type="button" disabled={!liffId.trim() || Boolean(busy)} onClick={() => void run("liff", async () => {
          const result = await lineyEngine.request<{ issued: boolean }>("liff.token", { liffId: liffId.trim() }, 30_000);
          setLiffResult(result?.issued ? t("ออก token สำเร็จ") : t("ไม่ได้รับ token"));
        })}>{spin("liff")} {t("ขอ token")}</button>
      </div>
      {liffResult ? <p role="status">{liffResult}</p> : null}
    </section>
  </div>;
}
