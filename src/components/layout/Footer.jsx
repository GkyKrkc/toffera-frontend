// ─────────────────────────────────────────────────────────────
// Footer.jsx
// 2026-08-21, Gökay: UX incelemesi bulgusu (rapor 1.1) — tüm linkler
// href="#" idi (Hakkımızda, Müşteri Hizmetleri, GeT, Ekspertiz, Mağaza
// Açmak İstiyorum, Mağaza Fiyatları, FB/IG) ve telefon numarası hardcoded
// sahte bir değerdi ("0850 XXX XX XX"). Artık:
//   - Kurumsal/Hizmet linkleri GERÇEK route'lara bağlı (bkz. App.jsx'te
//     eklenen /hakkimizda, /iletisim, /yasal-metinler, /guvenli-eticaret,
//     /ekspertiz-hizmetleri).
//   - "Mağaza Açmak İstiyorum" zaten var olan /bayilik'e, "Mağaza
//     Fiyatları" zaten var olan /abonelik'e bağlandı.
//   - Telefon + Facebook/Instagram linkleri backend'deki CompanySetting'den
//     (admin panelden düzenlenebilir) GET /company-info ile GERÇEK veri
//     olarak çekiliyor — admin henüz doldurmadıysa o alan/ikon hiç
//     gösterilmiyor (sahte veri UYDURULMUYOR).
// ─────────────────────────────────────────────────────────────
import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { getCompanyInfo } from "@/lib/apiCache"

export default function Footer() {
    const [info, setInfo] = useState(null)

    useEffect(() => {
        getCompanyInfo()
            .then(data => setInfo(data || {}))
            .catch(() => setInfo({}))
    }, [])

    return (
        <footer className="bg-gray-900 text-gray-300 mt-12 py-10 text-body border-t-4 border-purple-600 w-full">
            <div className="max-w-[1200px] mx-auto px-4 grid grid-cols-2 md:grid-cols-4 gap-8">
                <div>
                    <h4 className="text-white font-semibold mb-4 uppercase text-label tracking-wider">Kurumsal</h4>
                    <ul className="space-y-2">
                        <li><Link to="/hakkimizda" className="hover:text-purple-400 transition-colors">Hakkımızda</Link></li>
                        <li><Link to="/iletisim" className="hover:text-purple-400 transition-colors">Müşteri Hizmetleri</Link></li>
                        <li><Link to="/yasal-metinler" className="hover:text-purple-400 transition-colors">Yasal Metinler</Link></li>
                    </ul>
                </div>
                <div>
                    <h4 className="text-white font-semibold mb-4 uppercase text-label tracking-wider">Hizmetlerimiz</h4>
                    <ul className="space-y-2">
                        <li><Link to="/guvenli-eticaret" className="hover:text-purple-400 transition-colors">Güvenli e-Ticaret (GeT)</Link></li>
                        <li><Link to="/ekspertiz-hizmetleri" className="hover:text-purple-400 transition-colors">Ekspertiz Hizmetleri</Link></li>
                    </ul>
                </div>
                <div>
                    <h4 className="text-white font-semibold mb-4 uppercase text-label tracking-wider">Mağazalar</h4>
                    <ul className="space-y-2">
                        <li><Link to="/bayilik" className="hover:text-purple-400 transition-colors">Mağaza Açmak İstiyorum</Link></li>
                        <li><Link to="/abonelik" className="hover:text-purple-400 transition-colors">Mağaza Fiyatları</Link></li>
                    </ul>
                </div>
                <div>
                    <h4 className="text-white font-semibold mb-4 uppercase text-label tracking-wider">Bizi Takip Edin</h4>
                    {(info?.facebook_url || info?.instagram_url) && (
                        <div className="flex gap-4 mb-4">
                            {info?.facebook_url && (
                                <a href={info.facebook_url} target="_blank" rel="noopener noreferrer"
                                   className="w-8 h-8 rounded-full bg-gray-800 flex items-center justify-center hover:bg-purple-600 hover:text-white transition-colors">FB</a>
                            )}
                            {info?.instagram_url && (
                                <a href={info.instagram_url} target="_blank" rel="noopener noreferrer"
                                   className="w-8 h-8 rounded-full bg-gray-800 flex items-center justify-center hover:bg-purple-600 hover:text-white transition-colors">IG</a>
                            )}
                        </div>
                    )}
                    <p className="text-meta text-gray-500">
                        Müşteri Hizmetleri<br/>
                        <span className="text-title text-white font-bold">{info?.telefon || "Yakında"}</span>
                    </p>
                </div>
            </div>
            <div className="max-w-[1200px] mx-auto px-4 mt-8 pt-8 border-t border-gray-800 text-meta text-center text-gray-500">
                Copyright © 2026 TeklifMeydanı. Tüm hakları saklıdır.
            </div>
        </footer>
    )
}
