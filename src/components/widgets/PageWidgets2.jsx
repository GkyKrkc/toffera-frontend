// Sayfa widget'ları — 2. set (2026-11-13, Gökay: "daha da oluşturmaya devam et").
// Widget Kütüphanesi W31–W49 (bkz. registry.jsx). Kurallar PageWidgets.jsx ile aynı:
// `data` verilmezse örnek veriyle çizilir; açık talepte bütçe/teklif fiyatı gösterilmez.
import { useState } from "react"
import { Link } from "react-router-dom"
import {
    Scale, Car, ListChecks, BadgeCheck, Copy, Check, Share2, Radar, Eye, Heart, Map as MapIcon,
    Megaphone, LifeBuoy, ShieldAlert, FileSearch, Send, Trophy, Rocket, Landmark, ArrowRight, X, Phone, Clock,
} from "lucide-react"
import { WidgetShell } from "@/components/widgets/WidgetShell.jsx"

const fmt = n => Number(n || 0).toLocaleString("tr-TR")
const Btn = ({ to = "#", children, ghost = false, dark = false, className = "" }) => (
    <Link to={to} className={`h-9 rounded-md flex items-center justify-center gap-1.5 text-meta font-bold transition-colors ${
        dark ? "bg-ink hover:bg-gray-800 !text-white"
            : ghost ? "border border-gray-200 hover:bg-gray-50 !text-ink"
                : "bg-brand hover:bg-brand-hover !text-ink shadow-[inset_0_-2px_0_rgba(0,0,0,.12)]"} ${className}`}>
        {children}
    </Link>
)
const darkBg = "bg-[linear-gradient(160deg,var(--color-header)_45%,var(--color-header-line)_100%)]"
const Yes = () => <span className="w-5 h-5 rounded-full bg-green-50 text-green-600 flex items-center justify-center shrink-0"><Check size={11} strokeWidth={3} aria-label="Uyuyor" /></span>
const No = () => <span className="w-5 h-5 rounded-full bg-gray-100 text-gray-400 flex items-center justify-center shrink-0"><X size={11} strokeWidth={3} aria-label="Uymuyor" /></span>

/* ═════════════ TALEP DETAYI ═════════════ */

/** W31 Teklifleri karşılaştır (alıcı, vasıta). data: { cols: [satıcı], rows: [[özellik, ...değerler]], best: [sütun indeksi | null] } — fiyat satırı yok */
export function OfferCompareWidget({ data }) {
    const d = data || {
        cols: ["Ege Oto", "Bornova M.", "Bireysel"],
        rows: [["Model yılı", "2020", "2019", "2021"], ["Kilometre", "48.000", "71.500", "39.000"], ["Hasar kaydı", "Yok", "Lokal boya", "Yok"], ["Ekspertiz", "Var", "Var", "Yok"], ["Güven puanı", "%98", "%91", "%86"]],
        best: [2, 2, 0, 0, 0],
    }
    return (
        <WidgetShell icon={Scale} title="Teklifleri karşılaştır" bodyClass="pb-3">
            <div className="overflow-x-auto px-3.5">
                <table className="w-full text-label min-w-[260px]">
                    <thead><tr><th className="sr-only">Özellik</th>{d.cols.map(c => <th key={c} className="pb-1.5 text-right font-semibold text-gray-900 truncate">{c}</th>)}</tr></thead>
                    <tbody className="divide-y divide-gray-100">
                        {d.rows.map(([label, ...vals], r) => (
                            <tr key={label}>
                                <td className="py-1.5 pr-2 text-gray-500 whitespace-nowrap">{label}</td>
                                {vals.map((v, c) => (
                                    <td key={c} className="py-1.5 text-right tabular-nums">
                                        <span className={d.best[r] === c ? "rounded bg-brand-soft px-1 font-bold text-gray-900" : "text-gray-700"}>{v}</span>
                                    </td>
                                ))}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            <p className="px-3.5 mt-2 text-label text-gray-500">Sarı: o satırda en iyi değer. Fiyatlar teklif kartlarında.</p>
        </WidgetShell>
    )
}

/** W32 Talebini paylaş. data: { url } */
export function ShareDemandWidget({ data }) {
    const url = data?.url || "https://teklifmeydani.com/market/48"
    const [copied, setCopied] = useState(false)
    const copy = async () => { try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1500) } catch { /* yok say */ } }
    return (
        <WidgetShell icon={Share2} title="Talebinizi paylaşın">
            <p className="text-meta text-gray-600 leading-relaxed">Tanıdığınız galeri ya da emlak ofisine gönderin; ne kadar çok satıcı görürse o kadar çok teklif gelir.</p>
            <div className="mt-2.5 flex items-center gap-1.5 rounded-md bg-gray-100 pl-2.5 pr-1 h-9">
                <span className="flex-1 min-w-0 truncate text-label text-gray-600">{url}</span>
                <button type="button" onClick={copy} className="h-7 px-2 rounded bg-white shadow-sm text-label font-bold text-ink flex items-center gap-1">
                    {copied ? <Check size={11} aria-hidden="true" /> : <Copy size={11} aria-hidden="true" />}{copied ? "Kopyalandı" : "Kopyala"}
                </button>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-1.5">
                <a href={`https://wa.me/?text=${encodeURIComponent(url)}`} target="_blank" rel="noreferrer" className="h-9 rounded-md bg-green-600 hover:bg-green-700 !text-white text-meta font-bold flex items-center justify-center">WhatsApp</a>
                <a href={`https://twitter.com/intent/tweet?url=${encodeURIComponent(url)}`} target="_blank" rel="noreferrer" className="h-9 rounded-md bg-ink hover:bg-gray-800 !text-white text-meta font-bold flex items-center justify-center">X'te paylaş</a>
            </div>
        </WidgetShell>
    )
}

/* ═════════════ TEKLİF DETAYI ═════════════ */

/** W33 Hasar haritası özeti. data: { statuses: [{ label, count, color }] } — renkler VehicleDamageMap ile aynı sıra */
export function DamageSummaryWidget({ data }) {
    const d = data || { statuses: [{ label: "Orijinal", count: 10, color: "#d1d5db" }, { label: "Lokal boya", count: 2, color: "#fbbf24" }, { label: "Boyalı", count: 1, color: "#c084fc" }, { label: "Değişen", count: 0, color: "#f87171" }] }
    const total = d.statuses.reduce((s, x) => s + x.count, 0) || 1
    const orig = d.statuses[0]?.count || 0
    return (
        <WidgetShell icon={Car} tone="slate" title="Kaporta durumu" link={{ to: "#hasar", label: "Haritayı gör" }}>
            <p className="text-meta text-gray-600"><b className="text-gray-900 tabular-nums">{total}</b> parçanın <b className="text-gray-900 tabular-nums">{orig}</b>'i orijinal.</p>
            <div className="mt-2 flex h-3 rounded-full overflow-hidden" aria-hidden="true">
                {d.statuses.filter(s => s.count).map(s => <span key={s.label} style={{ width: `${(s.count / total) * 100}%`, background: s.color }} />)}
            </div>
            <ul className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-1">
                {d.statuses.map(s => (
                    <li key={s.label} className="flex items-center gap-1.5 text-label">
                        <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ background: s.color }} />
                        <span className="flex-1 text-gray-700">{s.label}</span>
                        <b className={`tabular-nums ${s.count ? "text-gray-900" : "text-gray-400"}`}>{s.count}</b>
                    </li>
                ))}
            </ul>
        </WidgetShell>
    )
}

/** W34 Talebe uyum dökümü (PortfolioMatcher kriterleri). data: { percent, rows: [{ label, weight, ok, note }] } */
export function MatchBreakdownWidget({ data }) {
    const d = data || { percent: 86, rows: [
        { label: "Marka", weight: 30, ok: true }, { label: "Model", weight: 20, ok: true }, { label: "Model yılı", weight: 10, ok: true },
        { label: "Hasar", weight: 15, ok: true }, { label: "Kilometre", weight: 10, ok: false, note: "12.000 km fazla" }, { label: "Ekspertiz", weight: 10, ok: true }, { label: "Yakıt", weight: 5, ok: true },
    ] }
    return (
        <WidgetShell icon={ListChecks} title="Talebinize uyum">
            <div className="flex items-center gap-2.5 mb-2">
                <span className="flex-1 h-2.5 rounded-full bg-gray-100 overflow-hidden"><span className="block h-full rounded-full bg-[linear-gradient(90deg,var(--color-brand),var(--color-brand-hover))]" style={{ width: `${d.percent}%` }} /></span>
                <b className="text-emph font-extrabold text-gray-900 tabular-nums">%{d.percent}</b>
            </div>
            <ul className="divide-y divide-gray-100">
                {d.rows.map(r => (
                    <li key={r.label} className="flex items-center gap-2 py-1.5">
                        {r.ok ? <Yes /> : <No />}
                        <span className="flex-1 min-w-0 text-meta text-gray-800">{r.label}{r.note && <span className="text-label text-gray-500"> · {r.note}</span>}</span>
                        <span className="text-label text-gray-400 tabular-nums">%{r.weight}</span>
                    </li>
                ))}
            </ul>
            <p className="mt-1.5 text-label text-gray-500">Yalnızca talepte belirttiğiniz kriterler hesaba girer.</p>
        </WidgetShell>
    )
}

/** W35 Satıcı kartı. data: { name, type, city, since, sales, reply, trust, verified } */
export function SellerCardWidget({ data }) {
    const d = data || { name: "Ege Oto", type: "Galeri", city: "İzmir · Bornova", since: "2024'ten beri üye", sales: 28, reply: "~2 saat", trust: 98, verified: true }
    return (
        <section className="bg-white rounded-lg shadow-sm overflow-hidden" aria-label="Satıcı">
            <div className="p-3.5 flex items-center gap-3">
                <span className="relative w-12 h-12 rounded-xl bg-header text-brand flex items-center justify-center text-title font-extrabold shrink-0">
                    {d.name.slice(0, 2).toLocaleUpperCase("tr-TR")}
                    {d.verified && <span className="absolute -right-1 -bottom-1 w-5 h-5 rounded-full bg-brand text-ink border-2 border-white flex items-center justify-center"><BadgeCheck size={11} aria-hidden="true" /></span>}
                </span>
                <span className="min-w-0">
                    <b className="block text-emph font-semibold text-gray-900 truncate">{d.name}</b>
                    <span className="block text-label text-gray-500">{d.type} · {d.city}</span>
                    <span className="block text-label text-gray-400">{d.since}</span>
                </span>
            </div>
            <ul className="grid grid-cols-3 border-y border-gray-100 divide-x divide-gray-100 text-center">
                {[["Güven", `%${d.trust}`], ["Satış", d.sales], ["Yanıt", d.reply]].map(([l, v]) => (
                    <li key={l} className="py-2"><b className="block text-body font-bold text-gray-900 tabular-nums">{v}</b><span className="text-label text-gray-500">{l}</span></li>
                ))}
            </ul>
            <div className="p-3.5"><Btn dark><Phone size={13} aria-hidden="true" /> Satıcıyı ara</Btn></div>
        </section>
    )
}

/** W36 Ekspertiz yaptırın (vasıta teklifi). Sabit içerik → /ekspertiz-hizmetleri */
export function ExpertiseCtaWidget() {
    return (
        <section className="relative overflow-hidden rounded-lg shadow-sm bg-brand text-ink p-3.5" aria-label="Ekspertiz">
            <FileSearch aria-hidden="true" className="absolute -right-3 -bottom-4 opacity-10" size={100} />
            <span className="relative flex items-center gap-1.5 text-label font-semibold"><FileSearch size={12} aria-hidden="true" /> Satın almadan önce</span>
            <b className="relative block mt-1.5 text-title font-extrabold leading-tight">Aracı bağımsız ekspertize götürün</b>
            <p className="relative mt-1 text-meta text-ink/75 leading-relaxed">Opsiyon süresi içinde ekspertiz yaptırırsanız sürpriz yaşamazsınız.</p>
            <Btn dark to="/ekspertiz-hizmetleri" className="relative mt-3">Ekspertiz noktaları <ArrowRight size={13} aria-hidden="true" /></Btn>
        </section>
    )
}

/** W37 Kredi seçenekleri (alıcı; teklif bütçeyi aşınca). Gökay'ın "kredi paneli" fikri — banka verisi yok, şimdilik yönlendirme. data: { gap_pct } */
export function LoanOfferWidget({ data }) {
    const d = data || { gap_pct: 8 }
    return (
        <WidgetShell icon={Landmark} tone="slate" title="Bütçenizi biraz mı aşıyor?">
            <p className="text-meta text-gray-600 leading-relaxed">Bu teklif bütçenizin yaklaşık <b className="text-gray-900">%{d.gap_pct}</b> üzerinde. Aradaki farkı kredi ile kapatmak mümkün olabilir.</p>
            <div className="mt-2.5 grid grid-cols-3 gap-1.5 text-center">
                {["12 ay", "24 ay", "36 ay"].map(v => <span key={v} className="rounded-md bg-gray-100 py-1.5 text-label font-semibold text-gray-700">{v}</span>)}
            </div>
            <Btn className="mt-2.5">Kredi seçeneklerini gör</Btn>
            <p className="mt-2 text-label text-gray-400">Bütçeniz yalnızca size gösterilir; satıcı bu kartı görmez.</p>
        </WidgetShell>
    )
}

/* ═════════════ UZMAN / PANELİM ═════════════ */

/** W38 Tekliflerim (uzman). data: { stages: [{ label, count }] } */
export function MyOffersFunnelWidget({ data }) {
    const d = data || { stages: [{ label: "Bekliyor", count: 14 }, { label: "Değerlendiriliyor", count: 5 }, { label: "Opsiyonda", count: 2 }, { label: "Satış tamamlandı", count: 9 }] }
    const max = Math.max(1, ...d.stages.map(s => s.count))
    return (
        <WidgetShell icon={Send} title="Tekliflerim" link={{ to: "/dashboard", label: "Tümü" }}>
            <ul className="space-y-1.5">
                {d.stages.map((s, i) => (
                    <li key={s.label} className="grid grid-cols-[104px_1fr_26px] items-center gap-2 text-meta">
                        <span className="text-gray-700 truncate">{s.label}</span>
                        <span className="h-5 rounded bg-gray-100 overflow-hidden">
                            <span className={`block h-full rounded ${i === d.stages.length - 1 ? "bg-green-600" : i === 2 ? "bg-brand" : "bg-header"}`} style={{ width: `${Math.max(6, (s.count / max) * 100)}%` }} />
                        </span>
                        <b className="text-right tabular-nums text-gray-900">{s.count}</b>
                    </li>
                ))}
            </ul>
        </WidgetShell>
    )
}

/** W39 Kazanma oranı (uzman). data: { rate, won, total, by: [[kategori, oran]] } */
export function WinRateWidget({ data }) {
    const d = data || { rate: 31, won: 9, total: 29, by: [["Otomobil", 38], ["Arazi, SUV", 22], ["Ticari", 15]] }
    return (
        <section className={`rounded-lg shadow-sm overflow-hidden text-white ${darkBg}`} aria-label="Kazanma oranı">
            <div className="p-3.5">
                <span className="flex items-center gap-1.5 text-label font-semibold text-brand"><Trophy size={12} aria-hidden="true" /> Son 90 gün</span>
                <div className="mt-1.5 flex items-end gap-2">
                    <b className="text-[34px] font-extrabold leading-none text-brand tabular-nums">%{d.rate}</b>
                    <span className="pb-1 text-meta text-white/70">tekliflerinizin satışla sonuçlandı ({d.won}/{d.total})</span>
                </div>
            </div>
            <ul className="bg-white text-gray-800 px-3.5 py-2.5 space-y-1.5">
                {d.by.map(([k, v]) => (
                    <li key={k} className="grid grid-cols-[80px_1fr_32px] items-center gap-2 text-label">
                        <span className="truncate">{k}</span>
                        <span className="h-1.5 rounded bg-gray-100 overflow-hidden"><span className="block h-full bg-header rounded" style={{ width: `${v}%` }} /></span>
                        <b className="text-right tabular-nums">%{v}</b>
                    </li>
                ))}
            </ul>
        </section>
    )
}

/** W40 Başlangıç listesi (yeni kullanıcı, Panelim). data: { steps: [{ label, done, to }] } */
export function OnboardingChecklistWidget({ data }) {
    const d = data || { steps: [{ label: "Hesabınızı oluşturun", done: true }, { label: "İlk talebinizi bırakın", done: false, to: "/talep-olustur" }, { label: "Radar kurun", done: false, to: "/radarim" }, { label: "Profilinizi tamamlayın", done: false, to: "/account" }] }
    const done = d.steps.filter(s => s.done).length
    return (
        <WidgetShell icon={Rocket} title="Başlarken" bodyClass="px-3.5 pb-3.5">
            <div className="flex items-center gap-2 mb-2">
                <span className="flex-1 h-1.5 rounded bg-gray-100 overflow-hidden"><span className="block h-full bg-brand-hover" style={{ width: `${(done / d.steps.length) * 100}%` }} /></span>
                <span className="text-label text-gray-500 tabular-nums">{done}/{d.steps.length}</span>
            </div>
            <ol className="space-y-1">
                {d.steps.map((s, i) => (
                    <li key={s.label}>
                        <Link to={s.to || "#"} className={`flex items-center gap-2.5 rounded-md px-2 py-1.5 ${s.done ? "" : "hover:bg-brand-soft"}`}>
                            <span className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 text-[10px] font-bold ${s.done ? "bg-green-600 text-white" : "bg-ink text-brand"}`}>
                                {s.done ? <Check size={11} strokeWidth={3} aria-hidden="true" /> : i + 1}
                            </span>
                            <span className={`flex-1 text-meta ${s.done ? "text-gray-400 line-through" : "font-semibold text-gray-900"}`}>{s.label}</span>
                            {!s.done && <ArrowRight size={13} className="text-gray-400" aria-hidden="true" />}
                        </Link>
                    </li>
                ))}
            </ol>
        </WidgetShell>
    )
}

/** W41 Favori teklifler (alıcı). data: { items: [{ title, seller, demand }] } — fiyat yok */
export function FavoriteOffersWidget({ data }) {
    const d = data || { items: [{ title: "2020 Corolla 1.6 Vision", seller: "Ege Oto", demand: "2. el Corolla" }, { title: "2+1, 95 m², site içi", seller: "Kadıköy Emlak", demand: "Kiralık 2+1 Kadıköy" }] }
    return (
        <WidgetShell icon={Heart} title="Favori teklifler">
            <ul className="divide-y divide-gray-100">
                {d.items.map(it => (
                    <li key={it.title}>
                        <Link to="#" className="flex items-center gap-2.5 py-2 group">
                            <Heart size={14} className="text-brand-hover fill-brand shrink-0" aria-hidden="true" />
                            <span className="flex-1 min-w-0">
                                <span className="block text-meta font-semibold text-gray-900 truncate group-hover:underline">{it.title}</span>
                                <span className="block text-label text-gray-500 truncate">{it.seller} · {it.demand}</span>
                            </span>
                        </Link>
                    </li>
                ))}
            </ul>
        </WidgetShell>
    )
}

/** W42 Son baktıklarınız (genel; tarayıcıda tutulur). data: { items: [{ title, il, ago }] } */
export function RecentlyViewedWidget({ data }) {
    const d = data || { items: [{ title: "Audi A3 2.0 TDI Quattro", il: "Kahramanmaraş", ago: "10 dk" }, { title: "Satılık 3+1, Bornova", il: "İzmir", ago: "1 saat" }, { title: "Ford Transit Custom", il: "Konya", ago: "dün" }] }
    return (
        <WidgetShell icon={Eye} tone="slate" title="Son baktıklarınız">
            <ul className="divide-y divide-gray-100">
                {d.items.map(it => (
                    <li key={it.title}>
                        <Link to="#" className="flex items-center gap-2 py-2 group">
                            <span className="flex-1 min-w-0">
                                <span className="block text-meta font-semibold text-gray-900 truncate group-hover:underline">{it.title}</span>
                                <span className="block text-label text-gray-500">{it.il}</span>
                            </span>
                            <span className="flex items-center gap-1 text-label text-gray-400 shrink-0"><Clock size={11} aria-hidden="true" />{it.ago}</span>
                        </Link>
                    </li>
                ))}
            </ul>
        </WidgetShell>
    )
}

/* ═════════════ RADARIM ═════════════ */

/** W43 Radarlarım özeti. data: { max, items: [{ label, new, active }] } */
export function RadarSummaryWidget({ data }) {
    const d = data || { max: 10, items: [{ label: "İstanbul · Otomobil", new: 4, active: true }, { label: "İzmir · Kiralık Daire", new: 1, active: true }, { label: "Türkiye · Arsa", new: 0, active: false }] }
    return (
        <WidgetShell icon={Radar} title="Radarlarım" link={{ to: "/radarim", label: "Yönet" }}>
            <ul className="divide-y divide-gray-100">
                {d.items.map(r => (
                    <li key={r.label} className="flex items-center gap-2 py-2">
                        <span className={`w-2 h-2 rounded-full shrink-0 ${r.active ? "bg-green-500" : "bg-gray-300"}`} aria-label={r.active ? "Açık" : "Kapalı"} />
                        <span className={`flex-1 min-w-0 truncate text-meta font-medium ${r.active ? "text-gray-900" : "text-gray-400"}`}>{r.label}</span>
                        {r.new > 0 && <span className="rounded-full bg-brand text-ink text-label font-bold px-2 py-px tabular-nums">{r.new} yeni</span>}
                    </li>
                ))}
            </ul>
            <p className="mt-1.5 text-label text-gray-500 tabular-nums">{d.items.length} / {d.max} radar kullanılıyor</p>
        </WidgetShell>
    )
}

/* ═════════════ GALERİ / EMLAKÇI BUL ═════════════ */

/** W44 İllere göre uzmanlar. data: { rows: [[il, sayı]] } — GET /public/dealers-map/summary */
export function DealersByCityWidget({ data }) {
    const d = data || { rows: [["İstanbul", 128], ["Ankara", 61], ["İzmir", 54], ["Bursa", 33], ["Antalya", 29]] }
    const max = Math.max(1, ...d.rows.map(r => r[1]))
    return (
        <WidgetShell icon={MapIcon} tone="slate" title="İllere göre uzmanlar" link={{ to: "/galeri-emlakci-bul", label: "Haritada gör" }}>
            <ul className="space-y-1.5">
                {d.rows.map(([il, n], i) => (
                    <li key={il} className="grid grid-cols-[76px_1fr_30px] items-center gap-2 text-meta">
                        <span className="truncate text-gray-700">{il}</span>
                        <span className="h-2 rounded bg-gray-100 overflow-hidden"><span className={`block h-full rounded ${i === 0 ? "bg-brand" : "bg-header"}`} style={{ width: `${(n / max) * 100}%` }} /></span>
                        <span className="text-right text-label text-gray-500 tabular-nums">{fmt(n)}</span>
                    </li>
                ))}
            </ul>
        </WidgetShell>
    )
}

/* ═════════════ REKLAM VER / İLETİŞİM / GÜVENLİ ALIŞVERİŞ ═════════════ */

/** W45 Reklam alanları (Reklam ver). Sabit içerik — anasayfa yan alan, liste içi, il sayfası. */
export function AdPlacementsWidget() {
    const spots = [["Anasayfa yan alanı", "300×250"], ["Talep listesi arası", "Tam genişlik"], ["İl sayfaları", "İl bazlı hedefleme"]]
    return (
        <section className={`rounded-lg shadow-sm overflow-hidden text-white ${darkBg}`} aria-label="Reklam alanları">
            <div className="p-3.5">
                <span className="flex items-center gap-1.5 text-label font-semibold text-brand"><Megaphone size={12} aria-hidden="true" /> Sponsorlu alanlar</span>
                <b className="block mt-1.5 text-title font-bold leading-tight">Markanızı alım kararı veren kişilere gösterin</b>
            </div>
            <ul className="bg-white text-gray-800 divide-y divide-gray-100">
                {spots.map(([n, s]) => (
                    <li key={n} className="flex items-center justify-between gap-2 px-3.5 py-2">
                        <span className="text-meta font-semibold">{n}</span><span className="text-label text-gray-500">{s}</span>
                    </li>
                ))}
            </ul>
            <div className="bg-white px-3.5 pb-3.5"><Btn to="/reklam-ver">Teklif isteyin</Btn></div>
        </section>
    )
}

/** W46 Yardım / iletişim. data: { email } */
export function SupportWidget({ data }) {
    const email = data?.email || "destek@teklifmeydani.com"
    const [copied, setCopied] = useState(false)
    const copy = async () => { try { await navigator.clipboard.writeText(email); setCopied(true); setTimeout(() => setCopied(false), 1500) } catch { /* yok say */ } }
    return (
        <WidgetShell icon={LifeBuoy} title="Yardım mı lazım?">
            <ul className="space-y-1">
                {[["Teklif nasıl kabul edilir?", "#"], ["Opsiyon nedir?", "#"], ["Uzman hesabı nasıl açılır?", "/uzman-ol"]].map(([q, to]) => (
                    <li key={q}><Link to={to} className="flex items-center justify-between gap-2 rounded-md px-2 py-1.5 text-meta text-gray-800 hover:bg-gray-50">{q}<ArrowRight size={12} className="text-gray-400" aria-hidden="true" /></Link></li>
                ))}
            </ul>
            <div className="mt-2 flex items-center gap-1.5 rounded-md bg-gray-100 pl-2.5 pr-1 h-9">
                <span className="flex-1 min-w-0 truncate text-meta text-gray-700 select-all">{email}</span>
                <button type="button" onClick={copy} className="h-7 px-2 rounded bg-white shadow-sm text-label font-bold text-ink flex items-center gap-1">
                    {copied ? <Check size={11} aria-hidden="true" /> : <Copy size={11} aria-hidden="true" />}{copied ? "Kopyalandı" : "Kopyala"}
                </button>
            </div>
        </WidgetShell>
    )
}

/** W47 Güvenli alışveriş ipuçları. Sabit içerik → /guvenli-eticaret */
export function SafetyTipsWidget() {
    const tips = ["Ürünü görmeden kapora göndermeyin.", "Ödemeyi satış onayından sonra, fatura/ruhsat karşılığı yapın.", "Platform dışına çekilmeye çalışılırsanız bize bildirin."]
    return (
        <WidgetShell icon={ShieldAlert} tone="slate" title="Güvenli alışveriş" link={{ to: "/guvenli-eticaret", label: "Ayrıntılar" }}>
            <ol className="space-y-2">
                {tips.map((t, i) => (
                    <li key={t} className="flex gap-2 text-meta text-gray-700 leading-snug">
                        <span className="w-5 h-5 rounded-full bg-brand text-ink text-[10px] font-extrabold flex items-center justify-center shrink-0">{i + 1}</span>{t}
                    </li>
                ))}
            </ol>
        </WidgetShell>
    )
}

/** W48 Benzer talepler (talep detayı; mevcut listenin kart hali). data: { items: [{ title, il, offers }] } */
export function SimilarDemandsWidget({ data }) {
    const d = data || { items: [{ title: "Toyota Corolla 1.6 Vision, 2019+", il: "İzmir", offers: 3 }, { title: "Honda Civic Eco, 2018+", il: "Manisa", offers: 0 }, { title: "Renault Megane Joy", il: "Aydın", offers: 2 }] }
    return (
        <WidgetShell icon={Scale} title="Benzer talepler" link={{ to: "/market", label: "Daha fazla" }}>
            <ul className="divide-y divide-gray-100">
                {d.items.map(it => (
                    <li key={it.title}>
                        <Link to="#" className="flex items-center gap-2 py-2 group">
                            <span className="flex-1 min-w-0">
                                <span className="block text-meta font-semibold text-gray-900 truncate group-hover:underline">{it.title}</span>
                                <span className="block text-label text-gray-500">{it.il}</span>
                            </span>
                            <span className={`shrink-0 rounded-full text-label font-bold px-2 py-px ${it.offers ? "bg-gray-100 text-gray-700" : "bg-brand text-ink"}`}>{it.offers ? `${it.offers} teklif` : "İlk teklif"}</span>
                        </Link>
                    </li>
                ))}
            </ul>
        </WidgetShell>
    )
}

/** W49 Hızlı mesajlar (uzman; teklif notu şablonları). data: { items: [string] } */
export function QuickMessagesWidget({ data }) {
    const d = data || { items: ["Araç yetkili servis bakımlıdır, faturaları mevcuttur.", "Takas teklifinize açığız, görüşelim.", "Ekspertiz raporunu teklif ekinde paylaştım."] }
    const [copied, setCopied] = useState(-1)
    const copy = async (t, i) => { try { await navigator.clipboard.writeText(t); setCopied(i); setTimeout(() => setCopied(-1), 1200) } catch { /* yok say */ } }
    return (
        <WidgetShell icon={Send} tone="slate" title="Hızlı mesajlarım">
            <ul className="space-y-1.5">
                {d.items.map((t, i) => (
                    <li key={t}>
                        <button type="button" onClick={() => copy(t, i)} className="w-full text-left rounded-md bg-gray-100 hover:bg-brand-soft px-2.5 py-2 text-meta text-gray-800 flex gap-2 transition-colors">
                            <span className="flex-1">{t}</span>
                            {copied === i ? <Check size={13} className="text-green-600 shrink-0" aria-label="Kopyalandı" /> : <Copy size={13} className="text-gray-400 shrink-0" aria-hidden="true" />}
                        </button>
                    </li>
                ))}
            </ul>
            <p className="mt-2 text-label text-gray-500">Tıklayınca kopyalanır; teklif notuna yapıştırın.</p>
        </WidgetShell>
    )
}
