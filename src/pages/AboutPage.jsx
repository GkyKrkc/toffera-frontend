// ─────────────────────────────────────────────────────────────
// AboutPage.jsx — "Hakkımızda"
// 2026-08-21, Gökay: UX incelemesi bulgusu — Footer'daki "Hakkımızda"
// linki href="#" idi, tıklanınca hiçbir yere gitmiyordu (bkz. rapor
// 1.1). Kurumsal hikaye/ekip gibi ELİMDE OLMAYAN gerçek bilgileri UYDURMAK
// yerine, platformun NE YAPTIĞINI (kod tabanından doğrulanabilir, gerçek
// işleyiş) anlatan dürüst bir metin + henüz yazılmamış kurumsal detaylar
// için "yakında" notu kullanılıyor.
// ─────────────────────────────────────────────────────────────
import { useNavigate } from "react-router-dom"
import PageStrip from "@/components/layout/PageStrip.jsx"
import Header from "@/components/layout/Header"
import { PAGE_TOP_GAP } from "@/components/layout/PageMain.jsx"
import { usePageTitle } from "@/hooks/usePageTitle"
import Footer from "@/components/layout/Footer"
import { Search, Store, ShieldCheck, Users } from "lucide-react"

export default function AboutPage() {
    const navigate = useNavigate() // 2026-11-27: sayfa şeridi "Geri dön"
    usePageTitle("Hakkımızda")
    return (
        <div className="min-h-screen font-sans text-gray-800 flex flex-col">
            <Header />
            <div className="flex flex-col flex-1 w-full">
                <main className={`max-w-[800px] mx-auto w-full px-4 ${PAGE_TOP_GAP} pb-10 flex-1`}>
                    <PageStrip onBack={() => navigate(-1)} title="Hakkımızda" />
                    <p className="text-body text-gray-500 mt-3 leading-relaxed">
                        Teklif Meydanı, alıcı ile satıcıyı doğrudan karşı karşıya getiren iki yönlü bir
                        teklif platformudur. Bir şey almak isteyen kullanıcılar aradıklarını (araç,
                        gayrimenkul ve daha fazlası) birkaç adımda talep olarak oluşturur; uzmanlar ve
                        bayiler bu taleplere fiyat teklifi göndererek doğrudan iletişime geçer. Amacımız,
                        pazarlık sürecini şeffaf ve hızlı hale getirerek her iki tarafın da zamanından
                        tasarruf etmesini sağlamak.
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-8">
                        <div className="bg-white rounded-lg shadow-sm p-4 text-center">
                            <Search size={20} className="text-purple-600 mx-auto mb-2" />
                            <p className="text-meta font-bold text-gray-700">Talep Odaklı</p>
                            <p className="text-meta text-gray-500 mt-1">Aradığınızı siz tarif edersiniz, teklifler size gelir.</p>
                        </div>
                        <div className="bg-white rounded-lg shadow-sm p-4 text-center">
                            <Store size={20} className="text-purple-600 mx-auto mb-2" />
                            <p className="text-meta font-bold text-gray-700">Uzman & Bayi Ağı</p>
                            <p className="text-meta text-gray-500 mt-1">İlgili kategorideki uzmanlar taleplere teklif verir.</p>
                        </div>
                        <div className="bg-white rounded-lg shadow-sm p-4 text-center">
                            <ShieldCheck size={20} className="text-purple-600 mx-auto mb-2" />
                            <p className="text-meta font-bold text-gray-700">Şeffaf Süreç</p>
                            <p className="text-meta text-gray-500 mt-1">Teklifleri karşılaştırın, kararı siz verin.</p>
                        </div>
                    </div>

                    <div className="mt-8 bg-white rounded-lg shadow-sm p-6 text-center">
                        <Users size={20} className="text-gray-400 mx-auto mb-2" />
                        <p className="text-meta font-bold text-gray-600">Kurumsal hikayemiz ve ekibimiz</p>
                        <span className="inline-block mt-2 text-label font-semibold text-purple-600 bg-purple-50 border border-purple-200 rounded-full px-3 py-1">
                            Yakında
                        </span>
                    </div>
                </main>
            </div>
            <Footer />
        </div>
    )
}
