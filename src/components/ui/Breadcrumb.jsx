// ─────────────────────────────────────────────────────────────
// Breadcrumb.jsx
// 2026-08-21, Gökay: "demands/create/emlak buradaki breadcrumb style
// yapısını tüm frontend'e uygula, frontend için sabit yap her sayfada
// farklı olmasın". Referans stil, /demands/create/realestate (ve diğer
// tüm talep oluşturma sayfaları) DemandLayout.jsx'te zaten kullanılan
// tasarımdı — proje genelinde CheckoutPage/VehicleListPage/RealEstate
// FormPage/OfferDetailPage gibi sayfalarda AYNI fikir farklı ayrıntılarla
// (chevron boyutu 10 vs 12, chevron rengi var/yok, mb-4 vs mb-6, son öğe
// text-gray-600 vs text-gray-700, hover rengi purple vs amber) tekrar
// tekrar elle yazılmıştı. Artık TEK gerçek kaynak burası — stil bir
// yerde değişince tüm sayfalar otomatik güncellenir.
//
// items: [{ label, to? , onClick? }] — sondan bir önceki öğeye kadar
// hepsi tıklanabilir (to varsa <Link>, onClick varsa <button>, ikisi de
// yoksa düz metin); DİZİNİN SON öğesi her zaman aktif/mevcut sayfa
// olarak düz metin (text-gray-600) render edilir, `to`/`onClick` verilse
// bile yok sayılır.
// ─────────────────────────────────────────────────────────────
import { ChevronRight } from "lucide-react"
import { Link } from "react-router-dom"

// 2026-09-29: Anasayfa diliyle uyum — 10px kalın gri → 12px medium; son halka koyu.
export default function Breadcrumb({ items = [], className = "" }) {
    if (items.length === 0) return null

    return (
        <nav
            className={`flex items-center gap-2 text-[12px] font-medium text-gray-500 mb-6 flex-wrap ${className}`}
            aria-label="Breadcrumb"
        >
            {items.map((item, i) => {
                const isLast = i === items.length - 1
                return (
                    <span key={i} className="flex items-center gap-2 min-w-0">
                        {i > 0 && <ChevronRight size={12} className="text-gray-300 flex-shrink-0" />}
                        {isLast ? (
                            <span className="text-gray-800 truncate max-w-[240px]" aria-current="page">{item.label}</span>
                        ) : item.to ? (
                            <Link to={item.to} className="hover:text-purple-700 transition-colors whitespace-nowrap">{item.label}</Link>
                        ) : item.onClick ? (
                            <button type="button" onClick={item.onClick} className="hover:text-purple-700 transition-colors whitespace-nowrap">{item.label}</button>
                        ) : (
                            <span className="whitespace-nowrap">{item.label}</span>
                        )}
                    </span>
                )
            })}
        </nav>
    )
}
