// ─────────────────────────────────────────────────────────────
// ContactPage.jsx — "İletişim" (Footer'daki "Müşteri Hizmetleri" linki de
// buraya yönlendiriliyor).
// 2026-08-21, Gökay: UX incelemesi bulgusu — telefon numarası Footer'da
// hardcoded "0850 XXX XX XX" idi (bkz. rapor 1.1), gerçek bir değer
// değildi. Artık backend'deki CompanySetting'den (admin panel > Genel
// Ayarlar > Sosyal Medya/İletişim) GERÇEK veri çekiliyor — bkz. yeni
// GET /company-info (backend/app/Http/Controllers/Api/CompanyInfoController.
// php). Admin henüz doldurmadıysa alan boş gelir, o alan için "yakında"
// gösterilir — sahte bir numara UYDURULMUYOR.
// ─────────────────────────────────────────────────────────────
import { useNavigate } from "react-router-dom"
import PageStrip from "@/components/layout/PageStrip.jsx"
import { useEffect, useState } from "react"
import Header from "@/components/layout/Header"
import { PAGE_TOP_GAP } from "@/components/layout/PageMain.jsx"
import { usePageTitle } from "@/hooks/usePageTitle"
import Footer from "@/components/layout/Footer"
import { getCompanyInfo } from "@/lib/apiCache"
import { Phone, Mail, MapPin, Loader2 } from "lucide-react"
import { SupportConnected } from "@/components/widgets/Placed.jsx"

export default function ContactPage() {
    const navigate = useNavigate() // 2026-11-27: sayfa şeridi "Geri dön"
    usePageTitle("İletişim")
    const [info, setInfo] = useState(null)
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        getCompanyInfo()
            .then(data => setInfo(data || {}))
            .catch(() => setInfo({}))
            .finally(() => setLoading(false))
    }, [])

    const rows = [
        { icon: Phone, label: "Telefon", value: info?.telefon },
        { icon: Mail, label: "E-posta", value: info?.email },
        { icon: MapPin, label: "Adres", value: info?.adres },
    ]

    return (
        <div className="min-h-screen font-sans text-gray-800 flex flex-col">
            <Header />
            <div className="flex flex-col flex-1 w-full">
                <main className={`max-w-[700px] mx-auto w-full px-4 ${PAGE_TOP_GAP} pb-10 flex-1`}>
                    <PageStrip onBack={() => navigate(-1)} title="İletişim" />
                    <p className="text-body text-gray-500 mt-2">
                        Sorularınız için aşağıdaki kanallardan bize ulaşabilirsiniz.
                    </p>

                    {loading ? (
                        <div className="flex items-center justify-center py-16 text-gray-400">
                            <Loader2 size={20} className="animate-spin" />
                        </div>
                    ) : (
                        <div className="mt-6 bg-white rounded-lg shadow-sm divide-y divide-gray-100 overflow-hidden">
                            {rows.map(({ icon: Icon, label, value }) => (
                                <div key={label} className="flex items-center gap-3 px-5 py-4">
                                    <div className="w-9 h-9 bg-purple-50 rounded-full flex items-center justify-center flex-shrink-0">
                                        <Icon size={16} className="text-purple-600" />
                                    </div>
                                    <div className="min-w-0">
                                        <p className="text-meta text-gray-500 font-medium">{label}</p>
                                        {value ? (
                                            <p className="text-emph font-bold text-gray-700 truncate">{value}</p>
                                        ) : (
                                            <span className="inline-block mt-0.5 text-meta font-semibold text-purple-600 bg-purple-50 border border-purple-200 rounded-full px-2 py-0.5">
                                                Yakında
                                            </span>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                    {/* 2026-11-17: W46 yardım (SSS + destek e-postası site ayarlarından). */}
                    <div className="mt-4"><SupportConnected /></div>
                </main>
            </div>
            <Footer />
        </div>
    )
}
