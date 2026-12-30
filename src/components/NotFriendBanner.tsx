import { useEffect, useState } from "react";
import { LoaderCircle, UserRoundPlus } from "lucide-react";
import { lineyEngine } from "../lib/engine";
import { useAppTranslation } from "../lib/i18n";

/** Shown in a one-to-one chat whose peer is not a friend. Mount with key={mid}. */
export function NotFriendBanner({ mid, onAddFriend }: { mid: string; onAddFriend: (mid: string) => Promise<unknown> }) {
  const { t, td } = useAppTranslation();
  const [canAdd, setCanAdd] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let valid = true;
    const check = () => void lineyEngine.request<boolean>("friend.can_add", { mid }, 20_000)
      .then((value) => { if (valid) setCanAdd(value); })
      .catch(() => {}); // Unknown status: show nothing rather than guess.
    check();
    // Adding from the profile window or another screen emits a friend list update.
    const off = lineyEngine.on((event) => {
      if (event.type === "event.chats.updated" && event.kind === "friends") check();
    });
    return () => { valid = false; off(); };
  }, [mid]);

  if (!canAdd) return null;

  async function add() {
    setBusy(true);
    setError("");
    try {
      await onAddFriend(mid);
      setCanAdd(false);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="not-friend-banner" role="status">
      <span>{t("ผู้ใช้นี้ไม่ได้อยู่ในรายชื่อเพื่อนของคุณ")}</span>
      {error ? <span role="alert">{td(error)}</span> : null}
      <button type="button" className="liney-button liney-button-primary" disabled={busy} onClick={() => void add()}>
        {busy ? <LoaderCircle size={15} className="spin" /> : <UserRoundPlus size={15} />}
        {busy ? t("กำลังเพิ่ม…") : t("เพิ่มเพื่อน")}
      </button>
    </div>
  );
}
