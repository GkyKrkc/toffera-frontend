import { Link } from "react-router-dom"
import { CalendarDays, ChevronRight, ShieldCheck, Star, Store } from "lucide-react"
import { trNum } from "@/components/trust/Trust.jsx"

// 2026-11-28, Gökay: firma kimlik kartı — teklif detayı ve vitrin detayının sağ sütununda aynı kart.
// Mağaza sayfası bağlantısı, üyelik yılı, aktif ilan/satış sayısı ve güven puanı (karne hazırlanınca
// card.trust 0-100). 2026-12-03: güven karnesi — card.trust_info (yeni satıcı, düzey, yıldız ortalaması).
export const sellerKindLabel = t => (t === "galerici" ? "Galeri" : t === "emlakci" ? "Emlak ofisi" : t === "her_ikisi" ? "Galeri · Emlak ofisi" : "Bireysel satıcı")

export default function SellerIdentityCard({ name, kind, card, verifiedText = "Kimliği ve yetkisi doğrulanmış satıcı", children }) {
    const initials = (name || "TM").split(/\s+/).filter(Boolean).map(w => w[0]).slice(0, 2).join("").toLocaleUpperCase("tr-TR")
    const trust = card?.trust
    const info = card?.trust_info
    return (
        <section className="bg-white rounded-lg shadow-sm p-4" aria-labelledby="satici-karti-baslik">
            <div className="flex items-center gap-3">
                {card?.logo_url
                    ? <img src={card.logo_url} alt="" className="w-12 h-12 rounded-lg object-cover border border-gray-200 shrink-0" />
                    : <span className="w-12 h-12 rounded-lg bg-header text-brand flex items-center justify-center font-extrabold text-emph shrink-0" aria-hidden="true">{initials}</span>}
                <div className="min-w-0">
                    <h2 id="satici-karti-baslik" className="font-semibold text-gray-900 text-emph truncate">{name || "Satıcı"}</h2>
                    <p className="text-meta text-gray-600 flex items-center gap-1"><Store size={12} aria-hidden="true" /> {kind}</p>
                </div>
            </div>

            <p className="flex items-center gap-1.5 text-meta font-medium text-green-800 bg-green-50 px-2.5 py-1.5 rounded-md mt-3">
                <ShieldCheck size={13} aria-hidden="true" /> {verifiedText}
            </p>

            {/* Güven puanı */}
            <div className="mt-3 rounded-md border border-gray-200 p-2.5">
                <div className="flex items-center justify-between text-meta">
                    <span className="font-semibold text-gray-800">Güven puanı</span>
                    {trust != null
                        ? <span className="font-bold text-gray-900 tabular-nums">%{trust}{info?.level ? <span className="font-medium text-gray-600"> · {info.level}</span> : null}</span>
                        : <span className="text-label font-bold text-amber-900 bg-brand-soft rounded-full px-2 py-0.5">Yeni satıcı</span>}
                </div>
                <div className="mt-1.5 h-1.5 rounded-full bg-gray-200 overflow-hidden" {...(trust != null
                     ? { role: "meter", "aria-label": "Güven puanı", "aria-valuemin": 0, "aria-valuemax": 100, "aria-valuenow": trust, "aria-valuetext": `Yüzde ${trust}` }
                     : { "aria-hidden": true })}>
                    {trust != null && <div className={`h-full rounded-full ${trust >= 80 ? "bg-green-500" : trust >= 50 ? "bg-amber-400" : "bg-red-500"}`} style={{ width: `${trust}%` }} />}
                </div>
                {trust == null && <p className="mt-1.5 text-label text-gray-600">Güven yüzdesi, 3 işlem sonuçlandıktan sonra gösterilir.</p>}
                {info?.rating != null && <p className="mt-1.5 text-meta text-gray-700 flex items-center gap-1"><Star size={12} className="text-amber-500 fill-brand" aria-hidden="true" /> <b>{trNum(info.rating)}</b> · {info.rating_count} alıcı değerlendirmesi</p>}
                {info?.backouts >= 2 && <p className="mt-1.5 text-label text-amber-900 bg-amber-50 rounded px-2 py-1">Son 12 ayda kabul edilen {info.backouts} teklifinden vazgeçti.</p>}
            </div>

            {card && (
                <dl className="mt-3 grid grid-cols-3 gap-1.5 text-center">
                    <div className="rounded-md bg-gray-50 py-2"><dt className="text-label text-gray-600">Aktif ilan</dt><dd className="text-body font-bold text-gray-900 tabular-nums">{card.active_listings}</dd></div>
                    <div className="rounded-md bg-gray-50 py-2"><dt className="text-label text-gray-600">Satış</dt><dd className="text-body font-bold text-gray-900 tabular-nums">{card.sold}</dd></div>
                    <div className="rounded-md bg-gray-50 py-2"><dt className="text-label text-gray-600 flex items-center justify-center gap-1"><CalendarDays size={11} aria-hidden="true" /> Üyelik</dt><dd className="text-body font-bold text-gray-900 tabular-nums">{card.member_since || "—"}</dd></div>
                </dl>
            )}

            {card?.store_url && (
                <Link to={card.store_url} className="mt-3 min-h-[42px] w-full inline-flex items-center justify-between gap-2 rounded-lg border border-gray-300 hover:border-gray-500 px-3 text-body font-semibold text-gray-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink">
                    <span className="flex items-center gap-2"><Store size={15} aria-hidden="true" /> Firma vitrin sayfası</span>
                    <ChevronRight size={16} aria-hidden="true" />
                </Link>
            )}
            {children}
        </section>
    )
}
