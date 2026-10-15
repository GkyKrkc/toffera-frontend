// ─────────────────────────────────────────────────────────────
// NoAgentDemand — talep oluşturma sayfalarını uzman hesabına kapatır.
// 2026-10-15, Gökay: "uzmanların hiçbirinde bireysel talep olsun istemiyorum,
// uzman hesabı ayrıdır". Düğmeler zaten gizli (CreateDemandButton,
// BuyIntentMenu); bu sarmalayıcı doğrudan adresle (/talep-olustur,
// /demands/create/…) gelinmesini karşılar. Sunucu da reddeder
// (DemandController::store, role:buyer).
// ─────────────────────────────────────────────────────────────
import { Link } from "react-router-dom"
import { Store } from "lucide-react"
import Header from "@/components/layout/Header"
import Footer from "@/components/layout/Footer"
import { PAGE_TOP_GAP } from "@/components/layout/PageMain.jsx"
import { useAuth } from "@/store/AuthContext"

export default function NoAgentDemand({ children }) {
    const { isAgent } = useAuth()
    if (!isAgent) return children
    return (
        <div className="min-h-screen font-sans text-gray-800 flex flex-col">
            <Header />
            <main className={`max-w-[560px] mx-auto w-full px-4 ${PAGE_TOP_GAP} pb-10 flex-1`}>
                <section className="bg-white rounded-xl shadow-sm p-6 sm:p-8 text-center">
                    <div className="w-12 h-12 rounded-lg bg-orange-50 text-orange-700 flex items-center justify-center mx-auto"><Store size={22} /></div>
                    <h1 className="text-[18px] font-bold text-gray-900 mt-4">Uzman hesabıyla talep oluşturulmaz</h1>
                    <p className="text-[13px] text-gray-600 mt-2 leading-relaxed">
                        Talepler bireysel alıcılar içindir. Uzman hesabınızla alıcıların taleplerine teklif verebilir, portföyünüze ilan ekleyebilirsiniz.
                    </p>
                    <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <Link to="/market" className="h-10 inline-flex items-center justify-center rounded-lg bg-purple-700 hover:bg-purple-800 !text-white text-[13px] font-semibold">Talepleri gör</Link>
                        <Link to="/portfolio" className="h-10 inline-flex items-center justify-center rounded-lg border border-gray-300 hover:border-gray-400 text-[13px] font-semibold text-gray-700">Portföyüme git</Link>
                    </div>
                </section>
            </main>
            <Footer />
        </div>
    )
}
