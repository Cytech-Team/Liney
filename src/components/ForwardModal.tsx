import { useEffect, useMemo, useState } from "react";
import { motion } from "motion/react";
import { Check, LoaderCircle, Search, TriangleAlert, X } from "lucide-react";
import type { Chat } from "../data/mock";
import { lineyEngine } from "../lib/engine";
import { filterForwardCandidates, forwardCandidates, toggleForwardTarget } from "../lib/forward-selection";
import { useAppTranslation } from "../lib/i18n";
import "./ForwardModal.css";

type ForwardTargetResult = {
  chatId: string;
  ok: boolean;
  forwardedAs?: "relation" | "copy";
  error?: string;
};

export function ForwardModal({
  sourceChatId,
  sourceKind,
  messageId,
  chats,
  friends,
  showOpenChat,
  onClose,
}: {
  sourceChatId: string;
  sourceKind: Chat["kind"];
  messageId: string;
  chats: Chat[];
  friends: Chat[];
  showOpenChat: boolean;
  onClose: () => void;
}) {
  const { t, td } = useAppTranslation();
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<ForwardTargetResult[] | null>(null);
  const [error, setError] = useState("");

  const candidates = useMemo(
    () => forwardCandidates(chats, friends, { currentChatId: sourceChatId, showOpenChat }),
    [chats, friends, showOpenChat, sourceChatId],
  );
  const visible = filterForwardCandidates(candidates, query);
  const sentCount = results?.filter((item) => item.ok).length ?? 0;
  const copyCount = results?.filter((item) => item.ok && item.forwardedAs === "copy").length ?? 0;
  const failures = results?.filter((item) => !item.ok) ?? [];

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onClose]);

  const send = async () => {
    if (!selected.length || busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await lineyEngine.request<{ results: ForwardTargetResult[] }>("message.forward", {
        sourceChatId,
        kind: sourceKind,
        messageId,
        targets: selected.map((chatId) => ({
          chatId,
          kind: candidates.find((item) => item.id === chatId)?.kind ?? "dm",
        })),
      }, 60_000 + 60_000 * selected.length);
      setResults(response.results ?? []);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setBusy(false);
    }
  };

  const nameOf = (chatId: string) => candidates.find((item) => item.id === chatId)?.name ?? chatId;

  return (
    <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.section
        className="forward-modal"
        initial={{ opacity: 0, scale: 0.97, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.98, y: 8 }}
        transition={{ duration: 0.16 }}
        role="dialog"
        aria-modal="true"
        aria-label={t("ส่งต่อข้อความ")}
      >
        <header className="forward-header">
          <div><p className="eyebrow">LINEY SHARE</p><h2>{t("ส่งต่อข้อความ")}</h2></div>
          <button className="icon-button" type="button" onClick={onClose} disabled={busy} title={t("ปิด")}><X size={19} /></button>
        </header>

        {results ? (
          <div className="forward-results">
            <div className={`forward-result-summary ${failures.length ? "has-failure" : ""}`}>
              {failures.length ? <TriangleAlert size={16} /> : <Check size={16} />}
              <span>{t("ส่งแล้ว {{count}} แชต", { count: sentCount })}</span>
            </div>
            {copyCount ? <div className="forward-result-note">{t("ส่งต่อแบบสำเนา {{count}} แชต", { count: copyCount })}</div> : null}
            {failures.map((item) => (
              <div className="forward-result-failure" key={item.chatId}>
                <strong>{nameOf(item.chatId)}</strong>
                <span>{td(item.error ?? t("ส่งต่อไม่สำเร็จ"))}</span>
              </div>
            ))}
            <div className="forward-footer">
              <button className="primary-button" type="button" onClick={onClose}>{t("เสร็จสิ้น")}</button>
            </div>
          </div>
        ) : (
          <>
            {error ? <div className="forward-error"><TriangleAlert size={15} /><span>{td(error)}</span></div> : null}
            <div className="forward-search"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t("ค้นหาแชตหรือเพื่อน")} autoFocus /></div>
            <div className="forward-list">
              {visible.length ? visible.map((item) => {
                const checked = selected.includes(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`forward-row ${checked ? "is-selected" : ""}`}
                    aria-pressed={checked}
                    onClick={() => setSelected((current) => toggleForwardTarget(current, item.id))}
                  >
                    <span className="forward-check">{checked ? <Check size={14} /> : null}</span>
                    <span className="forward-row-copy">
                      <strong>{item.name}</strong>
                      <small>{item.kind === "openchat" ? t("OpenChat") : item.subtitle ? td(item.subtitle) : (item.kind === "group" ? t("กลุ่ม") : t("เพื่อน"))}</small>
                    </span>
                  </button>
                );
              }) : <div className="forward-empty">{t("ไม่พบแชตที่ตรงกัน")}</div>}
            </div>
            <div className="forward-footer">
              <button className="secondary-button" type="button" onClick={onClose} disabled={busy}>{t("ยกเลิก")}</button>
              <button className="primary-button" type="button" onClick={() => void send()} disabled={!selected.length || busy}>
                {busy ? <LoaderCircle className="spin" size={15} /> : <Check size={15} />} {t("ส่ง {{count}} แชต", { count: selected.length })}
              </button>
            </div>
          </>
        )}
      </motion.section>
    </motion.div>
  );
}
