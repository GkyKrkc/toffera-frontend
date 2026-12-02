// Sayfa widget'ları (2026-11-13, Gökay: "sayfanın genelini analiz et ve buralara
// uygun widget'lar oluştur — talep, portföy, profil, ayarlar…").
//
// Bunlar Widget Kütüphanesi'ndeki W13+ widget'larıdır (bkz. registry.jsx). Her biri
// `data` prop'u alır; verilmezse örnek veriyle çizilir (kütüphane önizlemesi).
// Bir sayfaya eklenirken o sayfanın elindeki gerçek veri `data` olarak geçirilir —
// her widget'ın üstünde beklenen veri biçimi yazılı.
//
// Ortak kurallar: rafine dil (WidgetShell: sarı/arduvaz ikon kutusu), açık talepte
// bütçe ve teklif FİYATI gösterilmez; fiyat istatistiği yalnızca kapanmış ve en az
// 3 teklif almış talepte (bkz. W16).
import { Link } from "react-router-dom"
import {
    Clock, Trophy, ShieldCheck, Bell, UserCheck, CreditCard, Package, Lightbulb,
    Building2, Lock, Mail, MessageSquare, Smartphone, Megaphone, Activity, Layers,
    Timer, Check, ArrowRight, MapPin, Target, Star,
} from "lucide-react"
import { WidgetShell } from "@/components/widgets/WidgetShell.jsx"

const fmt = n => Number(n || 0).toLocaleString("tr-TR")
const Btn = ({ to = "#", children, ghost = false, className = "" }) => (
    <Link to={to} className={`h-9 rounded-md flex items-center justify-center gap-1.5 text-meta font-bold transition-colors ${
        ghost ? "border border-gray-200 hover:bg-gray-50 !text-ink" : "bg-brand hover:bg-brand-hover !text-ink shadow-[inset_0_-2px_0_rgba(0,0,0,.12)]"} ${className}`}>
        {children}
    </Link>
)
function Ring({ pct, size = 64, stroke = 6, hot = false, children }) {
    const r = (size - stroke) / 2, c = 2 * Math.PI * r
    return (
        <span className="relative shrink-0" style={{ width: size, height: size }}>
            <svg viewBox={`0 0 ${size} ${size}`} className="w-full h-full -rotate-90" aria-hidden="true">
                <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-gray-100)" strokeWidth={stroke} />
                <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} strokeLinecap="round"
                        stroke={hot ? "var(--color-brand-hover)" : "var(--color-header)"} strokeDasharray={`${(c * Math.min(100, pct)) / 100} ${c}`} />
            </svg>
            <span className="absolute inset-0 flex flex-col items-center justify-center leading-none">{children}</span>
        </span>
    )
}
const Row = ({ children, className = "" }) => <li className={`flex items-center gap-2.5 py-2 ${className}`}>{children}</li>

/* ═════════════ TALEP DETAYI ═════════════ */

/** W13 Talep süreci. data: { step: 0-3, created_at, expires_in_days, offers } */
export function DemandTimelineWidget({ data }) {
    const d = data || { step: 1, expires_in_days: 12, offers: 4 }
    // 2026-12-03: opsiyon süresi sabit değil — satıcı teklifte seçer; kabulden sonra gerçek süre/bitiş gösterilir
    const steps = ["Talep açıldı", "Teklifler geliyor", "Opsiyon", "Sonuçlandı"]
    const opt = d.option
    const optLeft = opt?.expires_at ? Math.max(0, Math.ceil((new Date(opt.expires_at) - Date.now()) / 86400000)) : null
    const optDate = opt?.expires_at ? new Date(opt.expires_at).toLocaleDateString("tr-TR", { day: "numeric", month: "short" }) : null
    return (
        <WidgetShell icon={Clock} tone="slate" title="Talep süreci">
            <ol className="relative">
                {steps.map((s, i) => {
                    const done = i < d.step, cur = i === d.step
                    return (
                        <li key={s} className="flex gap-2.5 pb-3 last:pb-0 relative">
                            {i < steps.length - 1 && <span aria-hidden="true" className={`absolute left-[9px] top-5 bottom-0 w-0.5 ${done ? "bg-header" : "bg-gray-200"}`} />}
                            <span className={`relative z-10 w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
                                done ? "bg-header text-white" : cur ? "bg-brand text-ink ring-4 ring-brand-soft" : "bg-gray-100 text-gray-400"}`}>
                                {done ? <Check size={11} strokeWidth={3} aria-hidden="true" /> : <span className="text-[10px] font-bold">{i + 1}</span>}
                            </span>
                            <span className="min-w-0 pt-px">
                                <span className={`block text-meta ${cur ? "font-bold text-gray-900" : done ? "font-semibold text-gray-700" : "text-gray-400"}`}>{s}</span>
                                {cur && i === 1 && <span className="block text-label text-gray-500">{d.offers ? `${d.offers} teklif geldi` : "Henüz teklif yok"} · {d.expires_in_days} gün kaldı</span>}
                                {i === 2 && !cur && !done && <span className="block text-label text-gray-400">Kabul edilen teklifte satıcının belirttiği süre</span>}
                                {cur && i === 2 && opt && <span className="block text-label text-gray-500">{opt.days} gün{optLeft != null ? ` · ${optLeft === 0 ? "bugün bitiyor" : `${optLeft} gün kaldı`}` : ""}{optDate ? ` (${optDate})` : ""}</span>}
                            </span>
                        </li>
                    )
                })}
            </ol>
        </WidgetShell>
    )
}

/** W14 Gelen teklifler özeti (talep sahibine). data: { total, new, reviewing, favorites, avg_trust, last_at_label } — fiyat yok */
export function OfferSummaryWidget({ data }) {
    const d = data || { total: 6, new: 2, reviewing: 1, favorites: 2, avg_trust: 94, last_at_label: "12 dk önce" }
    return (
        <WidgetShell icon={MessageSquare} title="Gelen teklifler" link={{ to: "#teklifler", label: "Tümünü gör" }}>
            <div className="flex items-center gap-3">
                <Ring pct={Math.min(100, d.total * 10)} hot>
                    <b className="text-title font-extrabold text-gray-900 tabular-nums">{d.total}</b>
                    <span className="text-[10px] text-gray-500">teklif</span>
                </Ring>
                <ul className="flex-1 grid grid-cols-2 gap-1.5 text-label">
                    {[["Yeni", d.new, true], ["Değerlendiriliyor", d.reviewing], ["Favori", d.favorites], ["Ort. güven", `%${d.avg_trust}`]].map(([l, v, hot]) => (
                        <li key={l} className={`rounded-md px-2 py-1.5 ${hot ? "bg-brand-soft" : "bg-gray-100"}`}>
                            <b className="block text-body font-bold text-gray-900 tabular-nums">{v}</b><span className="text-gray-500">{l}</span>
                        </li>
                    ))}
                </ul>
            </div>
            <p className="mt-2.5 text-label text-gray-500">Son teklif {d.last_at_label} geldi. Fiyatları yalnızca siz görürsünüz.</p>
        </WidgetShell>
    )
}

/** W15 Teklif ver fırsatı (uzmana, talep detayında). data: { match_percent, item_title, offers, credits_left } */
export function OfferOpportunityWidget({ data }) {
    const d = data || { match_percent: 92, item_title: "2020 Toyota Corolla 1.6 Vision", offers: 3, credits_left: 7 }
    return (
        <section className="rounded-lg shadow-sm overflow-hidden bg-white" aria-label="Teklif fırsatı">
            <div className="bg-[linear-gradient(160deg,var(--color-header)_45%,var(--color-header-line)_100%)] text-white p-3.5 flex items-center gap-3">
                <Ring pct={d.match_percent} hot size={58}>
                    <b className="text-emph font-extrabold text-white tabular-nums">%{d.match_percent}</b>
                </Ring>
                <span className="min-w-0">
                    <span className="flex items-center gap-1.5 text-label font-semibold text-brand"><Target size={12} aria-hidden="true" /> Portföyünüzle eşleşiyor</span>
                    <b className="block mt-1 text-meta font-semibold truncate">{d.item_title}</b>
                    <span className="block text-label text-white/65">Bu talebe şu ana kadar {d.offers} teklif verildi</span>
                </span>
            </div>
            <div className="p-3.5">
                <Btn>Bu ilanla teklif ver <ArrowRight size={13} aria-hidden="true" /></Btn>
                <p className="mt-2 text-center text-label text-gray-500">Kalan teklif hakkınız: <b className="text-gray-900 tabular-nums">{d.credits_left}</b></p>
            </div>
        </section>
    )
}

/** W16 Talep sonucu (kapanmış, ≥3 teklif). data: { offers, spread_pct, accepted_pos (0-100), result_label } */
export function DemandResultWidget({ data }) {
    const d = data || { offers: 6, spread_pct: 11, accepted_pos: 34, result_label: "Anlaşmayla kapandı" }
    return (
        <WidgetShell icon={Trophy} title="Talep sonucu">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-green-50 text-green-700 text-label font-bold px-2 py-0.5"><Check size={11} strokeWidth={3} aria-hidden="true" />{d.result_label}</span>
            <p className="mt-2 text-meta text-gray-600"><b className="text-gray-900">{d.offers} teklif</b> geldi; en düşük ile en yüksek arasında <b className="text-gray-900">%{d.spread_pct}</b> fark vardı.</p>
            <div className="mt-3">
                <div className="relative h-2.5 rounded-full bg-[linear-gradient(90deg,var(--color-gray-100),var(--color-brand-soft)_30%,var(--color-brand)_50%,var(--color-brand-soft)_70%,var(--color-gray-100))]">
                    <span className="absolute -top-1 w-[3px] h-[18px] rounded bg-ink" style={{ left: `${d.accepted_pos}%` }} title="Kabul edilen teklif" />
                </div>
                <div className="mt-1.5 flex justify-between text-label text-gray-500"><span>En düşük</span><span>Kabul edilen ▲</span><span>En yüksek</span></div>
            </div>
            <p className="mt-2 text-label text-gray-500">Yalnızca kapanmış ve en az 3 teklif almış taleplerde gösterilir.</p>
        </WidgetShell>
    )
}

/* ═════════════ TEKLİF DETAYI ═════════════ */

/** W17 Opsiyon geri sayımı. data: { hours_left, total_hours: 168, seller } */
export function OptionCountdownWidget({ data, onConfirm, onEnd, busy }) {
    const d = data || { hours_left: 71, total_hours: 168, seller: "Ege Oto" }
    const days = Math.floor(d.hours_left / 24), hours = d.hours_left % 24
    return (
        <WidgetShell icon={Timer} title="Opsiyon süresi">
            <div className="flex items-center gap-3">
                <Ring pct={(d.hours_left / d.total_hours) * 100} hot size={72} stroke={7}>
                    <b className="text-title font-extrabold text-gray-900 tabular-nums">{days}g</b>
                    <span className="text-[10px] text-gray-500 tabular-nums">{hours} saat</span>
                </Ring>
                <p className="text-meta text-gray-600 leading-relaxed"><b className="text-gray-900">{d.seller}</b> teklifini kabul ettiniz. Ürünün diğer teklifleri opsiyon bitene kadar askıda.</p>
            </div>
            {onConfirm || onEnd ? (
                <div className="mt-3 grid grid-cols-2 gap-1.5">
                    {onConfirm && <button type="button" onClick={onConfirm} disabled={busy} className="h-9 rounded-md bg-brand hover:bg-brand-hover text-ink text-meta font-bold disabled:opacity-50">Satışı onayla</button>}
                    {onEnd && <button type="button" onClick={onEnd} disabled={busy} className="h-9 rounded-md border border-gray-200 hover:bg-gray-50 text-ink text-meta font-bold disabled:opacity-50">Vazgeç</button>}
                </div>
            ) : !data && (
                <div className="mt-3 grid grid-cols-2 gap-1.5">
                    <Btn>Satışı onayla</Btn>
                    <Btn ghost>Vazgeç</Btn>
                </div>
            )}
        </WidgetShell>
    )
}

/* ═════════════ PORTFÖY ═════════════ */

/** W18 İlan hakkı. data: { used, limit, roots: [{ name, used, limit }] } */
export function ListingQuotaWidget({ data }) {
    const d = data || { used: 14, limit: 20, roots: [{ name: "Vasıta", used: 9, limit: 12 }, { name: "Gayrimenkul", used: 5, limit: 8 }] }
    const pctOf = (u, l) => l ? (u / l) * 100 : 100 // limit yok = sınırsız
    return (
        <WidgetShell icon={Package} tone="slate" title="İlan hakkı" link={{ to: "/abonelik", label: "Paketi yükselt" }}>
            <div className="flex items-center gap-3">
                <Ring pct={pctOf(d.used, d.limit)} hot={!!d.limit && d.used / d.limit > .8}>
                    <b className="text-emph font-extrabold text-gray-900 tabular-nums">{d.limit ? `${d.used}/${d.limit}` : d.used}</b>
                    <span className="text-[10px] text-gray-500">ilan</span>
                </Ring>
                <ul className="flex-1 space-y-2">
                    {d.roots.map(r => (
                        <li key={r.name} className="text-label">
                            <span className="flex justify-between text-gray-700"><span className="font-semibold">{r.name}</span><span className="tabular-nums text-gray-500">{r.limit ? `${r.used}/${r.limit}` : `${r.used} · sınırsız`}</span></span>
                            <span className="mt-1 block h-1.5 rounded bg-gray-100 overflow-hidden"><span className="block h-full bg-header rounded" style={{ width: `${Math.min(100, pctOf(r.used, r.limit))}%` }} /></span>
                        </li>
                    ))}
                </ul>
            </div>
        </WidgetShell>
    )
}

/** W19 Portföy eşleşme fırsatları. data: { items: [{ title, matches }], total } */
export function PortfolioMatchesWidget({ data }) {
    const d = data || { total: 12, items: [{ title: "2020 Toyota Corolla 1.6 Vision", matches: 5 }, { title: "2019 Renault Clio 1.0 TCe Touch", matches: 4 }, { title: "Kadıköy 2+1 kiralık daire", matches: 3 }] }
    return (
        <WidgetShell icon={Target} title="Eşleşme fırsatları" link={{ to: "/market?eslesme=1", label: "Talepleri gör" }}>
            <p className="text-meta text-gray-600 mb-1">Portföyünüzdeki ilanlar <b className="text-gray-900 tabular-nums">{d.total}</b> açık talep ile eşleşiyor.</p>
            <ul className="divide-y divide-gray-100">
                {d.items.map(it => (
                    <Row key={it.title}>
                        <span className="flex-1 min-w-0 truncate text-meta font-semibold text-gray-900">{it.title}</span>
                        <span className="shrink-0 rounded-full bg-ink text-brand text-label font-bold px-2 py-px tabular-nums">{it.matches} talep</span>
                    </Row>
                ))}
            </ul>
        </WidgetShell>
    )
}

/* ═════════════ PANELİM ═════════════ */

/** W20 Bildirim özeti. data: { unread, groups: [{ key, label, count }] } */
export function NotificationDigestWidget({ data }) {
    const d = data || { unread: 7, groups: [{ key: "offer", label: "Yeni teklif", count: 3 }, { key: "radar", label: "Radar eşleşmesi", count: 2 }, { key: "option", label: "Opsiyon hatırlatma", count: 1 }, { key: "system", label: "Sistem", count: 1 }] }
    const icons = { offer: MessageSquare, radar: Target, option: Timer, system: Bell }
    return (
        <WidgetShell icon={Bell} title="Bildirimler" link={{ to: "/dashboard?tab=notifications", label: "Tümü" }}>
            <p className="text-meta text-gray-600 mb-1"><b className="text-gray-900 tabular-nums">{d.unread}</b> okunmamış bildiriminiz var.</p>
            <ul className="divide-y divide-gray-100">
                {d.groups.map(g => {
                    const I = icons[g.key] || Bell
                    return (
                        <Row key={g.key}>
                            <span className="w-7 h-7 rounded-md bg-gray-100 text-gray-700 flex items-center justify-center shrink-0"><I size={13} aria-hidden="true" /></span>
                            <span className="flex-1 text-meta font-medium text-gray-800">{g.label}</span>
                            <span className="min-w-[22px] h-[22px] rounded-full bg-brand text-ink text-label font-bold flex items-center justify-center tabular-nums">{g.count}</span>
                        </Row>
                    )
                })}
            </ul>
        </WidgetShell>
    )
}

/** W21 Piyasa nabzı (Panelim). data: { rows: [{ name, demands, offers_per_demand, trend }] } */
export function MarketPulseWidget({ data }) {
    const d = data || { rows: [{ name: "Otomobil", demands: 318, offers_per_demand: 4.2, trend: 12 }, { name: "Kiralık Daire", demands: 207, offers_per_demand: 2.8, trend: 6 }, { name: "Satılık Daire", demands: 144, offers_per_demand: 3.1, trend: -3 }, { name: "Arsa", demands: 61, offers_per_demand: 1.4, trend: 9 }] }
    return (
        <WidgetShell icon={Activity} tone="slate" title="Piyasa nabzı">
            <table className="w-full text-label">
                <thead><tr className="text-gray-400 text-left"><th className="font-medium pb-1.5">Kategori</th><th className="font-medium pb-1.5 text-right">Açık talep</th><th className="font-medium pb-1.5 text-right">Teklif/talep</th><th className="font-medium pb-1.5 text-right">7 gün</th></tr></thead>
                <tbody className="divide-y divide-gray-100">
                    {d.rows.map(r => (
                        <tr key={r.name}>
                            <td className="py-1.5 text-meta font-semibold text-gray-900">{r.name}</td>
                            <td className="py-1.5 text-right tabular-nums text-gray-700">{fmt(r.demands)}</td>
                            <td className="py-1.5 text-right tabular-nums text-gray-700">{r.offers_per_demand.toLocaleString("tr-TR")}</td>
                            <td className={`py-1.5 text-right tabular-nums font-bold ${r.trend >= 0 ? "text-green-600" : "text-gray-500"}`}>{r.trend >= 0 ? "+" : "−"}%{Math.abs(r.trend)}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
            <p className="mt-2 text-label text-gray-500">Teklif/talep düşük kategoriler satıcı için fırsattır.</p>
        </WidgetShell>
    )
}

/* ═════════════ PROFİL ═════════════ */

/** W22 Profil tamamlama. data: { items: [{ label, done }] } */
export function ProfileCompletionWidget({ data }) {
    const d = data || { items: [{ label: "Telefon doğrulandı", done: true }, { label: "E-posta doğrulandı", done: true }, { label: "Varsayılan adres", done: true }, { label: "Profil fotoğrafı / logo", done: false }, { label: "Hakkında yazısı", done: false }] }
    const pct = Math.round((d.items.filter(i => i.done).length / d.items.length) * 100)
    return (
        <WidgetShell icon={UserCheck} title="Profilinizi tamamlayın" link={{ to: "/account", label: "Düzenle" }}>
            <div className="flex items-center gap-3">
                <Ring pct={pct} hot={pct < 100}><b className="text-emph font-extrabold text-gray-900 tabular-nums">%{pct}</b></Ring>
                <ul className="flex-1 space-y-1">
                    {d.items.map(i => (
                        <li key={i.label} className={`flex items-center gap-1.5 text-label ${i.done ? "text-gray-600 line-through" : "text-gray-800 font-semibold"}`}>
                            <span className={`w-3.5 h-3.5 rounded-full flex items-center justify-center shrink-0 ${i.done ? "bg-green-600 text-white" : "border-2 border-gray-300"}`}>{i.done && <Check size={8} strokeWidth={4} aria-hidden="true" />}</span>
                            {i.label}
                        </li>
                    ))}
                </ul>
            </div>
            <p className="mt-2.5 text-label text-gray-500">Tam profiller daha çok teklif ve güven alır.</p>
        </WidgetShell>
    )
}

/** W23 Güven puanı (uzman). data: { score, factors: [{ label, value }] } */
export function TrustScoreWidget({ data }) {
    const d = data || { score: 96, factors: [{ label: "Tamamlanan satış", value: "28" }, { label: "Opsiyondan vazgeçme", value: "%3" }, { label: "Ortalama ilk yanıt", value: "2 saat" }, { label: "Hesap yaşı", value: "1 yıl" }] }
    return (
        <section className="rounded-lg shadow-sm overflow-hidden bg-white" aria-label="Güven puanı">
            <div className="bg-[linear-gradient(160deg,var(--color-header)_45%,var(--color-header-line)_100%)] text-white p-3.5 flex items-center gap-3">
                <Ring pct={d.score} hot size={64}><b className="text-title font-extrabold text-white tabular-nums">{d.score}</b></Ring>
                <span>
                    <span className="flex items-center gap-1.5 text-label font-semibold text-brand"><ShieldCheck size={12} aria-hidden="true" /> Güven puanı</span>
                    <b className="block mt-1 text-emph font-semibold">Alıcılar teklifinizde bunu görür</b>
                </span>
            </div>
            <ul className="grid grid-cols-2 gap-px bg-gray-100">
                {d.factors.map(f => (
                    <li key={f.label} className="bg-white px-3.5 py-2.5">
                        <b className="block text-body font-bold text-gray-900 tabular-nums">{f.value}</b>
                        <span className="text-label text-gray-500">{f.label}</span>
                    </li>
                ))}
            </ul>
        </section>
    )
}

/** W24 Uzman hesabına geç (bireysel). Sabit içerik. */
export function UpgradeAgentWidget() {
    return (
        <section className="relative overflow-hidden rounded-lg shadow-sm bg-brand text-ink p-3.5" aria-label="Uzman hesabına geç">
            <Building2 aria-hidden="true" className="absolute -right-4 -bottom-5 opacity-10" size={110} />
            <span className="relative flex items-center gap-1.5 text-label font-semibold"><Star size={12} aria-hidden="true" /> Galeri veya emlak ofisi misiniz?</span>
            <b className="relative block mt-1.5 text-title font-extrabold leading-tight">Uzman hesabıyla taleplere teklif verin</b>
            <ul className="relative mt-2 space-y-1 text-meta">
                {["Portföyünüzle eşleşen talepler", "Onaylı uzman rozeti", "Daha çok ilan hakkı"].map(t => (
                    <li key={t} className="flex items-center gap-1.5"><Check size={12} strokeWidth={3} aria-hidden="true" />{t}</li>
                ))}
            </ul>
            <Link to="/uzman-ol" className="relative mt-3 h-9 rounded-md bg-ink !text-white flex items-center justify-center gap-1.5 text-meta font-bold hover:bg-gray-800 transition-colors">
                Uzman hesabına geç <ArrowRight size={13} aria-hidden="true" />
            </Link>
        </section>
    )
}

/* ═════════════ AYARLAR ═════════════ */

/** W25 Bildirim kanalları. data: { channels: [{ key, label, on }] } */
export function NotificationChannelsWidget({ data }) {
    const d = data || { channels: [{ key: "app", label: "Uygulama içi", on: true }, { key: "mail", label: "E-posta özeti", on: true }, { key: "sms", label: "SMS (önemli işlemler)", on: false }] }
    const icons = { app: Bell, mail: Mail, sms: Smartphone }
    return (
        <WidgetShell icon={Bell} tone="slate" title="Bildirim kanalları" link={{ to: "/settings", label: "Ayarlar" }}>
            <ul className="divide-y divide-gray-100">
                {d.channels.map(c => {
                    const I = icons[c.key] || Bell
                    return (
                        <Row key={c.key}>
                            <I size={14} className="text-gray-500 shrink-0" aria-hidden="true" />
                            <span className="flex-1 text-meta font-medium text-gray-800">{c.label}</span>
                            <span className={`text-label font-bold rounded-full px-2 py-px ${c.on ? "bg-green-50 text-green-700" : "bg-gray-100 text-gray-500"}`}>{c.on ? "Açık" : "Kapalı"}</span>
                        </Row>
                    )
                })}
            </ul>
            <p className="mt-1.5 text-label text-gray-500">Radar bildirimleri SMS ile gönderilmez.</p>
        </WidgetShell>
    )
}

/** W26 Hesap güvenliği. data: { items: [{ label, ok, hint }] } */
export function AccountSecurityWidget({ data }) {
    const d = data || { items: [{ label: "Şifre", ok: true, hint: "3 ay önce değişti" }, { label: "Telefon doğrulaması", ok: true, hint: "+90 5•• ••• 42 17" }, { label: "Yasal metin onayları", ok: false, hint: "1 güncel metin onay bekliyor" }] }
    const okAll = d.items.every(i => i.ok)
    return (
        <WidgetShell icon={Lock} title="Hesap güvenliği">
            <p className={`mb-1 text-meta font-semibold ${okAll ? "text-green-700" : "text-gray-900"}`}>{okAll ? "Her şey yolunda." : "Bir konu ilginizi bekliyor."}</p>
            <ul className="divide-y divide-gray-100">
                {d.items.map(i => (
                    <Row key={i.label}>
                        <span className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${i.ok ? "bg-green-50 text-green-600" : "bg-brand text-ink"}`}>
                            {i.ok ? <Check size={12} strokeWidth={3} aria-hidden="true" /> : <span className="text-meta font-extrabold">!</span>}
                        </span>
                        <span className="flex-1 min-w-0">
                            <span className="block text-meta font-semibold text-gray-900">{i.label}</span>
                            <span className="block text-label text-gray-500 truncate">{i.hint}</span>
                        </span>
                    </Row>
                ))}
            </ul>
        </WidgetShell>
    )
}

/* ═════════════ ABONELİK ═════════════ */

/** W27 Paket ve haklar. data: { plan, renew_label, offers: { used, limit|null }, listings: { used, limit } } */
export function PlanUsageWidget({ data }) {
    const d = data || { plan: "Galeri Pro", renew_label: "12 Aralık'ta yenilenir", offers: { used: 43, limit: null }, listings: { used: 14, limit: 20 } }
    const bar = (u, l) => l == null ? 100 : (u / l) * 100
    return (
        <WidgetShell icon={CreditCard} tone="slate" title="Paketiniz" link={{ to: "/abonelik", label: "Paketler" }}>
            <div className="flex items-baseline justify-between gap-2">
                <b className="text-title font-extrabold text-gray-900">{d.plan}</b>
                <span className="text-label text-gray-500">{d.renew_label}</span>
            </div>
            <ul className="mt-2.5 space-y-2.5">
                {[["Teklif hakkı", d.offers], ["İlan hakkı", d.listings]].map(([l, v]) => (
                    <li key={l} className="text-label">
                        <span className="flex justify-between"><span className="font-semibold text-gray-700">{l}</span>
                            <span className="tabular-nums text-gray-500">{v.limit == null ? `${v.used} kullanıldı · sınırsız` : `${v.used} / ${v.limit}`}</span></span>
                        <span className="mt-1 block h-1.5 rounded bg-gray-100 overflow-hidden">
                            <span className={`block h-full rounded ${v.limit == null ? "bg-[repeating-linear-gradient(45deg,var(--color-brand)_0_6px,var(--color-brand-soft)_6px_12px)]" : "bg-header"}`} style={{ width: `${bar(v.used, v.limit)}%` }} />
                        </span>
                    </li>
                ))}
            </ul>
        </WidgetShell>
    )
}

/* ═════════════ TALEP OLUŞTURMA ═════════════ */

/** W28 Talep kalitesi. data: { pct, tips: [string] } */
export function DemandQualityWidget({ data }) {
    const d = data || { pct: 70, tips: ["Model yılı aralığı ekleyin", "Kilometre üst sınırı yazın", "Kısa bir açıklama ekleyin"] }
    return (
        <WidgetShell icon={Lightbulb} title="Talebiniz ne kadar net?">
            <div className="flex items-center gap-2.5">
                <span className="flex-1 h-2.5 rounded-full bg-gray-100 overflow-hidden"><span className="block h-full rounded-full bg-[linear-gradient(90deg,var(--color-brand),var(--color-brand-hover))]" style={{ width: `${d.pct}%` }} /></span>
                <b className="text-emph font-extrabold text-gray-900 tabular-nums">%{d.pct}</b>
            </div>
            <p className="mt-2 text-meta text-gray-600">Net talepler daha çok ve daha uygun teklif alır. Şunları ekleyin:</p>
            <ul className="mt-1.5 space-y-1">
                {d.tips.map(t => <li key={t} className="flex items-center gap-1.5 text-meta text-gray-800"><span className="w-1.5 h-1.5 rounded-full bg-brand-hover shrink-0" />{t}</li>)}
            </ul>
            <p className="mt-2.5 flex items-center gap-1.5 text-label text-gray-500"><ShieldCheck size={12} aria-hidden="true" /> Bütçeniz satıcılara gösterilmez.</p>
        </WidgetShell>
    )
}

/* ═════════════ İL SAYFASI / PAZARYERİ ═════════════ */

/** W29 İlçelere göre talepler. data: { il, rows: [[ilce, n]] } */
export function DistrictBreakdownWidget({ data }) {
    const d = data || { il: "İstanbul", rows: [["Kadıköy", 34], ["Ataşehir", 27], ["Beşiktaş", 21], ["Üsküdar", 18], ["Bakırköy", 15]] }
    const max = Math.max(1, ...d.rows.map(r => r[1]))
    return (
        <WidgetShell icon={MapPin} tone="slate" title={`${d.il} · ilçeler`}>
            <ul className="space-y-1.5">
                {d.rows.map(([n, c], i) => (
                    <li key={n}>
                        <Link to={d.linkFor ? d.linkFor(n) : "#"} className="grid grid-cols-[82px_1fr_28px] items-center gap-2 text-meta group">
                            <span className="truncate text-gray-700 group-hover:text-ink group-hover:underline">{n}</span>
                            <span className="h-2 rounded bg-gray-100 overflow-hidden"><span className={`block h-full rounded ${i === 0 ? "bg-brand" : "bg-header"}`} style={{ width: `${(c / max) * 100}%` }} /></span>
                            <span className="text-right text-label text-gray-500 tabular-nums">{c}</span>
                        </Link>
                    </li>
                ))}
            </ul>
        </WidgetShell>
    )
}

/* ═════════════ VİTRİN ═════════════ */

/** W30 Vitrine çık (satıcıya). Sabit içerik. */
export function VitrinPromoWidget() {
    return (
        <section className="relative overflow-hidden rounded-lg shadow-sm bg-[linear-gradient(160deg,var(--color-header)_45%,var(--color-header-line)_100%)] text-white p-3.5" aria-label="Vitrine çık">
            <Megaphone aria-hidden="true" className="absolute -right-3 -bottom-4 text-brand opacity-15" size={100} />
            <span className="relative flex items-center gap-1.5 text-label font-semibold text-brand"><Layers size={12} aria-hidden="true" /> Vitrin</span>
            <b className="relative block mt-1.5 text-title font-bold leading-tight">İlanınızı alıcıların önüne çıkarın</b>
            <p className="relative mt-1 text-meta text-white/70 leading-relaxed">Portföyünüzdeki ilanlar Vitrin'de listelenir; talebi olmayan alıcılar da görür.</p>
            <div className="relative mt-3 grid grid-cols-2 gap-1.5">
                <Btn to="/ilan-ver">İlan ekle</Btn>
                <Link to="/vitrin" className="h-9 rounded-md border border-white/20 hover:bg-white/10 !text-white flex items-center justify-center text-meta font-bold transition-colors">Vitrin'e bak</Link>
            </div>
        </section>
    )
}
