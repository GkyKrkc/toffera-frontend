// ─────────────────────────────────────────────────────────────
// NotFoundPage.jsx
// 2026-08-24, Gökay: "Türkiye geneline aç" öncesi denetim — tanımsız bir
// URL'ye gidildiğinde (App.jsx'te catch-all route yoktu) React Router hiç
// eşleşme bulamayıp BOŞ bir sayfa render ediyordu — markasız, açıklamasız,
// "kırık site" izlenimi. Şimdi App.jsx'in en altına `path="*"` route'u
// eklendi, buraya düşüyor.
// ─────────────────────────────────────────────────────────────
import { Link } from "react-router-dom"
import { Home, Search } from "lucide-react"
import Header from "@/components/layout/Header"
import Footer from "@/components/layout/Footer"
import { usePageTitle } from "@/hooks/usePageTitle"

export default function NotFoundPage() {
    usePageTitle("Sayfa Bulunamadı")

    return (
        <div className="min-h-screen flex flex-col">
            <Header />
            <main className="flex-1 flex items-center justify-center px-4 py-16">
                <div className="text-center max-w-md">
                    <p className="text-7xl font-extrabold bg-gradient-to-r from-purple-700 to-indigo-600 bg-clip-text text-transparent mb-2">
                        404
                    </p>
                    <h1 className="text-xl font-bold text-gray-800 mb-2">Aradığınız sayfa bulunamadı</h1>
                    <p className="text-sm text-gray-500 mb-8">
                        Bu bağlantı kaldırılmış, adı değişmiş veya hiç var olmamış olabilir.
                    </p>
                    <div className="flex items-center justify-center gap-3">
                        <Link
                            to="/"
                            className="inline-flex items-center gap-2 bg-gradient-to-r from-purple-700 to-indigo-600 hover:opacity-90 text-white px-5 py-2.5 rounded-lg font-bold text-sm transition-opacity"
                        >
                            <Home size={16} /> Anasayfaya Dön
                        </Link>
                        <Link
                            to="/market"
                            className="inline-flex items-center gap-2 bg-white border border-gray-200 hover:border-purple-300 text-gray-700 px-5 py-2.5 rounded-lg font-bold text-sm transition-colors"
                        >
                            <Search size={16} /> Pazaryerine Git
                        </Link>
                    </div>
                </div>
            </main>
            <Footer />
        </div>
    )
}
