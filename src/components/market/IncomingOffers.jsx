import { useEffect, useMemo, useRef, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { Check, ChevronRight, Eye, Heart, History, Image as ImageIcon, Inbox, Loader2, MoreVertical, Scale, X, XCircle } from "lucide-react"
import api from "@/lib/axios"
import { Modal } from "@/components/ui/Modal.jsx"
import { useToast } from "@/components/ui/Toast.jsx"
import { TrustBadge } from "@/components/trust/Trust.jsx"
import { describeDynamicFieldValue } from "@/components/category/DynamicCategoryFields"

// ─────────────────────────────────────────────────────────────
// Gelen teklifler (talep sahibi) — 2026-12-03, Gökay: mobil "Gelen teklifler" ekranının web karşılığı.
//   üstte fiyat özeti (en düşük / ortalama / bütçen) · durum sekmeleri + sıralama (uyum, fiyat, mesafe, güven, tarih)
//   satır: araç resmi, satıcı + güven rozeti, uzaklık, %uyum, durum işaretleri (sarı çizgi = değerlendiriliyor,
//   yeşil = kabul, soluk = elendi/geri çekildi, "Opsiyonlu"/"Satıldı")
//   satırda "⋯ İşlemler" menüsü · onay kutularıyla çoklu seçim → toplu Karşılaştır / Favori / Reddet (5 sn geri al)
// ─────────────────────────────────────────────────────────────
const SORTS = [
    ["match_desc", "Uyum: en yüksek"], ["match_asc", "Uyum: en düşük"], ["price_asc", "Fiyat: en ucuz"], ["price_desc", "Fiyat: en pahalı"],
    ["near", "Mesafe: en yakın"], ["far", "Mesafe: en uzak"], ["trust_desc", "Firma güvenilirliği"], ["new", "En yeni"],
]
const FILTERS = [["all", "Tümü"], ["open", "Değerlendirmede"], ["accepted", "Kabul edilen"], ["rejected", "Elenen"], ["withdrawn", "Geri çekilen"], ["fav", "Favoriler"]]
const NA = Number.MAX_SAFE_INTEGER
const tl = v => `${Number(v).toLocaleString("tr-TR", { maximumFractionDigits: 0 })} ₺`
const short = v => (v >= 1e6 ? `${(v / 1e6).toLocaleString("tr-TR", { maximumFractionDigits: 2 })} M ₺` : tl(v))
const ago = iso => {
    const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000))
    return m < 60 ? `${m || 1} dk önce` : m < 1440 ? `${Math.round(m / 60)} sa önce` : `${Math.round(m / 1440)} gün önce`
}
const kmText = o => (o.distance_km == null ? null : o.distance_km < 5 ? "Aynı il" : `${o.distance_km} km`)
const picOf = o => o.portfolio_item?.images?.[0]?.url || o.portfolio_item?.features?.fotograflar?.[0]?.url || null
const hasDep = o => Number(o.deposit_amount) > 0
const sellerOf = o => o.user?.company_name || o.user?.name || "Satıcı"

// Talebin bir özelliği ilanda karşılanıyor mu? (mobil karşılaştırma ile aynı kural)
function matches(key, want, have) {
    if (have === undefined || have === null || have === "") return null
    if (key === "km" && typeof want === "string" && /^km_\d+$/.test(want)) return Number(have) <= Number(want.slice(3))
    if (key === "tramer_limit") return Number(have) <= Number(want)
    if (typeof want === "boolean") return !want || !!have
    if (Array.isArray(want)) return want.map(String).includes(String(have))
    if (typeof want === "object") return null
    return String(want).toLocaleLowerCase("tr-TR") === String(have).toLocaleLowerCase("tr-TR")
}

export default function IncomingOffers({ demand, offers, setOffers, reload, budget, schema = [] }) {
    const navigate = useNavigate()
    const toast = useToast()
    const [sort, setSort] = useState("match_desc")
    const [filter, setFilter] = useState("all")
    const [sel, setSel] = useState([])
    const [menu, setMenu] = useState(null) // açık "⋯" menüsünün teklif id'si
    const [confirm, setConfirm] = useState(null) // { kind: accept|reject|reopen|bulkReject, o? }
    const [busy, setBusy] = useState(false)
    const [undo, setUndo] = useState(null) // { os, left }
    const [compare, setCompare] = useState(false)
    const undoT = useRef(null)
    const open = ["active", "pending"].includes(demand.status)
    const canAct = o => open && ["pending", "reviewing"].includes(o.status) && !o.on_hold_since
    const detail = o => `/market/${demand.id}/offers/${o.id}`

    const rows = useMemo(() => {
        const n = (v, d) => (v === null || v === undefined ? d : Number(v))
        const f = offers.filter(o => filter === "all" ? true : filter === "fav" ? o.is_favorited : filter === "open" ? ["pending", "reviewing"].includes(o.status) : o.status === filter)
        const by = {
            match_desc: (a, b) => n(b.match_percent, -1) - n(a.match_percent, -1) || Number(a.price) - Number(b.price),
            match_asc: (a, b) => n(a.match_percent, NA) - n(b.match_percent, NA),
            price_asc: (a, b) => Number(a.price) - Number(b.price),
            price_desc: (a, b) => Number(b.price) - Number(a.price),
            near: (a, b) => n(a.distance_km, NA) - n(b.distance_km, NA),
            far: (a, b) => n(b.distance_km, -1) - n(a.distance_km, -1),
            trust_desc: (a, b) => n(b.seller_card?.trust, -1) - n(a.seller_card?.trust, -1),
            new: (a, b) => String(b.created_at).localeCompare(String(a.created_at)),
        }
        return [...f].sort(by[sort])
    }, [offers, sort, filter])
    const prices = offers.filter(o => o.status !== "withdrawn").map(o => Number(o.price)).filter(Boolean)
    const min = prices.length ? Math.min(...prices) : null
    const avg = prices.length ? prices.reduce((a, b) => a + b, 0) / prices.length : null
    const hasAccepted = offers.some(o => o.status === "accepted")
    const selected = offers.filter(o => sel.includes(o.id))
    const selRejectable = selected.filter(canAct)

    useEffect(() => () => clearInterval(undoT.current), [])
    useEffect(() => {
        if (menu == null) return
        const close = e => { if (!e.target.closest?.("[data-offer-menu]")) setMenu(null) }
        document.addEventListener("mousedown", close)
        return () => document.removeEventListener("mousedown", close)
    }, [menu])

    const errMsg = e => e?.response?.data?.message || "İşlem yapılamadı."
    const post = async (o, path) => {
        const r = await api.post(`/buyer/offers/${o.id}/${path}`)
        return r.data
    }
    const toggleFav = async o => {
        try { const r = await post(o, "favorite"); setOffers(l => l.map(x => (x.id === o.id ? { ...x, is_favorited: r.is_favorited } : x))) }
        catch (e) { toast({ message: errMsg(e), type: "error" }) }
    }
    const review = async o => {
        try { const r = await post(o, "review"); toast({ message: r?.message || "Değerlendirmeye alındı." }); reload() }
        catch (e) { toast({ message: errMsg(e), type: "error" }) }
    }
    const startUndo = os => {
        clearInterval(undoT.current)
        setUndo({ os, left: 5 })
        undoT.current = setInterval(() => setUndo(u => {
            if (!u) return u
            if (u.left <= 1) {
                clearInterval(undoT.current)
                ;(async () => { for (const x of u.os) { try { await post(x, "reject") } catch { /* tek tek dene */ } } reload() })()
                return null
            }
            return { ...u, left: u.left - 1 }
        }), 1000)
    }
    const cancelUndo = () => { clearInterval(undoT.current); setUndo(null); toast({ message: "Reddetme geri alındı." }) }

    const doConfirm = async () => {
        const { kind, o } = confirm
        if (kind === "reject") { setConfirm(null); startUndo([o]); return }
        if (kind === "bulkReject") { setConfirm(null); setSel([]); startUndo(selRejectable); return }
        setBusy(true)
        try {
            const r = await post(o, kind)
            setConfirm(null)
            if (kind === "accept" && r?.deposit_url) { toast({ message: r.message }); navigate(r.deposit_url); return }
            toast({ message: r?.message || (kind === "reopen" ? "Teklif yeniden değerlendirmede." : "Teklif kabul edildi.") })
            reload()
        } catch (e) { toast({ message: errMsg(e), type: "error" }) } finally { setBusy(false) }
    }
    const bulkFav = async () => {
        const add = selected.some(o => !o.is_favorited)
        for (const o of selected) if (!!o.is_favorited !== add) { try { await post(o, "favorite") } catch { /* devam */ } }
        setSel([]); reload()
    }
    const toggleSel = id => setSel(s => (s.includes(id) ? s.filter(x => x !== id) : [...s, id]))

    const menuItems = o => [
        { key: "open", label: "Detayı aç", run: () => navigate(detail(o)) },
        ...(canAct(o) ? [
            { key: "accept", label: hasDep(o) ? `Opsiyonla · ${tl(o.deposit_amount)} kapora` : "Kabul et", cls: "text-green-800", run: () => setConfirm({ kind: "accept", o }) },
            ...(o.status === "pending" ? [{ key: "review", label: "Değerlendirmeye al", cls: "text-amber-800", run: () => review(o) }] : []),
        ] : []),
        ...(o.status === "rejected" && o.can_reopen && open ? [{ key: "reopen", label: "Yeniden değerlendir", cls: "text-amber-800", run: () => setConfirm({ kind: "reopen", o }) }] : []),
        { key: "fav", label: o.is_favorited ? "Favorilerden çıkar" : "Favorilere ekle", run: () => toggleFav(o) },
        ...(canAct(o) ? [{ key: "reject", label: "Reddet", cls: "text-red-700", run: () => setConfirm({ kind: "reject", o }) }] : []),
    ]
    const menuNote = o => (canAct(o) ? null
        : o.status === "rejected" ? (o.can_reopen ? "Bu teklif elendi. İstersen bir kez yeniden değerlendirmeye alabilirsin." : "Bu teklif elendi; yeniden değerlendirme süresi geçti ya da daha önce kullanıldı.")
        : o.status === "accepted" ? "Bu teklifi kabul ettin. Kapora ve satış adımları teklif detayında."
        : o.status === "withdrawn" ? "Satıcı bu teklifi geri çekti."
        : o.on_hold_since ? "Ürün başka bir alıcının opsiyonunda; opsiyon biterse yeniden işlem yapabilirsin."
        : !open ? "Talep kapalı olduğu için tekliflerde işlem yapılamaz." : null)

    return (
        <div className="space-y-3">
            {/* Fiyat özeti */}
            {prices.length > 0 && (
                <dl className="grid grid-cols-3 divide-x divide-gray-100 rounded-lg border border-gray-200 bg-white">
                    {[["En düşük", short(min), "text-green-700"], ["Ortalama", short(avg), "text-gray-900"], ["Bütçen", budget ? short(Number(budget)) : "—", "text-gray-900"]].map(([l, v, c]) => (
                        <div key={l} className="px-2 py-2.5 text-center">
                            <dt className="text-label text-gray-500">{l}</dt>
                            <dd className={`text-emph font-bold tabular-nums ${c}`}>{v}</dd>
                        </div>
                    ))}
                </dl>
            )}

            <div className="flex items-center justify-between gap-2 flex-wrap">
                <div role="tablist" aria-label="Teklif durumu" className="flex items-center gap-0.5 p-0.5 rounded-lg bg-gray-100 flex-wrap">
                    {FILTERS.map(([k, l]) => (
                        <button key={k} type="button" role="tab" aria-selected={filter === k} onClick={() => setFilter(k)}
                                className={`h-7 px-2.5 rounded-md text-label font-semibold whitespace-nowrap transition-colors ${filter === k ? "bg-header text-white shadow-sm" : "text-gray-600 hover:text-ink"}`}>{l}</button>
                    ))}
                </div>
                <select value={sort} onChange={e => setSort(e.target.value)} aria-label="Teklif sıralaması"
                        className="h-8 text-meta text-gray-700 bg-white border border-gray-300 rounded-md px-2 outline-none cursor-pointer focus:border-header">
                    {SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
            </div>

            {offers.length === 0 ? (
                <div className="text-center py-6">
                    <div className="w-11 h-11 rounded-full bg-gray-100 flex items-center justify-center mx-auto mb-2"><Inbox className="text-gray-400" size={18} /></div>
                    <p className="text-meta font-bold text-gray-700">Henüz teklif iletilmemiş</p>
                    <p className="text-meta text-gray-500 mt-1">Yeni teklifler geldiğinde burada listeleyeceğiz.</p>
                </div>
            ) : rows.length === 0 ? (
                <p className="text-meta font-semibold text-gray-600 text-center py-6">Bu filtreye uyan teklif yok</p>
            ) : (
                <>
                    {sel.length === 0 && <p className="text-label text-gray-500">İpucu: satırdaki <b>⋯</b> ile işlemler (opsiyonla, değerlendir, reddet…); onay kutularıyla birden çok teklif seçip karşılaştırabilir ya da toplu reddedebilirsin.</p>}
                    <ul className="divide-y divide-gray-100 rounded-lg border border-gray-200 bg-white">
                        {rows.map(o => {
                            const it = o.portfolio_item
                            const pic = picOf(o)
                            const accepted = o.status === "accepted"
                            const reviewing = o.status === "reviewing"
                            const faded = ["rejected", "withdrawn"].includes(o.status)
                            const sold = it?.status === "sold" && !accepted
                            const held = !!o.on_hold_since && !["accepted", "rejected"].includes(o.status)
                            const picked = sel.includes(o.id)
                            const undoing = undo?.os.some(x => x.id === o.id)
                            const statusLine = sold ? ["Ürün başka alıcıya satıldı", "text-red-700"] : held ? ["Başka alıcı opsiyonladı", "text-amber-800"]
                                : accepted ? [`Kabul edildi${o.deposit_status === "awaiting_payment" ? " · kapora bekleniyor" : o.deposit_status === "paid" ? " · opsiyonda" : ""}`, "text-green-700"]
                                : reviewing ? ["Değerlendiriyorsun", "text-amber-800"]
                                : undoing ? [`Eleniyor… ${undo.left}`, "text-red-700"]
                                : o.status === "rejected" ? [o.can_reopen ? "Elendi · yeniden değerlendirilebilir" : hasAccepted ? "Elendi (opsiyon yapıldı)" : "Elendi", o.can_reopen ? "text-amber-800" : "text-gray-500"]
                                : o.status === "withdrawn" ? ["Geri çekildi", "text-gray-500"] : null
                            const pct = o.match_percent
                            const pctCls = pct == null ? "" : pct >= 75 ? "bg-green-600" : pct >= 40 ? "bg-amber-500" : "bg-red-600"
                            return (
                                <li key={o.id} className={`relative flex items-center gap-3 px-3 py-2.5 border-l-4 ${reviewing ? "border-l-amber-400" : "border-l-transparent"} ${accepted ? "bg-green-50" : picked ? "bg-brand-soft/60" : ""}`}>
                                    <input type="checkbox" checked={picked} onChange={() => toggleSel(o.id)} aria-label={`${it?.title || "Teklif"} seç`}
                                           className="w-4 h-4 rounded border-gray-300 accent-[var(--color-header)] shrink-0" />
                                    <div className={`flex items-center gap-3 flex-1 min-w-0 ${faded && !picked ? "opacity-55" : ""}`}>
                                        <Link to={detail(o)} className="relative w-20 h-14 rounded-md bg-gray-100 overflow-hidden shrink-0 flex items-center justify-center" tabIndex={-1} aria-hidden="true">
                                            {pic ? <img src={pic} alt="" loading="lazy" className="w-full h-full object-cover" /> : <ImageIcon size={16} className="text-gray-300" />}
                                            {held && <span className="absolute bottom-0.5 left-0.5 bg-brand text-ink text-[10px] font-bold px-1 rounded">Opsiyonlu</span>}
                                            {sold && <span className="absolute bottom-0.5 left-0.5 bg-gray-900 text-white text-[10px] font-bold px-1 rounded">Satıldı</span>}
                                        </Link>
                                        <div className="min-w-0 flex-1">
                                            <Link to={detail(o)} className="block text-body font-semibold text-gray-900 truncate hover:underline">
                                                {o.is_favorited && <Heart size={12} className="inline text-red-600 fill-current mr-1 -mt-0.5" aria-label="Favori" />}{it?.title || "Teklif"}
                                            </Link>
                                            <span className="flex items-center gap-2 min-w-0">
                                                <span className="text-meta text-gray-600 truncate">{sellerOf(o)}</span>
                                                <TrustBadge info={o.seller_card?.trust_info} to={o.seller_card?.store_url} />
                                            </span>
                                            {statusLine
                                                ? <span className={`block text-meta font-semibold truncate ${statusLine[1]}`}>{statusLine[0]}</span>
                                                : <span className="block text-meta text-gray-500 truncate">{[kmText(o), ago(o.created_at), o.option_days ? `${o.option_days} gün opsiyon` : null].filter(Boolean).join(" · ")}</span>}
                                            {o.seller_card?.trust_info?.backouts >= 2 && <span className="mt-0.5 inline-block text-label text-amber-900 bg-amber-50 rounded px-1.5 py-0.5">Son 12 ayda kabul edilen {o.seller_card.trust_info.backouts} teklifinden vazgeçti</span>}
                                        </div>
                                        <div className="text-right shrink-0">
                                            <p className={`text-emph font-bold tabular-nums ${accepted ? "text-green-700" : "text-gray-900"}`}>{tl(o.price)}</p>
                                            {pct != null && <span className={`inline-block mt-0.5 text-label font-bold text-white rounded px-1.5 py-0.5 ${pctCls}`}>%{pct} uyum</span>}
                                        </div>
                                    </div>
                                    <div className="relative shrink-0" data-offer-menu>
                                        <button type="button" onClick={() => setMenu(m => (m === o.id ? null : o.id))} aria-label="İşlemler" aria-haspopup="menu" aria-expanded={menu === o.id}
                                                className="w-9 h-9 rounded-md border border-gray-300 hover:border-gray-400 flex items-center justify-center text-gray-600"><MoreVertical size={16} /></button>
                                        {menu === o.id && (
                                            <div role="menu" className="absolute right-0 top-10 z-30 w-64 bg-white rounded-lg shadow-xl border border-gray-100 py-1.5">
                                                {menuItems(o).map(m => (
                                                    <button key={m.key} role="menuitem" type="button" onClick={() => { setMenu(null); m.run() }}
                                                            className={`w-full text-left px-3.5 h-10 text-meta font-semibold hover:bg-gray-50 ${m.cls || "text-gray-800"}`}>{m.label}</button>
                                                ))}
                                                {menuNote(o) && <p className="px-3.5 pt-1.5 pb-1 text-label text-gray-500 border-t border-gray-100 mt-1">{menuNote(o)}</p>}
                                            </div>
                                        )}
                                    </div>
                                </li>
                            )
                        })}
                    </ul>

                    {/* İşaretlerin anlamı (mobil ile aynı) */}
                    <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-label text-gray-600" aria-label="İşaretlerin anlamı">
                        <span className="flex items-center gap-1.5"><span className="w-1 h-4 rounded bg-amber-400" aria-hidden="true" /> Değerlendiriyorsun (satıcı da görür)</span>
                        <span className="flex items-center gap-1.5"><span className="w-4 h-4 rounded bg-green-50 border border-green-200" aria-hidden="true" /> Opsiyonlandı / kabul edildi</span>
                        <span className="flex items-center gap-1.5"><span className="w-4 h-4 rounded bg-gray-200 opacity-60" aria-hidden="true" /> Elendi ya da geri çekildi</span>
                        <span className="flex items-center gap-1.5"><span className="bg-brand text-ink text-[10px] font-bold px-1 rounded">Opsiyonlu</span> Başka alıcının opsiyonunda</span>
                    </div>
                </>
            )}

            {/* Toplu işlem çubuğu */}
            {sel.length > 0 && (
                <div className="sticky bottom-3 z-20 flex flex-wrap items-center gap-2 rounded-lg bg-header text-white px-3 py-2.5 shadow-lg" role="region" aria-label="Seçilen teklifler">
                    <span className="text-meta font-semibold flex-1">{sel.length} teklif seçildi</span>
                    <button type="button" onClick={() => setCompare(true)} disabled={sel.length < 2}
                            className="h-9 px-3 rounded-md bg-brand text-ink text-meta font-bold disabled:opacity-40 inline-flex items-center gap-1.5"><Scale size={14} /> Karşılaştır</button>
                    <button type="button" onClick={bulkFav} className="h-9 px-3 rounded-md bg-white/10 hover:bg-white/20 text-meta font-semibold inline-flex items-center gap-1.5">
                        <Heart size={14} /> {selected.some(o => !o.is_favorited) ? "Favori" : "Favoriden çık"}
                    </button>
                    <button type="button" onClick={() => setConfirm({ kind: "bulkReject" })} disabled={!selRejectable.length}
                            className="h-9 px-3 rounded-md bg-red-600 hover:bg-red-700 text-meta font-semibold disabled:opacity-40 inline-flex items-center gap-1.5"><XCircle size={14} /> Reddet{selRejectable.length ? ` (${selRejectable.length})` : ""}</button>
                    <button type="button" onClick={() => setSel([])} className="h-9 px-2 rounded-md text-meta font-semibold text-white/80 hover:text-white">Vazgeç</button>
                </div>
            )}

            {undo && (
                <div role="status" className="sticky bottom-3 z-30 flex items-center justify-between gap-2 rounded-lg bg-gray-900 text-white px-3 py-2.5 shadow-lg">
                    <span className="text-meta">{undo.os.length > 1 ? `${undo.os.length} teklif` : "Teklif"} eleniyor… <b className="tabular-nums">{undo.left}</b></span>
                    <button type="button" onClick={cancelUndo} className="h-8 px-3 rounded-md bg-brand text-ink text-meta font-bold">Geri al</button>
                </div>
            )}

            {/* Onay pencereleri (mobil metinleriyle aynı) */}
            <Modal open={!!confirm} onClose={() => !busy && setConfirm(null)} size="sm"
                   title={!confirm ? "" : confirm.kind === "reject" ? "Teklifi reddet" : confirm.kind === "bulkReject" ? "Seçilenleri reddet" : confirm.kind === "reopen" ? "Yeniden değerlendir" : hasDep(confirm.o) ? "Opsiyonla" : "Teklifi kabul et"}>
                {confirm && (
                    <div className="space-y-3">
                        {confirm.kind === "reopen" ? <p className="text-body text-gray-700">Teklif tekrar <b>değerlendirmede</b> olur ve satıcıya bildirim gider. Her teklif yalnızca bir kez geri alınabilir.</p>
                            : confirm.kind === "reject" ? <p className="text-body text-gray-700"><b>{tl(confirm.o.price)}</b> teklif elenecek. 5 saniye içinde geri alabilirsin.</p>
                            : confirm.kind === "bulkReject" ? <p className="text-body text-gray-700">Seçtiğin <b>{selRejectable.length} teklif</b> elenecek{selected.length > selRejectable.length ? ` (işlem yapılamayan ${selected.length - selRejectable.length} teklif atlanır)` : ""}. 5 saniye içinde geri alabilirsin.</p>
                            : <>
                                <p className="text-body text-gray-700">Ürün <b>{confirm.o.option_days ?? 7} gün</b> senin için ayrılır, bu talebe gelen diğer teklifler elenir ve iletişim bilgileri karşılıklı paylaşılır.</p>
                                {hasDep(confirm.o) && <p className="text-body text-gray-700">Sonraki adım: <b>{tl(confirm.o.deposit_amount)}</b> kaporayı Teklif Meydanı hesabına ödersin; satış olunca fiyattan düşülür.</p>}
                            </>}
                        <div className="flex justify-end gap-2 pt-1">
                            <button type="button" onClick={() => setConfirm(null)} disabled={busy} className="h-10 px-4 rounded-lg border border-gray-300 text-body font-semibold text-gray-700">Vazgeç</button>
                            <button type="button" onClick={doConfirm} disabled={busy}
                                    className={`h-10 px-4 rounded-lg text-body font-bold inline-flex items-center gap-2 disabled:opacity-50 ${["reject", "bulkReject"].includes(confirm.kind) ? "bg-red-600 hover:bg-red-700 text-white" : confirm.kind === "reopen" ? "bg-amber-500 hover:bg-amber-600 text-ink" : "bg-brand hover:bg-brand-hover text-ink"}`}>
                                {busy && <Loader2 size={15} className="animate-spin" />}
                                {confirm.kind === "reject" ? "Reddet" : confirm.kind === "bulkReject" ? `${selRejectable.length} teklifi reddet` : confirm.kind === "reopen" ? "Yeniden değerlendir" : hasDep(confirm.o) ? "Opsiyonla" : "Kabul et"}
                            </button>
                        </div>
                    </div>
                )}
            </Modal>

            <CompareModal open={compare} onClose={() => setCompare(false)} offers={selected} demand={demand} schema={schema}
                          onAccept={o => { setCompare(false); setConfirm({ kind: "accept", o }) }} canAct={canAct} detail={detail} />
        </div>
    )
}

/** Seçilen teklifleri yan yana karşılaştırma (mobil "Karşılaştır" ekranının web karşılığı) */
function CompareModal({ open, onClose, offers, demand, schema, onAccept, canAct, detail }) {
    const sorted = [...offers].sort((a, b) => Number(a.price) - Number(b.price))
    const want = (schema || []).filter(f => f.key && !["konum", "il", "ilce", "mahalleler"].includes(f.key) && !String(f.type || "").startsWith("system_")
        && !["divider", "info_text", "file"].includes(f.type)).map(f => ({ f, v: demand.features?.[f.key] }))
        .filter(x => x.v !== undefined && x.v !== null && x.v !== "" && x.v !== false && !(Array.isArray(x.v) && !x.v.length))
    const Row = ({ title, cells, zebra }) => (
        <tr className={zebra ? "bg-gray-50" : ""}>
            <th scope="row" className="text-left text-meta font-semibold text-gray-600 px-3 py-2 align-top w-40">{title}</th>
            {cells.map((c, i) => <td key={i} className="text-body text-gray-900 px-3 py-2 align-top">{c}</td>)}
        </tr>
    )
    return (
        <Modal open={open} onClose={onClose} title={`${sorted.length} teklif karşılaştırması`} size="5xl">
            <div className="overflow-auto max-h-[70vh] -mx-1">
                <table className="min-w-full border-collapse">
                    <thead>
                        <tr>
                            <th className="w-40" />
                            {sorted.map((o, i) => (
                                <th key={o.id} scope="col" className={`text-left px-3 py-2 align-top min-w-[170px] ${i === 0 ? "bg-brand-soft border-b-4 border-brand" : "border-b border-gray-100"}`}>
                                    {i === 0 && <span className="inline-block text-[10px] font-bold bg-brand text-ink rounded px-1.5 py-0.5 mb-1">En iyi fiyat</span>}
                                    <Link to={detail(o)} className="block text-meta font-semibold text-gray-900 hover:underline truncate">{sellerOf(o)}</Link>
                                    <span className="block text-title font-bold tabular-nums">{tl(o.price)}</span>
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        <Row zebra title="Uyum" cells={sorted.map(o => o.match_percent == null ? "—" : <b className={o.match_percent >= 75 ? "text-green-700" : o.match_percent >= 40 ? "text-amber-700" : "text-red-700"}>%{o.match_percent}</b>)} />
                        <Row title="Güven" cells={sorted.map(o => <TrustBadge key={o.id} info={o.seller_card?.trust_info} />)} />
                        <Row zebra title="Opsiyon" cells={sorted.map(o => (o.option_days ? `${o.option_days} gün` : "—"))} />
                        <Row title="Kapora" cells={sorted.map(o => (hasDep(o) ? tl(o.deposit_amount) : "Yok"))} />
                        <Row zebra title="Uzaklık" cells={sorted.map(o => kmText(o) || "—")} />
                        <Row title="İlan" cells={sorted.map(o => o.portfolio_item?.title || "—")} />
                        {want.length > 0 && <tr><th colSpan={sorted.length + 1} className="text-left text-label font-semibold text-gray-500 px-3 pt-4 pb-1">Talebindeki özellikler</th></tr>}
                        {want.map(({ f, v }, ri) => (
                            <Row key={f.key} zebra={ri % 2 === 0} title={f.type === "toggle" ? f.label : `${f.label}: ${describeDynamicFieldValue(f, v) || "—"}`} cells={sorted.map(o => {
                                const have = o.portfolio_item?.features?.[f.key]
                                const m = matches(f.key, v, have)
                                if (m === null) return <span className="text-meta text-gray-400">belirtilmemiş</span>
                                const shown = f.type === "toggle" ? (have ? "Var" : "Yok") : (describeDynamicFieldValue(f, have) || String(have))
                                return <span className={`inline-flex items-center gap-1 ${m ? "text-green-700" : "text-red-700"}`}>{m ? <Check size={14} strokeWidth={3} /> : <X size={14} strokeWidth={3} />} {shown}</span>
                            })} />
                        ))}
                        <tr>
                            <th />
                            {sorted.map(o => (
                                <td key={o.id} className="px-3 py-3">
                                    {canAct(o)
                                        ? <button type="button" onClick={() => onAccept(o)} className="h-9 px-3 rounded-md bg-ink text-white text-meta font-bold">{hasDep(o) ? "Opsiyonla" : "Kabul et"}</button>
                                        : <Link to={detail(o)} className="inline-flex items-center gap-1 text-meta font-semibold text-header hover:underline"><Eye size={13} /> Detay <ChevronRight size={13} /></Link>}
                                </td>
                            ))}
                        </tr>
                    </tbody>
                </table>
            </div>
            <p className="text-label text-gray-500 mt-3 flex items-center gap-1.5"><History size={12} aria-hidden="true" /> Uyum: talebinde belirttiğin özelliklerin, teklif edilen ilanda karşılanma oranı (ilanda belirtilmeyenler hesaba katılmaz).</p>
        </Modal>
    )
}
