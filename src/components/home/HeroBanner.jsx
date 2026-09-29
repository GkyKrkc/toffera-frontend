// ─────────────────────────────────────────────────────────────
// HeroBanner.jsx
// 2026-09-02, Gökay: önce QuickCreateButtons.jsx'teki butonun sağa-sola
// yolculuğuna eşlik eden, "arkasında yazı bırakan" bir tanıtım metni
// istenmişti (bkz. o dosyanın Revizyon 31 notu — ARTIK GERİ ALINDI, bkz. o
// dosyanın Revizyon 32 notu). Ardından Gökay kendi yazdığı, tam bir React
// bileşeni (koyu zeminli, dönen kelimeli bir "hero" bandosu — rozet +
// başlık + dönen kategori kelimesi + açıklama + 2 CTA butonu + sağda 3
// adımlık özellik kartları) paylaşıp "yazı yerine şöyle bir şey
// yapabilirsin" dedi — bu dosya, o kodun BİREBİR TASARIMI/YAPISI
// korunarak, projeye uyarlanmış hali:
//   - Kategoriler AYNEN Gökay'ın verdiği liste (Emlak/Araç/Usta & Hizmet/
//     Yedek Parça/İş Makinesi) — GET /categories'e BİLEREK bağlanmadı,
//     bu sadece dönen bir başlık kelimesi, gerçek bir filtre/kategori
//     seçimi değil.
//   - "Hemen Talep Oluştur" butonu artık gerçek bir işlev yapıyor: sayfayı
//     QuickCreateButtons'ın (Header'ın hemen altındaki talep butonu)
//     olduğu yere kaydırıyor — bkz. o dosyada eklenen `id="quick-create-
//     buttons"` (QuickCreateButtons.jsx, Revizyon 32).
//   - "Açık Taleplere Göz At" butonu `/market` (Talep Pazaryeri) sayfasına
//     yönlendiriyor — CityDemandMap.jsx'teki "Talep Pazaryeri" bağlantısı/
//     HomePage.jsx'teki "Tüm İlanlar" linkiyle AYNI hedef.
//   - HomePage.jsx'e, Header'ın max-w-[1200px] kapsayıcısı İÇİNDE,
//     QuickCreateButtons'ın HEMEN ÜSTÜNE eklendi (bkz. o dosyanın import/
//     JSX değişikliği).
// ─────────────────────────────────────────────────────────────
import { useState, useEffect } from "react"
import { useNavigate } from "react-router-dom"
import { Sparkles, Clock, CheckCircle2, ArrowRight, Handshake, Search } from "lucide-react"

const CATEGORIES = ["Emlak", "Araç", "Usta & Hizmet", "Yedek Parça", "İş Makinesi"]

export default function HeroBanner() {
    const navigate = useNavigate()
    const [currentWordIndex, setCurrentWordIndex] = useState(0)
    const [isFading, setIsFading] = useState(false)

    useEffect(() => {
        const wordInterval = setInterval(() => {
            setIsFading(true)
            setTimeout(() => {
                setCurrentWordIndex((prev) => (prev + 1) % CATEGORIES.length)
                setIsFading(false)
            }, 500) // Kararma (fade out) süresi
        }, 3000) // Her 3 saniyede bir kelime değişir
        return () => clearInterval(wordInterval)
    }, [])

    const scrollToQuickCreate = () => {
        document.getElementById("quick-create-buttons")?.scrollIntoView({ behavior: "smooth", block: "center" })
    }

    return (
        <div className="w-full bg-slate-900 rounded-2xl overflow-hidden relative shadow-2xl mb-8 font-sans">
            {/* Arka plan dekoratif elementleri (Hafif turuncu parıltılar) */}
            <div className="absolute -top-24 -left-24 w-96 h-96 bg-orange-500/10 rounded-full blur-3xl"></div>
            <div className="absolute -bottom-24 -right-24 w-96 h-96 bg-blue-500/10 rounded-full blur-3xl"></div>

            <div className="relative px-6 py-12 md:px-12 md:py-16 flex flex-col lg:flex-row items-center justify-between gap-10">

                {/* Sol Taraf: Metin ve Animasyon Alanı */}
                <div className="flex-1 w-full max-w-2xl">
                    {/* Üst Badge */}
                    <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-800 border border-slate-700 mb-6">
                        <Sparkles className="w-4 h-4 text-orange-500" />
                        <span className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                            Türkiye'nin Yükselen Talep Platformu
                        </span>
                    </div>

                    <h1 className="text-3xl md:text-5xl font-black text-white leading-tight mb-4 tracking-tight">
                        Sayfa Sayfa İlan Gezme Devri Bitti! <br className="hidden md:block" />
                        <span className="text-slate-400 font-medium text-2xl md:text-4xl">Aradığınız </span>
                        {/* Animasyonlu Kelime */}
                        <span
                            className={`inline-block text-orange-500 transition-all duration-500 ease-in-out transform ${
                                isFading ? "opacity-0 -translate-y-4" : "opacity-100 translate-y-0"
                            }`}
                        >
                            {CATEGORIES[currentWordIndex]}
                        </span>
                        <span className="text-slate-400 font-medium text-2xl md:text-4xl"> İçin</span>
                    </h1>

                    <p className="text-slate-300 text-base md:text-lg mb-8 leading-relaxed font-medium">
                        <span className="text-white font-bold">Vaktiniz çok kıymetli.</span> İlgili kategoriye sadece ne almak istediğinizi yazın ve çıkın.
                        Size özel en uygun teklifler arasından seçiminizi yapın ve yetkili uzmanlarla anında görüşün.
                        Ayrıca sistemdeki açık talepleri inceleyip <span className="text-orange-400">siz de teklif verebilirsiniz.</span>
                    </p>

                    <div className="flex flex-col sm:flex-row items-center gap-4">
                        <button
                            type="button"
                            onClick={scrollToQuickCreate}
                            className="w-full sm:w-auto bg-orange-500 hover:bg-orange-600 text-white font-bold py-3.5 px-8 rounded-lg transition-all shadow-[0_0_20px_rgba(249,115,22,0.3)] flex items-center justify-center gap-2 group"
                        >
                            Hemen Talep Oluştur
                            <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                        </button>
                        <button
                            type="button"
                            onClick={() => navigate("/market")}
                            className="w-full sm:w-auto bg-slate-800 hover:bg-slate-700 text-white font-bold py-3.5 px-8 rounded-lg transition-all border border-slate-600 flex items-center justify-center gap-2"
                        >
                            <Search className="w-5 h-5 text-slate-400" />
                            Açık Taleplere Göz At
                        </button>
                    </div>
                </div>

                {/* Sağ Taraf: 3 Adımlık Süreç Kartları */}
                <div className="w-full lg:w-[400px] flex flex-col gap-4">
                    <div className="bg-slate-800/50 backdrop-blur-sm border border-slate-700 p-5 rounded-xl flex items-start gap-4 transform transition hover:-translate-y-1 hover:bg-slate-800 hover:border-orange-500/50">
                        <div className="w-10 h-10 rounded-full bg-slate-900 flex items-center justify-center flex-shrink-0 border border-slate-600">
                            <Clock className="w-5 h-5 text-orange-500" />
                        </div>
                        <div>
                            <h3 className="text-white font-bold mb-1">1. İhtiyacını Yaz, Vakit Kazan</h3>
                            <p className="text-sm text-slate-400">Saatlerce ilan aramak yerine, tam olarak aradığınız kriterleri sisteme girin.</p>
                        </div>
                    </div>
                    <div className="bg-slate-800/50 backdrop-blur-sm border border-slate-700 p-5 rounded-xl flex items-start gap-4 transform transition hover:-translate-y-1 hover:bg-slate-800 hover:border-orange-500/50">
                        <div className="w-10 h-10 rounded-full bg-slate-900 flex items-center justify-center flex-shrink-0 border border-slate-600">
                            <CheckCircle2 className="w-5 h-5 text-orange-500" />
                        </div>
                        <div>
                            <h3 className="text-white font-bold mb-1">2. Sana Özel Teklifleri Topla</h3>
                            <p className="text-sm text-slate-400">Onaylı uzmanlar, bayiler veya satıcılar doğrudan sizin talebinize teklif versin.</p>
                        </div>
                    </div>
                    <div className="bg-slate-800/50 backdrop-blur-sm border border-slate-700 p-5 rounded-xl flex items-start gap-4 transform transition hover:-translate-y-1 hover:bg-slate-800 hover:border-orange-500/50">
                        <div className="w-10 h-10 rounded-full bg-slate-900 flex items-center justify-center flex-shrink-0 border border-slate-600">
                            <Handshake className="w-5 h-5 text-orange-500" />
                        </div>
                        <div>
                            <h3 className="text-white font-bold mb-1">3. Karşılaştır ve Güvenle Anlaş</h3>
                            <p className="text-sm text-slate-400">Gelen teklifleri bütçe ve güvenilirliğe göre kıyasla, en uygun olanı seç.</p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    )
}
