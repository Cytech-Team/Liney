import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Ban, Bell, BellOff, Check, ChevronRight, CircleAlert, Heart, Link2, UserMinus, LoaderCircle, Megaphone, PencilLine, Search, ShieldAlert, UserRoundPlus, Users, X } from "lucide-react";
import { lineyEngine } from "../lib/engine";
import { useAppTranslation } from "../lib/i18n";
import { RemoteImage } from "./RemoteImage";
import "./LineAlbumsModal.css";
import "./LineWorkspacePolish.css";

type Friend = { id: string; name: string; avatarUrl?: string };

export function LineChatManageModal({
  room, friends, onClose, onUpdated,
}: {
  room: { id: string; name: string; kind: "dm" | "group" };
  friends: Friend[];
  onClose: () => void;
  onUpdated?: () => void | Promise<void>;
}) {
  const { t, td } = useAppTranslation();
  const [name, setName] = useState(room.name);
  const [invitees, setInvitees] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [storedName, setStoredName] = useState(room.name);

  const isGroup = room.kind === "group";
  const validFriends = useMemo(() => friends.filter(friend => /^u[a-f0-9]{32}$/i.test(friend.id))
    .filter((friend, index, list) => list.findIndex(item => item.id === friend.id) === index), [friends]);
  const filtered = useMemo(() => validFriends.filter(friend => friend.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())), [validFriends, query]);
  const selected = useMemo(() => invitees.map(id => validFriends.find(friend => friend.id === id)).filter((friend): friend is Friend => Boolean(friend)), [invitees, validFriends]);

  type Announcement = { seq: string; text: string };
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [announcementText, setAnnouncementText] = useState("");

  async function loadAnnouncements() {
    try {
      const result = await lineyEngine.request<{ items?: Announcement[] }>("group.announcements", { chatId: room.id }, 20_000);
      setAnnouncements(Array.isArray(result?.items) ? result.items : []);
    } catch {
      setAnnouncements([]);
    }
  }
  useEffect(() => {
    if (isGroup) void loadAnnouncements();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room.id, isGroup]);

  const [members, setMembers] = useState<{ members: string[]; invitees: string[]; creator: string } | null>(null);
  const [blocked, setBlocked] = useState<string[]>([]);
  const nameOf = (mid: string) => friends.find(friend => friend.id === mid)?.name || `${mid.slice(0, 7)}…`;

  async function loadMembers() {
    try {
      setMembers(await lineyEngine.request<{ members: string[]; invitees: string[]; creator: string }>("group.members", { chatId: room.id }, 20_000));
    } catch {
      setMembers(null);
    }
  }
  async function loadBlocked() {
    try {
      const result = await lineyEngine.request<{ mids?: string[] }>("friend.blocked_list", {}, 20_000);
      setBlocked(Array.isArray(result?.mids) ? result.mids : []);
    } catch {
      setBlocked([]);
    }
  }
  useEffect(() => {
    if (isGroup) void loadMembers(); else void loadBlocked();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room.id, isGroup]);

  const [bgm, setBgm] = useState<unknown>(null);
  const [bgmInput, setBgmInput] = useState("");
  useEffect(() => {
    void lineyEngine.request<{ bgm?: unknown }>("chat.bgm.get", { chatId: room.id }, 20_000)
      .then(result => setBgm(result?.bgm ?? null))
      .catch(() => setBgm(null));
  }, [room.id]);

  async function copyInviteLink() {
    if (busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await lineyEngine.request<{ url: string }>("group.invite_link", { chatId: room.id }, 35_000);
      await navigator.clipboard.writeText(result.url);
      setNotice(t("คัดลอกลิงก์เชิญแล้ว"));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setBusy(false);
    }
  }

  async function postAnnouncement() {
    const text = announcementText.trim();
    if (!text || busy) return;
    await request("group.announce", { chatId: room.id, text });
    setAnnouncementText("");
    await loadAnnouncements();
  }

  async function request(method: string, params: Record<string, unknown>) {
    if (busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await lineyEngine.request(method, params, 35_000);
      if (method === "friend.favorite") {
        await onUpdated?.();
      }
      if (method === "group.leave") { onClose(); return; }
      if (method === "group.invite") {
        const total = invitees.length;
        setInvitees([]);
        setNotice(t("ส่งคำเชิญให้เพื่อน {{count}} คนแล้ว", { count: total }));
      } else if (method === "group.rename" || method === "friend.rename") {
        if (typeof params.name === "string") setStoredName(params.name.trim());
        setNotice(method === "group.rename" ? t("บันทึกชื่อกลุ่มบน LINE แล้ว") : t("อัปเดตชื่อเพื่อนบน LINE แล้ว"));
      } else {
        setNotice(t("บันทึกการตั้งค่าบน LINE แล้ว"));
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setBusy(false);
    }
  }

  function toggleFriend(mid: string) {
    if (busy) return;
    setInvitees(current => current.includes(mid) ? current.filter(id => id !== mid) : current.length < 20 ? [...current, mid] : current);
  }

  return <div className="modal-backdrop liney-albums-backdrop" role="presentation" onMouseDown={event => {
    if (event.target === event.currentTarget && !busy) onClose();
  }}>
    <section className="liney-albums-panel liney-manage-modal" role="dialog" aria-modal="true" aria-label={isGroup ? t("จัดการกลุ่ม LINE") : t("จัดการเพื่อน LINE")}>
      <header className="liney-manage-header">
        <div className="liney-manage-header-icon">{isGroup ? <Users size={22}/> : <PencilLine size={22}/>}</div>
        <div className="liney-manage-header-titles">
          <span className="liney-kicker">{isGroup ? "GROUP MANAGEMENT" : "CONTACT MANAGEMENT"}</span>
          <h2>{isGroup ? t("จัดการกลุ่ม") : t("จัดการเพื่อน")}</h2>
          <p title={room.name}>{room.name}</p>
        </div>
        <button className="icon-button" type="button" disabled={busy} aria-label={t("ปิด")} onClick={onClose}><X size={20}/></button>
      </header>
      <div className="liney-manage-scroll">
        {error && <div className="liney-inline-message liney-inline-error" role="alert"><CircleAlert size={17}/><span>{td(error)}</span></div>}
        {notice && <div className="liney-inline-message liney-inline-success" role="status"><Check size={17}/><span>{notice}</span></div>}

        <section className="liney-manage-section">
          <div className="liney-manage-section-heading">
            <div><h3>{isGroup ? t("ชื่อกลุ่ม") : t("ชื่อที่แสดงเฉพาะคุณ")}</h3><p>{isGroup ? t("เปลี่ยนชื่อที่สมาชิกในกลุ่มจะเห็น") : t("ตั้งชื่อเพื่อนสำหรับบัญชี LINE ของคุณ")}</p></div>
            <PencilLine size={18}/>
          </div>
          <form className="liney-manage-rename" onSubmit={event => {
            event.preventDefault();
            const value = name.trim();
            if (!value || value === storedName || busy) return;
            void request(isGroup ? "group.rename" : "friend.rename", isGroup ? { chatId: room.id, name: value } : { mid: room.id, name: value });
          }}>
            <input aria-label={isGroup ? t("ชื่อกลุ่ม") : t("ชื่อเพื่อน")} maxLength={100} value={name} disabled={busy} onChange={event => setName(event.target.value)} />
            <button className="liney-button liney-button-primary" type="submit" disabled={busy || !name.trim() || name.trim() === storedName}>{busy ? <LoaderCircle size={15} className="spin"/> : <Check size={15}/>} {t("บันทึกชื่อ")}</button>
          </form>
          {!isGroup && <button type="button" className="liney-manage-small-link" disabled={busy} onClick={() => void request("friend.rename", { mid: room.id, name: null })}>{t("ใช้ชื่อเดิมของเพื่อน")}</button>}
        </section>

        {isGroup ? <>
          <section className="liney-manage-section">
            <div className="liney-manage-section-heading">
              <div><h3>{t("เชิญเพื่อนเข้ากลุ่ม")}</h3><p>{t("ค้นหาและเลือกรายชื่อจากเพื่อนที่ซิงค์ไว้")}</p></div>
              <span className="liney-manage-count">{t("{{count}}/20 selected", { count: invitees.length })}</span>
            </div>
            <div className="liney-manage-search"><Search size={17}/><input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder={t("ค้นหาชื่อเพื่อน…")} aria-label={t("ค้นหาเพื่อนที่จะเชิญ")} /><span>{t("{{count}} รายชื่อ", { count: filtered.length })}</span></div>
            {selected.length > 0 && <div className="liney-manage-selected">
              {selected.map(friend => <button key={friend.id} type="button" disabled={busy} onClick={() => toggleFriend(friend.id)} title={t("เอาออกจากรายการเชิญ")}>{friend.name}<X size={13}/></button>)}
            </div>}
            <div className="liney-manage-friend-list" role="group" aria-label={t("รายชื่อเพื่อน")}>
              {filtered.length === 0 ? <div className="liney-manage-empty"><Search size={20}/>{validFriends.length === 0 ? t("ยังไม่มีรายชื่อเพื่อนที่พร้อมเชิญ") : t("ไม่พบเพื่อนที่ตรงกับคำค้นหา")}</div> : filtered.map(friend => {
                const checked = invitees.includes(friend.id);
                const unavailable = busy || (invitees.length >= 20 && !checked);
                return <label className={`liney-manage-friend ${checked ? "selected" : ""} ${unavailable ? "is-disabled" : ""}`} key={friend.id}>
                  <span className="liney-friend-avatar">{friend.avatarUrl ? <RemoteImage src={friend.avatarUrl} alt={friend.name} loading="lazy" fallback={friend.name.slice(0, 1) || "?"}/> : (friend.name.slice(0, 1) || "?")}</span>
                  <span className="liney-friend-name">{friend.name || "LINE User"}</span>
                  <input type="checkbox" checked={checked} disabled={unavailable} onChange={() => toggleFriend(friend.id)} aria-label={t("เลือก {{name}}", { name: friend.name })}/>
                </label>;
              })}
            </div>
            <p className="liney-manage-caption">{t("LINE อาจปฏิเสธคำเชิญหากผู้ใช้เป็นสมาชิกอยู่แล้วหรือบัญชีไม่อนุญาตให้เชิญ")}</p>
          </section>
          <section className="liney-manage-section">
            <div className="liney-manage-section-heading">
              <div><h3>{t("ลิงก์เชิญและประกาศ")}</h3><p>{t("สร้างลิงก์ให้คนเข้ากลุ่ม และปักประกาศไว้ด้านบนของแชต")}</p></div>
              <Megaphone size={18}/>
            </div>
            <form className="liney-manage-rename" onSubmit={event => { event.preventDefault(); const info = bgmInput.trim(); if (info) void request("chat.bgm.set", { chatId: room.id, info }).then(() => { setBgm(info); setBgmInput(""); }); }}>
              <input aria-label={t("รหัสเพลงประกอบห้อง (BGM)")} maxLength={2000} value={bgmInput} disabled={busy} placeholder={t("รหัสเพลงประกอบห้อง (BGM)")} onChange={event => setBgmInput(event.target.value)} />
              <button className="liney-button liney-button-secondary" type="submit" disabled={busy || !bgmInput.trim()}>{t("ตั้ง BGM")}</button>
            </form>
            {bgm ? <div className="liney-manage-action-grid">
              <button type="button" disabled={busy} onClick={() => void request("chat.bgm.set", { chatId: room.id, info: null }).then(() => setBgm(null))}><X size={18}/><span>{t("ล้างเพลงประกอบห้อง (BGM)")}</span><ChevronRight size={17}/></button>
            </div> : null}
            <div className="liney-manage-action-grid">
              <button type="button" disabled={busy} onClick={() => void copyInviteLink()}><Link2 size={19}/><span>{t("สร้างและคัดลอกลิงก์เชิญ")}</span><ChevronRight size={17}/></button>
            </div>
            <form className="liney-manage-rename" onSubmit={event => { event.preventDefault(); void postAnnouncement(); }}>
              <input aria-label={t("ข้อความประกาศ")} maxLength={500} value={announcementText} disabled={busy} placeholder={t("ข้อความประกาศ")} onChange={event => setAnnouncementText(event.target.value)} />
              <button className="liney-button liney-button-primary" type="submit" disabled={busy || !announcementText.trim()}><Megaphone size={15}/> {t("ประกาศ")}</button>
            </form>
            {announcements.length > 0 && <div className="liney-manage-selected">
              {announcements.map(item => <button key={item.seq} type="button" disabled={busy} title={t("ลบประกาศนี้")} onClick={() => void request("group.unannounce", { chatId: room.id, seq: item.seq }).then(loadAnnouncements)}>{item.text.slice(0, 40)}<X size={13}/></button>)}
            </div>}
          </section>
          {members && (members.members.length > 0 || members.invitees.length > 0) ? <section className="liney-manage-section">
            <div className="liney-manage-section-heading">
              <div><h3>{t("สมาชิกในกลุ่ม")}</h3><p>{t("เตะสมาชิกหรือยกเลิกคำเชิญ (ต้องมีสิทธิ์ในกลุ่ม)")}</p></div>
              <span className="liney-manage-count">{members.members.length}</span>
            </div>
            <div className="liney-manage-selected">
              {members.members.map(mid => <button key={mid} type="button" disabled={busy} title={t("เตะออกจากกลุ่ม")} onClick={() => { if (window.confirm(t("เตะ “{{name}}” ออกจากกลุ่มใช่หรือไม่?", { name: nameOf(mid) }))) void request("group.kick", { chatId: room.id, mids: [mid] }).then(loadMembers); }}>{nameOf(mid)}<UserMinus size={13}/></button>)}
              {members.invitees.map(mid => <button key={mid} type="button" disabled={busy} title={t("ยกเลิกคำเชิญ")} onClick={() => void request("group.cancel_invite", { chatId: room.id, mids: [mid] }).then(loadMembers)}>{nameOf(mid)} · {t("รอตอบรับ")}<X size={13}/></button>)}
            </div>
          </section> : null}
          <section className="liney-manage-danger">
            <div><h3><ShieldAlert size={17}/> {t("ออกจากกลุ่ม")}</h3><p>{t("เมื่อออกแล้ว คุณอาจต้องให้สมาชิกเชิญกลับเข้ามาอีกครั้ง")}</p></div>
            <button className="liney-button liney-button-danger" type="button" disabled={busy} onClick={() => {
              if (window.confirm(t("ออกจากกลุ่ม “{{name}}” บน LINE ใช่หรือไม่?\nการกระทำนี้จะส่งไปยังเซิร์ฟเวอร์ LINE ทันที", { name: room.name }))) void request("group.leave", { chatId: room.id });
            }}>{t("ออกจากกลุ่ม")} <ChevronRight size={16}/></button>
          </section>
        </> : <section className="liney-manage-section">
          <div className="liney-manage-section-heading"><div><h3>{t("การตั้งค่าเพื่อน")}</h3><p>{t("คำสั่งเหล่านี้จะอัปเดตการตั้งค่าบน LINE ทันที")}</p></div><Heart size={17}/></div>
          <div className="liney-manage-action-grid">
            <button type="button" disabled={busy} onClick={() => void request("friend.favorite", { mid: room.id, favorite: true })}><Heart size={19}/><span>{t("เพิ่มในรายการโปรด")}</span><ChevronRight size={17}/></button>
            <button type="button" disabled={busy} onClick={() => void request("friend.favorite", { mid: room.id, favorite: false })}><X size={18}/><span>{t("นำออกจากรายการโปรด")}</span><ChevronRight size={17}/></button>
            <button type="button" disabled={busy} onClick={() => void request("friend.mute", { mid: room.id, muted: true })}><BellOff size={19}/><span>{t("ปิดเสียงแจ้งเตือน")}</span><ChevronRight size={17}/></button>
            <button type="button" disabled={busy} onClick={() => void request("friend.mute", { mid: room.id, muted: false })}><Bell size={19}/><span>{t("เปิดเสียงแจ้งเตือน")}</span><ChevronRight size={17}/></button>
            <button type="button" disabled={busy} onClick={() => { if (window.confirm(t("บล็อก “{{name}}” ใช่หรือไม่?", { name: room.name }))) void request("friend.block", { mid: room.id }); }}><Ban size={19}/><span>{t("บล็อก")}</span><ChevronRight size={17}/></button>
            <button type="button" disabled={busy} onClick={() => void request("friend.unblock", { mid: room.id }).then(loadBlocked)}><Check size={18}/><span>{t("เลิกบล็อก")}</span><ChevronRight size={17}/></button>
          </div>
          <div className="liney-manage-action-grid">
            <button type="button" disabled={busy} onClick={() => void request("account.follow", { mid: room.id, follow: true })}><UserRoundPlus size={19}/><span>{t("ติดตามบัญชีนี้")}</span><ChevronRight size={17}/></button>
            <button type="button" disabled={busy} onClick={() => void request("account.follow", { mid: room.id, follow: false })}><X size={18}/><span>{t("เลิกติดตามบัญชีนี้")}</span><ChevronRight size={17}/></button>
          </div>
          {blocked.length > 0 ? <>
            <p className="liney-manage-caption">{t("รายชื่อที่บล็อกไว้ ({{count}})", { count: blocked.length })}</p>
            <div className="liney-manage-selected">
              {blocked.map(mid => <button key={mid} type="button" disabled={busy} title={t("เลิกบล็อก")} onClick={() => void request("friend.unblock", { mid }).then(loadBlocked)}>{nameOf(mid)}<X size={13}/></button>)}
            </div>
          </> : null}
        </section>}
      </div>
      <footer className="liney-manage-footer">
        <span>{isGroup ? <><UserRoundPlus size={16}/>{invitees.length > 0 ? t("เลือก {{count}} คนที่จะเชิญ", { count: invitees.length }) : t("ยังไม่ได้เลือกเพื่อน")}</> : <><AlertTriangle size={16}/> {t("การเปลี่ยนแปลงจะถูกบันทึกบน LINE")}</>}</span>
        {isGroup ? <button className="liney-button liney-button-primary" type="button" disabled={busy || invitees.length === 0} onClick={() => void request("group.invite", { chatId: room.id, memberMids: invitees })}>{busy ? <LoaderCircle className="spin" size={16}/> : <UserRoundPlus size={16}/>} {t("เชิญ {{count}} คน", { count: invitees.length })}</button> : <button className="liney-button liney-button-secondary" type="button" disabled={busy} onClick={onClose}>{t("เสร็จสิ้น")}</button>}
      </footer>
    </section>
  </div>;
}
