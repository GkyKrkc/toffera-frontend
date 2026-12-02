import { useEffect, useRef, useState } from "react"
import { Link } from "react-router-dom"
import {
    ArrowLeft, Ban, Bookmark, ChevronRight, FileText, Flag, Image as ImageIcon, Loader2, Lock, MapPin, MoreVertical,
    Palette, Pencil, Plus, Send, Smile, Store, Trash2, X, XCircle,
} from "lucide-react"
import api from "@/lib/axios.js"
import { useAuth } from "@/store/AuthContext.jsx"
import { useToast } from "@/components/ui/Toast.jsx"
import { Modal } from "@/components/ui/Modal.jsx"
import { fetchConversations, fetchMessages, markConversationRead, sendMessage } from "@/hooks/useMessages.js"
import { EMOJI_GROUPS } from "@/lib/emojis.js"

// ─────────────────────────────────────────────────────────────
// ChatView — tek bir görüşmenin sohbet alanı (2026-12-02, Gökay: mesajlaşma v2 · web W1).
// /mesajlar sayfasının orta sütunu ve teklif/vitrin sayfalarındaki yan panel (ConversationPanel) aynı bileşeni kullanır.
//   - mesaj türleri: yazı · resim · konum · belge (PDF)
//   - üstte ilan/teklif bağlantısı (başlığa tıklayınca ilana/teklife gider)
//   - hazır sorular (yönetimden) + kişisel kayıtlı hazır cevaplar (düzenlenebilir)
//   - kişisel sohbet zemini (varsayılan açık gri; web ve mobilde ortak — /me/chat-prefs)
//   - görüşmeyi sonlandır / yeniden aç, şikayet et (+ isteğe bağlı engelle), engelle / engeli kaldır
//   - 2026-12-03: kendi mesajını düzelt (15 dk, yazı) / herkesten sil (24 saat) · emoji paneli
// ─────────────────────────────────────────────────────────────

export const CHAT_BACKGROUNDS = {
    gray:  { label: "Açık gri", style: { backgroundColor: "#f5f6f8" } },
    cream: { label: "Krem desenli", style: { backgroundColor: "#fbf7e9", backgroundImage: "radial-gradient(#ecdfae 1.2px, transparent 1.2px)", backgroundSize: "18px 18px" } },
    blue:  { label: "Mavi", style: { backgroundColor: "#e8eef7" } },
    green: { label: "Yeşil", style: { backgroundColor: "#e9f3ec" } },
    dark:  { label: "Koyu", style: { backgroundColor: "#2f3446" }, dark: true },
}

// Kişisel ayarlar bir kez çekilir, tüm sohbetlerde paylaşılır
let prefsCache = null
let prefsPromise = null
export function loadChatPrefs() {
    if (prefsCache) return Promise.resolve(prefsCache)
    if (!prefsPromise) prefsPromise = api.get("/me/chat-prefs").then(r => (prefsCache = r.data?.data || { background: "gray", saved_replies: [] }))
        .catch(() => (prefsCache = { background: "gray", saved_replies: [] }))
    return prefsPromise
}
export async function saveChatPrefs(patch) {
    const r = await api.put("/me/chat-prefs", patch)
    prefsCache = r.data?.data
    return prefsCache
}

const time = iso => new Date(iso).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })
const money = v => (v == null ? "" : `${Number(v).toLocaleString("tr-TR")} ₺`)
const errMsg = e => e?.response?.data?.message || "İşlem yapılamadı."
const EDIT_MS = 15 * 60 * 1000, DELETE_MS = 24 * 3600 * 1000
const ageMs = m => Date.now() - new Date(m.created_at).getTime()

function Bubble({ msg, mine, dark }) {
    const base = mine
        ? "bg-header text-white rounded-br-sm"
        : `${dark ? "bg-[#3a4054] text-white border-[#4a5068]" : "bg-white text-gray-900 border-gray-200"} border rounded-bl-sm`
    const meta = <span className={`block text-right text-label mt-0.5 ${mine ? "text-white/60" : dark ? "text-white/50" : "text-gray-400"}`}>{msg.edited_at && !msg.removed_at ? "düzenlendi · " : ""}{time(msg.created_at)}{mine && msg.read_at ? " · Okundu" : ""}</span>
    const a = msg.attachment || {}
    if (msg.removed_at) {
        return (
            <div className={`max-w-[75%] rounded-xl px-3.5 py-2 ${base} opacity-80`}>
                <p className="text-body italic flex items-center gap-1.5"><Ban size={13} aria-hidden="true" /> {mine ? "Bu mesajı sildin" : "Bu mesaj silindi"}</p>
                {meta}
            </div>
        )
    }
    if (msg.type === "image") {
        return (
            <div className={`max-w-[280px] rounded-xl p-1 ${base} ${msg._optimistic ? "opacity-60" : ""}`}>
                <a href={a.url} target="_blank" rel="noreferrer" className="block">
                    <img src={a.url} alt={msg.body || "Gönderilen fotoğraf"} className="rounded-lg max-h-64 w-full object-cover" loading="lazy" />
                </a>
                {msg.body && <p className="px-2 pt-1 text-body whitespace-pre-wrap break-words">{msg.body}</p>}
                <div className="px-2">{meta}</div>
            </div>
        )
    }
    if (msg.type === "file") {
        return (
            <a href={a.url} target="_blank" rel="noreferrer" className={`flex items-center gap-3 max-w-[300px] rounded-xl px-3 py-2.5 ${base}`}>
                <span className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${mine ? "bg-white/15" : "bg-blue-50"}`}><FileText size={18} className={mine ? "text-white" : "text-blue-700"} /></span>
                <span className="min-w-0 flex-1">
                    <span className="block text-meta font-semibold truncate">{a.name || "Belge"}</span>
                    <span className={`block text-label ${mine ? "text-white/70" : "text-gray-500"}`}>PDF · {a.size ? `${Math.max(1, Math.round(a.size / 1024))} KB` : ""} · Aç</span>
                    {meta}
                </span>
            </a>
        )
    }
    if (msg.type === "location") {
        const url = `https://www.google.com/maps?q=${a.lat},${a.lng}`
        return (
            <a href={url} target="_blank" rel="noreferrer" className={`block w-[260px] rounded-xl overflow-hidden ${base}`}>
                <span className="block h-24 relative" style={{ backgroundColor: "#e8f0e6" }} aria-hidden="true">
                    <svg width="100%" height="96" className="absolute inset-0"><path d="M0 64 Q70 40 130 58 T260 46" stroke="#fff" strokeWidth="6" fill="none" /><path d="M80 0 L100 96" stroke="#fff" strokeWidth="4" /></svg>
                    <MapPin size={28} className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-red-600" fill="#fecaca" />
                </span>
                <span className="block px-3 py-2">
                    <span className="block text-meta font-semibold">{a.label || "Konum"}</span>
                    <span className={`block text-label ${mine ? "text-white/70" : "text-gray-500"}`}>Haritada aç · yol tarifi al</span>
                    {meta}
                </span>
            </a>
        )
    }
    return (
        <div className={`max-w-[75%] rounded-xl px-3.5 py-2 ${base} ${msg._optimistic ? "opacity-60" : ""}`}>
            <p className="text-body whitespace-pre-wrap break-words">{msg.body}</p>
            {meta}
        </div>
    )
}

export default function ChatView({ conversationId, conversationMeta, onBack, onClose, onMeta, compact = false }) {
    const { user } = useAuth()
    const toast = useToast()
    const [messages, setMessages] = useState([])
    const [meta, setMeta] = useState(null)
    const [quick, setQuick] = useState([])
    const [prefs, setPrefs] = useState({ background: "gray", saved_replies: [] })
    const [loading, setLoading] = useState(true)
    const [body, setBody] = useState("")
    const [sending, setSending] = useState(false)
    const [menu, setMenu] = useState(false)
    const [attachOpen, setAttachOpen] = useState(false)
    const [modal, setModal] = useState(null) // report | background | replies | close | block
    const [report, setReport] = useState({ reason: "fraud", note: "", block: false })
    const [repliesDraft, setRepliesDraft] = useState([])
    const [busy, setBusy] = useState(false)
    const [editing, setEditing] = useState(null) // düzenlenen mesaj
    const [msgMenu, setMsgMenu] = useState(null) // açık mesaj menüsünün id'si
    const [emojiOpen, setEmojiOpen] = useState(false)
    const [emojiTab, setEmojiTab] = useState(EMOJI_GROUPS[0].key)
    const bottomRef = useRef(null)
    const inputRef = useRef(null)
    const imgInput = useRef(null)
    const fileInput = useRef(null)

    const applyMeta = (m) => { if (m) { setMeta(m); onMeta?.(m) } }

    useEffect(() => {
        if (!conversationId) return
        let cancelled = false
        setLoading(true); setMenu(false); setAttachOpen(false)
        Promise.all([
            fetchMessages(conversationId),
            api.get("/quick-messages", { params: { conversation_id: conversationId } }).catch(() => ({ data: { data: [] } })),
            loadChatPrefs(),
        ]).then(([m, q, p]) => {
            if (cancelled) return
            setMessages(m?.data || [])
            applyMeta(m?.conversation)
            setQuick(q?.data?.data || q?.data || [])
            setPrefs(p)
            setLoading(false)
        }).catch(() => { if (!cancelled) setLoading(false) })
        markConversationRead(conversationId)
        return () => { cancelled = true }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [conversationId])

    useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }) }, [messages])

    // Karşı taraftan canlı mesaj gelince akışı tazele (useNotifications → "toffera:new-message")
    useEffect(() => {
        if (!conversationId) return
        const handler = (e) => {
            if (String(e.detail?.conversation_id) !== String(conversationId)) return
            fetchMessages(conversationId).then(res => { setMessages(res?.data || []); applyMeta(res?.conversation) })
            markConversationRead(conversationId)
        }
        window.addEventListener("toffera:new-message", handler)
        return () => window.removeEventListener("toffera:new-message", handler)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [conversationId])

    // Karşı taraf bir mesajı düzeltti/sildi → yerinde güncelle (useNotifications → "toffera:message-changed")
    useEffect(() => {
        if (!conversationId) return
        const handler = (e) => {
            const d = e.detail || {}
            if (String(d.conversation_id) !== String(conversationId)) return
            setMessages(prev => prev.map(m => (m.id === d.id ? { ...m, body: d.removed_at ? null : d.body, attachment: d.removed_at ? null : m.attachment, edited_at: d.edited_at, removed_at: d.removed_at } : m)))
        }
        window.addEventListener("toffera:message-changed", handler)
        return () => window.removeEventListener("toffera:message-changed", handler)
    }, [conversationId])

    const canSend = meta ? meta.can_send : true
    const bg = CHAT_BACKGROUNDS[prefs.background] || CHAT_BACKGROUNDS.gray
    const ctx = meta?.context
    const other = meta?.other_party || conversationMeta?.other_party || {}
    const otherName = other.name || "Karşı taraf"

    const pushOptimistic = (m) => setMessages(prev => [...prev, { id: `tmp-${Date.now()}`, sender_id: user?.id, created_at: new Date().toISOString(), _optimistic: true, ...m }])

    const send = async (text, quickMessageId = null) => {
        const t = (text ?? body).trim()
        if (!t || sending || !canSend) return
        setEmojiOpen(false)
        if (editing && text == null) { saveEdit(t); return }
        setSending(true); setBody("")
        pushOptimistic({ type: "text", body: t })
        try {
            const res = await sendMessage(conversationId, t, quickMessageId)
            setMessages(prev => [...prev.filter(m => !m._optimistic), res.data])
            if (res.masked) toast({ message: "Telefon/e-posta bilgisi gizlendi — iletişim bilgileri teklif kabul edilince açılır.", type: "info" })
        } catch (e) {
            setMessages(prev => prev.filter(m => !m._optimistic))
            toast({ message: errMsg(e), type: "error" })
        } finally { setSending(false) }
    }

    const replaceMsg = (m) => setMessages(prev => prev.map(x => (x.id === m.id ? { ...x, ...m } : x)))
    const startEdit = (m) => { setMsgMenu(null); setEditing(m); setBody(m.body || ""); setTimeout(() => inputRef.current?.focus(), 0) }
    const cancelEdit = () => { setEditing(null); setBody("") }
    const saveEdit = async (t) => {
        setSending(true)
        try {
            const r = await api.patch(`/conversations/${conversationId}/messages/${editing.id}`, { body: t })
            replaceMsg(r.data.data); setEditing(null); setBody(""); fetchConversations({ silent: true })
            if (r.data.masked) toast({ message: "Telefon/e-posta bilgisi gizlendi — iletişim bilgileri teklif kabul edilince açılır.", type: "info" })
        } catch (e) { toast({ message: errMsg(e), type: "error" }) } finally { setSending(false) }
    }
    const removeMsg = async (m) => {
        setMsgMenu(null)
        if (!window.confirm("Bu mesaj iki taraftan da silinsin mi?")) return
        try {
            const r = await api.delete(`/conversations/${conversationId}/messages/${m.id}`)
            replaceMsg(r.data.data); if (editing?.id === m.id) cancelEdit(); fetchConversations({ silent: true })
        } catch (e) { toast({ message: errMsg(e), type: "error" }) }
    }
    const insertEmoji = (em) => {
        const el = inputRef.current
        const start = el?.selectionStart ?? body.length, end = el?.selectionEnd ?? body.length
        const next = body.slice(0, start) + em + body.slice(end)
        setBody(next)
        setTimeout(() => { if (el) { el.focus(); el.selectionStart = el.selectionEnd = start + em.length } }, 0)
    }

    const upload = async (file) => {
        if (!file) return
        if (file.size > 8 * 1024 * 1024) { toast({ message: "Dosya en fazla 8 MB olabilir.", type: "error" }); return }
        setAttachOpen(false); setSending(true)
        const fd = new FormData(); fd.append("file", file)
        try {
            const r = await api.post(`/conversations/${conversationId}/attachments`, fd, { headers: { "Content-Type": "multipart/form-data" } })
            setMessages(prev => [...prev, r.data.data]); fetchConversations({ silent: true })
        } catch (e) { toast({ message: errMsg(e), type: "error" }) } finally { setSending(false) }
    }

    const shareLocation = () => {
        setAttachOpen(false)
        if (!navigator.geolocation) { toast({ message: "Tarayıcınız konum paylaşımını desteklemiyor.", type: "error" }); return }
        navigator.geolocation.getCurrentPosition(async (pos) => {
            const label = window.prompt("Konuma bir ad verin (isteğe bağlı)", "Konumum") || "Konumum"
            setSending(true)
            try {
                const r = await api.post(`/conversations/${conversationId}/messages`, { type: "location", lat: pos.coords.latitude, lng: pos.coords.longitude, label })
                setMessages(prev => [...prev, r.data.data]); fetchConversations({ silent: true })
            } catch (e) { toast({ message: errMsg(e), type: "error" }) } finally { setSending(false) }
        }, () => toast({ message: "Konum izni verilmedi.", type: "error" }), { enableHighAccuracy: true, timeout: 10000 })
    }

    const act = async (fn, okMsg) => {
        setBusy(true)
        try { const r = await fn(); applyMeta(r.data?.conversation); toast({ message: r.data?.message || okMsg }); setModal(null); fetchConversations({ silent: true }) }
        catch (e) { toast({ message: errMsg(e), type: "error" }) } finally { setBusy(false) }
    }

    const pickBackground = async (key) => {
        setPrefs(p => ({ ...p, background: key }))
        try { setPrefs(await saveChatPrefs({ background: key })) } catch { /* yerelde kalsın */ }
    }

    const saveReplies = async () => {
        setBusy(true)
        try { setPrefs(await saveChatPrefs({ saved_replies: repliesDraft })); setModal(null); toast({ message: "Hazır cevaplar kaydedildi." }) }
        catch (e) { toast({ message: errMsg(e), type: "error" }) } finally { setBusy(false) }
    }

    if (!conversationId) return null

    const statusBanner = meta && !meta.can_send && (
        <div className="px-4 py-3 border-t border-gray-100 bg-gray-50 flex items-center gap-2.5">
            <Lock size={14} className="text-gray-500 shrink-0" />
            <p className="text-meta text-gray-600 font-medium flex-1">
                {meta.i_blocked ? "Bu kişiyi engellediniz. Mesajlaşmak için engeli kaldırın."
                    : meta.blocked_me ? "Bu kişiyle mesajlaşma şu an mümkün değil."
                    : meta.closed_by_system ? "Bu görüşme teklif sonuçlandığı için kapandı."
                    : meta.closed_by_me ? "Görüşmeyi sonlandırdınız."
                    : "Karşı taraf görüşmeyi sonlandırdı."}
            </p>
            {meta.i_blocked && <button type="button" onClick={() => act(() => api.delete(`/conversations/${conversationId}/block`), "Engel kaldırıldı.")} className="text-meta font-semibold text-header hover:underline">Engeli kaldır</button>}
            {meta.status === "closed" && meta.closed_by_me && !meta.i_blocked && <button type="button" onClick={() => act(() => api.post(`/conversations/${conversationId}/reopen`), "Görüşme yeniden açıldı.")} className="text-meta font-semibold text-header hover:underline">Yeniden aç</button>}
        </div>
    )

    return (
        <div className="flex flex-col h-full min-h-0 bg-white">
            {/* Başlık: kişi + ilan/teklif bağlantısı + işlemler */}
            <div className="px-3 sm:px-4 py-2.5 border-b border-gray-100 flex items-center gap-2.5">
                {onBack && <button type="button" onClick={onBack} aria-label="Görüşme listesine dön" className="lg:hidden w-9 h-9 -ml-1 flex items-center justify-center rounded-full hover:bg-gray-100"><ArrowLeft size={18} /></button>}
                <span className="w-9 h-9 rounded-full bg-header text-brand text-meta font-extrabold flex items-center justify-center shrink-0" aria-hidden="true">
                    {otherName.split(/\s+/).slice(0, 2).map(w => w[0]).join("").toLocaleUpperCase("tr-TR")}
                </span>
                <div className="min-w-0 flex-1">
                    <p className="text-body font-bold text-gray-900 truncate">{otherName}</p>
                    {ctx ? (
                        <Link to={ctx.web_url} className="block text-label font-semibold text-header truncate underline decoration-brand decoration-2 underline-offset-2 hover:text-gray-900">
                            {ctx.title}{ctx.price ? ` · ${money(ctx.price)}` : ""} ›
                        </Link>
                    ) : conversationMeta?.demand_title && <p className="text-label text-gray-500 truncate">{conversationMeta.demand_title}</p>}
                </div>
                {!compact && (
                    <div className="hidden md:flex items-center gap-1.5">
                        <button type="button" onClick={() => setModal("background")} className="h-8 px-2.5 rounded-md border border-gray-300 text-meta font-semibold text-gray-700 hover:border-gray-400 flex items-center gap-1.5"><Palette size={13} /> Zemin</button>
                        {meta?.status === "active" && <button type="button" onClick={() => setModal("close")} className="h-8 px-2.5 rounded-md border border-gray-300 text-meta font-semibold text-gray-700 hover:border-gray-400">Görüşmeyi sonlandır</button>}
                        <button type="button" onClick={() => setModal("report")} className="h-8 px-2.5 rounded-md border border-red-200 bg-red-50 text-meta font-semibold text-red-700 hover:bg-red-100 flex items-center gap-1.5"><Flag size={13} /> Şikayet et</button>
                    </div>
                )}
                <div className="relative">
                    <button type="button" onClick={() => setMenu(v => !v)} aria-label="Görüşme işlemleri" aria-haspopup="menu" aria-expanded={menu}
                            className="w-9 h-9 flex items-center justify-center rounded-full hover:bg-gray-100"><MoreVertical size={18} /></button>
                    {menu && (
                        <div role="menu" className="absolute right-0 top-10 z-30 w-60 bg-white rounded-lg shadow-xl border border-gray-100 py-1.5" onMouseLeave={() => setMenu(false)}>
                            {ctx && <Link role="menuitem" to={ctx.web_url} className="flex items-center gap-2.5 px-3.5 h-10 text-meta text-gray-800 hover:bg-gray-50"><ChevronRight size={15} className="text-header" /> {ctx.kind === "offer" ? "Teklife git" : ctx.kind === "listing" ? "İlana git" : "Talebe git"}</Link>}
                            {ctx?.demand_url && <Link role="menuitem" to={ctx.demand_url} className="flex items-center gap-2.5 px-3.5 h-10 text-meta text-gray-800 hover:bg-gray-50"><ChevronRight size={15} className="text-header" /> Talebe git</Link>}
                            {other.store_slug && <Link role="menuitem" to={`/satici/${other.store_slug}`} className="flex items-center gap-2.5 px-3.5 h-10 text-meta text-gray-800 hover:bg-gray-50"><Store size={15} className="text-header" /> Mağaza sayfası</Link>}
                            <button role="menuitem" type="button" onClick={() => { setMenu(false); setModal("background") }} className="w-full flex items-center gap-2.5 px-3.5 h-10 text-meta text-gray-800 hover:bg-gray-50"><Palette size={15} className="text-header" /> Sohbet zeminini değiştir</button>
                            <button role="menuitem" type="button" onClick={() => { setMenu(false); setRepliesDraft([...(prefs.saved_replies || []), ""]); setModal("replies") }} className="w-full flex items-center gap-2.5 px-3.5 h-10 text-meta text-gray-800 hover:bg-gray-50"><Bookmark size={15} className="text-header" /> Hazır cevaplarım</button>
                            <div className="h-px bg-gray-100 my-1" />
                            {meta?.status === "active" && <button role="menuitem" type="button" onClick={() => { setMenu(false); setModal("close") }} className="w-full flex items-center gap-2.5 px-3.5 h-10 text-meta text-gray-800 hover:bg-gray-50"><XCircle size={15} className="text-header" /> Görüşmeyi sonlandır</button>}
                            <button role="menuitem" type="button" onClick={() => { setMenu(false); setModal("report") }} className="w-full flex items-center gap-2.5 px-3.5 h-10 text-meta text-red-700 hover:bg-red-50"><Flag size={15} /> Şikayet et</button>
                            {meta?.i_blocked
                                ? <button role="menuitem" type="button" onClick={() => { setMenu(false); act(() => api.delete(`/conversations/${conversationId}/block`), "Engel kaldırıldı.") }} className="w-full flex items-center gap-2.5 px-3.5 h-10 text-meta text-gray-800 hover:bg-gray-50"><Ban size={15} /> Engeli kaldır</button>
                                : <button role="menuitem" type="button" onClick={() => { setMenu(false); setModal("block") }} className="w-full flex items-center gap-2.5 px-3.5 h-10 text-meta text-red-700 hover:bg-red-50"><Ban size={15} /> Engelle</button>}
                        </div>
                    )}
                </div>
                {onClose && <button type="button" aria-label="Sohbeti kapat" onClick={onClose} className="w-9 h-9 flex items-center justify-center rounded-full hover:bg-gray-100 text-gray-500"><X size={18} /></button>}
            </div>

            {/* Mesaj akışı */}
            <div className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-5 py-4 space-y-2.5" style={bg.style}>
                <p className={`mx-auto w-fit max-w-[90%] text-center text-label rounded-full px-3 py-1 ${bg.dark ? "bg-white/10 text-white/80" : "bg-white/80 border border-gray-200 text-gray-600"}`}>
                    Telefon numaraları teklif kabul edilene kadar gizlidir. Ödemeyi yalnızca Teklif Meydanı üzerinden yapın.
                </p>
                {loading ? (
                    <div className="flex justify-center py-10"><Loader2 size={20} className={`animate-spin ${bg.dark ? "text-white/60" : "text-gray-400"}`} /></div>
                ) : messages.length === 0 ? (
                    <p className={`text-center text-meta py-10 ${bg.dark ? "text-white/70" : "text-gray-500"}`}>Henüz mesaj yok. Aşağıdan hazır bir soru seçebilir ya da kendi mesajınızı yazabilirsiniz.</p>
                ) : messages.map(m => {
                    const mine = m.sender_id === user?.id
                    const canEdit = mine && canSend && m.type === "text" && !m.removed_at && !m._optimistic && ageMs(m) < EDIT_MS
                    const canDelete = mine && !m.removed_at && !m._optimistic && ageMs(m) < DELETE_MS
                    return (
                        <div key={m.id} className={`group flex items-center gap-1 ${mine ? "justify-end" : "justify-start"}`}>
                            {(canEdit || canDelete) && (
                                <div className="relative order-first">
                                    <button type="button" onClick={() => setMsgMenu(v => (v === m.id ? null : m.id))} aria-label="Mesaj işlemleri" aria-haspopup="menu" aria-expanded={msgMenu === m.id}
                                            className={`w-7 h-7 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 focus:opacity-100 ${msgMenu === m.id ? "opacity-100" : ""} ${bg.dark ? "text-white/70 hover:bg-white/10" : "text-gray-500 hover:bg-black/5"}`}>
                                        <MoreVertical size={15} />
                                    </button>
                                    {msgMenu === m.id && (
                                        <div role="menu" className="absolute right-0 top-8 z-30 w-40 bg-white rounded-lg shadow-xl border border-gray-100 py-1" onMouseLeave={() => setMsgMenu(null)}>
                                            {canEdit && <button role="menuitem" type="button" onClick={() => startEdit(m)} className="w-full flex items-center gap-2 px-3 h-9 text-meta text-gray-800 hover:bg-gray-50"><Pencil size={14} /> Düzenle</button>}
                                            {canDelete && <button role="menuitem" type="button" onClick={() => removeMsg(m)} className="w-full flex items-center gap-2 px-3 h-9 text-meta text-red-700 hover:bg-red-50"><Trash2 size={14} /> Herkesten sil</button>}
                                        </div>
                                    )}
                                </div>
                            )}
                            <Bubble msg={m} mine={mine} dark={bg.dark} />
                        </div>
                    )
                })}
                <div ref={bottomRef} />
            </div>

            {statusBanner || (
                <>
                    {(quick.length > 0 || (prefs.saved_replies || []).length > 0) && (
                        <div className="px-3 pt-2 flex gap-1.5 overflow-x-auto border-t border-gray-100" aria-label="Hazır mesajlar">
                            {(prefs.saved_replies || []).map((r, i) => (
                                <button key={`s${i}`} type="button" onClick={() => send(r)} disabled={sending}
                                        className="shrink-0 h-7 px-3 rounded-full border border-brand bg-brand-soft text-label font-semibold text-gray-900 hover:bg-brand/40 disabled:opacity-50 max-w-[240px] truncate">{r}</button>
                            ))}
                            {quick.map(q => (
                                <button key={q.id} type="button" onClick={() => send(q.body, q.id)} disabled={sending}
                                        className="shrink-0 h-7 px-3 rounded-full border border-gray-300 bg-white text-label font-semibold text-gray-800 hover:border-gray-400 disabled:opacity-50">{q.label}</button>
                            ))}
                        </div>
                    )}
                    {editing && (
                        <div className="px-3 pt-2 flex items-center gap-2 border-t border-gray-100">
                            <Pencil size={13} className="text-header shrink-0" aria-hidden="true" />
                            <p className="flex-1 min-w-0 text-label text-gray-600 truncate"><b className="text-gray-900">Mesajı düzenliyorsun:</b> {editing.body}</p>
                            <button type="button" onClick={cancelEdit} className="text-label font-semibold text-header hover:underline">Vazgeç</button>
                        </div>
                    )}
                    <div className="p-3 flex items-end gap-2 relative">
                        <div className="relative">
                            <button type="button" onClick={() => setAttachOpen(v => !v)} aria-label="Ek gönder" aria-expanded={attachOpen}
                                    className="w-10 h-10 rounded-lg border border-gray-300 flex items-center justify-center hover:border-gray-400"><Plus size={18} className="text-header" /></button>
                            {attachOpen && (
                                <div className="absolute bottom-12 left-0 z-30 w-56 bg-white rounded-lg shadow-xl border border-gray-100 py-1.5">
                                    <button type="button" onClick={() => imgInput.current?.click()} className="w-full flex items-center gap-2.5 px-3.5 h-10 text-meta hover:bg-gray-50"><ImageIcon size={15} className="text-violet-700" /> Fotoğraf</button>
                                    <button type="button" onClick={shareLocation} className="w-full flex items-center gap-2.5 px-3.5 h-10 text-meta hover:bg-gray-50"><MapPin size={15} className="text-green-700" /> Konum</button>
                                    <button type="button" onClick={() => fileInput.current?.click()} className="w-full flex items-center gap-2.5 px-3.5 h-10 text-meta hover:bg-gray-50"><FileText size={15} className="text-blue-700" /> Belge (PDF)</button>
                                    <button type="button" onClick={() => { setAttachOpen(false); setRepliesDraft([...(prefs.saved_replies || []), ""]); setModal("replies") }} className="w-full flex items-center gap-2.5 px-3.5 h-10 text-meta hover:bg-gray-50"><Bookmark size={15} className="text-amber-700" /> Hazır cevaplarım</button>
                                </div>
                            )}
                            <input ref={imgInput} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={e => { upload(e.target.files?.[0]); e.target.value = "" }} />
                            <input ref={fileInput} type="file" accept="application/pdf" className="hidden" onChange={e => { upload(e.target.files?.[0]); e.target.value = "" }} />
                        </div>
                        <div className="relative">
                            <button type="button" onClick={() => setEmojiOpen(v => !v)} aria-label="Emoji ekle" aria-expanded={emojiOpen}
                                    className="w-10 h-10 rounded-lg border border-gray-300 flex items-center justify-center hover:border-gray-400"><Smile size={18} className="text-header" /></button>
                            {emojiOpen && (
                                <div className="absolute bottom-12 left-0 z-30 w-[300px] bg-white rounded-lg shadow-xl border border-gray-100" role="dialog" aria-label="Emojiler">
                                    <div className="flex border-b border-gray-100 px-1" role="tablist">
                                        {EMOJI_GROUPS.map(g => (
                                            <button key={g.key} type="button" role="tab" aria-selected={emojiTab === g.key} onClick={() => setEmojiTab(g.key)}
                                                    className={`flex-1 h-9 text-label font-semibold ${emojiTab === g.key ? "text-gray-900 border-b-2 border-brand" : "text-gray-500 hover:text-gray-800"}`}>{g.label}</button>
                                        ))}
                                    </div>
                                    <div className="grid grid-cols-8 gap-0.5 p-2 max-h-52 overflow-y-auto">
                                        {(EMOJI_GROUPS.find(g => g.key === emojiTab)?.list || []).map(em => (
                                            <button key={em} type="button" onClick={() => insertEmoji(em)} aria-label={em}
                                                    className="h-8 rounded-md text-[20px] leading-none hover:bg-gray-100">{em}</button>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                        <textarea ref={inputRef} aria-label="Mesajınız" value={body} onChange={e => setBody(e.target.value)} rows={1}
                                  onKeyDown={e => { if (e.key === "Escape" && editing) { cancelEdit(); return } if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send() } }}
                                  placeholder="Mesaj yaz… (Enter gönderir)"
                                  className="flex-1 resize-none rounded-lg border border-gray-300 px-3 py-2.5 text-body outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20 max-h-28" />
                        <button type="button" onClick={() => send()} disabled={sending || !body.trim()} aria-label="Gönder"
                                className="h-10 px-4 rounded-lg bg-brand hover:bg-brand-hover text-ink font-bold text-meta disabled:opacity-40 flex items-center gap-1.5">
                            {sending ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />} <span className="hidden sm:inline">{editing ? "Kaydet" : "Gönder"}</span>
                        </button>
                    </div>
                </>
            )}

            {/* Pencereler */}
            <Modal open={modal === "background"} onClose={() => setModal(null)} title="Sohbet zemini" size="sm">
                <p className="text-meta text-gray-600 mb-3">Seçtiğin zemin tüm sohbetlerinde, web ve mobilde kullanılır.</p>
                <div className="grid grid-cols-5 gap-3">
                    {Object.entries(CHAT_BACKGROUNDS).map(([k, v]) => (
                        <button key={k} type="button" onClick={() => pickBackground(k)} aria-pressed={prefs.background === k} aria-label={v.label}
                                className="flex flex-col items-center gap-1.5">
                            <span className={`w-12 h-12 rounded-full border ${prefs.background === k ? "border-2 border-gray-900" : "border-gray-300"}`} style={v.style} />
                            <span className="text-label text-gray-700">{v.label}</span>
                        </button>
                    ))}
                </div>
            </Modal>

            <Modal open={modal === "replies"} onClose={() => setModal(null)} title="Hazır cevaplarım" size="md">
                <p className="text-meta text-gray-600 mb-3">Sık yazdığın cümleleri kaydet; sohbette tek dokunuşla gönder. En fazla 15.</p>
                <div className="space-y-2">
                    {repliesDraft.map((r, i) => (
                        <div key={i} className="flex gap-2">
                            <input value={r} maxLength={300} onChange={e => setRepliesDraft(d => d.map((x, j) => (j === i ? e.target.value : x)))}
                                   placeholder="Ör. Araç hâlâ satışta, görmeye gelebilirsiniz." aria-label={`Hazır cevap ${i + 1}`}
                                   className="flex-1 h-10 rounded-md border border-gray-300 px-3 text-meta outline-none focus:border-purple-500" />
                            <button type="button" onClick={() => setRepliesDraft(d => d.filter((_, j) => j !== i))} aria-label="Sil" className="w-10 h-10 rounded-md border border-gray-200 flex items-center justify-center hover:bg-gray-50"><Trash2 size={15} className="text-gray-500" /></button>
                        </div>
                    ))}
                </div>
                <div className="flex items-center justify-between mt-4">
                    <button type="button" disabled={repliesDraft.length >= 15} onClick={() => setRepliesDraft(d => [...d, ""])} className="text-meta font-semibold text-header hover:underline disabled:opacity-40">+ Yeni ekle</button>
                    <button type="button" onClick={saveReplies} disabled={busy} className="h-10 px-5 rounded-lg bg-brand hover:bg-brand-hover font-bold text-meta disabled:opacity-50">Kaydet</button>
                </div>
            </Modal>

            <Modal open={modal === "close"} onClose={() => setModal(null)} title="Görüşmeyi sonlandır" size="sm">
                <p className="text-body text-gray-700">Görüşme kapanır ve iki taraf da mesaj gönderemez. İstersen daha sonra yeniden açabilirsin.</p>
                <div className="flex justify-end gap-2 mt-5">
                    <button type="button" onClick={() => setModal(null)} className="h-10 px-4 rounded-lg border border-gray-300 font-semibold text-meta">Vazgeç</button>
                    <button type="button" disabled={busy} onClick={() => act(() => api.post(`/conversations/${conversationId}/close`), "Görüşme sonlandırıldı.")} className="h-10 px-4 rounded-lg bg-header text-white font-bold text-meta disabled:opacity-50">Sonlandır</button>
                </div>
            </Modal>

            <Modal open={modal === "block"} onClose={() => setModal(null)} title="Engelle" size="sm">
                <p className="text-body text-gray-700"><b>{otherName}</b> engellensin mi? Artık birbirinize mesaj gönderemezsiniz. Engeli istediğin zaman kaldırabilirsin.</p>
                <div className="flex justify-end gap-2 mt-5">
                    <button type="button" onClick={() => setModal(null)} className="h-10 px-4 rounded-lg border border-gray-300 font-semibold text-meta">Vazgeç</button>
                    <button type="button" disabled={busy} onClick={() => act(() => api.post(`/conversations/${conversationId}/block`), "Kişi engellendi.")} className="h-10 px-4 rounded-lg bg-red-700 text-white font-bold text-meta disabled:opacity-50">Engelle</button>
                </div>
            </Modal>

            <Modal open={modal === "report"} onClose={() => setModal(null)} title="Şikayet et" size="md">
                <p className="text-meta text-gray-600 mb-3">Şikayetin moderasyon ekibine gider; karşı taraf kimin şikayet ettiğini görmez.</p>
                <fieldset className="border border-gray-200 rounded-lg divide-y divide-gray-100">
                    <legend className="sr-only">Şikayet nedeni</legend>
                    {(meta?.report_reasons || []).map(r => (
                        <label key={r.value} className="flex items-center gap-2.5 px-3 h-11 text-meta cursor-pointer hover:bg-gray-50">
                            <input type="radio" name="reason" value={r.value} checked={report.reason === r.value} onChange={() => setReport(x => ({ ...x, reason: r.value }))} className="accent-gray-800" />
                            {r.label}
                        </label>
                    ))}
                </fieldset>
                <textarea value={report.note} onChange={e => setReport(x => ({ ...x, note: e.target.value }))} maxLength={1000} rows={3}
                          placeholder="Açıklama (isteğe bağlı)" aria-label="Şikayet açıklaması"
                          className="mt-3 w-full rounded-lg border border-gray-300 px-3 py-2 text-meta outline-none focus:border-purple-500" />
                <label className="mt-2 flex items-center gap-2 text-meta text-gray-700">
                    <input type="checkbox" checked={report.block} onChange={e => setReport(x => ({ ...x, block: e.target.checked }))} className="accent-gray-800" /> Bu kişiyi ayrıca engelle
                </label>
                <div className="flex justify-end gap-2 mt-4">
                    <button type="button" onClick={() => setModal(null)} className="h-10 px-4 rounded-lg border border-gray-300 font-semibold text-meta">Vazgeç</button>
                    <button type="button" disabled={busy} onClick={() => act(() => api.post(`/conversations/${conversationId}/report`, report), "Şikayetiniz alındı.")} className="h-10 px-4 rounded-lg bg-red-700 text-white font-bold text-meta disabled:opacity-50">Şikayeti gönder</button>
                </div>
            </Modal>
        </div>
    )
}
