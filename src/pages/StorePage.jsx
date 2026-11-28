// 2026-11-28, Gökay: satıcı mağaza sayfası — teklifmeydani.com/satici/:slug. "Küçük bir web sayfası gibi":
// kapak, logo, hakkımızda, iş iletişim bilgileri, konum, sosyal medya, istatistikler ve vitrindeki ilanları.
// Güven yüzdesi şimdilik yer tutucu (karne sonraki iş — satışlar, şikayetler vb.).
import { useEffect, useState } from "react"
import { Link, useNavigate, useParams } from "react-router-dom"
import { BadgeCheck, Building2, Calendar, Globe, Instagram, Facebook, Youtube, Mail, MapPin, MessageCircle, Package, Phone, ShieldCheck, Store, Twitter, Loader2 } from "lucide-react"
import Header from "@/components/layout/Header"
import Footer from "@/components/layout/Footer"
import { PAGE_TOP_GAP } from "@/components/layout/PageMain.jsx"
import PageStrip from "@/components/layout/PageStrip.jsx"
import { Card } from "@/components/market/DetailParts.jsx"
import ShareButtons from "@/components/ui/ShareButtons.jsx"
import { usePageTitle } from "@/hooks/usePageTitle"
import api from "@/lib/axios"

const TYPE_LABEL = { galerici: "Galeri", emlakci: "Emlak ofisi", her_ikisi: "Galeri & Emlak" }
const SOCIAL = [
    { key: "website", label: "Web sitesi", icon: Globe },
    { key: "instagram", label: "Instagram", icon: Instagram },
    { key: "facebook", label: "Facebook", icon: Facebook },
    { key: "youtube", label: "YouTube", icon: Youtube },
    { key: "x", label: "X (Twitter)", icon: Twitter },
]
const price = v => (Number(v) ? `${Number(v).toLocaleString("tr-TR")} TL` : "Teklif ile")

export default function StorePage() {
    const { slug } = useParams()
    const navigate = useNavigate()
    const [s, setS] = useState(null)
    const [error, setError] = useState("")
    usePageTitle(s?.name ? `${s.name} — Mağaza` : "Mağaza")

    useEffect(() => {
        setS(null); setError("")
        api.get(`/satici/${slug}`).then(r => setS(r.data.data)).catch(e => setError(e.response?.status === 404 ? "Bu mağaza bulunamadı." : "Mağaza yüklenemedi."))
    }, [slug])

    const initials = (s?.name || "TM").split(" ").map(w => w[0]).slice(0, 2).join("").toLocaleUpperCase("tr-TR")
    const loc = s?.location
    const mapUrl = loc ? (loc.lat ? `https://www.google.com/maps?q=${loc.lat},${loc.lng}` : `https://www.google.com/maps/search/${encodeURIComponent([loc.address, loc.district, loc.city].filter(Boolean).join(", "))}`) : null
    const social = SOCIAL.filter(x => s?.social?.[x.key])

    return (
        <div className="min-h-screen font-sans text-gray-800 flex flex-col">
            <Header />
            <main className={`max-w-site mx-auto w-full px-4 ${PAGE_TOP_GAP} pb-10 flex-1`}>
                {error && <><PageStrip onBack={() => navigate(-1)} title="Mağaza" /><p className="bg-white rounded-lg shadow-sm p-6 text-body text-gray-600">{error}</p></>}
                {!s && !error && <div className="flex justify-center py-24"><Loader2 className="animate-spin text-gray-400" /></div>}
                {s && (
                    <>
                        <PageStrip onBack={() => navigate(-1)} title={s.name}
                                   subtitle={<><Store size={12} className="text-purple-700 shrink-0" aria-hidden="true" />{TYPE_LABEL[s.agent_type] || "Satıcı"}{loc?.city && <span className="text-gray-500">· {[loc.district, loc.city].filter(Boolean).join(", ")}</span>}</>}>
                            <span className="text-meta text-gray-600 hidden sm:inline">teklifmeydani.com/satici/<b className="text-gray-900">{s.slug}</b></span>
                        </PageStrip>

                        {/* Kapak + kimlik */}
                        <section className="bg-white rounded-lg shadow-sm overflow-hidden mb-4">
                            <div className={`relative ${s.cover_url ? "aspect-[16/5] min-h-[140px]" : "h-24 sm:h-28"} bg-gradient-to-br from-header via-[#2f3446] to-ink`}>
                                {s.cover_url && <img src={s.cover_url} alt="" className="absolute inset-0 w-full h-full object-cover" />}
                                {!s.cover_url && <span className="absolute inset-0 tm-stripes opacity-30" aria-hidden="true" />}
                            </div>
                            <div className="px-5 pb-5 flex flex-col sm:flex-row sm:items-end gap-4 -mt-10 relative">
                                <span className="w-24 h-24 rounded-xl border-4 border-white shadow-md bg-header text-brand flex items-center justify-center text-[30px] font-black overflow-hidden shrink-0">
                                    {s.logo_url ? <img src={s.logo_url} alt={`${s.name} logosu`} className="w-full h-full object-cover" /> : initials}
                                </span>
                                <div className="flex-1 min-w-0 sm:pb-1">
                                    <h1 className="text-page font-bold text-gray-900 leading-tight">{s.name}</h1>
                                    <div className="mt-1.5 flex flex-wrap items-center gap-2">
                                        {s.verified && <span className="inline-flex items-center gap-1 text-label font-semibold text-green-700 bg-green-50 px-2 py-0.5 rounded-md"><BadgeCheck size={13} aria-hidden="true" /> Onaylı satıcı</span>}
                                        <span className="inline-flex items-center gap-1 text-label font-medium text-gray-700 bg-gray-100 px-2 py-0.5 rounded-md"><Building2 size={12} aria-hidden="true" /> {TYPE_LABEL[s.agent_type] || "Satıcı"}</span>
                                        {s.member_since && <span className="inline-flex items-center gap-1 text-label text-gray-500"><Calendar size={12} aria-hidden="true" /> {new Date(s.member_since).getFullYear()}'den beri üye</span>}
                                    </div>
                                </div>
                                <dl className="flex gap-2 sm:pb-1">
                                    <div className="rounded-lg bg-gray-50 border border-gray-200 px-4 py-2 text-center"><dt className="text-label text-gray-500">Aktif ilan</dt><dd className="text-title font-bold text-gray-900 tabular-nums">{s.stats?.active_listings ?? 0}</dd></div>
                                    <div className="rounded-lg bg-gray-50 border border-gray-200 px-4 py-2 text-center"><dt className="text-label text-gray-500">Satılan</dt><dd className="text-title font-bold text-gray-900 tabular-nums">{s.stats?.sold ?? 0}</dd></div>
                                </dl>
                            </div>
                        </section>

                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                            <div className="lg:col-span-9 space-y-4 min-w-0">
                                {s.about && (
                                    <Card title="Hakkımızda" icon={Store}>
                                        <p className="text-body text-gray-700 leading-relaxed whitespace-pre-line">{s.about}</p>
                                    </Card>
                                )}
                                <Card title="Vitrindeki ilanlar" icon={Package} right={<span className="text-label font-semibold text-gray-500">{s.listings.length} ilan</span>}>
                                    {s.listings.length === 0 ? (
                                        <p className="text-meta text-gray-500 py-6 text-center">Bu satıcının şu an yayında ilanı yok.</p>
                                    ) : (
                                        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2.5">
                                            {s.listings.map(it => (
                                                <Link key={it.id} to={`/vitrin?ilan=${it.id}`} className="bg-white rounded-lg border border-gray-200 hover:border-gray-400 hover:shadow-md transition-all p-2 flex flex-col gap-2 group">
                                                    <span className="relative aspect-[4/3] rounded-md overflow-hidden bg-gray-100">
                                                        {it.cover_url ? <img src={it.cover_url} alt="" loading="lazy" className="w-full h-full object-cover" /> : <span className="w-full h-full flex items-center justify-center text-gray-300"><Package size={22} /></span>}
                                                        {it.category && <span className="absolute top-1.5 left-1.5 bg-white/95 px-1.5 py-px text-label font-bold text-gray-800 rounded shadow-sm">{it.category}</span>}
                                                        {it.status === "reserved" && <span className="absolute bottom-1.5 left-1.5 bg-brand text-ink px-1.5 py-px text-label font-bold rounded">Opsiyonlu</span>}
                                                    </span>
                                                    <span className="text-meta font-semibold text-gray-900 leading-snug line-clamp-2 group-hover:underline px-0.5">{it.title}</span>
                                                    <span className="mt-auto px-0.5">
                                                        <span className="block text-emph font-bold text-gray-900 tabular-nums">{price(it.price)}</span>
                                                        {it.location && <span className="flex items-center gap-1 text-label text-gray-500 truncate"><MapPin size={11} className="shrink-0" />{it.location}</span>}
                                                    </span>
                                                </Link>
                                            ))}
                                        </div>
                                    )}
                                </Card>
                            </div>

                            <div className="lg:col-span-3 space-y-3 lg:sticky lg:top-4 self-start">
                                {/* Güven yüzdesi — karne hazırlanınca dolacak (satış, şikayet, vazgeçme…) */}
                                <section className="bg-white rounded-lg shadow-sm p-4">
                                    <p className="text-meta font-semibold text-gray-700 flex items-center gap-1.5"><ShieldCheck size={14} className="text-green-600" /> Güven karnesi</p>
                                    <p className="mt-2 text-title font-bold text-gray-500">Yakında</p>
                                    <p className="text-label text-gray-500 mt-1 leading-snug">Tamamlanan satışlar, şikayetler ve alıcı değerlendirmelerinden oluşan güven puanı çok yakında burada.</p>
                                </section>

                                {(s.contact?.phone || s.contact?.email || s.social?.whatsapp) && (
                                    <section className="bg-white rounded-lg shadow-sm p-4 space-y-2">
                                        <p className="text-meta font-semibold text-gray-700">İletişim</p>
                                        {s.contact?.phone && <a href={`tel:${s.contact.phone.replace(/\s/g, "")}`} className="flex items-center gap-2 text-body text-gray-900 hover:underline"><Phone size={15} className="text-gray-400" /> {s.contact.phone}</a>}
                                        {s.social?.whatsapp && <a href={`https://wa.me/${s.social.whatsapp.replace(/\D/g, "").replace(/^0/, "90")}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-body text-gray-900 hover:underline"><MessageCircle size={15} className="text-green-600" /> WhatsApp</a>}
                                        {s.contact?.email && <a href={`mailto:${s.contact.email}`} className="flex items-center gap-2 text-body text-gray-900 hover:underline break-all"><Mail size={15} className="text-gray-400 shrink-0" /> {s.contact.email}</a>}
                                    </section>
                                )}

                                {loc && (
                                    <section className="bg-white rounded-lg shadow-sm p-4">
                                        <p className="text-meta font-semibold text-gray-700 flex items-center gap-1.5"><MapPin size={14} className="text-purple-700" /> Konum</p>
                                        <p className="mt-1.5 text-body text-gray-900">{[loc.neighborhood, loc.district, loc.city].filter(Boolean).join(", ")}</p>
                                        {loc.address && <p className="text-meta text-gray-500 mt-0.5">{loc.address}</p>}
                                        {mapUrl && <a href={mapUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 text-meta font-semibold text-gray-700 underline hover:text-gray-900">Haritada aç</a>}
                                    </section>
                                )}

                                {social.length > 0 && (
                                    <section className="bg-white rounded-lg shadow-sm p-4">
                                        <p className="text-meta font-semibold text-gray-700 mb-2">Sosyal medya</p>
                                        <div className="flex flex-wrap gap-2">
                                            {social.map(x => (
                                                <a key={x.key} href={s.social[x.key]} target="_blank" rel="noopener noreferrer nofollow" aria-label={x.label} title={x.label}
                                                   className="w-9 h-9 rounded-md bg-gray-100 hover:bg-brand text-gray-700 hover:text-ink flex items-center justify-center transition-colors"><x.icon size={16} /></a>
                                            ))}
                                        </div>
                                    </section>
                                )}

                                <section className="bg-white rounded-lg shadow-sm p-4">
                                    <p className="text-meta font-semibold text-gray-700 mb-1">Paylaş</p>
                                    <ShareButtons className="-ml-1.5" url={`${window.location.origin}/satici/${s.slug}`} title={`${s.name} — Teklif Meydanı`} />
                                </section>
                            </div>
                        </div>
                    </>
                )}
            </main>
            <Footer />
        </div>
    )
}
