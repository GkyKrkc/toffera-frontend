// ─────────────────────────────────────────────────────────────
// ComingSoonPage.jsx
// 2026-08-21, Gökay: UX incelemesi — Footer'daki "Güvenli e-Ticaret (GeT)"
// ve "Ekspertiz Hizmetleri" linkleri href="#" idi (bkz. rapor 1.1). Bu iki
// hizmetin henüz gerçek/yazılı bir içeriği yok — Gökay'ın onayladığı
// yaklaşım gereği ("çalışan sayfalar kur, içerik 'yakında' placeholder
// olsun") sahte içerik UYDURMAK yerine GERÇEK, ÇALIŞAN bir route açılıyor
// ama içeriği dürüstçe "yakında" olarak işaretleniyor — kullanıcı artık
// kırık bir link yerine anlamlı bir sayfaya düşüyor.
//
// Tek bir bileşen, App.jsx'te route başına props ile (title/description/
// icon) çağrılıyor — ayrı ayrı neredeyse birebir aynı sayfa dosyaları
// oluşturmaktan kaçınmak için.
// ─────────────────────────────────────────────────────────────
import Header from "@/components/layout/Header"
import { PAGE_TOP_GAP } from "@/components/layout/PageMain.jsx"
import Footer from "@/components/layout/Footer"
import Breadcrumb from "@/components/ui/Breadcrumb"
import { Clock } from "lucide-react"

export default function ComingSoonPage({ title, description, icon: Icon = Clock }) {
    return (
        <div className="min-h-screen font-sans text-gray-800 flex flex-col">
            <Header />
            <div className="flex flex-col flex-1 w-full">
                <main className={`max-w-[800px] mx-auto w-full px-4 ${PAGE_TOP_GAP} pb-10 flex-1`}>
                    <Breadcrumb items={[{ label: "Anasayfa", to: "/" }, { label: title }]} />

                    <div className="bg-white rounded-lg shadow-sm p-10 text-center">
                        <div className="w-14 h-14 bg-purple-100 rounded-full flex items-center justify-center mx-auto mb-4">
                            <Icon size={24} className="text-purple-600" />
                        </div>
                        <h1 className="text-title font-bold text-gray-800">{title}</h1>
                        <p className="text-body text-gray-500 mt-2 max-w-md mx-auto">{description}</p>
                        <span className="inline-block mt-5 text-label font-semibold text-purple-600 bg-purple-50 border border-purple-200 rounded-full px-3 py-1">
                            Yakında
                        </span>
                    </div>
                </main>
            </div>
            <Footer />
        </div>
    )
}
