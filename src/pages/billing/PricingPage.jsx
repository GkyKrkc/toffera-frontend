import { useState, useEffect } from "react"
import { useNavigate, Link } from "react-router-dom"
import {
    ChevronRight, CreditCard, Coins, Check, Loader2, ShieldCheck,
    Layers, Package, Zap,
} from "lucide-react"
import Header from "@/components/layout/Header"
import { PAGE_TOP_GAP } from "@/components/layout/PageMain.jsx"
import { useAuth } from "@/store/AuthContext"
import { useToast } from "@/components/ui/Toast"
import api from "@/lib/axios"
import PaymentMethodModal from "@/components/billing/PaymentMethodModal"

// Paket kartları: tümü aynı nötr kart + ana renk buton; ortadaki (öne
// çıkan) paket mor kenar ve üst şeritle vurgulanır. 2026-11-09: eskiden
// her kart ayrı renkteydi (gri/mor/turuncu) — tasarım kuralı tek ana renk.
const PLAN_PALETTE = [
    { featured: false, border: "border-gray-200"   },
    { featured: true,  border: "border-purple-300" },
    { featured: false, border: "border-gray-200"   },
]
const ICON_BOX = "bg-purple-50 text-purple-700"

function formatPrice(price) {
    return Number(price).toLocaleString("tr-TR")
}

export default function PricingPage() {
    const navigate = useNavigate()
    const toast = useToast()
    const { isAuthenticated, isAgent, loading: authLoading } = useAuth()

    const [loading, setLoading] = useState(true)
    const [buyingCode, setBuyingCode] = useState(null)
    const [subscriptionPlans, setSubscriptionPlans] = useState([])
    const [creditPacks, setCreditPacks] = useState([])
    const [currentSubscription, setCurrentSubscription] = useState(null)
    const [loadError, setLoadError] = useState(null)
    const [availableMethods, setAvailableMethods] = useState(["paytr"])
    const [methodModal, setMethodModal] = useState(null) // { type, code } | null

    useEffect(() => {
        if (authLoading) return
        if (!isAuthenticated) return

        // Havale/EFT admin panelden kapatılmışsa 'paytr' dışında hiçbir şey
        // dönmez ve satın alma akışı eskisi gibi doğrudan PayTR'a gider —
        // bu istek sessizce başarısız olsa bile (network vb.) varsayılan
        // ["paytr"] ile aynı davranış korunur.
        api.get("/payment-methods")
            .then(res => setAvailableMethods(res.data.data || ["paytr"]))
            .catch(() => {})
    }, [authLoading, isAuthenticated])

    useEffect(() => {
        if (authLoading) return
        if (!isAuthenticated) { navigate("/"); return }

        // Promise.all yerine allSettled kullanılıyor — üç istekten biri
        // (ör. tablolar henüz migrate edilmemişse /subscription 500 dönebilir)
        // patlarsa diğer ikisinin sonucu kaybolmasın, sayfa tamamen boş
        // kalmasın ve kullanıcı en azından hangi isteğin başarısız olduğunu
        // görebilsin.
        Promise.allSettled([
            api.get("/subscription/plans"),
            api.get("/credit-packs/plans"),
            api.get("/subscription"),
        ]).then(([plansRes, packsRes, subRes]) => {
            if (plansRes.status === "fulfilled") setSubscriptionPlans(plansRes.value.data.plans || [])
            if (packsRes.status === "fulfilled") setCreditPacks(packsRes.value.data.plans || [])
            if (subRes.status === "fulfilled") setCurrentSubscription(subRes.value.data.subscription || null)

            const failed = [plansRes, packsRes, subRes].find(r => r.status === "rejected")
            if (failed) {
                const msg = failed.reason?.response?.data?.message
                    || `Planlar yüklenirken bir hata oluştu (${failed.reason?.response?.status || "bağlantı hatası"}).`
                setLoadError(msg)
                toast({ message: msg, type: "error" })
            }
        }).finally(() => setLoading(false))
    }, [authLoading, isAuthenticated])

    const handleBuy = async (type, code) => {
        setBuyingCode(code)
        try {
            const endpoint = type === "subscription" ? "/subscription/checkout" : "/credit-packs/checkout"
            const res = await api.post(endpoint, { plan_code: code })
            navigate("/odeme/checkout", {
                state: {
                    iframeUrl:  res.data.iframe_url,
                    paymentId:  res.data.payment_id,
                    returnTo:   "/abonelik",
                },
            })
        } catch (err) {
            toast({ message: err?.response?.data?.message || "Ödeme başlatılamadı.", type: "error" })
        } finally {
            setBuyingCode(null)
        }
    }

    return (
        <div className="min-h-screen font-sans text-gray-800 flex flex-col">
            <Header />

            <main className={`max-w-[1200px] mx-auto w-full px-4 ${PAGE_TOP_GAP} pb-6 flex-1`}>

                {/* Breadcrumb + başlık — tam genişlik */}
                <div className="flex items-center gap-2 text-meta font-bold text-gray-500 mb-2">
                    <Link to="/dashboard" className="hover:text-purple-700 transition-colors">Panelim</Link>
                    <ChevronRight size={10} />
                    <span className="text-gray-700">Abonelik & Kontör</span>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
                    <div>
                        <span className="inline-flex items-center gap-1.5 text-label font-semibold text-purple-700 bg-purple-50 border border-purple-100 px-2.5 py-1 rounded-full mb-2">
                            <ShieldCheck size={9} /> Güvenli ödeme — PayTR
                        </span>
                        <h1 className="text-page font-bold text-gray-800">Abonelik & Kontör Paketleri</h1>
                        <p className="text-gray-400 text-meta font-medium mt-0.5">
                            {isAgent
                                ? "Portföyünüzü büyütmek için aylık abonelik paketlerinden birini seçin."
                                : "Teklif verme hakkı satın almak için kontör paketlerinden birini seçin."}
                        </p>
                    </div>
                </div>

                {loadError && !loading && (
                    <div className="mb-6 bg-red-50 border border-red-200 rounded-lg p-4 text-meta font-semibold text-red-700">
                        {loadError}
                    </div>
                )}

                {loading ? (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        {[1, 2, 3].map(i => <div key={i} className="h-64 bg-white border border-gray-200 rounded-lg animate-pulse" />)}
                    </div>
                ) : (
                    <>
                        {/* ── UZMAN ABONELİK PAKETLERİ ── */}
                        {isAgent && (
                            <div className="mb-8">
                                <div className="flex items-center gap-2 mb-3">
                                    <Layers size={14} className="text-purple-600" />
                                    <h2 className="text-emph font-bold text-gray-800">Uzman Abonelik Paketleri</h2>
                                </div>

                                {currentSubscription?.active_subscription && (
                                    <div className="mb-4 bg-white border border-purple-200 rounded-lg shadow-sm p-4 flex items-center justify-between flex-wrap gap-2">
                                        <div className="flex items-center gap-2.5">
                                            <div className="w-9 h-9 bg-purple-50 border border-purple-100 rounded-md flex items-center justify-center text-purple-600">
                                                <Check size={16} />
                                            </div>
                                            <div>
                                                <p className="text-meta font-bold text-gray-800">
                                                    Aktif Paket: {currentSubscription.active_subscription.product_name}
                                                </p>
                                                <p className="text-meta text-gray-500 font-medium mt-0.5">
                                                    Bitiş: {currentSubscription.active_subscription.ends_at} · Portföy:{" "}
                                                    {currentSubscription.active_subscription.offer_quota === null
                                                        ? "Sınırsız teklif"
                                                        : `${currentSubscription.active_subscription.offers_remaining} teklif hakkı kaldı`}
                                                </p>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {subscriptionPlans.length === 0 && !loadError && (
                                    <div className="bg-white rounded-lg shadow-sm p-6 text-center">
                                        <p className="text-meta font-bold text-gray-500">Şu anda satın alınabilir bir abonelik paketi bulunmuyor.</p>
                                        <p className="text-meta text-gray-500 font-medium mt-1">
                                            (Admin panelden Ödeme & Abonelik → Ödenebilir Ürünler'de aktif paket tanımlı olduğundan emin olun.)
                                        </p>
                                    </div>
                                )}
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                    {subscriptionPlans.map((plan, i) => {
                                        const palette = PLAN_PALETTE[i % PLAN_PALETTE.length]
                                        const isCurrent = currentSubscription?.plan_code === plan.code
                                        return (
                                            <div key={plan.code}
                                                 className={`bg-white border rounded-lg shadow-sm overflow-hidden flex flex-col ${palette.border}`}>
                                                <div className={`h-[3px] ${palette.featured ? "bg-purple-700" : ""}`} />
                                                <div className="p-5 flex-1 flex flex-col">
                                                    <div className={`w-10 h-10 rounded-md flex items-center justify-center mb-3 ${ICON_BOX}`}>
                                                        <Package size={18} />
                                                    </div>
                                                    <p className="text-emph font-bold text-gray-800">{plan.name}</p>
                                                    <div className="flex items-baseline gap-1 mt-2 mb-3">
                                                        <span className="text-page font-bold text-gray-800">{formatPrice(plan.price)} ₺</span>
                                                        <span className="text-label text-gray-400 font-bold">/ay</span>
                                                    </div>
                                                    <ul className="space-y-2 mb-5 flex-1">
                                                        <li className="flex items-center gap-2 text-meta text-gray-600 font-medium">
                                                            <Check size={13} className="text-green-600 flex-shrink-0" />
                                                            {plan.portfolio_limit === "Sınırsız" ? "Sınırsız portföy oluşturma" : `${plan.portfolio_limit} portföy oluşturma & yönetme`}
                                                        </li>
                                                        <li className="flex items-center gap-2 text-meta text-gray-600 font-medium">
                                                            <Check size={13} className="text-green-600 flex-shrink-0" />
                                                            {plan.offer_quota === "Sınırsız" ? "Sınırsız teklif verme" : `Ayda ${plan.offer_quota} teklif hakkı`}
                                                        </li>
                                                        <li className="flex items-center gap-2 text-meta text-gray-600 font-medium">
                                                            <Check size={13} className="text-green-600 flex-shrink-0" />
                                                            30 gün geçerlilik, istediğiniz zaman iptal
                                                        </li>
                                                    </ul>
                                                    <button
                                                        onClick={() => availableMethods.includes("havale_eft")
                                                            ? setMethodModal({ type: "subscription", code: plan.code })
                                                            : handleBuy("subscription", plan.code)}
                                                        disabled={buyingCode === plan.code || isCurrent}
                                                        className={`w-full flex items-center justify-center gap-2 h-10 rounded-lg text-emph font-semibold transition-all ${
                                                            isCurrent
                                                                ? "bg-gray-100 text-gray-400 cursor-not-allowed"
                                                                : "bg-purple-700 hover:bg-purple-800 text-white shadow-sm"
                                                        }`}
                                                    >
                                                        {buyingCode === plan.code
                                                            ? <><Loader2 size={13} className="animate-spin" /> Yönlendiriliyor...</>
                                                            : isCurrent
                                                                ? "Mevcut Paketiniz"
                                                                : <><CreditCard size={13} /> Abone Ol</>}
                                                    </button>
                                                </div>
                                            </div>
                                        )
                                    })}
                                </div>
                            </div>
                        )}

                        {/* ── BİREYSEL KONTÖR PAKETLERİ ── */}
                        {!isAgent && (
                            <div className="mb-8">
                                <div className="flex items-center gap-2 mb-3">
                                    <Coins size={14} className="text-amber-600" />
                                    <h2 className="text-emph font-bold text-gray-800">Kontör Paketleri</h2>
                                </div>

                                {currentSubscription && (
                                    <div className="mb-4 bg-white border border-amber-200 rounded-lg shadow-sm p-4 flex items-center gap-2.5">
                                        <div className="w-9 h-9 bg-amber-50 border border-amber-100 rounded-md flex items-center justify-center text-amber-600">
                                            <Coins size={16} />
                                        </div>
                                        <div>
                                            <p className="text-meta font-bold text-gray-800">
                                                Mevcut Bakiyeniz: {currentSubscription.credit_balance ?? 0} kontör
                                            </p>
                                            <p className="text-meta text-gray-500 font-medium mt-0.5">
                                                1 kontör = 1 teklif verme hakkı
                                            </p>
                                        </div>
                                    </div>
                                )}

                                {creditPacks.length === 0 && !loadError && (
                                    <div className="bg-white rounded-lg shadow-sm p-6 text-center">
                                        <p className="text-meta font-bold text-gray-500">Şu anda satın alınabilir bir kontör paketi bulunmuyor.</p>
                                        <p className="text-meta text-gray-500 font-medium mt-1">
                                            (Admin panelden Ödeme & Abonelik → Ödenebilir Ürünler'de aktif paket tanımlı olduğundan emin olun.)
                                        </p>
                                    </div>
                                )}
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                    {creditPacks.map((pack, i) => {
                                        const palette = PLAN_PALETTE[i % PLAN_PALETTE.length]
                                        const perCredit = pack.price / pack.credit_amount
                                        return (
                                            <div key={pack.code}
                                                 className={`bg-white border rounded-lg shadow-sm overflow-hidden flex flex-col ${palette.border}`}>
                                                <div className={`h-[3px] ${palette.featured ? "bg-purple-700" : ""}`} />
                                                <div className="p-5 flex-1 flex flex-col text-center">
                                                    <div className={`w-12 h-12 rounded-full flex items-center justify-center mb-3 mx-auto ${ICON_BOX}`}>
                                                        <Zap size={20} />
                                                    </div>
                                                    <p className="text-page font-bold text-gray-800">{pack.credit_amount}</p>
                                                    <p className="text-meta font-semibold text-gray-500 mb-3">Kontör</p>
                                                    <div className="flex items-baseline justify-center gap-1 mb-1">
                                                        <span className="text-title font-bold text-gray-800">{formatPrice(pack.price)} ₺</span>
                                                    </div>
                                                    <p className="text-meta text-gray-500 font-medium mb-5">
                                                        ({formatPrice(perCredit.toFixed(2))} ₺ / kontör)
                                                    </p>
                                                    <button
                                                        onClick={() => availableMethods.includes("havale_eft")
                                                            ? setMethodModal({ type: "credit_pack", code: pack.code })
                                                            : handleBuy("credit_pack", pack.code)}
                                                        disabled={buyingCode === pack.code}
                                                        className="mt-auto w-full flex items-center justify-center gap-2 h-10 rounded-lg text-emph font-semibold text-white bg-purple-700 hover:bg-purple-800 transition-all shadow-sm"
                                                    >
                                                        {buyingCode === pack.code
                                                            ? <><Loader2 size={13} className="animate-spin" /> Yönlendiriliyor...</>
                                                            : <><CreditCard size={13} /> Satın Al</>}
                                                    </button>
                                                </div>
                                            </div>
                                        )
                                    })}
                                </div>
                            </div>
                        )}

                        <div className="bg-white rounded-lg shadow-sm p-4 flex items-start gap-3">
                            <div className="w-9 h-9 bg-purple-50 border border-purple-100 rounded-md flex items-center justify-center text-purple-600 flex-shrink-0">
                                <ShieldCheck size={16} />
                            </div>
                            <div>
                                <p className="text-meta font-bold text-gray-800 mb-1">Güvenli Ödeme</p>
                                <p className="text-label text-gray-500 font-medium leading-relaxed">
                                    Ödemeleriniz PayTR güvenli ödeme altyapısı üzerinden, 3D Secure ile korunarak işlenir.
                                    Kart bilgileriniz bizim sunucularımızda tutulmaz.
                                </p>
                            </div>
                        </div>
                    </>
                )}
            </main>

            {methodModal && (
                <PaymentMethodModal
                    type={methodModal.type}
                    code={methodModal.code}
                    onClose={() => setMethodModal(null)}
                    onSelectPaytr={() => {
                        const { type, code } = methodModal
                        setMethodModal(null)
                        handleBuy(type, code)
                    }}
                />
            )}
        </div>
    )
}
