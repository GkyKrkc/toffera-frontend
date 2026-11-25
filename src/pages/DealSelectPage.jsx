// İşlem seçim sayfası (2026-11-25, Gökay: "kategorilere tıkladığımda hepsinin altında satılık
// kiralık yazıyor, saçma olmuş; tıklandığında açılan 2. sayfada bu seçimin yapılması daha
// mantıklı"). Menüde tür seçilir (Daire, Otomobil …), burada işlem:
//   Emlak  → Satılık / Kiralık   (gerçek kategoriye gider: gayrimenkul-satilik-daire …)
//   Vasıta → Sıfır / 2. El / Kiralık (?arac_kateg=… ile aynı kategori formu)
// /talep-olustur/islem/:slug → talep formu · /ilan-ver/islem/:slug → ilan ekleme.
// :slug = türün temsil ettiği yaprak (IntentCategoryCard.findDealNode). Tek işlem varsa
// doğrudan yönlendirir. Bulunamazsa adım adım seçim sayfasına döner.
import { useEffect, useState } from "react"
import { Link, Navigate, useNavigate, useParams } from "react-router-dom"
import { ArrowLeft, ArrowRight, ShieldCheck } from "lucide-react"
import Header from "@/components/layout/Header"
import Footer from "@/components/layout/Footer"
import PageMain from "@/components/layout/PageMain"
import Breadcrumb from "@/components/ui/Breadcrumb"
import CategoryIcon from "@/components/category/CategoryIcon.jsx"
import { usePageTitle } from "@/hooks/usePageTitle"
import { getCategories } from "@/lib/apiCache"
import { findDealNode, optIcon } from "@/components/widgets/IntentCategoryCard.jsx"

const HINT = {
    buy: { satılık: "Satın almak istiyorum", kiralık: "Kiralamak istiyorum", sıfır: "Sıfır kilometre", "2. el": "İkinci el" },
    sell: { satılık: "Satmak istiyorum", kiralık: "Kiraya vermek istiyorum", sıfır: "Sıfır kilometre", "2. el": "İkinci el" },
}
const hintOf = (mode, label) => HINT[mode][label.toLocaleLowerCase("tr-TR")] || ""

export default function DealSelectPage({ mode = "buy" }) {
    const { slug } = useParams()
    const navigate = useNavigate()
    const [found, setFound] = useState(undefined) // undefined = yükleniyor, null = yok
    const base = mode === "buy" ? "/talep-olustur" : "/ilan-ver"
    usePageTitle(found?.node ? `${found.node.name} · ${mode === "buy" ? "Talep oluştur" : "İlan ver"}` : mode === "buy" ? "Talep oluştur" : "İlan ver")

    useEffect(() => {
        let alive = true
        getCategories().then(t => alive && setFound(findDealNode(t || [], slug, mode))).catch(() => alive && setFound(null))
        return () => { alive = false }
    }, [slug, mode])

    useEffect(() => {
        if (found?.node?.deals?.length === 1) navigate(found.node.deals[0].to, { replace: true })
    }, [found, navigate])

    if (found === null) return <Navigate to={base} replace />

    const node = found?.node
    const deals = node?.deals || []
    const question = mode === "buy" ? `${node?.name || ""} için ne istiyorsunuz?` : `${node?.name || ""} ilanınız hangisi?`

    return (
        <div className="min-h-screen font-sans text-gray-800 flex flex-col">
            <Header />
            <PageMain maxWidth="max-w-site">
                <div className="max-w-2xl mx-auto">
                    <Breadcrumb className="mb-3" items={[
                        { label: "Anasayfa", to: "/" },
                        { label: mode === "buy" ? "Talep oluştur" : "İlan ver", to: base },
                        ...(found ? [{ label: found.root.name }, { label: node.name }] : []),
                    ]} />

                    <section className="bg-white rounded-xl shadow-sm overflow-hidden">
                        <div className="relative bg-header text-white px-5 pt-5 pb-7 overflow-hidden">
                            <span aria-hidden="true" className="pointer-events-none absolute -right-8 -top-8 w-36 h-36 rounded-full bg-[radial-gradient(circle,rgba(250,204,21,.22),transparent_70%)]" />
                            <span className="relative inline-flex items-center gap-2 text-meta text-white/70">
                                <span className="w-8 h-8 rounded-md bg-brand text-ink flex items-center justify-center">
                                    {node ? <CategoryIcon slug={node.slug} icon={node.icon} size={16} /> : null}
                                </span>
                                {found ? `${found.root.name} · ${node.name}` : " "}
                            </span>
                            <h1 className="relative mt-3 text-[22px] font-bold leading-tight tracking-[-0.01em]">{found ? question : " "}</h1>
                            <p className="relative mt-1 text-meta text-white/70">Seçiminize göre doğru formu açacağız.</p>
                        </div>

                        <div className="relative -mt-3 bg-white rounded-t-xl p-5">
                            {found === undefined ? (
                                <div className="grid grid-cols-2 gap-3" aria-hidden="true">{[0, 1].map(i => <div key={i} className="h-28 rounded-lg bg-gray-100 animate-pulse" />)}</div>
                            ) : (
                                <ul className={`grid gap-3 ${deals.length >= 3 ? "grid-cols-1 sm:grid-cols-3" : "grid-cols-1 sm:grid-cols-2"}`}>
                                    {deals.map(d => {
                                        const Icon = optIcon(d.label)
                                        return (
                                            <li key={d.label}>
                                                <Link to={d.to} className="group h-full flex sm:flex-col items-center sm:items-start gap-3 rounded-lg border-2 border-gray-200 hover:border-ink hover:bg-brand-soft p-4 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-header/40">
                                                    <span className="w-11 h-11 rounded-lg bg-header text-brand group-hover:bg-ink flex items-center justify-center shrink-0 transition-colors">
                                                        <Icon size={20} aria-hidden="true" />
                                                    </span>
                                                    <span className="flex-1 min-w-0">
                                                        <b className="block text-title font-bold text-gray-900">{d.label}</b>
                                                        <span className="block text-meta text-gray-500 mt-0.5">{hintOf(mode, d.label)}</span>
                                                        {mode === "sell" && d.count > 0 && <span className="mt-1.5 inline-block rounded-full bg-ink text-brand text-label font-bold px-2 py-px tabular-nums">{d.count} alıcı talebi</span>}
                                                    </span>
                                                    <ArrowRight size={16} className="text-gray-300 group-hover:text-ink transition-colors sm:self-end" aria-hidden="true" />
                                                </Link>
                                            </li>
                                        )
                                    })}
                                </ul>
                            )}

                            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                                <button type="button" onClick={() => navigate(-1)} className="inline-flex items-center gap-1.5 text-meta font-semibold text-gray-600 hover:text-ink">
                                    <ArrowLeft size={14} aria-hidden="true" /> Geri dön
                                </button>
                                {mode === "buy" && (
                                    <span className="inline-flex items-center gap-1.5 text-label text-gray-500"><ShieldCheck size={13} aria-hidden="true" /> Ücretsiz · bütçeniz satıcılara gösterilmez</span>
                                )}
                            </div>
                        </div>
                    </section>
                </div>
            </PageMain>
            <Footer />
        </div>
    )
}
