// ─────────────────────────────────────────────────────────────
// RadarPage.jsx — Route: /radarim (2026-10-13, Gökay: "Radar")
// Kullanıcının kayıtlı radarları: aç/kapat, günlük e-posta özeti, son
// eşleşen talepler, listeyi aç, sil. Radar; il sayfası ve Pazaryeri'ndeki
// "Radara ekle" düğmesiyle (bkz. components/radar/RadarButton.jsx) eklenir.
// ─────────────────────────────────────────────────────────────
import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { Radar, Bell, BellOff, Mail, Trash2, ChevronDown, ExternalLink, Loader2, MapPin, Tag, Search, SlidersHorizontal, Plus, Image as ImageIcon } from "lucide-react"
import Header from "@/components/layout/Header"
import Footer from "@/components/layout/Footer"
import PageMain from "@/components/layout/PageMain.jsx"
import DemandRow from "@/components/demand/DemandRow.jsx"
import { useToast } from "@/components/ui/Toast"
import { usePageTitle } from "@/hooks/usePageTitle"
import api from "@/lib/axios"
import { fetchRadars, invalidateRadars, radarListUrl } from "@/lib/radar"

function timeAgo(iso) {
    if (!iso) return null
    const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000)
    if (s < 3600) return `${Math.max(1, Math.floor(s / 60))} dk önce`
    if (s < 86400) return `${Math.floor(s / 3600)} saat önce`
    return `${Math.floor(s / 86400)} gün önce`
}

function Switch({ checked, onChange, label, icon: Icon, disabled }) {
    return (
        <button type="button" role="switch" aria-checked={checked} onClick={onChange} disabled={disabled}
                className="inline-flex items-center gap-2 text-[12px] font-medium text-gray-700 disabled:opacity-50">
            <span className={`relative w-8 h-[18px] rounded-full transition-colors ${checked ? "bg-purple-700" : "bg-gray-300"}`}>
                <span className={`absolute top-[2px] w-[14px] h-[14px] rounded-full bg-white shadow transition-all ${checked ? "left-[16px]" : "left-[2px]"}`} />
            </span>
            {Icon && <Icon size={13} className="text-gray-400" aria-hidden="true" />}{label}
        </button>
    )
}

// İlan takibi eşleşmesi — Vitrin'deki ilan detayına (?ilan=) gider.
function ListingRow({ item }) {
    return (
        <li className="bg-white border border-gray-200 rounded-md mb-2">
            <Link to={`/vitrin?ilan=${item.id}`} className="flex items-center gap-3 p-2.5 hover:bg-gray-50 rounded-md">
                <span className="w-11 h-11 rounded-md bg-gray-100 overflow-hidden flex items-center justify-center shrink-0">
                    {item.cover_url ? <img src={item.cover_url} alt="" loading="lazy" className="w-full h-full object-cover" /> : <ImageIcon size={15} className="text-gray-300" />}
                </span>
                <span className="flex-1 min-w-0">
                    <span className="block text-[12.5px] font-semibold text-gray-900 truncate">{item.title}</span>
                    <span className="block text-[11px] text-gray-500 truncate">{[item.category, item.district].filter(Boolean).join(" · ")}{item.status !== "available" ? " · artık satışta değil" : ""}</span>
                </span>
                {item.price && <span className="text-[12.5px] font-semibold text-purple-700 tabular-nums shrink-0">{Number(item.price).toLocaleString("tr-TR")} ₺</span>}
            </Link>
        </li>
    )
}

function RadarCard({ radar, onChange, onDelete }) {
    const toast = useToast()
    const [open, setOpen] = useState(false)
    const [matches, setMatches] = useState(null)
    const [busy, setBusy] = useState(false)

    useEffect(() => {
        if (!open || matches) return
        api.get(`/radars/${radar.id}/matches`).then(r => setMatches(r.data.data || [])).catch(() => setMatches([]))
    }, [open, matches, radar.id])

    const patch = async (body) => {
        setBusy(true)
        try {
            const r = await api.patch(`/radars/${radar.id}`, body)
            onChange(r.data.data)
        } catch { toast({ type: "error", message: "Değişiklik kaydedilemedi." }) }
        finally { setBusy(false) }
    }

    const chips = [
        { icon: MapPin, text: radar.il ? [radar.ilce, radar.il].filter(Boolean).join(", ") : "Türkiye geneli" },
        radar.category_name && { icon: Tag, text: radar.category_name },
        radar.search && { icon: Search, text: `“${radar.search}”` },
        radar.filters && Object.keys(radar.filters).length > 0 && { icon: SlidersHorizontal, text: `${Object.keys(radar.filters).length} filtre` },
    ].filter(Boolean)

    return (
        <li className={`bg-white rounded-lg shadow-sm overflow-hidden ${radar.is_active ? "" : "opacity-75"}`}>
            <div className="p-4 flex flex-col sm:flex-row sm:items-start gap-3">
                <span className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${radar.is_active ? "bg-purple-50 text-purple-700" : "bg-gray-100 text-gray-400"}`}>
                    <Radar size={20} aria-hidden="true" />
                </span>
                <div className="flex-1 min-w-0">
                    <h2 className="text-[14px] font-semibold text-gray-900 truncate flex items-center gap-2">
                        <span className="truncate">{radar.label}</span>
                        <span className={`shrink-0 text-[10.5px] font-semibold px-1.5 py-0.5 rounded ${radar.target === "listings" ? "bg-orange-50 text-orange-700" : "bg-purple-50 text-purple-700"}`}>
                            {radar.target === "listings" ? "İlan takibi" : "Talep takibi"}
                        </span>
                    </h2>
                    <div className="flex flex-wrap gap-1.5 mt-1.5">
                        {chips.map(({ icon: Icon, text }) => (
                            <span key={text} className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-gray-100 text-[11.5px] text-gray-700">
                                <Icon size={11} className="text-gray-400" aria-hidden="true" />{text}
                            </span>
                        ))}
                    </div>
                    <p className="text-[12px] text-gray-500 mt-2">
                        {radar.matches_week > 0
                            ? <><span className="font-semibold text-purple-700">{radar.matches_week} yeni {radar.target === "listings" ? "ilan" : "talep"}</span> son 7 günde</>
                            : `Son 7 günde eşleşen ${radar.target === "listings" ? "ilan" : "talep"} yok`}
                        {radar.last_match_at && <> · son eşleşme {timeAgo(radar.last_match_at)}</>}
                    </p>
                </div>
                <div className="flex sm:flex-col items-center sm:items-end gap-x-4 gap-y-2 flex-wrap">
                    <Switch checked={radar.is_active} disabled={busy} icon={radar.is_active ? Bell : BellOff}
                            label={radar.is_active ? "Bildirim açık" : "Duraklatıldı"} onChange={() => patch({ is_active: !radar.is_active })} />
                    <Switch checked={radar.email_digest} disabled={busy || !radar.is_active} icon={Mail}
                            label="Günlük e-posta" onChange={() => patch({ email_digest: !radar.email_digest })} />
                </div>
            </div>
            <div className="flex items-center gap-1 px-2 py-1.5 border-t border-gray-100 bg-gray-50/60">
                <button type="button" onClick={() => setOpen(o => !o)} aria-expanded={open}
                        className="inline-flex items-center gap-1 px-2.5 h-8 rounded-md text-[12px] font-semibold text-gray-700 hover:bg-white">
                    <ChevronDown size={14} className={`transition-transform ${open ? "rotate-180" : ""}`} /> Eşleşen {radar.target === "listings" ? "ilanlar" : "talepler"}
                </button>
                <Link to={radarListUrl(radar)} className="inline-flex items-center gap-1 px-2.5 h-8 rounded-md text-[12px] font-semibold text-gray-700 hover:bg-white">
                    <ExternalLink size={13} /> Listeyi aç
                </Link>
                <span className="flex-1" />
                <button type="button" onClick={() => onDelete(radar)}
                        className="inline-flex items-center gap-1 px-2.5 h-8 rounded-md text-[12px] font-semibold text-gray-500 hover:text-red-600 hover:bg-white">
                    <Trash2 size={13} /> Sil
                </button>
            </div>
            {open && (
                <div className="px-3 pt-3 pb-1 border-t border-gray-100">
                    {matches === null
                        ? <p className="flex items-center gap-2 text-[12px] text-gray-500 pb-3"><Loader2 size={13} className="animate-spin" /> Yükleniyor…</p>
                        : matches.length === 0
                            ? <p className="text-[12px] text-gray-500 pb-3">Bu radar kaydedildikten sonra henüz uyan yeni {radar.target === "listings" ? "ilan" : "talep"} gelmedi. Mevcut {radar.target === "listings" ? "ilanları" : "talepleri"} görmek için “Listeyi aç”a tıklayın.</p>
                            : radar.target === "listings"
                                ? <ul className="flex flex-col">{matches.map(it => <ListingRow key={it.id} item={it} />)}</ul>
                                : <ul className="flex flex-col">{matches.map(d => <DemandRow key={d.id} compact demand={d} />)}</ul>}
                </div>
            )}
        </li>
    )
}

export default function RadarPage() {
    usePageTitle("Radarım")
    const toast = useToast()
    const [data, setData] = useState(null)

    useEffect(() => {
        fetchRadars(true).then(setData).catch(() => setData({ data: [], max: 10 }))
    }, [])

    const radars = data?.data || []
    const update = r => { invalidateRadars(); setData(d => ({ ...d, data: d.data.map(x => x.id === r.id ? r : x) })) }
    const remove = async (r) => {
        if (!window.confirm(`"${r.label}" radarı silinsin mi?`)) return
        try {
            await api.delete(`/radars/${r.id}`)
            invalidateRadars()
            setData(d => ({ ...d, data: d.data.filter(x => x.id !== r.id) }))
            toast({ message: "Radar silindi." })
        } catch { toast({ type: "error", message: "Radar silinemedi." }) }
    }

    return (
        <div className="min-h-screen font-sans text-gray-800 flex flex-col">
            <Header />
            <PageMain maxWidth="max-w-[900px]">
                <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
                    <div>
                        <h1 className="text-[22px] font-bold text-gray-900 flex items-center gap-2"><Radar size={22} className="text-purple-700" /> Radarım</h1>
                        <p className="text-[13px] text-gray-600 mt-1 max-w-xl">Takip ettiğiniz şehir ve kategorilerde yeni bir talep açıldığında ya da satıcılar yeni bir ilan eklediğinde size haber veririz.</p>
                    </div>
                    {data && <span className="text-[12px] text-gray-500">{radars.length} / {data.max} radar</span>}
                </div>

                {data === null ? (
                    <div className="space-y-3">{[0, 1].map(i => <div key={i} className="h-32 bg-white rounded-lg shadow-sm animate-pulse" />)}</div>
                ) : radars.length === 0 ? (
                    <section className="bg-white rounded-lg shadow-sm p-6 sm:p-8">
                        <div className="w-12 h-12 rounded-lg bg-purple-50 text-purple-700 flex items-center justify-center mb-4"><Radar size={22} /></div>
                        <h2 className="text-[17px] font-semibold text-gray-900">Henüz radarınız yok</h2>
                        <ol className="mt-4 space-y-3 text-[13px] text-gray-700">
                            {[
                                "Talepleri takip etmek için Talepler sayfasında, satıcı ilanlarını takip etmek için Vitrin'de şehir, ilçe ve kategori seçin.",
                                "Başlıktaki “Radara ekle” düğmesine basın.",
                                "Bu seçime uyan yeni bir talep ya da ilan geldiğinde bildirim alın; isterseniz günde bir e-posta özeti de gelsin.",
                            ].map((t, i) => (
                                <li key={i} className="flex gap-3"><span className="w-6 h-6 shrink-0 rounded-full bg-purple-700 text-white text-[12px] font-bold flex items-center justify-center">{i + 1}</span>{t}</li>
                            ))}
                        </ol>
                        <div className="mt-6 flex flex-wrap gap-2">
                            <Link to="/market" className="inline-flex items-center gap-1.5 h-10 px-4 rounded-lg bg-purple-700 hover:bg-purple-800 !text-white text-[13px] font-semibold">
                                <Plus size={15} /> Talepleri takip et
                            </Link>
                            <Link to="/vitrin" className="inline-flex items-center gap-1.5 h-10 px-4 rounded-lg border border-gray-300 hover:border-gray-400 text-[13px] font-semibold text-gray-700">
                                <Plus size={15} /> İlanları takip et
                            </Link>
                        </div>
                    </section>
                ) : (
                    <>
                        <ul className="space-y-3">
                            {radars.map(r => <RadarCard key={r.id} radar={r} onChange={update} onDelete={remove} />)}
                        </ul>
                        {radars.length < data.max && (
                            <p className="mt-4 flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1 min-h-11 py-2 px-3 rounded-lg border-2 border-dashed border-gray-300 text-[13px] font-semibold text-gray-600 text-center">
                                <Plus size={15} /> Yeni radar: <Link to="/market" className="text-purple-700 hover:underline">Talepler</Link> ya da <Link to="/vitrin" className="text-purple-700 hover:underline">Vitrin</Link>'de seçim yapıp “Radara ekle”ye basın
                            </p>
                        )}
                        <p className="text-[11.5px] text-gray-500 mt-4">Radar bildirimleri site içinde anında, e-posta ise günde bir kez (09:00) özet olarak gelir. Radar için SMS gönderilmez. E-postayı tüm radarlar için <Link to="/settings" className="underline">Bildirim tercihleri</Link>nden kapatabilirsiniz.</p>
                    </>
                )}
            </PageMain>
            <Footer />
        </div>
    )
}
